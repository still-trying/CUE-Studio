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
        className="fixed inset-y-0 left-0 z-20 hidden w-[72px] flex-col gap-8 border-r border-foreground/[0.07] bg-background/60 px-3 py-6 backdrop-blur-xl md:flex xl:w-[232px] xl:px-4"
      >
        <Link
          href="/"
          aria-label="CUE Studio, home"
          className="flex h-11 items-center justify-center rounded-md transition-colors duration-150 ease-out hover:bg-foreground/[0.04] xl:justify-start xl:px-3"
        >
          <span aria-hidden className="mr-0 inline-block h-5 w-0.5 rounded-full bg-primary xl:mr-2.5" />
          <span className="hidden font-display text-2xl tracking-[-0.01em] text-foreground xl:inline">
            CUE Studio
          </span>
          <span className="font-display text-xl xl:hidden">C</span>
        </Link>
        <SidebarNav />
      </aside>

      <main
        id="main"
        className="relative z-10 min-h-screen pb-24 md:pb-0 md:pl-[72px] xl:pl-[232px]"
      >
        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-10 md:py-12">
          <PageTransition>{children}</PageTransition>
        </div>
      </main>

      <BottomNav />
    </PersistentStudioProvider>
  );
}
