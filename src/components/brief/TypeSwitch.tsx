import { Check, Clapperboard, Music, type LucideIcon } from "lucide-react";
import type { ProjectType } from "@/lib/schemas";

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
        {OPTIONS.map(({ value: v, label, hint, icon: Icon }) => (
          <label
            key={v}
            className="relative flex min-h-16 cursor-pointer items-center gap-3 rounded-md border border-border-strong px-3 sm:px-4 py-3 transition-colors duration-150 ease-out hover:bg-surface-2 has-[:checked]:border-primary has-[:checked]:bg-surface-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary"
          >
            <input
              type="radio"
              name="project-type"
              value={v}
              checked={value === v}
              onChange={() => onChange(v)}
              className="sr-only"
            />
            <Icon aria-hidden className="size-6 shrink-0" />
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{label}</span>
              <span className="truncate text-xs text-muted-foreground">{hint}</span>
            </span>
            {value === v ? <Check aria-hidden className="ml-auto size-4 shrink-0 text-primary" /> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
