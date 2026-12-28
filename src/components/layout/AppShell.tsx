import Link from "next/link";
import type { ReactNode } from "react";
import { CursorHalo, PageTransition } from "@/components/motion/MotionPrimitives";
import { AmbientBackdrop } from "@/components/scene/AmbientBackdrop";
import { PersistentStudioProvider } from "@/components/scene/StudioScene";
import { BottomNav, SidebarNav } from "./NavLinks";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <PersistentStudioProvider>
      <AmbientBackdrop />
      <CursorHalo />

      <a
        href="#main"
        className="sr-only z-40 rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside
        aria-label="CUE Studio"
        className="studio-rail fixed inset-y-0 left-0 z-20 hidden w-[72px] flex-col px-3 py-6 md:flex xl:w-[238px] xl:px-4"
      >
        <Link
          href="/"
          aria-label="CUE Studio, home"
          className="group flex items-center justify-center gap-3 rounded-lg py-1.5 transition-colors duration-150 ease-out hover:bg-foreground/[0.04] xl:justify-start xl:px-2.5"
        >
          <span
            aria-hidden
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/35 bg-bg-deep/80 shadow-[inset_0_1px_0_color-mix(in_srgb,var(--accent-glow)_22%,transparent)] transition-[border-color,transform] duration-200 ease-out group-hover:border-primary/60"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none">
              <circle cx="12" cy="12" r="8.25" stroke="var(--accent-color)" strokeOpacity="0.85" strokeWidth="1.25" />
              <ellipse
                cx="12"
                cy="12"
                rx="6.2"
                ry="3.6"
                transform="rotate(-28 12 12)"
                stroke="var(--text)"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <circle cx="12" cy="12" r="2.1" fill="var(--accent-glow)" />
            </svg>
          </span>
          <span className="hidden min-w-0 flex-col xl:flex">
            <span className="font-display text-[22px] leading-none tracking-[-0.01em] text-foreground">
              CUE Studio
            </span>
            <span className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.2em] text-muted-foreground">
              Release Studio
            </span>
          </span>
        </Link>

        <div aria-hidden className="studio-grid-rule my-5" />

        <p className="mb-2 hidden px-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80 xl:block">
          Workspace
        </p>

        <SidebarNav />

        <div className="mt-auto hidden flex-col gap-2.5 pt-6 xl:flex">
          <div aria-hidden className="studio-grid-rule" />
          <div className="flex items-center gap-2 px-2.5 pt-1">
            <span aria-hidden className="size-1.5 rounded-full bg-primary/75" />
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Private workspace
            </p>
          </div>
          <p className="px-2.5 text-[11px] leading-relaxed text-muted-foreground/75">
            No sign-up. Saved in this browser&apos;s workspace cookie.
          </p>
        </div>
      </aside>

      <main
        id="main"
        className="relative z-10 min-h-screen pb-24 md:pb-0 md:pl-[72px] xl:pl-[238px]"
      >
        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-10 md:py-12">
          <PageTransition>{children}</PageTransition>
        </div>
      </main>

      <BottomNav />
    </PersistentStudioProvider>
  );
}
