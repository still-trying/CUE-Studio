export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden studio-atmosphere"
    >
      {/* Top aperture hairline rule */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-border-strong/40 to-transparent" />
      <div className="absolute left-1/2 top-0 h-px w-[min(36rem,72vw)] -translate-x-1/2 bg-gradient-to-r from-transparent via-primary/35 to-transparent" />

      {/* Quiet architectural registration marks on wide viewports */}
      <div className="hidden lg:block absolute top-6 right-8 h-4 w-px bg-border/60" />
      <div className="hidden lg:block absolute top-6 right-8 h-px w-4 bg-border/60" />
      <div className="hidden lg:block absolute bottom-6 right-8 h-4 w-px bg-border/45" />
      <div className="hidden lg:block absolute bottom-6 right-8 h-px w-4 bg-border/45" />
    </div>
  );
}
