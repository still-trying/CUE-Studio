"use client";

import { motion } from "framer-motion";
import { CircleAlert, CircleCheck, Loader2, Pencil } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BriefForm } from "@/components/brief/BriefForm";
import { MagneticButton } from "@/components/motion/MotionPrimitives";
import { YouTubePreview } from "@/components/preview/YouTubePreview";
import { Button } from "@/components/ui/button";
import type { DirectionDTO, ProjectViewDTO } from "@/lib/api-types";
import {
  ClientError,
  ensureSession,
  generateDirections,
  getProject,
  messageFor,
  patchDirection,
  regenerateSection as apiRegenerate,
  saveItem,
  undoSection as apiUndo,
  updateProject,
} from "@/lib/api-client";
import { AutosaveQueue, type SaveStatus } from "@/lib/autosave";
import {
  buildPatch,
  copyAllText,
  finalDescription,
  finalHashtags,
  mergeSection,
  selectedTitleText,
  validateDirection,
  type EditableDirection,
} from "@/lib/direction-edit";
import type { Section } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { CopyButton, SaveButton } from "./ActionButtons";
import { DirectionEditor, type BusyMap } from "./DirectionEditor";
import { DirectionTabs } from "./DirectionTabs";

type Load =
  | { state: "loading" }
  | { state: "notfound" }
  | { state: "error"; message: string }
  | { state: "ready" };

const toEditable = (d: DirectionDTO): EditableDirection => ({
  id: d.id,
  kind: d.kind,
  titles: d.titles,
  selectedTitle: d.selectedTitle,
  description: d.description,
  hashtags: d.hashtags,
  canUndo: d.canUndo,
});

const NO_BUSY: BusyMap = { titles: undefined, description: undefined, hashtags: undefined };
const NO_ERROR: Record<Section, string | undefined> = { titles: undefined, description: undefined, hashtags: undefined };
const keysFor = (s: Section): ("titles" | "selectedTitle" | "description" | "hashtags")[] =>
  s === "titles" ? ["titles", "selectedTitle"] : [s];

