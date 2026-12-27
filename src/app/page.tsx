import { BriefForm } from "@/components/brief/BriefForm";
import { RecentProjects } from "@/components/brief/RecentProjects";
import { PageHeader } from "@/components/layout/PageHeader";
import { CreateHud } from "@/components/scene/CreateHud";

export default function CreatePage() {
  return (
    <div className="grid gap-10 xl:min-h-[calc(100vh-6rem)] xl:grid-cols-[minmax(0,590px)_1fr] xl:items-stretch xl:gap-12">
      <div className="min-w-0">
        <PageHeader
          eyebrow="Release kit studio"
          title="Create a release kit"
          subtitle="Add a short brief. Get titles, a description and hashtags for YouTube, ready to edit."
        />
        <BriefForm />
        <RecentProjects />
      </div>

      {/* Completely open right stage exposing the full-bleed persistent 3D sculpture */}
      <div className="flex min-w-0 flex-col justify-end pb-2 xl:sticky xl:top-12 xl:h-[calc(100vh-6rem)]">
        <CreateHud />
      </div>
    </div>
  );
}
