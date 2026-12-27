"use client";

import { motion } from "framer-motion";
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
  "studio-input h-11 w-full rounded-md px-3 text-base text-foreground transition-[background-color,border-color] duration-150 ease-out";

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
    <div className="flex max-w-6xl flex-col gap-8">
      <div className="studio-panel grid gap-4 rounded-xl p-4 sm:grid-cols-[1fr_180px_180px] sm:p-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="project-search" className="text-sm font-medium text-foreground">
            Search by title
          </label>
          <Input
            id="project-search"
            type="search"
            placeholder="Filter your studio briefs"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="project-type" className="text-sm font-medium text-foreground">
            Type
          </label>
          <select
            id="project-type"
            className={selectClass}
            value={type}
            onChange={(e) => setType(e.target.value as ProjectType | "")}
          >
            <option value="">All</option>
            <option value="music">Music</option>
            <option value="film">Film</option>
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="project-status" className="text-sm font-medium text-foreground">
            Status
          </label>
          <select
            id="project-status"
            className={selectClass}
            value={status}
            onChange={(e) => setStatus(e.target.value as ProjectStatus | "")}
          >
            <option value="">All</option>
            <option value="draft">Draft</option>
            <option value="ready">Ready</option>
          </select>
        </div>
      </div>

      {loading ? <SkeletonRows label="Loading projects" /> : null}
      {!loading && (error || !data) ? (
        <ErrorState message={messageFor(error)} onRetry={reload} />
      ) : null}

      {data && data.length === 0 ? (
        filtered ? (
          <EmptyState title="No projects match">
            <p>Try a different search or filter.</p>
            <Button
              variant="secondary"
              onClick={() => {
                setQ("");
                setType("");
                setStatus("");
              }}
            >
              Clear filters
            </Button>
          </EmptyState>
        ) : (
          <EmptyState title="No projects yet">
            <p>Your briefs and generated release kits will live here.</p>
            <Link
              href="/"
              className="studio-cta inline-flex h-11 items-center rounded-md bg-primary px-5 font-medium text-primary-foreground transition-[background-color,transform,box-shadow] duration-150 ease-out hover:bg-accent-glow active:scale-[0.985]"
            >
              Create
            </Link>
          </EmptyState>
        )
      ) : null}

      {data && data.length > 0 ? (
        <ul
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
          aria-label="Projects"
        >
          {data.map((p, index) => (
            <motion.li
              key={p.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.24,
                delay: Math.min(index * 0.04, 0.24),
                ease: [0.22, 1, 0.36, 1],
              }}
              className="group studio-panel flex h-full flex-col justify-between rounded-xl transition-[border-color,transform] duration-200 ease-out hover:-translate-y-0.5"
            >
              <div className="flex flex-1 flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-foreground/[0.08] bg-bg-deep/75 text-muted-foreground transition-colors duration-150 ease-out group-hover:text-primary"
                  >
                    {p.type === "music" ? (
                      <Music className="size-4" />
                    ) : (
                      <Clapperboard className="size-4" />
                    )}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setConfirming(p.id)}
                    aria-label={`Delete ${p.title}`}
                    aria-expanded={confirming === p.id}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>

                <Link
                  href={`/projects/${p.id}`}
                  className="flex min-w-0 flex-1 flex-col justify-between gap-4 rounded-md"
                >
                  <span className="line-clamp-2 font-display text-2xl leading-snug tracking-[-0.01em] text-foreground transition-colors duration-150 group-hover:text-accent-glow">
                    {p.title}
                  </span>

                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-foreground/[0.06] pt-3 font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
                    <span>{p.type === "music" ? "Music" : "Film"}</span>
                    <span aria-hidden>·</span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5",
                        p.status === "ready" && "text-success",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "size-1.5 shrink-0 rounded-full",
                          p.status === "ready" ? "bg-success" : "bg-muted-foreground/50",
                        )}
                      />
                      {p.status === "ready" ? "Ready" : "Draft"}
                    </span>
                    <span aria-hidden className="ml-auto normal-case tabular-nums">
                      {new Date(p.updatedAt).toLocaleDateString(undefined, {
                        dateStyle: "medium",
                      })}
                    </span>
                  </span>
                </Link>
              </div>

              {confirming === p.id ? (
                <div
                  role="group"
                  aria-label={`Confirm delete ${p.title}`}
                  className="flex flex-col gap-3 rounded-b-xl border-t border-foreground/[0.08] bg-bg-deep/70 p-4"
                >
                  <p className="text-sm text-foreground">
                    Delete “{p.title}” and its results? Items you saved from it are kept.
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      variant="destructive"
                      onClick={() => confirmDelete(p)}
                      disabled={deleting}
                      className="w-full sm:w-auto"
                    >
                      {deleting ? "Deleting" : "Delete"}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => setConfirming(null)}
                      disabled={deleting}
                      className="w-full sm:w-auto"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : null}
            </motion.li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
