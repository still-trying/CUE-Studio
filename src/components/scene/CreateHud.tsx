"use client";

import { useStudioScene } from "@/components/scene/StudioScene";
import { cn } from "@/lib/utils";

const SPECS = ["3 directions", "Live preview", "Gemini → Groq"] as const;

/** Floating open-space HUD telemetry for the full-bleed 3D sculpture on `/`. */
export function CreateHud() {
  const { expanded, toggle, active } = useStudioScene();

  return (
    <div className="flex flex-col items-start gap-4 xl:items-end xl:text-right">
      {active ? (
        <button
          type="button"
          onClick={toggle}
          aria-pressed={expanded}
          className="group inline-flex min-h-11 items-center gap-2.5 rounded-full border border-foreground/10 bg-background/45 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground backdrop-blur-xl transition-[border-color,color,background-color] duration-150 ease-out hover:border-primary/50 hover:text-foreground"
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 rounded-full transition-[background-color,transform] duration-200 ease-out",
              expanded ? "scale-125 bg-primary" : "bg-muted-foreground/70 group-hover:bg-primary",
            )}
          />
          {expanded ? "Aperture open · Tighten focus" : "Shift aperture · Move to tilt"}
        </button>
      ) : null}

      <ul
        aria-label="Studio capabilities"
        className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-full border border-foreground/[0.06] bg-background/45 px-4 py-1.5 font-mono text-[11px] tracking-[0.06em] text-muted-foreground backdrop-blur-md xl:justify-end"
      >
        {SPECS.map((spec, i) => (
          <li key={spec} className="flex items-center gap-2">
            {i > 0 ? <span aria-hidden className="text-border-strong">·</span> : null}
            <span>{spec}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
