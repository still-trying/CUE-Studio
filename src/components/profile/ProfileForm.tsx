"use client";

import { ArrowUpRight, CircleAlert, CircleCheck, Loader2, Plus, X } from "lucide-react";
import { useState } from "react";
import { MagneticButton, TiltCard } from "@/components/motion/MotionPrimitives";
import { HashtagEditor } from "@/components/results/HashtagEditor";
import { Button } from "@/components/ui/button";
import { Field, Input, describedBy } from "@/components/ui/field";
import { ErrorState, SkeletonRows } from "@/components/ui/states";
import { ensureSession, getProfile, messageFor, putProfile } from "@/lib/api-client";
import type { ProfileDTO } from "@/lib/api-types";
import { LIMITS } from "@/lib/limits";
import { profileSchema } from "@/lib/schemas";
import { countChars } from "@/lib/text";
import { useRequest } from "@/lib/use-request";

type Errors = Record<string, string>;

/** Zod issue paths become keys like "studioName" or "links.1.url". */
function collectErrors(profile: ProfileDTO): Errors {
  const r = profileSchema.safeParse(profile);
  const errors: Errors = {};
  if (!r.success) {
    for (const issue of r.error.issues) {
      const key = issue.path.join(".");
      if (!errors[key]) errors[key] = issue.message;
    }
  }
  return errors;
}

export function ProfileForm() {
  const { data, error, loading, reload } = useRequest(async () => {
    await ensureSession();
    return getProfile();
  }, "profile");
  if (loading) return <SkeletonRows rows={4} label="Loading studio profile" />;
  if (error || !data) return <ErrorState message={messageFor(error)} onRetry={reload} />;
  return <ProfileEditor initial={data} />;
}