export function ResultsWorkspace({ projectId }: { projectId: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [view, setView] = useState<ProjectViewDTO | null>(null);
  const [dirs, setDirs] = useState<EditableDirection[]>([]);
  const dirsRef = useRef<EditableDirection[]>([]);
  const [active, setActive] = useState("emotional");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [busy, setBusy] = useState<Record<string, BusyMap>>({});
  const [sectionError, setSectionError] = useState<Record<string, Record<Section, string | undefined>>>({});
  const [editingBrief, setEditingBrief] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [bannerError, setBannerError] = useState("");

  const [queue] = useState(
    () =>
      new AutosaveQueue(
        async (id, patch) => {
          await patchDirection(id, patch);
        },
        setSaveStatus,
        (err) => err instanceof ClientError && err.code === "OFFLINE",
      ),
  );

  const applyDirs = useCallback((next: EditableDirection[]) => {
    dirsRef.current = next;
    setDirs(next);
  }, []);

  const refresh = useCallback(async () => {
    try {
      await ensureSession();
      const data = await getProject(projectId);
      setView(data);
      const next = data.generation?.directions.map(toEditable) ?? [];
      applyDirs(next);
      setActive((cur) => (next.some((d) => d.kind === cur) ? cur : (next[0]?.kind ?? "emotional")));
      setLoad({ state: "ready" });
    } catch (err) {
      if (err instanceof ClientError && err.code === "NOT_FOUND") setLoad({ state: "notfound" });
      else setLoad({ state: "error", message: messageFor(err) });
    }
  }, [projectId, applyDirs]);

  useEffect(() => {
    let cancelled = false;
    // Defer so the fetch's state updates are not synchronous in the effect body.
    queueMicrotask(() => {
      if (!cancelled) void refresh();
    });
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  // Save when the user leaves, hides the tab, or comes back online.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void queue.flush();
    };
    const onOnline = () => void queue.flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("online", onOnline);
      void queue.flush();
      queue.dispose();
    };
  }, [queue]);

  const edit = useCallback(
    (next: EditableDirection) => {
      const prev = dirsRef.current.find((d) => d.id === next.id);
      if (!prev) return;
      applyDirs(dirsRef.current.map((d) => (d.id === next.id ? next : d)));
      const patch = buildPatch(prev, next);
      if (Object.keys(patch).length > 0) queue.schedule(next.id, patch);
    },
    [applyDirs, queue],
  );

  const setBusyFor = (id: string, section: Section, value: BusyMap[Section]) =>
    setBusy((b) => ({ ...b, [id]: { ...(b[id] ?? NO_BUSY), [section]: value } }));
  const setErrorFor = (id: string, section: Section, message: string | undefined) =>
    setSectionError((e) => ({ ...e, [id]: { ...(e[id] ?? NO_ERROR), [section]: message } }));

  /** Regenerate or undo one section. Edits to other sections are kept. */
  async function runSection(id: string, section: Section, kind: "regenerating" | "undoing") {
    setBusyFor(id, section, kind);
    setErrorFor(id, section, undefined);
    try {
      // Save pending edits first so the stored "previous version" is what the user sees.
      await queue.flush();
      if (queue.hasPending) throw new ClientError("INTERNAL", "");
      const server = await (kind === "regenerating" ? apiRegenerate(id, section) : apiUndo(id, section));
      queue.discard(id, keysFor(section));
      const local = dirsRef.current.find((d) => d.id === id);
      if (local) applyDirs(dirsRef.current.map((d) => (d.id === id ? mergeSection(local, toEditable(server), section) : d)));
    } catch (err) {
      const stuck = err instanceof ClientError && err.message === "";
      setErrorFor(id, section, stuck ? "Your edits are not saved yet. Fix that, then try again." : messageFor(err));
    } finally {
      setBusyFor(id, section, undefined);
    }
  }

  async function markStatus(status: "ready" | "draft") {
    if (!view) return;
    try {
      await updateProject(projectId, { status });
      setView({ ...view, project: { ...view.project, status } });
    } catch (err) {
      setBannerError(`Not saved. ${messageFor(err)}`);
    }
  }

  async function generateFirst() {
    setRegenerating(true);
    setBannerError("");
    try {
      await ensureSession();
      await generateDirections(projectId);
      await refresh();
    } catch (err) {
      setBannerError(messageFor(err));
    } finally {
      setRegenerating(false);
    }
  }

  const direction = dirs.find((d) => d.kind === active) ?? dirs[0];
  const errors = useMemo(() => (direction ? validateDirection(direction) : null), [direction]);
  const profile = view?.profile ?? { studioName: "", defaultLanguage: "English", defaultTone: "", links: [], hashtags: [] };

  // --- States -----------------------------------------------------------

  if (load.state === "loading") return <ResultsSkeleton />;

  if (load.state === "notfound") {
    return (
      <div className="flex max-w-[640px] flex-col gap-4">
        <h1 className="text-[32px] leading-10 font-semibold">Project not found</h1>
        <p className="text-muted-foreground">It may have been deleted, or it belongs to another browser.</p>
        <Link href="/projects" className="inline-flex h-11 w-fit items-center rounded-md border border-border-strong px-4 hover:bg-surface-2">
          Go to Projects
        </Link>
      </div>
    );
  }

  if (load.state === "error" || !view) {
    return (
      <div role="alert" className="flex max-w-[640px] flex-col gap-4">
        <h1 className="text-[32px] leading-10 font-semibold">Could not load this project</h1>
        <p className="flex items-center gap-2 text-danger">
          <CircleAlert aria-hidden className="size-4" />
          {load.state === "error" ? load.message : "Try again."}
        </p>
        <Button className="w-fit" onClick={() => { setLoad({ state: "loading" }); void refresh(); }}>Retry</Button>
      </div>
    );
  }

  const { project } = view;
  const header = (
    <header className="mb-6 flex flex-col gap-4 md:mb-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2.5">
          <h1 className="break-words font-display text-[38px] leading-[1.04] font-normal tracking-[-0.02em] sm:text-[50px]">
            {project.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
            <span>{project.type === "music" ? "Music" : "Film"}</span>
            <span aria-hidden className="text-border-strong">·</span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em]",
                project.status === "ready"
                  ? "border-success/30 bg-success/10 text-success"
                  : "border-foreground/[0.08] bg-bg-secondary/60 text-muted-foreground backdrop-blur-md",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-1.5 rounded-full",
                  project.status === "ready" ? "bg-success" : "bg-muted-foreground/60",
                )}
              />
              {project.status === "ready" ? "Ready" : "Draft"}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={() => setEditingBrief((v) => !v)} aria-expanded={editingBrief}>
            <Pencil aria-hidden />
            Edit brief
          </Button>
          {project.status === "ready" ? (
            <Button variant="secondary" onClick={() => markStatus("draft")}>Back to draft</Button>
          ) : (
            <Button variant="secondary" onClick={() => markStatus("ready")} disabled={!view.generation}>Mark as ready</Button>
          )}
        </div>
      </div>
      <SaveIndicator status={saveStatus} onRetry={() => void queue.flush()} />
      {bannerError ? (
        <p role="alert" className="flex items-start gap-2 rounded-md border border-danger px-3 py-2 text-sm text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {bannerError}
        </p>
      ) : null}
    </header>
  );

  const editPanel = editingBrief ? (
    <div className="mb-8">
      <BriefForm
        edit={{
          projectId,
          brief: project.brief,
          onCancel: () => setEditingBrief(false),
          onGenerated: () => {
            setEditingBrief(false);
            setLoad({ state: "loading" });
            void refresh();
          },
        }}
      />
    </div>
  ) : null;

  if (!view.generation || !direction || !errors) {
    return (
      <>
        {header}
        {editPanel}
        <section className="studio-panel flex max-w-[640px] flex-col gap-4 rounded-xl p-6 sm:p-8">
          <h2 className="text-[22px] leading-[30px] font-semibold">No results yet</h2>
          <p className="text-muted-foreground">Your brief is saved. Generate three directions to get titles, a description and hashtags.</p>
          <Button className="w-fit" onClick={generateFirst} disabled={regenerating}>
            {regenerating ? <Loader2 aria-hidden className="animate-spin" /> : null}
            {regenerating ? "Writing three directions…" : "Generate"}
          </Button>
        </section>
      </>
    );
  }

  const title = selectedTitleText(direction);
  const finalTags = finalHashtags(direction, profile.hashtags);
  const finalDesc = finalDescription(direction, profile.links);

  return (
    <>
      {header}
      {editPanel}

      <div className="mb-4 flex gap-2 xl:hidden" role="group" aria-label="Show">
        {(["edit", "preview"] as const).map((v) => (
          <Button
            key={v}
            type="button"
            variant="secondary"
            aria-pressed={mobileView === v}
            onClick={() => setMobileView(v)}
            className={cn(
              "flex-1 sm:flex-none sm:px-8",
              mobileView === v && "border-primary bg-surface-2 text-foreground",
            )}
          >
            {v === "edit" ? "Edit" : "Preview"}
          </Button>
        ))}
      </div>

      <div className="flex flex-col gap-8 xl:grid xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className={cn("flex min-w-0 flex-col gap-6", mobileView === "preview" && "hidden xl:flex")}>
          <p className="text-sm text-muted-foreground">
            These are suggestions. Check every detail before you publish.
          </p>
          <DirectionTabs active={direction.kind} onChange={setActive} available={dirs.map((d) => d.kind)} />

          <div className="flex flex-wrap items-center gap-2">
            <MagneticButton>
              <CopyButton
                variant="default"
                size="default"
                label="Copy all"
                what="title, description and hashtags"
                getText={() => copyAllText(direction, profile)}
                disabled={errors.titles.some(Boolean) || Boolean(errors.description) || Boolean(errors.hashtags)}
              />
            </MagneticButton>
            <SaveButton
              variant="secondary"
              size="default"
              what="direction"
              contentKey={`${direction.kind}|${title}|${finalDesc}|${finalTags.join(" ")}`}
              onSave={() =>
                saveItem({
                  type: "direction",
                  projectId,
                  content: { kind: direction.kind as "emotional" | "cinematic" | "curiosity", title, description: finalDesc, hashtags: finalTags },
                })
              }
              disabled={errors.titles.some(Boolean) || Boolean(errors.description) || Boolean(errors.hashtags)}
            />
          </div>

          <motion.div
            key={direction.id}
            role="tabpanel"
            id={`panel-${direction.kind}`}
            aria-labelledby={`tab-${direction.kind}`}
            tabIndex={0}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <DirectionEditor
              direction={direction}
              errors={errors}
              profile={profile}
              projectId={projectId}
              busy={busy[direction.id] ?? NO_BUSY}
              sectionError={sectionError[direction.id] ?? NO_ERROR}
              onChange={edit}
              onRegenerate={(s) => void runSection(direction.id, s, "regenerating")}
              onUndo={(s) => void runSection(direction.id, s, "undoing")}
            />
          </motion.div>
        </div>

        <aside aria-label="YouTube preview" className={cn("min-w-0 xl:sticky xl:top-8 xl:self-start", mobileView === "edit" && "hidden xl:block")}>
          <YouTubePreview channel={profile.studioName} title={title} hashtags={finalTags} description={finalDesc} />
        </aside>
      </div>
    </>
  );
}

