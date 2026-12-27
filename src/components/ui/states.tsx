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
          className="h-24 animate-pulse rounded-xl border border-foreground/[0.06] bg-bg-secondary/50 backdrop-blur-md motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="studio-panel flex flex-col items-start gap-4 rounded-xl border-danger/60 p-5 sm:p-6"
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

/** Centered editorial empty state floating directly over the 3D studio backdrop. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <span
        aria-hidden
        className="h-px w-14 bg-gradient-to-r from-transparent via-primary/70 to-transparent"
      />
      <h2 className="font-display text-3xl font-normal tracking-[-0.015em] text-foreground sm:text-4xl">
        {title}
      </h2>
      <div className="flex max-w-md flex-col items-center gap-4 text-sm text-muted-foreground">
        {children}
      </div>
    </div>
  );
}
