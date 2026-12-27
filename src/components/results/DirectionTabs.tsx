"use client";

import { motion } from "framer-motion";
import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export const DIRECTIONS = [
  { kind: "emotional", name: "Emotional", blurb: "Leads with the feeling" },
  { kind: "cinematic", name: "Cinematic", blurb: "Leads with image and craft" },
  { kind: "curiosity", name: "Curiosity", blurb: "Opens with a question" },
] as const;

/** Tabs with roving focus: arrow keys, Home and End move between them. */
export function DirectionTabs({
  active,
  onChange,
  available,
}: {
  active: string;
  onChange: (kind: string) => void;
  available: string[];
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabs = DIRECTIONS.filter((d) => available.includes(d.kind));

  function onKeyDown(e: KeyboardEvent) {
    const i = tabs.findIndex((t) => t.kind === active);
    let next = i;
    if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;
    e.preventDefault();
    onChange(tabs[next].kind);
    refs.current[tabs[next].kind]?.focus();
  }

  const current = tabs.find((t) => t.kind === active);
  return (
    <div>
      <div role="tablist" aria-label="Directions" onKeyDown={onKeyDown} className="grid grid-cols-3 border-b border-border">
        {tabs.map((t) => {
          const selected = t.kind === active;
          return (
            <button
              key={t.kind}
              ref={(el) => {
                refs.current[t.kind] = el;
              }}
              role="tab"
              id={`tab-${t.kind}`}
              type="button"
              aria-selected={selected}
              aria-controls={`panel-${t.kind}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(t.kind)}
              className={cn(
                "relative flex min-h-14 flex-col items-start justify-center gap-0.5 px-2.5 text-left transition-[color,background-color] duration-150 ease-out sm:px-4",
                selected ? "text-foreground" : "text-muted-foreground hover:bg-surface/40 hover:text-foreground",
              )}
            >
              <span className="font-heading text-[15px] font-semibold sm:text-base">{t.name}</span>
              <span className="hidden text-xs sm:block">{t.blurb}</span>
              {selected ? (
                <motion.span
                  layoutId="direction-cue"
                  aria-hidden
                  className="cue-line absolute inset-x-0 -bottom-px"
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                />
              ) : null}
            </button>
          );
        })}
      </div>
      {current ? <p className="mt-2 text-xs text-muted-foreground sm:hidden">{current.blurb}</p> : null}
    </div>
  );
}
