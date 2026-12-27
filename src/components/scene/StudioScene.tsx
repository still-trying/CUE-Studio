"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import {
  Component,
  createContext,
  Suspense,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

const StudioSculptureCanvas = dynamic(
  () => import("@/components/scene/StudioSculptureCanvas"),
  {
    ssr: false,
    loading: () => null,
  },
);

let cachedWebGLSupport: boolean | null = null;

function subscribeNever(): () => void {
  return () => {};
}

function getWebGLSnapshot(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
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

function subscribeReducedMotion(callback: () => void): () => void {
  const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

interface StudioSceneContextValue {
  expanded: boolean;
  toggle: () => void;
  active: boolean;
}

const StudioSceneContext = createContext<StudioSceneContextValue>({
  expanded: false,
  toggle: () => {},
  active: false,
});

export function useStudioScene() {
  return useContext(StudioSceneContext);
}

function PersistentBackdropInner({
  expanded,
  onToggle,
  active,
  reducedMotion,
  onContextLost,
}: {
  expanded: boolean;
  onToggle: () => void;
  active: boolean;
  reducedMotion: boolean;
  onContextLost: () => void;
}) {
  const pathname = usePathname();
  const isCreate = pathname === "/";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "fixed inset-0 z-0 overflow-hidden studio-atmosphere transition-[filter,opacity] duration-700 ease-out",
        !isCreate && "pointer-events-none",
      )}
    >
      <div
        className={cn(
          "h-full w-full transition-[filter,opacity,transform] duration-700 ease-out",
          isCreate
            ? "opacity-100 blur-0"
            : "opacity-65 blur-[6px] scale-[1.03]",
        )}
      >
        {active ? (
          <SceneErrorBoundary>
            <StudioSculptureCanvas
              isCreateRoute={isCreate}
              expanded={expanded}
              reducedMotion={reducedMotion}
              onToggle={onToggle}
              onContextLost={onContextLost}
            />
          </SceneErrorBoundary>
        ) : null}
      </div>

      {/* Subtle readability scrim on mobile or secondary pages so text always pops */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 transition-opacity duration-700 ease-out",
          isCreate ? "opacity-35 xl:opacity-0" : "opacity-55",
        )}
        style={{
          background:
            "radial-gradient(circle at 28% 36%, color-mix(in srgb, var(--bg-deep) 78%, transparent) 0%, transparent 72%)",
        }}
      />
    </div>
  );
}

/** Provides the full-viewport persistent 3D backdrop and pose control across all routes. */
export function PersistentStudioProvider({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const webGLSupported = useSyncExternalStore(
    subscribeNever,
    getWebGLSnapshot,
    () => false,
  );
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );

  const toggle = useCallback(() => setExpanded((v) => !v), []);
  const handleContextLost = useCallback(() => setContextLost(true), []);
  const active = webGLSupported && !contextLost;

  return (
    <StudioSceneContext.Provider value={{ expanded, toggle, active }}>
      <Suspense fallback={<div aria-hidden="true" className="fixed inset-0 z-0 studio-atmosphere" />}>
        <PersistentBackdropInner
          expanded={expanded}
          onToggle={toggle}
          active={active}
          reducedMotion={reducedMotion}
          onContextLost={handleContextLost}
        />
      </Suspense>
      {children}
    </StudioSceneContext.Provider>
  );
}
