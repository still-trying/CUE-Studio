"use client";

import { motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { TiltCard } from "@/components/motion/MotionPrimitives";
import { CopyButton } from "@/components/results/ActionButtons";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { ensureSession, listSaved, messageFor, removeSaved } from "@/lib/api-client";
import type { SavedItemDTO } from "@/lib/api-types";
import { viewSaved } from "@/lib/saved-view";
import type { SavedType } from "@/lib/schemas";
import { useRequest } from "@/lib/use-request";
import { cn } from "@/lib/utils";

const FILTERS: { value: SavedType | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "title", label: "Titles" },
  { value: "description", label: "Descriptions" },
  { value: "hashtags", label: "Hashtags" },
  { value: "direction", label: "Directions" },
];

export function SavedList() {
  const [type, setType] = useState<SavedType | "">("");
  const [removing, setRemoving] = useState<string | null>(null);
  const toast = useToast();
  const { data, error, loading, reload, mutate } = useRequest(async () => {
    await ensureSession();
    return listSaved(type || undefined);
  }, type);

  async function remove(item: SavedItemDTO) {
    setRemoving(item.id);
    try {
      await removeSaved(item.id);
      mutate((list) => list.filter((x) => x.id !== item.id));
      toast("Removed from Saved.");
    } catch (err) {
      toast(`Not removed. ${messageFor(err)}`);
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <div role="group" aria-label="Filter by type" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = type === f.value;
          return (
            <button
              key={f.value}
              type="button"
              aria-pressed={active}
              onClick={() => setType(f.value)}
              className={cn(
                "relative isolate inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border px-3.5 font-mono text-xs uppercase tracking-[0.08em] whitespace-nowrap transition-[border-color,color,transform] duration-150 ease-out active:scale-[0.985] select-none sm:min-h-9",
                active
                  ? "border-primary/60 text-primary-foreground"
                  : "border-foreground/[0.08] bg-bg-secondary/55 text-muted-foreground backdrop-blur-md hover:border-border-strong hover:text-foreground",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="saved-filter-active"
                  aria-hidden
                  className="studio-cta absolute inset-0 -z-0 rounded-[5px] bg-primary"
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                />
              ) : null}
              <span className="relative z-10">{f.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? <SkeletonRows label="Loading saved items" /> : null}
      {!loading && (error || !data) ? (
        <ErrorState message={messageFor(error)} onRetry={reload} />
      ) : null}

      {data && data.length === 0 ? (
        <EmptyState title={type ? "Nothing saved of this type" : "Nothing saved yet"}>
          <p>Save a title, description, hashtag set, or full direction from a result.</p>
          <Link
            href="/"
            className="studio-cta inline-flex h-11 items-center rounded-md bg-primary px-5 font-medium text-primary-foreground transition-[background-color,transform,box-shadow] duration-150 ease-out hover:bg-accent-glow active:scale-[0.985]"
          >
            Create a release kit
          </Link>
        </EmptyState>
      ) : null}

      {data && data.length > 0 ? (
        <ul
          className="columns-1 gap-4 space-y-4 md:columns-2 lg:columns-3"
          aria-label="Saved items"
        >
          {data.map((item) => {
            const v = viewSaved(item);
            return (
              <li key={item.id} className="break-inside-avoid">
                <TiltCard maxTilt={3.5} className="rounded-xl">
                  <div className="studio-panel flex flex-col gap-3 rounded-xl p-5 transition-[border-color] duration-150 ease-out">
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                      {v?.label ?? "Item"}
                    </p>
                    {v ? (
                      <>
                        {v.body ? (
                          <p
                            className={cn(
                              "whitespace-pre-wrap break-words text-foreground",
                              item.type === "title"
                                ? "font-display text-2xl leading-snug tracking-[-0.01em]"
                                : "line-clamp-8 text-sm leading-6",
                            )}
                          >
                            {v.body}
                          </p>
                        ) : null}
                        {v.hashtags.length ? (
                          <p className="break-words font-mono text-xs leading-relaxed text-primary">
                            {v.hashtags.join(" ")}
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        This item cannot be shown.
                      </p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-1 border-t border-foreground/[0.06] pt-3">
                      {v ? (
                        <CopyButton
                          getText={() => v.copy}
                          what={`saved ${v.label.toLowerCase()}`}
                        />
                      ) : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => remove(item)}
                        disabled={removing === item.id}
                        aria-label={`Remove saved ${v?.label.toLowerCase() ?? "item"}`}
                      >
                        <Trash2 aria-hidden />
                        Remove
                      </Button>
                      {item.projectId ? (
                        <Link
                          href={`/projects/${item.projectId}`}
                          className="ml-auto flex min-h-11 items-center rounded-md px-2 text-sm text-foreground/90 underline-offset-4 transition-colors duration-150 ease-out hover:text-primary hover:underline sm:min-h-9"
                        >
                          Open project
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </TiltCard>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
