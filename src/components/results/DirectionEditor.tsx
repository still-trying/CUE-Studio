"use client";

import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Textarea, Input } from "@/components/ui/field";
import type { ProfileDTO } from "@/lib/api-types";
import { saveItem } from "@/lib/api-client";
import {
  finalDescription,
  finalHashtags,
  type DirectionErrors,
  type EditableDirection,
} from "@/lib/direction-edit";
import { LIMITS } from "@/lib/limits";
import type { Section } from "@/lib/schemas";
import { countChars } from "@/lib/text";
import { cn } from "@/lib/utils";
import { CopyButton, SaveButton } from "./ActionButtons";
import { HashtagEditor } from "./HashtagEditor";
import { SectionHeader } from "./SectionHeader";

export type BusyMap = Record<Section, "regenerating" | "undoing" | undefined>;

interface Props {
  direction: EditableDirection;
  errors: DirectionErrors;
  profile: ProfileDTO;
  projectId: string;
  busy: BusyMap;
  sectionError: Record<Section, string | undefined>;
  onChange: (next: EditableDirection) => void;
  onRegenerate: (section: Section) => void;
  onUndo: (section: Section) => void;
}

function ErrorLine({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="flex items-center gap-1.5 text-xs text-danger">
      <CircleAlert aria-hidden className="size-4 shrink-0" />
      {children}
    </p>
  );
}

/** While a section regenerates it dims and its controls lock; other sections stay usable. */
function Body({ busy, children, label }: { busy: BusyMap[Section]; children: ReactNode; label: string }) {
  return (
    <div aria-busy={busy === "regenerating"} className="relative">
      <div className={cn("flex flex-col gap-3 transition-opacity duration-150", busy === "regenerating" && "pointer-events-none animate-pulse opacity-40")}>
        {children}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {busy === "regenerating" ? `Writing new ${label}…` : ""}
      </p>
    </div>
  );
}

