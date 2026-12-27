export function PageHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <header className="mb-7 flex flex-col gap-2.5 md:mb-9">
      {eyebrow ? (
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="font-display text-[42px] leading-[1.02] font-normal tracking-[-0.02em] text-foreground sm:text-[54px]">
        {title}
      </h1>
      {subtitle ? (
        <p className="max-w-[60ch] text-balance text-base leading-relaxed text-muted-foreground">
          {subtitle}
        </p>
      ) : null}
    </header>
  );
}
