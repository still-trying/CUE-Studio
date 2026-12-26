import { Suspense } from "react";
import { ResultsWorkspace } from "@/components/results/ResultsWorkspace";

async function Workspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ResultsWorkspace projectId={id} />;
}

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p role="status" className="text-muted-foreground">Loading…</p>}>
      <Workspace params={params} />
    </Suspense>
  );
}
