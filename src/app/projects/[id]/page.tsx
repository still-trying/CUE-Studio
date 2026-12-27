import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ResultsWorkspace } from "@/components/results/ResultsWorkspace";
import { UUID_RE } from "@/lib/schemas";

async function Workspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  return <ResultsWorkspace projectId={id} />;
}

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p role="status" className="text-muted-foreground">Loading…</p>}>
      <Workspace params={params} />
    </Suspense>
  );
}