function SaveIndicator({ status, onRetry }: { status: SaveStatus; onRetry: () => void }) {
  const text: Record<SaveStatus, string> = {
    idle: "",
    pending: "Saving…",
    saving: "Saving…",
    saved: "Saved",
    error: "Not saved",
    offline: "You are offline. Your edits stay on screen.",
  };
  const failed = status === "error" || status === "offline";
  return (
    <div role="status" aria-live="polite" className="flex min-h-6 items-center gap-2 text-sm">
      {status === "saved" ? <CircleCheck aria-hidden className="size-4 text-success" /> : null}
      {failed ? <CircleAlert aria-hidden className="size-4 text-danger" /> : null}
      {status === "saving" || status === "pending" ? <Loader2 aria-hidden className="size-4 animate-spin text-muted-foreground" /> : null}
      <span className={cn(failed ? "text-danger" : "text-muted-foreground")}>{text[status]}</span>
      {failed ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading results" className="flex flex-col gap-6">
      <div className="h-10 w-2/3 max-w-md animate-pulse rounded-md bg-surface-2" />
      <div className="h-14 max-w-2xl animate-pulse rounded-md bg-surface-2" />
      <div className="h-64 max-w-2xl animate-pulse rounded-[10px] bg-surface" />
      <p role="status" className="sr-only">Loading results</p>
    </div>
  );
}
