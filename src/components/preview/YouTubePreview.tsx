"use client";

import { Film } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * A YouTube-style card. It is an approximation: no YouTube logo, and AI text is
 * shown as plain text only. The card is phone width so a long title shows where
 * it would be cut off.
 */
export function YouTubePreview({
  channel,
  title,
  hashtags,
  description,
}: {
  channel: string;
  title: string;
  hashtags: string[];
  description: string;
}) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Detect whether the 2-line clamp is hiding part of the title.
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const measure = () => setCut(el.scrollHeight > el.clientHeight + 1);
    const frame = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [title]);

  const shownTags = hashtags.slice(0, 3);
  const name = channel.trim() || "Your channel";

  return (
    <section aria-labelledby="preview-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="preview-heading" className="text-[22px] leading-[30px] font-semibold">
          Preview
        </h2>
        <p className="text-xs text-muted-foreground">YouTube-style, at phone width. An approximation, not the real thing.</p>
      </div>

      <article className="mx-auto w-full max-w-[360px] overflow-hidden rounded-[10px] border border-border bg-surface">
        <div aria-hidden className="flex aspect-video items-center justify-center bg-surface-2 text-muted-foreground">
          <Film className="size-8" />
        </div>
        <div className="flex flex-col gap-2 p-3">
          {shownTags.length ? (
            <p className="truncate text-xs text-primary" data-testid="preview-tags">
              {shownTags.join(" ")}
              {hashtags.length > 3 ? ` +${hashtags.length - 3}` : ""}
            </p>
          ) : null}
          <h3
            ref={titleRef}
            data-testid="preview-title"
            className="line-clamp-2 break-words font-sans text-base leading-6 font-medium"
          >
            {title || "Your title appears here"}
          </h3>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-medium text-foreground">
              {Array.from(name)[0]?.toUpperCase()}
            </span>
            <span className="truncate">{name}</span>
          </div>
          <div className="rounded-md bg-surface-2 p-3 text-sm">
            <p
              id="preview-description"
              data-testid="preview-description"
              className={`whitespace-pre-wrap break-words ${open ? "" : "line-clamp-3"}`}
            >
              {description || "Your description appears here."}
            </p>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="preview-description"
              className="mt-1 flex min-h-11 items-center font-medium text-foreground underline-offset-4 hover:underline"
            >
              {open ? "Show less" : "Show more"}
            </button>
          </div>
        </div>
      </article>

      <p role="status" aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
        {cut ? "On a phone, this title is cut off after 2 lines." : ""}
      </p>
    </section>
  );
}
