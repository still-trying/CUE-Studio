import { BriefForm } from "@/components/brief/BriefForm";
import { RecentProjects } from "@/components/brief/RecentProjects";
import { PageHeader } from "@/components/layout/PageHeader";
import { StudioScene } from "@/components/scene/StudioScene";

const STUDIO_SPECS = ["3 directions", "Live preview", "Gemini → Groq fallback"] as const;

export default function CreatePage() {
  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,620px)_minmax(360px,1fr)] xl:items-start xl:gap-12">
      <div className="order-1 min-w-0">
        <PageHeader
          eyebrow="Release kit studio"
          title="Create a release kit"
          subtitle="Add a short brief. Get titles, a description and hashtags for YouTube, ready to edit."
        />
        <BriefForm />
        <RecentProjects />
      </div>

      <aside aria-label="Studio sculpture" className="order-2 min-w-0 xl:sticky xl:top-10">
        <StudioScene className="w-full sm:min-h-[300px] xl:aspect-square xl:max-h-[560px]" />
        <ul
          aria-label="Studio capabilities"
          className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-4 text-xs text-muted-foreground"
        >
          {STUDIO_SPECS.map((spec, i) => (
            <li key={spec} className="flex items-center gap-2">
              <span
                aria-hidden
                className={i === 0 ? "size-1.5 rounded-full bg-primary/80" : "size-1 rounded-full bg-border-strong"}
              />
              <span>{spec}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
