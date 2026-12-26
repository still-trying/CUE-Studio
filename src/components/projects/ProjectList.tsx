"use client";

import { Clapperboard, Music, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { deleteProject, ensureSession, listProjects, messageFor } from "@/lib/api-client";
import type { ProjectListItemDTO } from "@/lib/api-types";
import type { ProjectStatus, ProjectType } from "@/lib/schemas";
import { useRequest } from "@/lib/use-request";
import { cn } from "@/lib/utils";

const selectClass =
  "h-11 w-full rounded-md border border-border-strong bg-surface-2 px-3 text-base text-foreground";

export function ProjectList() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [type, setType] = useState<ProjectType | "">("");
  const [status, setStatus] = useState<ProjectStatus | "">("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const filtered = Boolean(debounced || type || status);
  const { data, error, loading, reload, mutate } = useRequest(async () => {
    await ensureSession();
    return listProjects({ q: debounced, type, status });
  }, `${debounced}|${type}|${status}`);

  async function confirmDelete(p: ProjectListItemDTO) {
    setDeleting(true);
    try {
      await deleteProject(p.id);
      mutate((list) => list.filter((x) => x.id !== p.id));
      setConfirming(null);
      toast(`Deleted "${p.title}". Items you saved from it are kept.`);
    } catch (err) {
      toast(`Not deleted. ${messageFor(err)}`);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex max-w-[800px] flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-[1fr_160px_160px]">
        <div className="flex flex-col gap-2">
          <label htmlFor="project-search" className="text-sm font-medium">Search by title</label>
          <Input id="project-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="project-type" className="text-sm font-medium">Type</label>
          <select id="project-type" className={selectClass} value={type} onChange={(e) => setType(e.target.value as ProjectType | "")}>
            <option value="">All</option>
            <option value="music">Music</option>
            <option value="film">Film</option>
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="project-status" className="text-sm font-medium">Status</label>
          <select id="project-status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus | "")}>
            <option value="">All</option>
            <option value="draft">Draft</option>
            <option value="ready">Ready</option>
          </select>
        </div>
      </div>

      {loading ? <SkeletonRows label="Loading projects" /> : null}
      {!loading && (error || !data) ? <ErrorState message={messageFor(error)} onRetry={reload} /> : null}

      {data && data.length === 0 ? (
        filtered ? (
          <EmptyState title="No projects match">
            <p className="text-muted-foreground">Try a different search or filter.</p>
            <Button variant="secondary" onClick={() => { setQ(""); setType(""); setStatus(""); }}>Clear filters</Button>
          </EmptyState>
        ) : (
          <EmptyState title="No projects yet">
            <p className="text-muted-foreground">Your briefs and results will be listed here.</p>
            <Link href="/" className="inline-flex h-11 items-center rounded-md bg-primary px-4 font-medium text-primary-foreground hover:bg-primary/90">Create</Link>
          </EmptyState>
        )
      ) : null}

      {data && data.length > 0 ? (
        <ul className="flex flex-col gap-3" aria-label="Projects">
          {data.map((p) => (
            <li key={p.id} className="rounded-[10px] border border-border bg-surface">
              <div className="flex items-center gap-3 p-3 sm:p-4">
                <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-2">
                  {p.type === "music" ? <Music className="size-5" /> : <Clapperboard className="size-5" />}
                </span>
                <Link href={`/projects/${p.id}`} className="flex min-w-0 flex-1 flex-col rounded-md">
                  <span className="truncate font-medium">{p.title}</span>
                  <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                    <span>{p.type === "music" ? "Music" : "Film"}</span>
                    <span aria-hidden>·</span>
                    <span className={cn(p.status === "ready" && "text-success")}>{p.status === "ready" ? "Ready" : "Draft"}</span>
                    <span aria-hidden>·</span>
                    <span>{new Date(p.updatedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>
                  </span>
                </Link>
                <Button variant="ghost" size="icon" onClick={() => setConfirming(p.id)} aria-label={`Delete ${p.title}`} aria-expanded={confirming === p.id}>
                  <Trash2 aria-hidden />
                </Button>
              </div>
              {confirming === p.id ? (
                <div role="group" aria-label={`Confirm delete ${p.title}`} className="flex flex-col gap-3 border-t border-border p-3 sm:p-4">
                  <p className="text-sm">Delete “{p.title}” and its results? Items you saved from it are kept.</p>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Button variant="destructive" onClick={() => confirmDelete(p)} disabled={deleting} className="w-full sm:w-auto">
                      {deleting ? "Deleting" : "Delete"}
                    </Button>
                    <Button variant="secondary" onClick={() => setConfirming(null)} disabled={deleting} className="w-full sm:w-auto">Cancel</Button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
