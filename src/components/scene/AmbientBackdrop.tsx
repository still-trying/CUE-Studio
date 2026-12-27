export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
    >
      {/* Top aperture hairline rule */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-foreground/15 to-transparent" />
      <div className="absolute left-1/2 top-0 h-px w-[min(42rem,74vw)] -translate-x-1/2 bg-gradient-to-r from-transparent via-primary/45 to-transparent" />

      {/* Subtle architectural viewport framing marks on wide screens */}
      <div className="hidden lg:block absolute top-6 right-7 h-5 w-px bg-foreground/12" />
      <div className="hidden lg:block absolute top-6 right-7 h-px w-5 bg-foreground/12" />
      <div className="hidden lg:block absolute bottom-6 right-7 h-5 w-px bg-foreground/10" />
      <div className="hidden lg:block absolute bottom-6 right-7 h-px w-5 bg-foreground/10" />

      {/* Film-grain texture layer to eliminate flat dark banding */}
      <div className="studio-grain absolute inset-0" />
    </div>
  );
}