/** Real-time studio identity card driven directly by form state. */
function StudioIdentityPreview({ profile, dirty }: { profile: ProfileDTO; dirty: boolean }) {
  const name = profile.studioName.trim() || "Your studio";
  const initial = Array.from(name)[0]?.toUpperCase() ?? "C";
  const validLinks = profile.links.filter((l) => l.label.trim() || l.url.trim());

  return (
    <aside aria-label="Live studio preview" className="xl:sticky xl:top-12">
      <div className="mb-3 flex items-center justify-between">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Live studio preview
        </p>
        <span className={dirty ? "inline-flex items-center gap-1.5 font-mono text-[11px] text-primary" : "inline-flex items-center gap-1.5 font-mono text-[11px] text-success"}>
          <span aria-hidden className={dirty ? "size-1.5 rounded-full bg-primary" : "size-1.5 rounded-full bg-success"} />
          {dirty ? "Unsaved" : "Saved"}
        </span>
      </div>

      <TiltCard maxTilt={3.5} className="rounded-xl">
        <div className="studio-panel overflow-hidden rounded-xl p-6">
          <div className="flex items-center gap-4">
            <span
              aria-hidden
              className="flex size-14 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-bg-deep/90 font-display text-2xl text-accent-glow"
            >
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-3xl leading-tight tracking-[-0.015em] text-foreground">
                {name}
              </p>
              <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
                {profile.defaultLanguage.trim() || "English"}
                {profile.defaultTone.trim() ? ` · ${profile.defaultTone.trim()}` : ""}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-foreground/[0.07] pt-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              Appended to descriptions
            </p>
            {validLinks.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {validLinks.map((link, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-3 rounded-md border border-foreground/[0.06] bg-bg-deep/65 px-3 py-2 text-sm"
                  >
                    <span className="truncate font-medium text-foreground">
                      {link.label.trim() || `Link ${i + 1}`}
                    </span>
                    <span className="flex min-w-0 items-center gap-1 truncate font-mono text-[11px] text-muted-foreground">
                      <span className="truncate">{link.url.trim() || "https://"}</span>
                      <ArrowUpRight aria-hidden className="size-3 shrink-0" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No studio links yet. Add one on the left to attach it automatically.
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-col gap-2.5 border-t border-foreground/[0.07] pt-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              Regular hashtags
            </p>
            {profile.hashtags.length > 0 ? (
              <p className="flex flex-wrap gap-1.5">
                {profile.hashtags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 font-mono text-xs text-accent-glow"
                  >
                    {tag}
                  </span>
                ))}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Always placed ahead of generated tags.
              </p>
            )}
          </div>
        </div>
      </TiltCard>

      <p className="mt-3 text-xs text-muted-foreground">
        Changes here apply live to future release kits and copy actions.
      </p>
    </aside>
  );
}

function ProfileEditor({ initial }: { initial: ProfileDTO }) {
  const [p, setP] = useState<ProfileDTO>(initial);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initial));
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [failure, setFailure] = useState("");
  const [tried, setTried] = useState(false);

  function change(next: ProfileDTO) {
    setP(next);
    setState("idle");
    if (tried) setErrors(collectErrors(next));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    const found = collectErrors(p);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      requestAnimationFrame(() =>
        document.getElementById(`profile-${first.replace(/\./g, "-")}`)?.focus(),
      );
      return;
    }
    setState("saving");
    try {
      const saved = await putProfile(profileSchema.parse(p));
      setP(saved);
      setSavedJson(JSON.stringify(saved));
      setState("saved");
    } catch (err) {
      setFailure(messageFor(err));
      setState("failed");
    }
  }

  const setLink = (i: number, key: "label" | "url", value: string) =>
    change({ ...p, links: p.links.map((l, j) => (j === i ? { ...l, [key]: value } : l)) });

  return (
    <div className="grid max-w-6xl gap-8 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.9fr)] xl:items-start">
      <form
        onSubmit={onSubmit}
        noValidate
        className="studio-panel flex flex-col gap-6 rounded-xl p-5 sm:p-7"
      >
        <Field
          id="profile-studioName"
          label="Studio name"
          hint="Shown on the preview as your channel."
          error={errors.studioName}
          count={{ value: countChars(p.studioName), max: LIMITS.profileNameMax }}
        >
          <Input
            id="profile-studioName"
            value={p.studioName}
            onChange={(e) => change({ ...p, studioName: e.target.value })}
            {...describedBy("profile-studioName", true, Boolean(errors.studioName))}
            autoComplete="organization"
          />
        </Field>

        <fieldset className="flex flex-col gap-4 border-t border-foreground/[0.07] pt-6">
          <legend className="mb-1 text-sm font-medium text-foreground">Links</legend>
          <p className="text-xs text-muted-foreground">
            Added to the end of every description. Up to {LIMITS.profileLinksMax}. Links must start
            with https://
          </p>
          {p.links.map((l, i) => (
            <div
              key={i}
              className="flex flex-col gap-3 rounded-lg border border-foreground/[0.07] bg-bg-deep/50 p-4"
            >
              <Field
                id={`profile-links-${i}-label`}
                label={`Link ${i + 1} label`}
                error={errors[`links.${i}.label`]}
              >
                <Input
                  id={`profile-links-${i}-label`}
                  value={l.label}
                  placeholder="Website"
                  onChange={(e) => setLink(i, "label", e.target.value)}
                  {...describedBy(
                    `profile-links-${i}-label`,
                    false,
                    Boolean(errors[`links.${i}.label`]),
                  )}
                  autoComplete="off"
                />
              </Field>
              <Field
                id={`profile-links-${i}-url`}
                label={`Link ${i + 1} address`}
                error={errors[`links.${i}.url`]}
              >
                <Input
                  id={`profile-links-${i}-url`}
                  value={l.url}
                  placeholder="https://"
                  inputMode="url"
                  onChange={(e) => setLink(i, "url", e.target.value)}
                  {...describedBy(
                    `profile-links-${i}-url`,
                    false,
                    Boolean(errors[`links.${i}.url`]),
                  )}
                  autoComplete="off"
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-fit"
                onClick={() => change({ ...p, links: p.links.filter((_, j) => j !== i) })}
                aria-label={`Remove link ${i + 1}`}
              >
                <X aria-hidden />
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            className="w-fit"
            disabled={p.links.length >= LIMITS.profileLinksMax}
            onClick={() => change({ ...p, links: [...p.links, { label: "", url: "https://" }] })}
          >
            <Plus aria-hidden />
            Add link
          </Button>
        </fieldset>

        <div className="flex flex-col gap-6 border-t border-foreground/[0.07] pt-6">
          <Field
            id="profile-defaultLanguage"
            label="Default language"
            required
            error={errors.defaultLanguage}
            hint="Pre-fills the language on new briefs."
          >
            <Input
              id="profile-defaultLanguage"
              value={p.defaultLanguage}
              onChange={(e) => change({ ...p, defaultLanguage: e.target.value })}
              {...describedBy("profile-defaultLanguage", true, Boolean(errors.defaultLanguage))}
              autoComplete="off"
            />
          </Field>

          <Field
            id="profile-defaultTone"
            label="Default tone"
            hint="For example, warm and direct. The AI follows it."
            error={errors.defaultTone}
            count={{ value: countChars(p.defaultTone), max: LIMITS.profileToneMax }}
          >
            <Input
              id="profile-defaultTone"
              value={p.defaultTone}
              onChange={(e) => change({ ...p, defaultTone: e.target.value })}
              {...describedBy("profile-defaultTone", true, Boolean(errors.defaultTone))}
              autoComplete="off"
            />
          </Field>
        </div>

        <div className="flex flex-col gap-2 border-t border-foreground/[0.07] pt-6">
          <p id="profile-hashtags-label" className="text-sm font-medium text-foreground">
            Regular hashtags
          </p>
          <p id="profile-hashtags-hint" className="text-xs text-muted-foreground">
            Always added first. Up to {LIMITS.profileHashtagsMax}; the final list is capped at{" "}
            {LIMITS.hashtagsFinalMax}.
          </p>
          <HashtagEditor
            tags={p.hashtags}
            onChange={(hashtags) => change({ ...p, hashtags })}
            max={LIMITS.profileHashtagsMax}
            invalid={Boolean(errors.hashtags)}
            describedBy={
              errors.hashtags
                ? "profile-hashtags-hint profile-hashtags-err"
                : "profile-hashtags-hint"
            }
          />
          {errors.hashtags ? (
            <p
              id="profile-hashtags-err"
              role="alert"
              className="flex items-center gap-1.5 text-xs text-danger"
            >
              <CircleAlert aria-hidden className="size-4" />
              {errors.hashtags}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 border-t border-foreground/[0.07] pt-6">
          <div role="status" aria-live="polite" className="min-h-6 text-sm">
            {state === "saved" ? (
              <span className="flex items-center gap-2 text-success">
                <CircleCheck aria-hidden className="size-4" />
                Saved
              </span>
            ) : null}
          </div>
          {state === "failed" ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-md border border-danger px-3 py-2 text-sm text-danger"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              Not saved. {failure}
            </p>
          ) : null}
          <MagneticButton className="w-full sm:w-fit">
            <Button type="submit" disabled={state === "saving"} className="w-full sm:w-fit">
              {state === "saving" ? <Loader2 aria-hidden className="animate-spin" /> : null}
              {state === "saving" ? "Saving" : "Save profile"}
            </Button>
          </MagneticButton>
          <p className="text-xs text-muted-foreground">
            There is no account. This profile and your projects are tied to this browser. If you
            clear cookies, you lose access to them.
          </p>
        </div>
      </form>

      <StudioIdentityPreview profile={p} dirty={JSON.stringify(p) !== savedJson} />
    </div>
  );
}
