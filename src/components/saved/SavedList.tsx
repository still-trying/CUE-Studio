"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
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
    <div className="flex max-w-[800px] flex-col gap-6">
      <div role="group" aria-label="Filter by type" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button key={f.value} type="button" size="sm" variant={type === f.value ? "default" : "secondary"} aria-pressed={type === f.value} onClick={() => setType(f.value)} className="min-h-11 sm:min-h-9">
            {f.label}
          </Button>
        ))}
      </div>

      {loading ? <SkeletonRows label="Loading saved items" /> : null}
      {!loading && (error || !data) ? <ErrorState message={messageFor(error)} onRetry={reload} /> : null}

      {data && data.length === 0 ? (
        <EmptyState title={type ? "Nothing saved of this type" : "Nothing saved yet"}>
          <p className="text-muted-foreground">Save something from a result.</p>
        </EmptyState>
      ) : null}

      {data && data.length > 0 ? (
        <ul className="flex flex-col gap-3" aria-label="Saved items">
          {data.map((item) => {
            const v = viewSaved(item);
            return (
              <li key={item.id} className="flex flex-col gap-3 rounded-[10px] border border-border bg-surface p-4">
                <p className="text-xs font-medium text-muted-foreground">{v?.label ?? "Item"}</p>
                {v ? (
                  <>
                    {v.body ? <p className={cn("whitespace-pre-wrap break-words", item.type === "title" ? "font-medium" : "line-clamp-6 text-sm")}>{v.body}</p> : null}
                    {v.hashtags.length ? <p className="break-words text-sm text-primary">{v.hashtags.join(" ")}</p> : null}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">This item cannot be shown.</p>
                )}
                <div className="flex flex-wrap items-center gap-1">
                  {v ? <CopyButton getText={() => v.copy} what={`saved ${v.label.toLowerCase()}`} /> : null}
                  <Button variant="ghost" size="sm" onClick={() => remove(item)} disabled={removing === item.id} aria-label={`Remove saved ${v?.label.toLowerCase() ?? "item"}`}>
                    <Trash2 aria-hidden />
                    Remove
                  </Button>
                  {item.projectId ? (
                    <Link href={`/projects/${item.projectId}`} className="ml-auto flex min-h-11 sm:min-h-9 items-center rounded-md px-2 text-sm underline-offset-4 hover:underline">
                      Open project
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
