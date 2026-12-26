import type { ZodType } from "zod";
import { AppError, errorResponse } from "./errors";
import { LIMITS } from "./limits";
import { UUID_RE } from "./schemas";
import { requireWorkspace } from "./session";

/** Reads a JSON body, capped in size, and validates it. */
export async function readJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > LIMITS.bodyMaxBytes) throw new AppError("VALIDATION", "Request is too large.");
  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > LIMITS.bodyMaxBytes) {
    throw new AppError("VALIDATION", "Request is too large.");
  }
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new AppError("VALIDATION", "Request body must be JSON.");
  }
  return schema.parse(data);
}

/** Validates URL search params with a Zod schema. Empty values count as missing. */
export function readQuery<T>(req: Request, schema: ZodType<T>): T {
  const params = new URL(req.url).searchParams;
  const obj: Record<string, string> = {};
  for (const [k, v] of params) if (v !== "") obj[k] = v;
  return schema.parse(obj);
}

/** An id that is not a UUID can never match a record, so it is NOT_FOUND. */
export function parseId(id: string): string {
  if (!UUID_RE.test(id)) throw new AppError("NOT_FOUND", "Not found.");
  return id;
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

/** Runs a handler for the caller's workspace and turns any error into the standard response. */
export async function withWorkspace(
  req: Request,
  handler: (workspaceId: string) => Promise<Response>,
): Promise<Response> {
  try {
    return await handler(await requireWorkspace(req));
  } catch (err) {
    return errorResponse(err);
  }
}

export interface IdContext {
  params: Promise<{ id: string }>;
}
