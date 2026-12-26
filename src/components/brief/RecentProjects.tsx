"use client";

import Link from "next/link";
import { ensureSession, listProjects } from "@/lib/api-client";
import { useRequest } from "@/lib/use-request";

/** Up to three recent projects under the form. Quiet on failure: it is a shortcut, not the main task. */
export function RecentProjects() {
  const { data } = useRequest(async () => {
    await ensureSession();
    return (await listProjects({})).slice(0, 3);
  }, "recent");
  if (!data || data.length === 0) return null;
  return (
    <section aria-labelledby="recent-heading" className="mt-12 max-w-[640px]">
      <h2 id="recent-heading" className="mb-3 text-[22px] leading-[30px] font-semibold">Recent projects</h2>
      <ul className="flex flex-col gap-2">
        {data.map((p) => (
          <li key={p.id}>
            <Link href={`/projects/${p.id}`} className="flex min-h-14 items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-2 hover:bg-surface-2">
              <span className="truncate font-medium">{p.title}</span>
              <span className="shrink-0 text-sm text-muted-foreground">{p.status === "ready" ? "Ready" : "Draft"}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/projects" className="mt-2 inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline">See all projects</Link>
    </section>
  );
}
