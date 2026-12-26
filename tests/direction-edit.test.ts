import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AutosaveQueue, type SaveStatus } from "@/lib/autosave";
import {
  addHashtag,
  buildPatch,
  copyAllText,
  finalDescription,
  finalHashtags,
  hasErrors,
  mergeSection,
  toHashtag,
  validateDirection,
  type EditableDirection,
} from "@/lib/direction-edit";

const dir = (over: Partial<EditableDirection> = {}): EditableDirection => ({
  id: "d1",
  kind: "emotional",
  titles: ["One", "Two", "Three"],
  selectedTitle: 1,
  description: "Body text.",
  hashtags: ["#a", "#b", "#c", "#d", "#e"],
  canUndo: { titles: false, description: false, hashtags: false },
  ...over,
});
const profile = { links: [{ label: "Site", url: "https://example.com" }], hashtags: ["#studio", "#A"] };

describe("validateDirection / buildPatch", () => {
  it("accepts a normal direction", () => {
    expect(hasErrors(validateDirection(dir()))).toBe(false);
  });

  it("flags a 101 character title, an empty title and < in a title", () => {
    const e = validateDirection(dir({ titles: ["x".repeat(101), "", "a<b"] }));
    expect(e.titles.map(Boolean)).toEqual([true, true, true]);
  });

  it("flags a description with < and one over 3500 characters", () => {
    expect(validateDirection(dir({ description: "a <b> c" })).description).toBeTruthy();
    expect(validateDirection(dir({ description: "x".repeat(3501) })).description).toBeTruthy();
  });

  it("flags too many or malformed hashtags", () => {
    expect(validateDirection(dir({ hashtags: Array.from({ length: 13 }, (_, i) => `#t${i}`) })).hashtags).toBeTruthy();
    expect(validateDirection(dir({ hashtags: ["#ok", "bad tag"] })).hashtags).toMatch(/bad tag/);
  });

  it("sends only the sections that changed", () => {
    const prev = dir();
    expect(buildPatch(prev, { ...prev, description: "New." })).toEqual({ description: "New." });
    expect(buildPatch(prev, { ...prev, selectedTitle: 2 })).toEqual({ selectedTitle: 2 });
    expect(buildPatch(prev, prev)).toEqual({});
  });

  it("does not send a section that is invalid, but still sends the valid ones", () => {
    const prev = dir();
    const next = { ...prev, titles: ["x".repeat(101), "Two", "Three"], description: "Fine." };
    expect(buildPatch(prev, next)).toEqual({ description: "Fine." });
  });
});

describe("mergeSection", () => {
  const server = { titles: ["S1", "S2", "S3"], selectedTitle: 0, description: "Server desc", hashtags: ["#s"], canUndo: { titles: true, description: false, hashtags: false } };

  it("takes only the regenerated section and keeps local edits elsewhere", () => {
    const local = dir({ description: "My unsaved words", hashtags: ["#mine"] });
    const merged = mergeSection(local, server, "titles");
    expect(merged.titles).toEqual(["S1", "S2", "S3"]);
    expect(merged.selectedTitle).toBe(0);
    expect(merged.description).toBe("My unsaved words");
    expect(merged.hashtags).toEqual(["#mine"]);
    expect(merged.canUndo.titles).toBe(true);
  });

  it("does the same for description and hashtags", () => {
    const local = dir({ titles: ["L1", "L2", "L3"] });
    expect(mergeSection(local, server, "description")).toMatchObject({ description: "Server desc", titles: ["L1", "L2", "L3"] });
    expect(mergeSection(local, server, "hashtags")).toMatchObject({ hashtags: ["#s"], description: "Body text." });
  });
});

describe("hashtag input", () => {
  it.each([
    ["film", "#film"],
    ["#Film", "#Film"],
    ["##x", "#x"],
    ["my tag!", "#mytag"],
    ["संगीत", "#संगीत"],
    ["  ", null],
    ["#", null],
    ["!!!", null],
  ])("turns %j into %j", (input, out) => {
    expect(toHashtag(input)).toBe(out);
  });

  it("ignores duplicates regardless of case", () => {
    expect(addHashtag(["#Film"], "film")).toEqual(["#Film"]);
    expect(addHashtag(["#Film"], "Music")).toEqual(["#Film", "#Music"]);
  });
});

