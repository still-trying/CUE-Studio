import { z } from "zod";
import { LIMITS } from "./limits";
import { countChars } from "./text";

/** Trimmed text of min..max characters, counted as Unicode characters. */
const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .refine((s) => countChars(s) >= min, {
      message: min <= 1 ? `${label} is required` : `${label} must be at least ${min} characters`,
    })
    .refine((s) => countChars(s) <= max, { message: `${label} must be at most ${max} characters` });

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

export type ProjectType = z.infer<typeof projectTypeSchema>;
export type DirectionKind = z.infer<typeof directionKindSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type Provider = z.infer<typeof providerSchema>;
export type Brief = z.infer<typeof briefSchema>;
export type Link = z.infer<typeof linkSchema>;
export type Direction = z.infer<typeof directionSchema>;
export type Directions = z.infer<typeof directionsSchema>;
