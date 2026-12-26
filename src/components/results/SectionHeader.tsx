"use client";

import { LoaderCircle, RefreshCw, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Title row for one section: name, then Regenerate, Undo and any extra actions. */
export function SectionHeader({
  id,
  title,
  note,
  busy,
  canUndo,
  onRegenerate,
  onUndo,
  actions,
}: {
  id: string;
  title: string;
  note?: ReactNode;
  busy: "regenerating" | "undoing" | undefined;
  canUndo: boolean;
  onRegenerate: () => void;
  onUndo: () => void;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-col">
        <h2 id={id} className="text-[22px] leading-[30px] font-semibold">
          {title}
        </h2>
        {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {actions}
        <Button type="button" variant="ghost" size="sm" onClick={onUndo} disabled={!canUndo || Boolean(busy)} aria-label={`Undo regenerate ${title.toLowerCase()}`}>
          {busy === "undoing" ? <LoaderCircle aria-hidden className="animate-spin" /> : <Undo2 aria-hidden />}
          Undo
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={onRegenerate} disabled={Boolean(busy)} aria-label={`Regenerate ${title.toLowerCase()}`}>
          {busy === "regenerating" ? <LoaderCircle aria-hidden className="animate-spin" /> : <RefreshCw aria-hidden />}
          {busy === "regenerating" ? "Writing…" : "Regenerate"}
        </Button>
      </div>
    </div>
  );
}
