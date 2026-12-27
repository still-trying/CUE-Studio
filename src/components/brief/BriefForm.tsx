"use client";

import { ChevronDown, CircleAlert, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { MagneticButton } from "@/components/motion/MotionPrimitives";
import { Button } from "@/components/ui/button";
import { describedBy, Field, Input, Textarea } from "@/components/ui/field";
import { createProject, ensureSession, generateDirections, getProfile, messageFor, updateProject } from "@/lib/api-client";
import {
  copyFor,
  DEFAULT_LANGUAGE,
  draftFromBrief,
  DRAFT_KEY,
  emptyDraft,
  isEmptyDraft,
  MAX_BY_FIELD,
  parseDraft,
  validateDraft,
  type BriefDraft,
  type FieldErrors,
  type FieldName,
} from "@/lib/brief-form";
import { exampleDraft } from "@/lib/example-briefs";
import type { Brief } from "@/lib/schemas";
import { countChars } from "@/lib/text";
import { TypeSwitch } from "./TypeSwitch";

const LANGUAGES = ["English", "Hindi", "Spanish", "French", "German", "Portuguese", "Tamil", "Bengali"];
const MORE_FIELDS: FieldName[] = ["creator", "genre", "mood", "tone", "audience"];

const subscribeNothing = () => () => {};

/** False while rendering on the server and during hydration, true afterwards. */
function useHydrated() {
  return useSyncExternalStore(subscribeNothing, () => true, () => false);
}

/** Set when the form edits an existing project's brief instead of creating a new one. */
export interface EditMode {
  projectId: string;
  brief: Brief;
  onGenerated: () => void;
  onCancel: () => void;
}

function readDraftStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeDraftStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore restricted storage errors so the form still works.
  }
}

function removeDraftStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore restricted storage errors so the form still works.
  }
}

export function BriefForm({ edit }: { edit?: EditMode }) {
  const hydrated = useHydrated();
  if (edit) return <BriefFormInner initial={draftFromBrief(edit.brief)} persist={false} edit={edit} />;
  // After hydration, remount with the unsent brief from localStorage.
  const initial = hydrated ? parseDraft(readDraftStorage(DRAFT_KEY)) : emptyDraft();
  return <BriefFormInner key={hydrated ? "client" : "server"} initial={initial} persist={hydrated} />;
}

