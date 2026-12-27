import { CircleAlert } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** Shows "n / max" under the control. */
  count?: { value: number; max: number };
  required?: boolean;
  children: ReactNode;
}

/** Label above, hint below, error with an icon, optional monospace counter. */
export function Field({ id, label, hint, error, count, required, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {required ? <span className="font-normal text-muted-foreground"> (required)</span> : null}
      </label>
      {children}
      <div className="flex items-start justify-between gap-3 text-xs">
        <div className="flex flex-col gap-1">
          {hint ? (
            <p id={`${id}-hint`} className="text-muted-foreground">
              {hint}
            </p>
          ) : null}
          {error ? (
            <p id={`${id}-error`} role="alert" className="flex items-center gap-1.5 text-danger">
              <CircleAlert aria-hidden className="size-4 shrink-0" />
              {error}
            </p>
          ) : null}
        </div>
        {count ? (
          <p
            className={cn(
              "shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground",
              count.value > count.max && "text-danger",
            )}
          >
            {count.value} / {count.max}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Wires aria attributes so screen readers hear the hint and the error. */
export function describedBy(id: string, hasHint: boolean, hasError: boolean) {
  const ids = [hasHint ? `${id}-hint` : "", hasError ? `${id}-error` : ""].filter(Boolean).join(" ");
  return { "aria-describedby": ids || undefined, "aria-invalid": hasError || undefined };
}

const control =
  "studio-input w-full rounded-md px-3 text-base text-foreground placeholder:text-muted-foreground/75 transition-[background-color,border-color] duration-150 ease-out aria-invalid:border-danger";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(control, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-32 resize-y py-2.5 leading-6", className)} {...props} />;
}
