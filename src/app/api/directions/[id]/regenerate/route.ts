import { requireOwnedDirection } from "@/lib/db/queries";
import { regenerateSection } from "@/lib/generation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, json, parseId, readJson, withWorkspace, type IdContext } from "@/lib/route";
import { sectionBodySchema } from "@/lib/schemas";

export const maxDuration = 60;

export function POST(req: Request, ctx: IdContext) {
  return withWorkspace(req, async (ws) => {
    assertSameOrigin(req);
    const id = parseId((await ctx.params).id);
    await requireOwnedDirection(ws, id);
    const { section } = await readJson(req, sectionBodySchema);
    await enforceRateLimit(req);
    return json({ direction: await regenerateSection(ws, id, section) });
  });
}
