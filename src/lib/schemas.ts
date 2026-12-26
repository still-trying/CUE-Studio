import { z } from "zod";
import { LIMITS } from "./limits";
import { countChars } from "./text";
import { normalizeTag } from "./youtube";

/** Trimmed text of min..max characters, counted as Unicode characters. */
const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .refine((s) => countChars(s) >= min, {
      message: min <= 1 ? `${label} is required` : `${label} must be at least ${min} characters`,
    })
    .refine((s) => countChars(s) <= max, { message: `${label} must be at most ${max} characters` });

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuidSchema = z.string().regex(UUID_RE, { message: "Invalid id" });

export const projectTypeSchema = z.enum(["music", "film"]);
export const directionKindSchema = z.enum(["emotional", "cinematic", "curiosity"]);
export const sectionSchema = z.enum(["titles", "description", "hashtags"]);
export const providerSchema = z.enum(["gemini", "groq"]);

const optionalField = (label: string) => text(0, LIMITS.optionalFieldMax, label).optional();

export const briefSchema = z.object({
  type: projectTypeSchema,
  title: text(LIMITS.projectTitleMin, LIMITS.projectTitleMax, "Title"),
  synopsis: text(LIMITS.synopsisMin, LIMITS.synopsisMax, "Synopsis"),
  language: text(1, LIMITS.languageMax, "Language"),
  creator: optionalField("Creator"),
  genre: optionalField("Genre"),
  mood: optionalField("Mood"),
  tone: optionalField("Tone"),
  audience: optionalField("Audience"),
});

export const titleSchema = text(1, LIMITS.youtubeTitleMax, "Title").refine(
  (s) => !/[<>]/.test(s),
  { message: "Title cannot contain < or >" },
);

export const descriptionSchema = text(1, LIMITS.descriptionBodyMax, "Description").refine(
  (s) => !/[<>]/.test(s),
  { message: "Description cannot contain < or >" },
);

export const hashtagSchema = z
  .string()
  .trim()
  .regex(/^#[\p{L}\p{M}\p{N}_]+$/u, { message: "Hashtag must start with # and have no spaces" })
  .refine((s) => countChars(s) <= LIMITS.hashtagMax, { message: "Hashtag is too long" });

export const linkSchema = z.object({
  label: text(1, LIMITS.linkLabelMax, "Link label"),
  url: z
    .string()
    .trim()
    .refine((s) => countChars(s) <= LIMITS.linkUrlMax, { message: "Link is too long" })
    .refine((s) => s.startsWith("https://"), { message: "Link must start with https://" })
    .refine(
      (s) => {
        try {
          new URL(s);
          return !/[<>\s]/.test(s);
        } catch {
          return false;
        }
      },
      { message: "Link is not a valid URL" },
    ),
});

/** One direction as the AI must return it. */
export const directionSchema = z.object({
  kind: directionKindSchema,
  titles: z.array(titleSchema).length(LIMITS.titlesPerDirection),
  description: descriptionSchema,
  hashtags: z
    .array(hashtagSchema)
    .min(LIMITS.hashtagsPerDirectionMin)
    .max(LIMITS.hashtagsPerDirectionMax),
});

/** The full AI response: exactly one direction of each kind. */
export const directionsSchema = z.object({
  directions: z
    .array(directionSchema)
    .length(3)
    .refine((ds) => new Set(ds.map((d) => d.kind)).size === 3, {
      message: "Each direction kind must appear once",
    }),
});

export const projectStatusSchema = z.enum(["draft", "ready"]);
export const savedTypeSchema = z.enum(["title", "description", "hashtags", "direction"]);

// --- Request bodies -------------------------------------------------------

export const projectUpdateSchema = z
  .object({ brief: briefSchema.optional(), status: projectStatusSchema.optional() })
  .refine((v) => v.brief !== undefined || v.status !== undefined, { message: "Nothing to update" });

/** Edits to one direction. Hashtags may drop below 5 while the user edits. */
export const directionPatchSchema = z
  .object({
    titles: z.array(titleSchema).length(LIMITS.titlesPerDirection).optional(),
    selectedTitle: z.number().int().min(0).max(LIMITS.titlesPerDirection - 1).optional(),
    description: descriptionSchema.optional(),
    hashtags: z.array(hashtagSchema).max(LIMITS.hashtagsFinalMax).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "Nothing to update" });

export const sectionBodySchema = z.object({ section: sectionSchema });

/** What the AI returns when one section is regenerated. */
export const sectionOutputSchemas = {
  titles: z.object({ titles: z.array(titleSchema).length(LIMITS.titlesPerDirection) }),
  description: z.object({ description: descriptionSchema }),
  hashtags: z.object({
    hashtags: z.array(hashtagSchema).min(LIMITS.hashtagsPerDirectionMin).max(LIMITS.hashtagsPerDirectionMax),
  }),
} as const;

const savedProject = { projectId: uuidSchema.optional() };
const savedText = (max: number) => z.object({ text: text(1, max, "Text") });

export const savedCreateSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("title"), ...savedProject, content: z.object({ text: titleSchema }) }),
  z.object({ type: z.literal("description"), ...savedProject, content: savedText(LIMITS.descriptionMax) }),
  z.object({
    type: z.literal("hashtags"),
    ...savedProject,
    content: z.object({ tags: z.array(hashtagSchema).min(1).max(LIMITS.savedHashtagsMax) }),
  }),
  z.object({
    type: z.literal("direction"),
    ...savedProject,
    content: z.object({
      kind: directionKindSchema,
      title: titleSchema,
      description: text(1, LIMITS.descriptionMax, "Description"),
      hashtags: z.array(hashtagSchema).max(LIMITS.savedHashtagsMax),
    }),
  }),
]);

export const profileSchema = z.object({
  studioName: text(0, LIMITS.profileNameMax, "Studio name"),
  defaultLanguage: text(1, LIMITS.languageMax, "Default language"),
  defaultTone: text(0, LIMITS.profileToneMax, "Default tone"),
  links: z.array(linkSchema).max(LIMITS.profileLinksMax),
  hashtags: z
    .array(z.string().transform(normalizeTag).pipe(hashtagSchema))
    .max(LIMITS.profileHashtagsMax),
});

export const listQuerySchema = z.object({
  q: text(0, LIMITS.searchMax, "Search").optional(),
  type: projectTypeSchema.optional(),
  status: projectStatusSchema.optional(),
});
export const savedListQuerySchema = z.object({ type: savedTypeSchema.optional() });

export type ProjectType = z.infer<typeof projectTypeSchema>;
export type DirectionKind = z.infer<typeof directionKindSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type Provider = z.infer<typeof providerSchema>;
export type Brief = z.infer<typeof briefSchema>;
export type Link = z.infer<typeof linkSchema>;
export type Direction = z.infer<typeof directionSchema>;
export type Directions = z.infer<typeof directionsSchema>;
export type SectionOutput = { titles: string[] } | { description: string } | { hashtags: string[] };
export type ProjectUpdate = z.infer<typeof projectUpdateSchema>;
export type DirectionPatch = z.infer<typeof directionPatchSchema>;
export type SavedCreate = z.infer<typeof savedCreateSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type ProjectStatus = z.infer<typeof projectStatusSchema>;
export type SavedType = z.infer<typeof savedTypeSchema>;
