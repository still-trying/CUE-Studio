import { z } from "zod";
import { LIMITS } from "./limits";
import { briefSchema, projectTypeSchema, type Brief, type ProjectType } from "./schemas";

/** Every field is a string while the user types; empty optional fields are dropped on submit. */
export const FIELDS = [
  "title",
  "synopsis",
  "language",
  "creator",
  "genre",
  "mood",
  "tone",
  "audience",
] as const;
export type FieldName = (typeof FIELDS)[number];

export interface BriefDraft {
  type: ProjectType;
  title: string;
  synopsis: string;
  language: string;
  creator: string;
  genre: string;
  mood: string;
  tone: string;
  audience: string;
}

export const DEFAULT_LANGUAGE = "English";

export function emptyDraft(): BriefDraft {
  return {
    type: "music",
    title: "",
    synopsis: "",
    language: DEFAULT_LANGUAGE,
    creator: "",
    genre: "",
    mood: "",
    tone: "",
    audience: "",
  };
}

/** Fills the form from a saved brief (used when editing a project's brief). */
export function draftFromBrief(b: Brief): BriefDraft {
  return {
    type: b.type,
    title: b.title,
    synopsis: b.synopsis,
    language: b.language,
    creator: b.creator ?? "",
    genre: b.genre ?? "",
    mood: b.mood ?? "",
    tone: b.tone ?? "",
    audience: b.audience ?? "",
  };
}

export interface FieldCopy {
  label: string;
  hint?: string;
  placeholder?: string;
}

/** Labels adapt to the project type; the values do not change. */
export function copyFor(type: ProjectType): Record<FieldName, FieldCopy> {
  const music = type === "music";
  return {
    title: {
      label: music ? "Song title" : "Film title",
      placeholder: music ? "The name on the release" : "The name on the poster",
    },
    synopsis: {
      label: music ? "Theme" : "Synopsis",
      hint: music
        ? "What is the song about? A few plain sentences."
        : "What happens, and what is it about? A few plain sentences.",
    },
    language: { label: "Language", hint: "The language the titles and description are written in." },
    creator: { label: music ? "Artist" : "Director", placeholder: "Optional" },
    genre: { label: "Genre", placeholder: music ? "For example, indie pop" : "For example, drama" },
    mood: { label: "Mood", placeholder: "For example, hopeful" },
    tone: { label: "Tone of the copy", placeholder: "For example, warm and direct" },
    audience: { label: "Audience", placeholder: "Who is it for?" },
  };
}

export const MAX_BY_FIELD: Record<FieldName, number> = {
  title: LIMITS.projectTitleMax,
  synopsis: LIMITS.synopsisMax,
  language: LIMITS.languageMax,
  creator: LIMITS.optionalFieldMax,
  genre: LIMITS.optionalFieldMax,
  mood: LIMITS.optionalFieldMax,
  tone: LIMITS.optionalFieldMax,
  audience: LIMITS.optionalFieldMax,
};

export function toBrief(draft: BriefDraft): unknown {
  const out: Record<string, string> = { type: draft.type };
  for (const f of FIELDS) {
    const v = draft[f].trim();
    if (v || f === "title" || f === "synopsis" || f === "language") out[f] = v;
  }
  return out;
}

export type FieldErrors = Partial<Record<FieldName, string>>;

export type ValidationResult =
  | { ok: true; brief: Brief }
  | { ok: false; errors: FieldErrors; first: FieldName | null };

export function validateDraft(draft: BriefDraft): ValidationResult {
  const parsed = briefSchema.safeParse(toBrief(draft));
  if (parsed.success) return { ok: true, brief: parsed.data };
  const errors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as FieldName | undefined;
    if (field && FIELDS.includes(field) && !errors[field]) errors[field] = issue.message;
  }
  return { ok: false, errors, first: FIELDS.find((f) => errors[f]) ?? null };
}

// --- Draft storage (the unsent brief is kept in localStorage) ---

export const DRAFT_KEY = "cue.brief-draft.v1";

const draftSchema = z.object({
  type: projectTypeSchema.catch("music"),
  title: z.string().catch(""),
  synopsis: z.string().catch(""),
  language: z.string().catch(DEFAULT_LANGUAGE),
  creator: z.string().catch(""),
  genre: z.string().catch(""),
  mood: z.string().catch(""),
  tone: z.string().catch(""),
  audience: z.string().catch(""),
});

/** Reads a stored draft. Anything corrupt falls back to an empty draft. */
export function parseDraft(raw: string | null): BriefDraft {
  if (!raw) return emptyDraft();
  try {
    return draftSchema.parse(JSON.parse(raw));
  } catch {
    return emptyDraft();
  }
}

export function isEmptyDraft(d: BriefDraft): boolean {
  return FIELDS.every((f) => (f === "language" ? true : d[f].trim() === ""));
}
