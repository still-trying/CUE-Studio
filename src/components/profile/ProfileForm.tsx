"use client";

import { CircleAlert, CircleCheck, Loader2, Plus, X } from "lucide-react";
import { useState } from "react";
import { MagneticButton } from "@/components/motion/MotionPrimitives";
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

function ProfileEditor({ initial }: { initial: ProfileDTO }) {
  const [p, setP] = useState<ProfileDTO>(initial);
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
      requestAnimationFrame(() => document.getElementById(`profile-${first.replace(/\./g, "-")}`)?.focus());
      return;
    }
    setState("saving");
    try {
      const saved = await putProfile(profileSchema.parse(p));
      setP(saved);
      setState("saved");
    } catch (err) {
      // Input stays as typed.
      setFailure(messageFor(err));
      setState("failed");
    }
  }

  const setLink = (i: number, key: "label" | "url", value: string) =>
    change({ ...p, links: p.links.map((l, j) => (j === i ? { ...l, [key]: value } : l)) });

  return (
    <form onSubmit={onSubmit} noValidate className="studio-panel flex max-w-[640px] flex-col gap-6 rounded-xl p-5 sm:p-7">
      <Field id="profile-studioName" label="Studio name" hint="Shown on the preview as your channel." error={errors.studioName}
        count={{ value: countChars(p.studioName), max: LIMITS.profileNameMax }}>
        <Input id="profile-studioName" value={p.studioName} onChange={(e) => change({ ...p, studioName: e.target.value })}
          {...describedBy("profile-studioName", true, Boolean(errors.studioName))} autoComplete="organization" />
      </Field>

      <fieldset className="flex flex-col gap-4 border-t border-border pt-6">
        <legend className="mb-1 text-sm font-medium text-foreground">Links</legend>
        <p className="text-xs text-muted-foreground">
          Added to the end of every description. Up to {LIMITS.profileLinksMax}. Links must start with https://
        </p>
        {p.links.map((l, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-lg border border-border bg-bg-secondary/60 p-4">
            <Field id={`profile-links-${i}-label`} label={`Link ${i + 1} label`} error={errors[`links.${i}.label`]}>
              <Input id={`profile-links-${i}-label`} value={l.label} placeholder="Website" onChange={(e) => setLink(i, "label", e.target.value)}
                {...describedBy(`profile-links-${i}-label`, false, Boolean(errors[`links.${i}.label`]))} autoComplete="off" />
            </Field>
            <Field id={`profile-links-${i}-url`} label={`Link ${i + 1} address`} error={errors[`links.${i}.url`]}>
              <Input id={`profile-links-${i}-url`} value={l.url} placeholder="https://" inputMode="url" onChange={(e) => setLink(i, "url", e.target.value)}
                {...describedBy(`profile-links-${i}-url`, false, Boolean(errors[`links.${i}.url`]))} autoComplete="off" />
            </Field>
            <Button type="button" variant="ghost" size="sm" className="w-fit" onClick={() => change({ ...p, links: p.links.filter((_, j) => j !== i) })} aria-label={`Remove link ${i + 1}`}>
              <X aria-hidden />
              Remove
            </Button>
          </div>
        ))}
        <Button type="button" variant="secondary" className="w-fit" disabled={p.links.length >= LIMITS.profileLinksMax}
          onClick={() => change({ ...p, links: [...p.links, { label: "", url: "https://" }] })}>
          <Plus aria-hidden />
          Add link
        </Button>
      </fieldset>

      <div className="flex flex-col gap-6 border-t border-border pt-6">
        <Field id="profile-defaultLanguage" label="Default language" required error={errors.defaultLanguage} hint="Pre-fills the language on new briefs.">
          <Input id="profile-defaultLanguage" value={p.defaultLanguage} onChange={(e) => change({ ...p, defaultLanguage: e.target.value })}
            {...describedBy("profile-defaultLanguage", true, Boolean(errors.defaultLanguage))} autoComplete="off" />
        </Field>

        <Field id="profile-defaultTone" label="Default tone" hint="For example, warm and direct. The AI follows it." error={errors.defaultTone}
          count={{ value: countChars(p.defaultTone), max: LIMITS.profileToneMax }}>
          <Input id="profile-defaultTone" value={p.defaultTone} onChange={(e) => change({ ...p, defaultTone: e.target.value })}
            {...describedBy("profile-defaultTone", true, Boolean(errors.defaultTone))} autoComplete="off" />
        </Field>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-6">
        <p id="profile-hashtags-label" className="text-sm font-medium text-foreground">Regular hashtags</p>
        <p id="profile-hashtags-hint" className="text-xs text-muted-foreground">
          Always added first. Up to {LIMITS.profileHashtagsMax}; the final list is capped at {LIMITS.hashtagsFinalMax}.
        </p>
        <HashtagEditor
          tags={p.hashtags}
          onChange={(hashtags) => change({ ...p, hashtags })}
          max={LIMITS.profileHashtagsMax}
          invalid={Boolean(errors.hashtags)}
          describedBy={errors.hashtags ? "profile-hashtags-hint profile-hashtags-err" : "profile-hashtags-hint"}
        />
        {errors.hashtags ? (
          <p id="profile-hashtags-err" role="alert" className="flex items-center gap-1.5 text-xs text-danger"><CircleAlert aria-hidden className="size-4" />{errors.hashtags}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-6">
        <div role="status" aria-live="polite" className="min-h-6 text-sm">
          {state === "saved" ? (
            <span className="flex items-center gap-2 text-success"><CircleCheck aria-hidden className="size-4" />Saved</span>
          ) : null}
        </div>
        {state === "failed" ? (
          <p role="alert" className="flex items-start gap-2 rounded-md border border-danger px-3 py-2 text-sm text-danger">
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
          There is no account. This profile and your projects are tied to this browser. If you clear cookies, you lose access to them.
        </p>
      </div>
    </form>
  );
}
