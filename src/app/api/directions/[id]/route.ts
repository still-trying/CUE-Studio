import { patchDirection } from "@/lib/db/queries";
import { json, parseId, readJson, withWorkspace, type IdContext } from "@/lib/route";
import { directionPatchSchema } from "@/lib/schemas";

export function PATCH(req: Request, ctx: IdContext) {
  return withWorkspace(req, async (ws) => {
    const id = parseId((await ctx.params).id);
    const patch = await readJson(req, directionPatchSchema);
    return json({ direction: await patchDirection(ws, id, patch) });
  });
}
