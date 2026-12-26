import { LIMITS } from "./limits";
import { descriptionSchema, hashtagSchema, titleSchema, type DirectionPatch, type Link, type Section } from "./schemas";
import { composeDescription, mergeHashtags } from "./youtube";

/** The parts of a direction the user edits on screen. */
export interface EditableDirection {
  id: string;
  kind: string;
  titles: string[];
  selectedTitle: number;
  description: string;
  hashtags: string[];
  canUndo: Record<Section, boolean>;
}

export interface DirectionErrors {
  titles: (string | undefined)[];
  description?: string;
  hashtags?: string;
}

const firstMessage = (r: { success: false; error: { issues: { message: string }[] } }) =>
  r.error.issues[0]?.message ?? "Not valid";

/** Messages for anything that cannot be saved. Empty object fields mean valid. */
export function validateDirection(d: Pick<EditableDirection, "titles" | "description" | "hashtags">): DirectionErrors {
  const errors: DirectionErrors = {
    titles: d.titles.map((t) => {
      const r = titleSchema.safeParse(t);
      return r.success ? undefined : firstMessage(r);
    }),
  };
  const desc = descriptionSchema.safeParse(d.description);
  if (!desc.success) errors.description = firstMessage(desc);
  if (d.hashtags.length > LIMITS.hashtagsPerDirectionMax) {
    errors.hashtags = `Use at most ${LIMITS.hashtagsPerDirectionMax} hashtags`;
  } else {
    const bad = d.hashtags.find((h) => !hashtagSchema.safeParse(h).success);
    if (bad) errors.hashtags = `${bad} is not a valid hashtag`;
  }
  return errors;
}

export const hasErrors = (e: DirectionErrors) =>
  e.titles.some(Boolean) || Boolean(e.description) || Boolean(e.hashtags);

/**
 * What to send after an edit: only sections that changed and are valid.
 * Invalid sections stay on screen with an error and are not saved.
 */
export function buildPatch(prev: EditableDirection, next: EditableDirection): DirectionPatch {
  const errors = validateDirection(next);
  const patch: DirectionPatch = {};
  const sameTitles = prev.titles.length === next.titles.length && prev.titles.every((t, i) => t === next.titles[i]);
  if (!sameTitles && !errors.titles.some(Boolean)) patch.titles = next.titles;
  if (prev.selectedTitle !== next.selectedTitle) patch.selectedTitle = next.selectedTitle;
  if (prev.description !== next.description && !errors.description) patch.description = next.description;
  const sameTags = prev.hashtags.length === next.hashtags.length && prev.hashtags.every((t, i) => t === next.hashtags[i]);
  if (!sameTags && !errors.hashtags) patch.hashtags = next.hashtags;
  return patch;
}

/**
 * After one section is regenerated, take only that section from the server
 * copy. Edits the user made to other sections while it ran are kept.
 */
export function mergeSection(
  local: EditableDirection,
  server: Pick<EditableDirection, "titles" | "selectedTitle" | "description" | "hashtags" | "canUndo">,
  section: Section,
): EditableDirection {
  const next = { ...local, canUndo: server.canUndo };
  if (section === "titles") return { ...next, titles: server.titles, selectedTitle: server.selectedTitle };
  if (section === "description") return { ...next, description: server.description };
  return { ...next, hashtags: server.hashtags };
}

/** Turns what the user typed into a hashtag, or null if nothing usable is left. */
export function toHashtag(input: string): string | null {
  const word = input.replace(/^#+/, "").replace(/[^\p{L}\p{M}\p{N}_]/gu, "");
  return word ? `#${word}` : null;
}

export function addHashtag(tags: string[], input: string): string[] {
  const tag = toHashtag(input);
  if (!tag || tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return tags;
  return [...tags, tag];
}

// --- What gets copied -------------------------------------------------------

export const finalDescription = (d: Pick<EditableDirection, "description">, links: Link[]) =>
  composeDescription(d.description, links);

export const finalHashtags = (d: Pick<EditableDirection, "hashtags">, studioHashtags: string[]) =>
  mergeHashtags(studioHashtags, d.hashtags);

export function selectedTitleText(d: Pick<EditableDirection, "titles" | "selectedTitle">): string {
  return d.titles[d.selectedTitle] ?? d.titles[0] ?? "";
}

/** "Copy all": selected title, final description, final hashtags. */
export function copyAllText(
  d: Pick<EditableDirection, "titles" | "selectedTitle" | "description" | "hashtags">,
  profile: { links: Link[]; hashtags: string[] },
): string {
  return [
    selectedTitleText(d),
    finalDescription(d, profile.links),
    finalHashtags(d, profile.hashtags).join(" "),
  ]
    .filter(Boolean)
    .join("\n\n");
}
