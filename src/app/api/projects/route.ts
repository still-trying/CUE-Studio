import { createProject, listProjects } from "@/lib/db/queries";
import { json, readJson, readQuery, withWorkspace } from "@/lib/route";
import { briefSchema, listQuerySchema } from "@/lib/schemas";

export function GET(req: Request) {
  return withWorkspace(req, async (ws) => {
    const filter = readQuery(req, listQuerySchema);
    return json({ projects: await listProjects(ws, filter) });
  });
}

export function POST(req: Request) {
  return withWorkspace(req, async (ws) => {
    const brief = await readJson(req, briefSchema);
    return json({ id: await createProject(ws, brief) }, 201);
  });
}