function BriefFormInner({ initial, persist, edit }: { initial: BriefDraft; persist: boolean; edit?: EditMode }) {
  const router = useRouter();
  const [draft, setDraft] = useState<BriefDraft>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [showMore, setShowMore] = useState(() => MORE_FIELDS.some((f) => initial[f].trim() !== ""));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const inFlight = useRef(false);
  /** A project already created for this exact brief, so Retry does not duplicate it. */
  const created = useRef<{ key: string; id: string } | null>(null);

  // A fresh form starts in the studio's default language.
  useEffect(() => {
    if (!persist || edit) return;
    let cancelled = false;
    ensureSession()
      .then(getProfile)
      .then((profile) => {
        if (cancelled || !profile.defaultLanguage) return;
        setDraft((d) =>
          isEmptyDraft(d) && d.language === DEFAULT_LANGUAGE ? { ...d, language: profile.defaultLanguage } : d,
        );
      })
      .catch(() => {}); // The form works without it.
    return () => {
      cancelled = true;
    };
  }, [persist, edit]);

  // Keep the unsent brief saved as the user types (only once hydrated).
  useEffect(() => {
    if (!persist) return;
    if (isEmptyDraft(draft)) removeDraftStorage(DRAFT_KEY);
    else writeDraftStorage(DRAFT_KEY, JSON.stringify(draft));
  }, [draft, persist]);

  const copy = copyFor(draft.type);

  function update(next: BriefDraft) {
    setDraft(next);
    if (submitted) {
      const r = validateDraft(next);
      setErrors(r.ok ? {} : r.errors);
    }
    setFormError("");
    setConfirming(false);
  }

  function setField(field: FieldName, value: string) {
    update({ ...draft, [field]: value });
  }

  function useExample() {
    const next = exampleDraft(draft.type);
    setErrors({});
    setSubmitted(false);
    setFormError("");
    setShowMore(MORE_FIELDS.some((f) => next[f].trim() !== ""));
    setDraft(next);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (inFlight.current) return; // double click: one request only

    setSubmitted(true);
    const result = validateDraft(draft);
    if (!result.ok) {
      setErrors(result.errors);
      if (result.first && MORE_FIELDS.includes(result.first)) setShowMore(true);
      // Wait a frame so a just-opened "More options" panel is in the DOM.
      requestAnimationFrame(() => document.getElementById(`field-${result.first}`)?.focus());
      return;
    }

    if (edit) {
      // Generating again replaces what is on the page, so ask first.
      setConfirming(true);
      return;
    }
    await run(result.brief);
  }

  async function run(brief: Brief) {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setFormError("");
    try {
      await ensureSession();
      if (edit) {
        await updateProject(edit.projectId, { brief });
        await generateDirections(edit.projectId);
        edit.onGenerated();
        return;
      }
      const key = JSON.stringify(brief);
      if (created.current?.key !== key) {
        created.current = { key, id: await createProject(brief) };
      }
      await generateDirections(created.current.id);
      removeDraftStorage(DRAFT_KEY);
      router.push(`/projects/${created.current.id}`);
      // Stay in the submitting state while the page changes.
      return;
    } catch (err) {
      setFormError(messageFor(err));
    }
    inFlight.current = false;
    setSubmitting(false);
    setConfirming(false);
  }

  function confirmGenerate() {
    const result = validateDraft(draft);
    if (result.ok) void run(result.brief);
  }

  const fieldProps = (f: FieldName, hint?: string) => ({
    id: `field-${f}`,
    value: draft[f],
    onChange: (e: { target: { value: string } }) => setField(f, e.target.value),
    ...describedBy(`field-${f}`, Boolean(hint), Boolean(errors[f])),
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-busy={submitting}
      className="studio-panel relative max-w-[640px] overflow-hidden rounded-xl"
    >
      <div aria-hidden className="cue-line absolute inset-x-0 top-0" data-active={submitting} />

      <div className="flex flex-col gap-6 p-5 sm:p-7">
        <TypeSwitch value={draft.type} onChange={(type) => update({ ...draft, type })} />

        <Field
          id="field-title"
          label={copy.title.label}
          required
          error={errors.title}
          count={{ value: countChars(draft.title), max: MAX_BY_FIELD.title }}
        >
          <Input
            {...fieldProps("title")}
            placeholder={copy.title.placeholder}
            autoComplete="off"
          />
        </Field>

        <Field
          id="field-synopsis"
          label={copy.synopsis.label}
          required
          hint={copy.synopsis.hint}
          error={errors.synopsis}
          count={{ value: countChars(draft.synopsis), max: MAX_BY_FIELD.synopsis }}
        >
          <Textarea {...fieldProps("synopsis", copy.synopsis.hint)} />
        </Field>

        <Field id="field-language" label={copy.language.label} required hint={copy.language.hint} error={errors.language}>
          <Input {...fieldProps("language", copy.language.hint)} list="language-options" autoComplete="off" />
          <datalist id="language-options">
            {LANGUAGES.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </Field>

        <div className="flex flex-col gap-4">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
            aria-controls="more-options"
            className="flex min-h-11 w-fit items-center gap-2 rounded-md text-sm font-medium text-foreground transition-colors duration-150 ease-out hover:text-primary"
          >
            <ChevronDown
              aria-hidden
              className={`size-4 transition-transform duration-150 ease-out ${showMore ? "rotate-180" : ""}`}
            />
            More options
          </button>
          {showMore ? (
            <div id="more-options" className="flex flex-col gap-6">
              {MORE_FIELDS.map((f) => (
                <Field
                  key={f}
                  id={`field-${f}`}
                  label={copy[f].label}
                  error={errors[f]}
                  count={{ value: countChars(draft[f]), max: MAX_BY_FIELD[f] }}
                >
                  <Input {...fieldProps(f)} placeholder={copy[f].placeholder} autoComplete="off" />
                </Field>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-6">
          <p role="status" aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
            {submitting ? "Writing three directions…" : ""}
          </p>
          {formError ? (
            <p role="alert" className="flex items-start gap-2 rounded-md border border-danger px-3 py-2 text-sm text-danger">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {formError}
            </p>
          ) : null}

          {edit && confirming ? (
            <div role="group" aria-label="Confirm" className="flex flex-col gap-3 rounded-md border border-border-strong p-3">
              <p className="text-sm">Generating again replaces the results on this page with new ones. Continue?</p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <MagneticButton className="w-full sm:w-auto">
                  <Button type="button" onClick={confirmGenerate} disabled={submitting} className="w-full sm:w-auto">
                    {submitting ? <Loader2 aria-hidden className="animate-spin" /> : null}
                    {submitting ? "Generating" : "Generate again"}
                  </Button>
                </MagneticButton>
                <Button type="button" variant="secondary" onClick={() => setConfirming(false)} disabled={submitting} className="w-full sm:w-auto">
                  Keep editing
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <MagneticButton className="w-full sm:w-auto">
                <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                  {submitting ? <Loader2 aria-hidden className="animate-spin" /> : null}
                  {submitting ? "Generating" : edit ? "Generate again" : "Generate"}
                </Button>
              </MagneticButton>
              {edit ? (
                <Button type="button" variant="secondary" onClick={edit.onCancel} disabled={submitting} className="w-full sm:w-auto">
                  Cancel
                </Button>
              ) : (
                <Button type="button" variant="secondary" onClick={useExample} disabled={submitting} className="w-full sm:w-auto">
                  Try an example
                </Button>
              )}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Results are suggestions for you to check. Free AI services may keep what you send, so
            leave out confidential unreleased material.
            {edit ? "" : " Unsent drafts are kept in this browser's local storage until generated."}
          </p>
        </div>
      </div>
    </form>
  );
}