export function DirectionEditor({ direction: d, errors, profile, projectId, busy, sectionError, onChange, onRegenerate, onUndo }: Props) {
  const p = d.kind;
  const final = finalDescription(d, profile.links);
  const tags = finalHashtags(d, profile.hashtags);
  const lock = (s: Section) => Boolean(busy[s]);

  const setTitle = (i: number, value: string) =>
    onChange({ ...d, titles: d.titles.map((t, j) => (j === i ? value : t)) });

  const retryable = (s: Section) =>
    sectionError[s] ? (
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-danger px-3 py-2 text-sm">
        <p role="alert" className="flex flex-1 items-start gap-2 text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {sectionError[s]}
        </p>
        <Button type="button" variant="secondary" size="sm" onClick={() => onRegenerate(s)} disabled={Boolean(busy[s])}>
          Retry
        </Button>
      </div>
    ) : null;

  return (
    <div className="flex flex-col gap-6">
      {/* Titles */}
      <section aria-labelledby={`${p}-titles-h`} className="studio-panel flex flex-col gap-4 rounded-xl p-5 sm:p-6">
        <SectionHeader
          id={`${p}-titles-h`}
          title="Titles"
          note="Pick one. Edit any of them."
          busy={busy.titles}
          canUndo={d.canUndo.titles}
          onRegenerate={() => onRegenerate("titles")}
          onUndo={() => onUndo("titles")}
        />
        {retryable("titles")}
        <Body busy={busy.titles} label="titles">
          <fieldset className="flex flex-col gap-3" disabled={lock("titles")}>
            <legend className="sr-only">Choose the title to use</legend>
            {d.titles.map((title, i) => {
              const err = errors.titles[i];
              const selected = d.selectedTitle === i;
              return (
                <div
                  key={i}
                  className={cn(
                    "flex flex-col gap-2 rounded-lg border p-3 transition-[background-color,border-color] duration-150 ease-out",
                    selected ? "border-primary/70 bg-surface-2" : "border-border bg-bg-secondary/60 hover:border-border-strong/70",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name={`${p}-title`}
                      checked={selected}
                      onChange={() => onChange({ ...d, selectedTitle: i })}
                      aria-label={`Use title ${i + 1}`}
                      className="mt-3 size-5 shrink-0 accent-primary"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <Input
                        id={`${p}-title-${i}`}
                        value={title}
                        onChange={(e) => setTitle(i, e.target.value)}
                        aria-label={`Title ${i + 1}`}
                        aria-invalid={err ? true : undefined}
                        aria-describedby={err ? `${p}-title-${i}-err` : undefined}
                        autoComplete="off"
                      />
                      {err ? <ErrorLine id={`${p}-title-${i}-err`}>{err}</ErrorLine> : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pl-8">
                    <p className={cn("text-xs tabular-nums", countChars(title) > LIMITS.youtubeTitleMax ? "text-danger" : "text-muted-foreground")}>
                      {countChars(title)} / {LIMITS.youtubeTitleMax}
                      {selected ? " · in use" : ""}
                    </p>
                    <div className="flex gap-1">
                      <CopyButton getText={() => title} what={`title ${i + 1}`} disabled={Boolean(err)} />
                      <SaveButton
                        contentKey={title}
                        what={`title ${i + 1}`}
                        disabled={Boolean(err)}
                        onSave={() => saveItem({ type: "title", projectId, content: { text: title.trim() } })}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </fieldset>
        </Body>
      </section>

      {/* Description */}
      <section aria-labelledby={`${p}-desc-h`} className="studio-panel flex flex-col gap-4 rounded-xl p-5 sm:p-6">
        <SectionHeader
          id={`${p}-desc-h`}
          title="Description"
          busy={busy.description}
          canUndo={d.canUndo.description}
          onRegenerate={() => onRegenerate("description")}
          onUndo={() => onUndo("description")}
          actions={
            <>
              <CopyButton getText={() => final} what="description" disabled={Boolean(errors.description)} />
              <SaveButton
                contentKey={final}
                what="description"
                disabled={Boolean(errors.description)}
                onSave={() => saveItem({ type: "description", projectId, content: { text: final } })}
              />
            </>
          }
        />
        {retryable("description")}
        <Body busy={busy.description} label="description">
          <Textarea
            id={`${p}-description`}
            value={d.description}
            onChange={(e) => onChange({ ...d, description: e.target.value })}
            disabled={lock("description")}
            aria-label="Description"
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={`${p}-desc-meta${errors.description ? ` ${p}-desc-err` : ""}`}
            className="min-h-56"
          />
          {errors.description ? <ErrorLine id={`${p}-desc-err`}>{errors.description}</ErrorLine> : null}
          <p id={`${p}-desc-meta`} className="flex flex-wrap justify-between gap-x-4 text-xs tabular-nums text-muted-foreground">
            <span className={countChars(d.description) > LIMITS.descriptionBodyMax ? "text-danger" : ""}>
              {countChars(d.description)} / {LIMITS.descriptionBodyMax}
            </span>
            <span>
              With studio links: {countChars(final)} / {LIMITS.descriptionMax}
            </span>
          </p>
        </Body>
      </section>

      {/* Hashtags */}
      <section aria-labelledby={`${p}-tags-h`} className="studio-panel flex flex-col gap-4 rounded-xl p-5 sm:p-6">
        <SectionHeader
          id={`${p}-tags-h`}
          title="Hashtags"
          note={`${d.hashtags.length} / ${LIMITS.hashtagsPerDirectionMax}. Your studio hashtags are added first when you copy.`}
          busy={busy.hashtags}
          canUndo={d.canUndo.hashtags}
          onRegenerate={() => onRegenerate("hashtags")}
          onUndo={() => onUndo("hashtags")}
          actions={
            <>
              <CopyButton getText={() => tags.join(" ")} what="hashtags" disabled={tags.length === 0 || Boolean(errors.hashtags)} />
              <SaveButton
                contentKey={tags.join(" ")}
                what="hashtags"
                disabled={tags.length === 0 || Boolean(errors.hashtags)}
                onSave={() => saveItem({ type: "hashtags", projectId, content: { tags } })}
              />
            </>
          }
        />
        {retryable("hashtags")}
        <Body busy={busy.hashtags} label="hashtags">
          <HashtagEditor
            tags={d.hashtags}
            onChange={(hashtags) => onChange({ ...d, hashtags })}
            disabled={lock("hashtags")}
            describedBy={errors.hashtags ? `${p}-tags-err` : undefined}
          />
          {errors.hashtags ? <ErrorLine id={`${p}-tags-err`}>{errors.hashtags}</ErrorLine> : null}
          <p className="text-xs text-muted-foreground">
            Copied as {tags.length} {tags.length === 1 ? "hashtag" : "hashtags"} (up to {LIMITS.hashtagsFinalMax}).
          </p>
        </Body>
      </section>
    </div>
  );
}

