import { deleteProject, getProjectView, updateProject } from "@/lib/db/queries";
import { json, parseId, readJson, withWorkspace, type IdContext } from "@/lib/route";
import { projectUpdateSchema } from "@/lib/schemas";

export function GET(req: Request, ctx: IdContext) {
  return withWorkspace(req, async (ws) => json(await getProjectView(ws, parseId((await ctx.params).id))));
}

export function PATCH(req: Request, ctx: IdContext) {
  return withWorkspace(req, async (ws) => {
    const id = parseId((await ctx.params).id);
    const update = await readJson(req, projectUpdateSchema);
    return json({ project: await updateProject(ws, id, update) });
  });
}

export function DELETE(req: Request, ctx: IdContext) {
  return withWorkspace(req, async (ws) => {
    await deleteProject(ws, parseId((await ctx.params).id));
    return json({ ok: true });
  });
}
