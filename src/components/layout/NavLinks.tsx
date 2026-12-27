"use client";

import { motion } from "framer-motion";
import { Bookmark, Building2, FolderOpen, SquarePen, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";

const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Create", icon: SquarePen },
  { href: "/projects", label: "Projects", icon: FolderOpen },
  { href: "/saved", label: "Saved", icon: Bookmark },
  { href: "/profile", label: "Studio Profile", icon: Building2 },
];

const CUE_SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Sidebar on tablet and desktop; icon-only until 1200 px. */
export function SidebarNav() {
  // usePathname reads request data, so it sits inside Suspense. The fallback is the same nav with no active item.
  return (
    <Suspense fallback={<SidebarItems pathname="" />}>
      <SidebarNavLive />
    </Suspense>
  );
}

function SidebarNavLive() {
  return <SidebarItems pathname={usePathname()} />;
}

function SidebarItems({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            title={label}
            className={cn(
              "relative flex h-11 items-center justify-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-150 ease-out xl:justify-start",
              active
                ? "bg-surface-2 text-foreground"
                : "text-muted-foreground hover:bg-surface-2/60 hover:text-foreground",
            )}
          >
            {active ? (
              <motion.span
                layoutId="sidebar-cue"
                aria-hidden
                transition={CUE_SPRING}
                className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary"
              />
            ) : null}
            <Icon aria-hidden className={cn("size-[18px] shrink-0", active && "text-primary")} />
            <span className="sr-only xl:not-sr-only">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Bottom bar under 768 px. */
export function BottomNav() {
  return (
    <Suspense fallback={<BottomItems pathname="" />}>
      <BottomNavLive />
    </Suspense>
  );
}

function BottomNavLive() {
  return <BottomItems pathname={usePathname()} />;
}

function BottomItems({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-bg-secondary/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="grid grid-cols-4">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-xs font-medium transition-colors duration-150 ease-out",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="bottom-cue"
                    aria-hidden
                    transition={CUE_SPRING}
                    className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-primary"
                  />
                ) : null}
                <Icon aria-hidden className="size-5" />
                <span className="max-w-full truncate">{label === "Studio Profile" ? "Profile" : label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