describe("copy text", () => {
  it("copy all is the selected title, the final description with links, and merged hashtags", () => {
    expect(copyAllText(dir(), profile)).toBe(
      "Two\n\nBody text.\n\nSite: https://example.com\n\n#studio #A #b #c #d #e",
    );
  });

  it("puts studio hashtags first without case duplicates", () => {
    expect(finalHashtags(dir({ hashtags: ["#a", "#b"] }), profile.hashtags)).toEqual(["#studio", "#A", "#b"]);
  });

  it("appends links to the description", () => {
    expect(finalDescription(dir(), profile.links)).toBe("Body text.\n\nSite: https://example.com");
  });

  it("falls back to the first title if the selected index is out of range", () => {
    expect(copyAllText(dir({ selectedTitle: 9 }), { links: [], hashtags: [] }).startsWith("One")).toBe(true);
  });
});

describe("AutosaveQueue", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup(save: (id: string, p: object) => Promise<void> = async () => {}, offline = false) {
    const statuses: SaveStatus[] = [];
    const saveFn = vi.fn(save);
    const q = new AutosaveQueue(saveFn, (s) => statuses.push(s), () => offline, 700);
    return { q, statuses, saveFn };
  }

  it("waits for a pause, then saves once with the combined edits", async () => {
    const { q, saveFn, statuses } = setup();
    q.schedule("d1", { description: "a" });
    q.schedule("d1", { description: "ab" });
    q.schedule("d1", { hashtags: ["#x"] });
    await vi.advanceTimersByTimeAsync(699);
    expect(saveFn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2);
    expect(saveFn).toHaveBeenCalledOnce();
    expect(saveFn).toHaveBeenCalledWith("d1", { description: "ab", hashtags: ["#x"] });
    expect(statuses).toEqual(["pending", "saving", "saved"]);
  });

  it("never reports saved after a failure, keeps the edit, and retry resends it", async () => {
    let fail = true;
    const { q, saveFn, statuses } = setup(async () => {
      if (fail) throw new Error("500");
    });
    q.schedule("d1", { description: "keep me" });
    await vi.advanceTimersByTimeAsync(800);
    expect(statuses.at(-1)).toBe("error");
    expect(statuses).not.toContain("saved");
    expect(q.hasPending).toBe(true);

    fail = false;
    await q.flush();
    expect(saveFn).toHaveBeenLastCalledWith("d1", { description: "keep me" });
    expect(statuses.at(-1)).toBe("saved");
    expect(q.hasPending).toBe(false);
  });

  it("reports offline separately", async () => {
    const { q, statuses } = setup(async () => {
      throw new Error("net");
    }, true);
    q.schedule("d1", { description: "x" });
    await vi.advanceTimersByTimeAsync(800);
    expect(statuses.at(-1)).toBe("offline");
  });

  it("keeps a newer edit made while a save was failing", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const calls: object[] = [];
    const { q } = setup(async (_id, p) => {
      calls.push(p);
      if (calls.length === 1) {
        await gate;
        throw new Error("500");
      }
    });
    q.schedule("d1", { description: "old" });
    await vi.advanceTimersByTimeAsync(800); // first save starts and hangs
    q.schedule("d1", { description: "newer" }); // typed during the save
    release();
    await vi.advanceTimersByTimeAsync(0);
    await q.flush();
    expect(calls.at(-1)).toEqual({ description: "newer" });
  });

  it("does not start a second save until the first has finished, so edits arrive in order", async () => {
    const events: string[] = [];
    const { q } = setup(async (_id, p) => {
      const name = (p as { description: string }).description;
      events.push(`start ${name}`);
      await new Promise((r) => setTimeout(r, 50));
      events.push(`end ${name}`);
    });
    q.schedule("d1", { description: "first" });
    const a = q.flush();
    await vi.advanceTimersByTimeAsync(0); // the first save is now in flight
    q.schedule("d1", { description: "second" });
    const b = q.flush();
    await vi.advanceTimersByTimeAsync(200);
    await Promise.all([a, b]);
    expect(events).toEqual(["start first", "end first", "start second", "end second"]);
  });

  it("merges edits requested before a save starts into one request", async () => {
    const { q, saveFn } = setup();
    q.schedule("d1", { description: "first" });
    const a = q.flush();
    q.schedule("d1", { description: "second" });
    await Promise.all([a, q.flush()]);
    expect(saveFn).toHaveBeenCalledOnce();
    expect(saveFn).toHaveBeenCalledWith("d1", { description: "second" });
  });

  it("discards queued edits to a regenerated section", async () => {
    const { q, saveFn, statuses } = setup();
    q.schedule("d1", { titles: ["a", "b", "c"], description: "keep" });
    q.discard("d1", ["titles", "selectedTitle"]);
    await vi.advanceTimersByTimeAsync(800);
    expect(saveFn).toHaveBeenCalledWith("d1", { description: "keep" });

    q.schedule("d2", { hashtags: ["#x"] });
    q.discard("d2", ["hashtags"]);
    expect(statuses.at(-1)).toBe("idle");
  });
});
