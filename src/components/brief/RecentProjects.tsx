"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ScrollReveal } from "@/components/motion/MotionPrimitives";
import { ensureSession, listProjects } from "@/lib/api-client";
import { useRequest } from "@/lib/use-request";
import { cn } from "@/lib/utils";

/** Up to three recent projects under the form. Quiet on failure: it is a shortcut, not the main task. */
export function RecentProjects() {
  const { data } = useRequest(async () => {
    await ensureSession();
    return (await listProjects({})).slice(0, 3);
  }, "recent");
  if (!data || data.length === 0) return null;
  return (
    <ScrollReveal>
      <section aria-labelledby="recent-heading" className="mt-10 max-w-[640px] sm:mt-12">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 id="recent-heading" className="text-[20px] leading-[28px] font-semibold tracking-[-0.01em] sm:text-[22px] sm:leading-[30px]">
            Recent projects
          </h2>
          <Link
            href="/projects"
            className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 transition-colors duration-150 ease-out hover:text-foreground hover:underline"
          >
            See all
          </Link>
        </div>
        <ul className="flex flex-col gap-2">
          {data.map((p) => {
            const ready = p.status === "ready";
            return (
              <li key={p.id}>
                <Link
                  href={`/projects/${p.id}`}
                  className="group flex min-h-14 items-center justify-between gap-3 rounded-xl border border-border bg-surface/80 px-4 py-2.5 transition-[background-color,border-color] duration-150 ease-out hover:border-border-strong hover:bg-surface-2"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        ready ? "bg-success" : "bg-muted-foreground/50",
                      )}
                    />
                    <span className="truncate font-medium text-foreground">{p.title}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    <span>{ready ? "Ready" : "Draft"}</span>
                    <ChevronRight
                      aria-hidden
                      className="size-4 text-muted-foreground/70 transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-foreground"
                    />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </ScrollReveal>
  );
}
