import { z } from "zod";
import type { SavedItemDTO } from "./api-types";
import { directionKindSchema, type SavedType } from "./schemas";

const text = z.object({ text: z.string() });
const tags = z.object({ tags: z.array(z.string()) });
const direction = z.object({
  kind: directionKindSchema,
  title: z.string(),
  description: z.string(),
  hashtags: z.array(z.string()),
});

export interface SavedView {
  label: string;
  /** Main text shown on the card. */
  body: string;
  hashtags: string[];
  /** Exactly what Copy puts on the clipboard. */
  copy: string;
}

const LABEL: Record<SavedType, string> = {
  title: "Title",
  description: "Description",
  hashtags: "Hashtags",
  direction: "Direction",
};

/** Reads a saved item's stored copy. Anything unreadable returns null instead of throwing. */
export function viewSaved(item: Pick<SavedItemDTO, "type" | "content">): SavedView | null {
  switch (item.type) {
    case "title":
    case "description": {
      const r = text.safeParse(item.content);
      return r.success ? { label: LABEL[item.type], body: r.data.text, hashtags: [], copy: r.data.text } : null;
    }
    case "hashtags": {
      const r = tags.safeParse(item.content);
      return r.success ? { label: LABEL.hashtags, body: "", hashtags: r.data.tags, copy: r.data.tags.join(" ") } : null;
    }
    case "direction": {
      const r = direction.safeParse(item.content);
      if (!r.success) return null;
      const d = r.data;
      return {
        label: `${LABEL.direction} · ${d.kind[0].toUpperCase()}${d.kind.slice(1)}`,
        body: `${d.title}\n\n${d.description}`,
        hashtags: d.hashtags,
        copy: [d.title, d.description, d.hashtags.join(" ")].filter(Boolean).join("\n\n"),
      };
    }
  }
}
