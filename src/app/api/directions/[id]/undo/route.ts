import { undoSection } from "@/lib/db/queries";
import { json, parseId, readJson, withWorkspace, type IdContext } from "@/lib/route";
import { sectionBodySchema } from "@/lib/schemas";

export function POST(req: Request, ctx: IdContext) {
  return withWorkspace(req, async (ws) => {
    const id = parseId((await ctx.params).id);
    const { section } = await readJson(req, sectionBodySchema);
    return json({ direction: await undoSection(ws, id, section) });
  });
}
