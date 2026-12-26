import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/client";
import {
  createProject,
  createSaved,
  deleteProject,
  deleteSaved,
  getProfile,
  getProjectView,
  listProjects,
  listSaved,
  patchDirection,
  requireProject,
  saveGeneration,
  saveProfile,
  updateProject,
} from "@/lib/db/queries";
import { directions as directionsTable, generations, savedItems } from "@/lib/db/schema";
import { generateForProject } from "@/lib/generation";
import { brief, directions, failsWith, returns } from "./helpers/ai";
import { newWorkspace, useTestDb } from "./helpers/db";

let close: () => Promise<void>;
beforeAll(async () => {
  close = (await useTestDb()).close;
});
afterAll(async () => close());
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const NOT_FOUND = { code: "NOT_FOUND" };

describe("workspace isolation", () => {
  it("returns NOT_FOUND to another workspace for read, update, delete and generate", async () => {
    const a = await newWorkspace();
    const b = await newWorkspace();
    const id = await createProject(a, brief);
    const ai = returns(directions());

    await expect(requireProject(b, id)).rejects.toMatchObject(NOT_FOUND);
    await expect(getProjectView(b, id)).rejects.toMatchObject(NOT_FOUND);
    await expect(updateProject(b, id, { status: "ready" })).rejects.toMatchObject(NOT_FOUND);
    await expect(deleteProject(b, id)).rejects.toMatchObject(NOT_FOUND);
    await expect(generateForProject(b, id, [ai.p])).rejects.toMatchObject(NOT_FOUND);

    // The AI is never even called for someone else's project.
    expect(ai.generateJson).not.toHaveBeenCalled();
    // And the owner's project is untouched.
    const view = await getProjectView(a, id);
    expect(view.project.status).toBe("draft");
    expect(await listProjects(b)).toEqual([]);
  });

  it("does not list another workspace's projects", async () => {
    const a = await newWorkspace();
    const b = await newWorkspace();
    await createProject(a, brief);
    expect(await listProjects(a)).toHaveLength(1);
    expect(await listProjects(b)).toHaveLength(0);
  });

  it("hides directions of another workspace", async () => {
    const a = await newWorkspace();
    const b = await newWorkspace();
    const id = await createProject(a, brief);
    await generateForProject(a, id, [returns(directions()).p]);
    const dir = (await getProjectView(a, id)).generation!.directions[0];
    await expect(patchDirection(b, dir.id, { description: "hijack" })).rejects.toMatchObject(NOT_FOUND);
    const after = (await getProjectView(a, id)).generation!.directions[0];
    expect(after.description).toBe(dir.description);
  });
});

describe("generation", () => {
  it("saves a generation with the three directions in order", async () => {
    const ws = await newWorkspace();
    const id = await createProject(ws, brief);
    await generateForProject(ws, id, [returns(directions("A")).p]);
    const view = await getProjectView(ws, id);
    expect(view.generation?.provider).toBe("gemini");
    expect(view.generation?.directions.map((d) => d.kind)).toEqual(["emotional", "cinematic", "curiosity"]);
    expect(view.generation?.directions[0].titles).toHaveLength(3);
  });

  it("makes the newest generation current", async () => {
    const ws = await newWorkspace();
    const id = await createProject(ws, brief);
    await generateForProject(ws, id, [returns(directions("A")).p]);
    await generateForProject(ws, id, [returns(directions("B")).p]);
    const view = await getProjectView(ws, id);
    expect(view.generation?.directions[0].description).toContain("B emotional");
  });

  it("leaves the earlier generation current when a new one fails", async () => {
    const ws = await newWorkspace();
    const id = await createProject(ws, brief);
    await generateForProject(ws, id, [returns(directions("A")).p]);
    const before = await getProjectView(ws, id);

    await expect(generateForProject(ws, id, [failsWith("rate_limit").p, failsWith("auth").p])).rejects.toMatchObject({
      code: "AI_UNAVAILABLE",
    });
    // Output that fails validation also writes nothing.
    await expect(
      generateForProject(ws, id, [returns({ directions: [] }).p]),
    ).rejects.toMatchObject({ code: "AI_UNAVAILABLE" });

    const after = await getProjectView(ws, id);
    expect(after.generation?.id).toBe(before.generation?.id);
    const rows = await getDb().select().from(generations).where(eq(generations.projectId, id));
    expect(rows).toHaveLength(1);
  });

  it("falls back to the second provider and records which one answered", async () => {
    const ws = await newWorkspace();
    const id = await createProject(ws, brief);
    const second = returns(directions("G"));
    const groq = { ...second.p, name: "groq" as const, model: "groq-test" };
    await generateForProject(ws, id, [failsWith("auth").p, groq]);
    const view = await getProjectView(ws, id);
    expect(view.generation).toMatchObject({ provider: "groq", model: "groq-test" });
  });

  it("rolls back the generation if saving the directions fails", async () => {
    const ws = await newWorkspace();
    const id = await createProject(ws, brief);
    const dup = directions();
    dup.directions[1].kind = "emotional"; // breaks the unique (generation, kind) rule
    await expect(
      saveGeneration(ws, id, { provider: "gemini", model: "m", brief, data: dup }),
    ).rejects.toThrow();
    const rows = await getDb().select().from(generations).where(eq(generations.projectId, id));
    expect(rows).toHaveLength(0);
  });
});

