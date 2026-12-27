"use client";

import { motion, MotionConfig, useMotionValue, useSpring } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { usePathname } from "next/navigation";
import { type PointerEvent as ReactPointerEvent, type ReactNode, Suspense, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const SPRING_MAGNETIC = { stiffness: 320, damping: 24, mass: 0.5 } as const;
const SPRING_TILT = { stiffness: 260, damping: 26, mass: 0.6 } as const;

function canUseFineMotion(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Root motion configuration respecting user reduced-motion preferences. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/** Gentle magnetic pointer pull for primary actions on desktop fine pointers. */
export function MagneticButton({
  children,
  className,
  strength = 0.22,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, SPRING_MAGNETIC);
  const springY = useSpring(y, SPRING_MAGNETIC);

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!canUseFineMotion() || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    x.set(dx * strength);
    y.set(dy * strength);
  }

  function handlePointerLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
      style={{ x: springX, y: springY }}
      className={cn("inline-flex", className)}
    >
      {children}
    </motion.div>
  );
}

/** Subtle 3D perspective tilt with pointer-tracking hairline specular sheen. */
export function TiltCard({
  children,
  className,
  maxTilt = 5,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const springRotateX = useSpring(rotateX, SPRING_TILT);
  const springRotateY = useSpring(rotateY, SPRING_TILT);

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!canUseFineMotion() || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    rotateX.set((0.5 - py) * 2 * maxTilt);
    rotateY.set((px - 0.5) * 2 * maxTilt);
    ref.current.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    ref.current.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    if (sheenRef.current) sheenRef.current.style.opacity = "1";
  }

  function handlePointerLeave() {
    rotateX.set(0);
    rotateY.set(0);
    if (sheenRef.current) sheenRef.current.style.opacity = "0";
  }

  return (
    <motion.div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
      style={{
        rotateX: springRotateX,
        rotateY: springRotateY,
        transformPerspective: 960,
      }}
      className={cn("relative will-change-transform", className)}
    >
      {children}
      <div
        ref={sheenRef}
        aria-hidden
        style={{ opacity: 0 }}
        className="tilt-card-sheen pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300 ease-out"
      />
    </motion.div>
  );
}

/** Subtle GSAP ScrollTrigger fade-and-rise reveal with reduced-motion bypass. */
export function ScrollReveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.48,
          delay,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: el,
            start: "top 94%",
            once: true,
          },
        },
      );
    }, ref);

    return () => {
      ctx.revert();
    };
  }, [delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Short non-blocking route transition keyed by pathname inside Suspense. */
export function PageTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Suspense fallback={<div className={className}>{children}</div>}>
      <PageTransitionLive className={className}>{children}</PageTransitionLive>
    </Suspense>
  );
}

function PageTransitionLive({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <motion.div
      key={pathname}
      className={className}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Subtle desktop-only warm radial pointer halo rendered strictly with tokens. */
export function CursorHalo() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canUseFineMotion()) return;

    let rafId = 0;
    let nextX = 0;
    let nextY = 0;

    function flush() {
      rafId = 0;
      if (!el) return;
      el.style.setProperty("--halo-x", `${nextX}px`);
      el.style.setProperty("--halo-y", `${nextY}px`);
      el.style.opacity = "1";
    }

    function handlePointerMove(event: PointerEvent) {
      nextX = event.clientX;
      nextY = event.clientY;
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(flush);
      }
    }

    function handleHide() {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (el) el.style.opacity = "0";
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("pointerleave", handleHide);
    window.addEventListener("blur", handleHide);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerleave", handleHide);
      window.removeEventListener("blur", handleHide);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      style={{
        opacity: 0,
        background:
          "radial-gradient(520px circle at var(--halo-x, 50%) var(--halo-y, 20%), color-mix(in srgb, var(--accent-glow) 6%, transparent), transparent 66%)",
      }}
      className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500 ease-out"
    />
  );
}
