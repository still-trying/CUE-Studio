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
    <header className="mb-7 flex flex-col gap-2.5 md:mb-10">
      {eyebrow ? (
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="text-[32px] leading-[1.08] font-semibold tracking-[-0.025em] sm:text-[44px]">
        {title}
      </h1>
      {subtitle ? (
        <p className="max-w-[68ch] text-balance text-base leading-relaxed text-muted-foreground">
          {subtitle}
        </p>
      ) : null}
    </header>
  );
}
