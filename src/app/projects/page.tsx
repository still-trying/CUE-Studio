import { PageHeader } from "@/components/layout/PageHeader";
import { ProjectList } from "@/components/projects/ProjectList";

export default function ProjectsPage() {
  return (
    <>
      <PageHeader title="Projects" subtitle="Your briefs and results, newest first." />
      <ProjectList />
    </>
  );
}
