import type { BriefDraft } from "./brief-form";
import type { ProjectType } from "./schemas";

/**
 * Invented sample briefs. No real people, labels or releases, and no creator
 * name, so nothing here can pass as a real credit.
 */
export const EXAMPLE_BRIEFS: Record<ProjectType, Omit<BriefDraft, "type">> = {
  music: {
    title: "Lantern Season",
    synopsis:
      "An invented slow synth-pop song about leaving a small town and the friends who stay behind. Soft vocals, warm pads and a hopeful last chorus.",
    language: "English",
    creator: "",
    genre: "Synth-pop",
    mood: "Hopeful",
    tone: "",
    audience: "",
  },
  film: {
    title: "The Last Tram",
    synopsis:
      "An invented ten minute short about a night-tram driver who finds a forgotten umbrella and spends one evening returning it. Quiet, funny and warm.",
    language: "English",
    creator: "",
    genre: "Drama",
    mood: "Warm",
    tone: "",
    audience: "",
  },
};

export function exampleDraft(type: ProjectType): BriefDraft {
  return { type, ...EXAMPLE_BRIEFS[type] };
}
