import { deleteSaved } from "@/lib/db/queries";
import { assertSameOrigin, json, parseId, withWorkspace, type IdContext } from "@/lib/route";

export function DELETE(req: Request, ctx: IdContext) {
  return withWorkspace(req, async (ws) => {
    assertSameOrigin(req);
    await deleteSaved(ws, parseId((await ctx.params).id));
    return json({ ok: true });
  });
}
