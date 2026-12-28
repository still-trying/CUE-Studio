"use client";

import { useStudioScene } from "@/components/scene/StudioScene";
import { cn } from "@/lib/utils";

/** Touch-friendly aperture toggle shown on phones/tablets only; desktop clicks the 3D aperture directly. */
export function CreateHud() {
  const { expanded, toggle, active } = useStudioScene();

  if (!active) return null;

  return (
    <div className="flex items-start xl:hidden">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={expanded}
        className="group inline-flex min-h-11 items-center gap-2.5 rounded-full border border-foreground/10 bg-background/50 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground backdrop-blur-xl transition-[border-color,color,background-color] duration-150 ease-out hover:border-primary/50 hover:text-foreground"
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full transition-[background-color,transform] duration-200 ease-out",
            expanded ? "scale-125 bg-primary" : "bg-muted-foreground/70 group-hover:bg-primary",
          )}
        />
        {expanded ? "Aperture open · Tap to shift" : "Tap to shift aperture"}
      </button>
    </div>
  );
}
