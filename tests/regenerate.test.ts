import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/client";
import { createProject, getProjectView, patchDirection, undoSection } from "@/lib/db/queries";
import { sectionRevisions } from "@/lib/db/schema";
import { generateForProject, regenerateSection } from "@/lib/generation";
import { brief, directions, failsWith, provider, returns } from "./helpers/ai";
import { newWorkspace, useTestDb } from "./helpers/db";

let close: () => Promise<void>;
beforeAll(async () => {
  close = (await useTestDb()).close;
});
afterAll(async () => close());
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

async function setup() {
  const ws = await newWorkspace();
  const id = await createProject(ws, brief);
  await generateForProject(ws, id, [returns(directions("A")).p]);
  const dir = (await getProjectView(ws, id)).generation!.directions[0];
  return { ws, id, dir };
}
const current = async (ws: string, id: string) => (await getProjectView(ws, id)).generation!.directions[0];

describe("regenerate one section", () => {
  it("regenerating titles leaves description and hashtags identical", async () => {
    const { ws, id, dir } = await setup();
    await regenerateSection(ws, dir.id, "titles", [returns({ titles: ["N1", "N2", "N3"] }).p]);
    const after = await current(ws, id);
    expect(after.titles).toEqual(["N1", "N2", "N3"]);
    expect(after.description).toBe(dir.description);
    expect(after.hashtags).toEqual(dir.hashtags);
  });

  it("regenerating description or hashtags leaves the other sections identical", async () => {
    const { ws, id, dir } = await setup();
    await regenerateSection(ws, dir.id, "description", [returns({ description: "New text." }).p]);
    let after = await current(ws, id);
    expect(after).toMatchObject({ description: "New text.", titles: dir.titles, hashtags: dir.hashtags });

    await regenerateSection(ws, dir.id, "hashtags", [returns({ hashtags: ["#a", "#b", "#c", "#d", "#e"] }).p]);
    after = await current(ws, id);
    expect(after).toMatchObject({ hashtags: ["#a", "#b", "#c", "#d", "#e"], description: "New text.", titles: dir.titles });
  });

  it("does not touch the other directions", async () => {
    const { ws, id, dir } = await setup();
    const before = (await getProjectView(ws, id)).generation!.directions;
    await regenerateSection(ws, dir.id, "titles", [returns({ titles: ["N1", "N2", "N3"] }).p]);
    const after = (await getProjectView(ws, id)).generation!.directions;
    expect(after[1]).toEqual(before[1]);
    expect(after[2]).toEqual(before[2]);
  });

  it("keeps edits made to other sections while a regeneration is running", async () => {
    const { ws, id, dir } = await setup();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const slow = provider("gemini", async () => {
      await gate;
      return { titles: ["S1", "S2", "S3"] };
    });
    const running = regenerateSection(ws, dir.id, "titles", [slow.p]);

    // The user edits the description and hashtags while the AI is thinking.
    await patchDirection(ws, dir.id, { description: "My own words." });
    await patchDirection(ws, dir.id, { hashtags: ["#mine"] });
    release();
    await running;

    const after = await current(ws, id);
    expect(after.titles).toEqual(["S1", "S2", "S3"]);
    expect(after.description).toBe("My own words.");
    expect(after.hashtags).toEqual(["#mine"]);
  });

  it("changes nothing and records no revision when the AI fails", async () => {
    const { ws, id, dir } = await setup();
    await expect(regenerateSection(ws, dir.id, "titles", [failsWith("unavailable").p])).rejects.toMatchObject({
      code: "AI_UNAVAILABLE",
    });
    expect(await current(ws, id)).toEqual(dir);
    expect(await getDb().select().from(sectionRevisions).where(eq(sectionRevisions.directionId, dir.id))).toHaveLength(0);
  });

  it("rejects output that fails validation (title too long) and falls back", async () => {
    const { ws, id, dir } = await setup();
    const bad = returns({ titles: ["x".repeat(101), "b", "c"] });
    const good = provider("groq", async () => ({ titles: ["G1", "G2", "G3"] }));
    await regenerateSection(ws, dir.id, "titles", [bad.p, good.p]);
    expect((await current(ws, id)).titles).toEqual(["G1", "G2", "G3"]);
  });

  it("returns NOT_FOUND for another workspace and never calls the AI", async () => {
    const { dir } = await setup();
    const other = await newWorkspace();
    const ai = returns({ titles: ["N1", "N2", "N3"] });
    await expect(regenerateSection(other, dir.id, "titles", [ai.p])).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(ai.generateJson).not.toHaveBeenCalled();
  });
});

describe("undo", () => {
  it("undo restores the previous titles and the selected title", async () => {
    const { ws, id, dir } = await setup();
    await patchDirection(ws, dir.id, { selectedTitle: 2 });
    await regenerateSection(ws, dir.id, "titles", [returns({ titles: ["N1", "N2", "N3"] }).p]);
    let now = await current(ws, id);
    expect(now).toMatchObject({ titles: ["N1", "N2", "N3"], selectedTitle: 0 });
    expect(now.canUndo.titles).toBe(true);

    now = await undoSection(ws, dir.id, "titles");
    expect(now.titles).toEqual(dir.titles);
    expect(now.selectedTitle).toBe(2);
    expect(now.canUndo.titles).toBe(false);
  });

  it("restores the user's own edit, not the original AI text", async () => {
    const { ws, id, dir } = await setup();
    await patchDirection(ws, dir.id, { description: "Edited by me." });
    await regenerateSection(ws, dir.id, "description", [returns({ description: "AI v2." }).p]);
    await undoSection(ws, dir.id, "description");
    expect((await current(ws, id)).description).toBe("Edited by me.");
  });

  it("steps back through several regenerations, newest first", async () => {
    const { ws, id, dir } = await setup();
    await regenerateSection(ws, dir.id, "description", [returns({ description: "v2" }).p]);
    await regenerateSection(ws, dir.id, "description", [returns({ description: "v3" }).p]);
    await undoSection(ws, dir.id, "description");
    expect((await current(ws, id)).description).toBe("v2");
    await undoSection(ws, dir.id, "description");
    expect((await current(ws, id)).description).toBe(dir.description);
    await expect(undoSection(ws, dir.id, "description")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("only undoes the section asked for", async () => {
    const { ws, id, dir } = await setup();
    await regenerateSection(ws, dir.id, "titles", [returns({ titles: ["N1", "N2", "N3"] }).p]);
    await regenerateSection(ws, dir.id, "hashtags", [returns({ hashtags: ["#a", "#b", "#c", "#d", "#e"] }).p]);
    await undoSection(ws, dir.id, "hashtags");
    const after = await current(ws, id);
    expect(after.hashtags).toEqual(dir.hashtags);
    expect(after.titles).toEqual(["N1", "N2", "N3"]);
  });

  it("returns NOT_FOUND for another workspace", async () => {
    const { ws, dir } = await setup();
    await regenerateSection(ws, dir.id, "titles", [returns({ titles: ["N1", "N2", "N3"] }).p]);
    await expect(undoSection(await newWorkspace(), dir.id, "titles")).rejects.toMatchObject({ code: "NOT_FOUND" });
    // The owner can still undo.
    await expect(undoSection(ws, dir.id, "titles")).resolves.toBeDefined();
  });
});
