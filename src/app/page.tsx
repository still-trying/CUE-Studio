import { BriefForm } from "@/components/brief/BriefForm";
import { RecentProjects } from "@/components/brief/RecentProjects";
import { PageHeader } from "@/components/layout/PageHeader";

export default function CreatePage() {
  return (
    <>
      <PageHeader
        title="Create a release kit"
        subtitle="Add a short brief. Get titles, a description and hashtags for YouTube, ready to edit."
      />
      <BriefForm />
      <RecentProjects />
    </>
  );
}
