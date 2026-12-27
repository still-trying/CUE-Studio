import Link from "next/link";
import type { ReactNode } from "react";
import { CursorHalo, PageTransition } from "@/components/motion/MotionPrimitives";
import { AmbientBackdrop } from "@/components/scene/AmbientBackdrop";
import { BottomNav, SidebarNav } from "./NavLinks";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <AmbientBackdrop />
      <CursorHalo />

      <a
        href="#main"
        className="sr-only z-30 rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside
        aria-label="CUE Studio"
        className="fixed inset-y-0 left-0 z-20 hidden w-[72px] flex-col gap-8 border-r border-border bg-bg-secondary/90 px-3 py-6 backdrop-blur-md md:flex xl:w-[232px] xl:px-4"
      >
        <Link
          href="/"
          aria-label="CUE Studio, home"
          className="flex h-11 items-center justify-center rounded-md font-heading text-lg font-semibold tracking-tight transition-colors duration-150 ease-out hover:bg-surface-2/60 xl:justify-start xl:px-3"
        >
          <span aria-hidden className="mr-0 inline-block h-5 w-0.5 rounded-full bg-primary xl:mr-2.5" />
          <span className="hidden xl:inline">CUE Studio</span>
          <span className="xl:hidden">CUE</span>
        </Link>
        <SidebarNav />
      </aside>

      <main
        id="main"
        className="relative z-10 min-h-screen pb-24 md:pb-0 md:pl-[72px] xl:pl-[232px]"
      >
        <div className="mx-auto w-full max-w-[1360px] px-4 py-6 md:px-8 md:py-12">
          <PageTransition>{children}</PageTransition>
        </div>
      </main>

      <BottomNav />
    </>
  );
}
