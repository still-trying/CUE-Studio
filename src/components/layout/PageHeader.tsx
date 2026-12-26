export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6 flex flex-col gap-2 md:mb-8">
      <h1 className="text-[32px] leading-10 font-semibold">{title}</h1>
      {subtitle ? <p className="max-w-[640px] text-muted-foreground">{subtitle}</p> : null}
    </header>
  );
}
