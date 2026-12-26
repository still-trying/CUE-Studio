import { NextResponse } from "next/server";
import { ensureWorkspace } from "@/lib/db/queries";
import { errorResponse } from "@/lib/errors";
import { newWorkspaceId, readWorkspaceId, sessionCookie } from "@/lib/session";

// Creates the workspace cookie when it is missing or invalid.
export async function POST(req: Request) {
  try {
    const existing = readWorkspaceId(req);
    const id = existing ?? newWorkspaceId();
    await ensureWorkspace(id);
    const res = NextResponse.json({ ok: true });
    if (!existing) res.cookies.set(sessionCookie(id));
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
