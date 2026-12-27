import { Check, Clapperboard, Music, type LucideIcon } from "lucide-react";
import type { ProjectType } from "@/lib/schemas";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ProjectType; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "music", label: "Music", hint: "A song", icon: Music },
  { value: "film", label: "Film", hint: "A short film", icon: Clapperboard },
];

/** Two large segmented options. Native radios, so arrow keys work for free. */
export function TypeSwitch({
  value,
  onChange,
}: {
  value: ProjectType;
  onChange: (type: ProjectType) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">What are you releasing?</legend>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {OPTIONS.map(({ value: v, label, hint, icon: Icon }) => {
          const selected = value === v;
          return (
            <label
              key={v}
              className="relative flex min-h-16 cursor-pointer items-center gap-2 sm:gap-3 rounded-lg border border-foreground/[0.08] bg-bg-deep/75 px-3 sm:px-4 py-3 shadow-[inset_0_2px_6px_color-mix(in_srgb,var(--bg-deep)_70%,transparent)] transition-[background-color,border-color] duration-150 ease-out hover:border-border-strong hover:bg-surface/60 has-[:checked]:border-primary/80 has-[:checked]:bg-surface-2/75 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary"
            >
              <input
                type="radio"
                name="project-type"
                value={v}
                checked={selected}
                onChange={() => onChange(v)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-md transition-colors duration-150 ease-out sm:size-9",
                  selected ? "bg-primary/15 text-primary" : "bg-surface-2 text-muted-foreground",
                )}
              >
                <Icon className="size-4 sm:size-5" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium sm:text-base">{label}</span>
                <span className="truncate text-xs text-muted-foreground">{hint}</span>
              </span>
              {selected ? (
                <Check aria-hidden className="absolute right-2 top-2 size-3.5 shrink-0 text-primary sm:static sm:ml-auto sm:size-4" />
              ) : null}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
