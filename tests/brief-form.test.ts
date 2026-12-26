import { describe, expect, it } from "vitest";
import {
  copyFor,
  DRAFT_KEY,
  emptyDraft,
  isEmptyDraft,
  parseDraft,
  toBrief,
  validateDraft,
} from "@/lib/brief-form";
import { EXAMPLE_BRIEFS, exampleDraft } from "@/lib/example-briefs";
import { briefSchema } from "@/lib/schemas";

describe("validateDraft", () => {
  it("rejects an empty draft with an error on title and synopsis, title first", () => {
    const r = validateDraft(emptyDraft());
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.title).toBeTruthy();
      expect(r.errors.synopsis).toBeTruthy();
      expect(r.first).toBe("title");
    }
  });

  it("points at the synopsis when only it is invalid", () => {
    const r = validateDraft({ ...emptyDraft(), title: "A", synopsis: "too short" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.first).toBe("synopsis");
      expect(r.errors.synopsis).toMatch(/at least 20/);
    }
  });

  it("requires a language", () => {
    const r = validateDraft({ ...exampleDraft("music"), language: "  " });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.first).toBe("language");
  });

  it("drops empty optional fields and trims text", () => {
    const r = validateDraft({ ...exampleDraft("film"), title: "  Spaced  ", mood: "  " });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.brief.title).toBe("Spaced");
      expect("mood" in r.brief).toBe(false);
    }
  });
});

describe("type switch", () => {
  it("changes labels but not the typed values", () => {
    const draft = { ...emptyDraft(), title: "My work", synopsis: "x".repeat(30), genre: "Folk" };
    const music = copyFor("music");
    const film = copyFor("film");
    expect(music.title.label).not.toBe(film.title.label);
    expect(music.creator.label).toBe("Artist");
    expect(film.creator.label).toBe("Director");
    // Switching is just changing `type`: every typed value is kept.
    const switched = { ...draft, type: "film" as const };
    expect(switched.title).toBe("My work");
    expect(switched.genre).toBe("Folk");
    expect(validateDraft(switched).ok).toBe(true);
  });
});

describe("example briefs", () => {
  it.each(["music", "film"] as const)("the %s example passes validation", (type) => {
    expect(briefSchema.safeParse(toBrief(exampleDraft(type))).success).toBe(true);
  });

  it("are labelled as invented and credit no real person", () => {
    for (const ex of Object.values(EXAMPLE_BRIEFS)) {
      expect(ex.synopsis.toLowerCase()).toContain("invented");
      expect(ex.creator).toBe("");
    }
  });
});

describe("draft storage", () => {
  it("round-trips a draft", () => {
    const d = exampleDraft("film");
    expect(parseDraft(JSON.stringify(d))).toEqual(d);
  });

  it.each([null, "", "{not json", "[]", "42", "null"])("falls back to empty for %j", (raw) => {
    expect(parseDraft(raw)).toEqual(emptyDraft());
  });

  it("repairs single bad fields instead of dropping the whole draft", () => {
    const d = parseDraft(JSON.stringify({ type: "podcast", title: "Kept", synopsis: 5 }));
    expect(d.title).toBe("Kept");
    expect(d.type).toBe("music");
    expect(d.synopsis).toBe("");
  });

  it("treats a language-only draft as empty", () => {
    expect(isEmptyDraft(emptyDraft())).toBe(true);
    expect(isEmptyDraft({ ...emptyDraft(), title: "x" })).toBe(false);
  });

  it("uses a versioned key", () => {
    expect(DRAFT_KEY).toMatch(/v1$/);
  });
});
