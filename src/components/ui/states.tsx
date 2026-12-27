import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Skeleton rows shared by list screens. */
export function SkeletonRows({ rows = 3, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <p role="status" className="sr-only">
        {label}
      </p>
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="h-20 animate-pulse rounded-xl border border-border/60 bg-surface/80 motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="studio-panel flex flex-col items-start gap-4 rounded-xl border border-danger/60 p-5 sm:p-6"
    >
      <p className="flex items-start gap-2.5 text-sm leading-6 text-danger">
        <CircleAlert aria-hidden className="mt-1 size-4 shrink-0" />
        <span>{message}</span>
      </p>
      <Button variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="studio-panel relative flex flex-col items-start gap-3 overflow-hidden rounded-xl p-8 sm:p-10">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,var(--primary),transparent_65%)] opacity-75"
      />
      <h2 className="text-[18px] leading-[26px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
      {children}
    </div>
  );
}
