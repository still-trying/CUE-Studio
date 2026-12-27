import { NextResponse } from "next/server";
import { ensureWorkspace } from "@/lib/db/queries";
import { errorResponse, PRIVATE_NO_STORE_HEADERS } from "@/lib/errors";
import { enforceSessionRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin } from "@/lib/route";
import { newWorkspaceId, readWorkspaceId, sessionCookie } from "@/lib/session";

// Creates the workspace cookie when it is missing or invalid.
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const existing = readWorkspaceId(req);
    if (existing) {
      return NextResponse.json({ ok: true }, { headers: PRIVATE_NO_STORE_HEADERS });
    }
    await enforceSessionRateLimit(req);
    const id = newWorkspaceId();
    await ensureWorkspace(id);
    const res = NextResponse.json({ ok: true }, { headers: PRIVATE_NO_STORE_HEADERS });
    res.cookies.set(sessionCookie(id));
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
