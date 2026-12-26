import { LIMITS } from "./limits";
import type { Link } from "./schemas";
import { clampText, countChars } from "./text";

const SEPARATOR = "\n\n";

/**
 * Description body followed by the studio links, never over the 5000 limit.
 * The body is shortened first; links are always kept whole.
 */
export function composeDescription(d: string, links: Link[]): string {
  const body = d.trim();
  const block = links.map((l) => `${l.label}: ${l.url}`).join("\n");
  if (!block) return clampText(body, LIMITS.descriptionMax).trimEnd();

  const room = LIMITS.descriptionMax - countChars(SEPARATOR + block);
  if (room <= 0) return clampText(block, LIMITS.descriptionMax);
  const clipped = clampText(body, room).trimEnd();
  return clipped ? clipped + SEPARATOR + block : block;
}

export function normalizeTag(tag: string): string {
  const t = tag.trim().replace(/^#+/, "");
  return t ? `#${t}` : "";
}

/**
 * Studio hashtags first, then generated ones, without case-insensitive
 * duplicates, capped at 15.
 */
export function mergeHashtags(studio: string[], generated: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...studio, ...generated]) {
    const tag = normalizeTag(raw);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length === LIMITS.hashtagsFinalMax) break;
  }
  return out;
}
