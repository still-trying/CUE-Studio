const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Length in Unicode characters (code points), so an emoji counts as one. */
export function countChars(text: string): number {
  return Array.from(text).length;
}

/**
 * Cuts text to at most `max` characters without splitting a grapheme
 * (emoji sequences, Hindi conjuncts and combining marks stay whole).
 */
export function clampText(text: string, max: number): string {
  if (countChars(text) <= max) return text;
  let out = "";
  let used = 0;
  for (const { segment } of segmenter.segment(text)) {
    const size = countChars(segment);
    if (used + size > max) break;
    out += segment;
    used += size;
  }
  return out;
}