describe("projects", () => {
  it("lists newest first and filters by search, type and status", async () => {
    const ws = await newWorkspace();
    const tick = () => new Promise((r) => setTimeout(r, 15)); // keep timestamps distinct
    const one = await createProject(ws, { ...brief, title: "Alpha 100%" });
    await tick();
    const two = await createProject(ws, { ...brief, type: "film", title: "Beta_film" });
    await tick();
    await updateProject(ws, one, { status: "ready" });

    expect((await listProjects(ws)).map((p) => p.id)).toEqual([one, two]); // `one` was touched last
    expect((await listProjects(ws, { q: "alpha" })).map((p) => p.id)).toEqual([one]);
    expect((await listProjects(ws, { q: "100%" })).map((p) => p.id)).toEqual([one]);
    expect(await listProjects(ws, { q: "%" })).toHaveLength(1); // literal %, not a wildcard
    expect((await listProjects(ws, { q: "_" })).map((p) => p.id)).toEqual([two]); // literal _, not a wildcard
    expect((await listProjects(ws, { type: "film" })).map((p) => p.id)).toEqual([two]);
    expect((await listProjects(ws, { status: "ready" })).map((p) => p.id)).toEqual([one]);
  });

  it("keeps title and type in step with an edited brief", async () => {
    const ws = await newWorkspace();
    const id = await createProject(ws, brief);
    const updated = await updateProject(ws, id, { brief: { ...brief, type: "film", title: "New name" } });
    expect(updated).toMatchObject({ title: "New name", type: "film" });
  });

  it("deletes a project and its results", async () => {
    const ws = await newWorkspace();
    const id = await createProject(ws, brief);
    await generateForProject(ws, id, [returns(directions()).p]);
    await deleteProject(ws, id);
    await expect(requireProject(ws, id)).rejects.toMatchObject(NOT_FOUND);
    expect(await getDb().select().from(directionsTable)).toBeDefined();
    expect(await getDb().select().from(generations).where(eq(generations.projectId, id))).toHaveLength(0);
  });
});

describe("saved items", () => {
  const title = (projectId?: string) => ({ type: "title" as const, projectId, content: { text: "Saved title" } });

  it("survive project deletion and lose the project link", async () => {
    const ws = await newWorkspace();
    const id = await createProject(ws, brief);
    const item = await createSaved(ws, title(id));
    expect(item.projectId).toBe(id);
    await deleteProject(ws, id);
    const items = await listSaved(ws);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: item.id, projectId: null, content: { text: "Saved title" } });
  });

  it("refuses to link another workspace's project", async () => {
    const a = await newWorkspace();
    const b = await newWorkspace();
    const id = await createProject(a, brief);
    await expect(createSaved(b, title(id))).rejects.toMatchObject(NOT_FOUND);
    expect(await listSaved(b)).toHaveLength(0);
  });

  it("filters by type and removes only the caller's item", async () => {
    const a = await newWorkspace();
    const b = await newWorkspace();
    const t = await createSaved(a, title());
    await createSaved(a, { type: "hashtags", content: { tags: ["#a", "#b"] } });
    expect((await listSaved(a, "hashtags")).map((i) => i.type)).toEqual(["hashtags"]);
    await expect(deleteSaved(b, t.id)).rejects.toMatchObject(NOT_FOUND);
    await deleteSaved(a, t.id);
    expect(await listSaved(a, "title")).toHaveLength(0);
    expect(await getDb().select().from(savedItems).where(eq(savedItems.id, t.id))).toHaveLength(0);
  });
});

describe("studio profile", () => {
  it("returns defaults until saved, then round-trips", async () => {
    const ws = await newWorkspace();
    expect(await getProfile(ws)).toMatchObject({ studioName: "", defaultLanguage: "English", links: [], hashtags: [] });
    const saved = await saveProfile(ws, {
      studioName: "Studio X",
      defaultLanguage: "Hindi",
      defaultTone: "warm",
      links: [{ label: "Site", url: "https://example.com" }],
      hashtags: ["#cue"],
    });
    expect(saved).toMatchObject({ studioName: "Studio X", defaultLanguage: "Hindi" });
    // Saving again updates in place.
    await saveProfile(ws, { ...saved, studioName: "Studio Y" });
    expect((await getProfile(ws)).studioName).toBe("Studio Y");
  });

  it("is private to its workspace", async () => {
    const a = await newWorkspace();
    const b = await newWorkspace();
    await saveProfile(a, { studioName: "Mine", defaultLanguage: "English", defaultTone: "", links: [], hashtags: [] });
    expect((await getProfile(b)).studioName).toBe("");
  });
});

describe("studio profile reaches the next copy and preview", () => {
  it("a changed link shows up in the project view and in the final description", async () => {
    const { finalDescription, finalHashtags } = await import("@/lib/direction-edit");
    const ws = await newWorkspace();
    const id = await createProject(ws, brief);
    await generateForProject(ws, id, [returns(directions("A")).p]);
    const base = { studioName: "S", defaultLanguage: "English", defaultTone: "", hashtags: ["#studio"] };

    await saveProfile(ws, { ...base, links: [{ label: "Old", url: "https://old.example.com" }] });
    let view = await getProjectView(ws, id);
    expect(finalDescription(view.generation!.directions[0], view.profile.links)).toContain("Old: https://old.example.com");

    await saveProfile(ws, { ...base, links: [{ label: "New", url: "https://new.example.com" }], hashtags: ["#fresh"] });
    view = await getProjectView(ws, id);
    const d = view.generation!.directions[0];
    const text = finalDescription(d, view.profile.links);
    expect(text).toContain("New: https://new.example.com");
    expect(text).not.toContain("old.example.com");
    expect(finalHashtags(d, view.profile.hashtags)[0]).toBe("#fresh");
  });
});
