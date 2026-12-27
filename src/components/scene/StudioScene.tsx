"use client";

import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

const StudioSculptureCanvas = dynamic(
  () => import("@/components/scene/StudioSculptureCanvas"),
  {
    ssr: false,
    loading: () => <StaticSculptureFallback />,
  },
);

let cachedWebGLSupport: boolean | null = null;

function subscribeNever(): () => void {
  return () => {};
}

function getWebGLSnapshot(): boolean {
  if (cachedWebGLSupport !== null) {
    return cachedWebGLSupport;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    cachedWebGLSupport = Boolean(gl);
    return cachedWebGLSupport;
  } catch {
    cachedWebGLSupport = false;
    return false;
  }
}

function getServerWebGLSnapshot(): boolean {
  return false;
}

function subscribeReducedMotion(callback: () => void): () => void {
  const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getServerReducedMotionSnapshot(): boolean {
  return true;
}

interface BoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // WebGL initialization failed on this device; silently show the static aperture motif.
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function StaticSculptureFallback({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex h-full w-full items-center justify-center overflow-hidden",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 55% 42%, color-mix(in srgb, var(--accent-color) 11%, transparent) 0%, color-mix(in srgb, var(--surface) 45%, transparent) 38%, transparent 72%)",
        }}
      />
      <svg
        viewBox="0 0 360 360"
        className="relative h-[82%] w-[82%] max-h-[380px] max-w-[380px]"
        fill="none"
        aria-hidden="true"
      >
        {/* Outer hairline amber cue ring */}
        <circle
          cx="180"
          cy="180"
          r="142"
          stroke="var(--accent-color)"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        {/* Brushed orbital aperture rings */}
        <ellipse
          cx="180"
          cy="180"
          rx="124"
          ry="74"
          transform="rotate(-24 180 180)"
          stroke="var(--border-strong)"
          strokeOpacity="0.7"
          strokeWidth="1.5"
        />
        <ellipse
          cx="180"
          cy="180"
          rx="102"
          ry="58"
          transform="rotate(34 180 180)"
          stroke="var(--border)"
          strokeWidth="1.5"
        />
        {/* Registration ticks */}
        <line x1="180" y1="28" x2="180" y2="42" stroke="var(--border-strong)" strokeWidth="1" />
        <line x1="180" y1="318" x2="180" y2="332" stroke="var(--border-strong)" strokeWidth="1" />
        <line x1="28" y1="180" x2="42" y2="180" stroke="var(--border-strong)" strokeWidth="1" />
        <line x1="318" y1="180" x2="332" y2="180" stroke="var(--border-strong)" strokeWidth="1" />
        {/* Concentric iris geometry */}
        <polygon
          points="180,104 246,142 246,218 180,256 114,218 114,142"
          stroke="var(--border-strong)"
          strokeOpacity="0.55"
          strokeWidth="1"
          fill="var(--surface)"
          fillOpacity="0.45"
        />
        <polygon
          points="180,136 218,180 180,224 142,180"
          stroke="var(--accent-color)"
          strokeOpacity="0.65"
          strokeWidth="1.2"
          fill="var(--bg)"
          fillOpacity="0.7"
        />
        <circle cx="180" cy="180" r="7" fill="var(--accent-color)" fillOpacity="0.85" />
      </svg>
    </div>
  );
}

export interface StudioSceneProps {
  className?: string;
}

export function StudioScene({ className }: StudioSceneProps) {
  const [expanded, setExpanded] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const webGLSupported = useSyncExternalStore(
    subscribeNever,
    getWebGLSnapshot,
    getServerWebGLSnapshot,
  );
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getServerReducedMotionSnapshot,
  );

  const handleToggle = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  const handleContextLost = useCallback(() => {
    setContextLost(true);
  }, []);

  const showLiveCanvas = webGLSupported && !contextLost;

  return (
    <figure className={cn("flex flex-col gap-3", className)}>
      <div
        role="img"
        aria-label="Dark studio cinema aperture and acoustic prism sculpture"
        className="relative flex-1 min-h-[200px] w-full overflow-hidden rounded-xl border border-border/70 bg-bg-secondary/50"
      >
        {/* Subtle tungsten radial studio wash behind sculpture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 58% 36%, color-mix(in srgb, var(--accent-glow) 10%, transparent) 0%, transparent 56%), radial-gradient(circle at 28% 76%, color-mix(in srgb, var(--surface-2) 55%, transparent) 0%, transparent 54%)",
          }}
        />

        {/* Delicate top inner cue hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent"
        />

        {/* WebGL canvas or crisp static studio fallback */}
        <div aria-hidden="true" className="relative h-full w-full">
          {showLiveCanvas ? (
            <SceneErrorBoundary fallback={<StaticSculptureFallback />}>
              <StudioSculptureCanvas
                expanded={expanded}
                onToggle={handleToggle}
                reducedMotion={reducedMotion}
                onContextLost={handleContextLost}
              />
            </SceneErrorBoundary>
          ) : (
            <StaticSculptureFallback />
          )}
        </div>

        {/* Quiet corner optical framing ticks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-3 left-3 h-2.5 w-2.5 border-t border-l border-border-strong/50"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-3 h-2.5 w-2.5 border-r border-b border-border-strong/50"
        />
      </div>

      {/* Subtle discoverable keyboard-accessible pose toggle & interaction hint */}
      {showLiveCanvas ? (
        <div className="flex items-center justify-between gap-3 px-0.5">
          <button
            type="button"
            onClick={handleToggle}
            aria-pressed={expanded}
            className="min-h-11 sm:min-h-0 rounded-sm text-left text-xs text-muted-foreground transition-[color] duration-150 ease-out hover:text-foreground"
          >
            {expanded
              ? "Aperture open · Click to tighten focus"
              : "Click sculpture to shift aperture · Move cursor to tilt"}
          </button>
          <span
            aria-hidden="true"
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full transition-[background-color,transform] duration-200 ease-out",
              expanded ? "bg-primary scale-125" : "bg-border-strong",
            )}
          />
        </div>
      ) : null}
    </figure>
  );
}
