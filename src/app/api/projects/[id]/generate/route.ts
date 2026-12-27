import { requireProject } from "@/lib/db/queries";
import { generateForProject } from "@/lib/generation";
import { enforceRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, json, parseId, withWorkspace, type IdContext } from "@/lib/route";

// Two providers at 20 seconds each, plus the database.
export const maxDuration = 60;

export function POST(req: Request, ctx: IdContext) {
  return withWorkspace(req, async (ws) => {
    assertSameOrigin(req);
    const id = parseId((await ctx.params).id);
    // Ownership first: requests for someone else's project must not use up rate limit.
    await requireProject(ws, id);
    await enforceRateLimit(req);
    return json(await generateForProject(ws, id));
  });
}
