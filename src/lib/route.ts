import type { ZodType } from "zod";
import { AppError, errorResponse, PRIVATE_NO_STORE_HEADERS } from "./errors";
import { LIMITS } from "./limits";
import { UUID_RE } from "./schemas";
import { requireWorkspace } from "./session";

/** Rejects cross-site browser requests while allowing non-browser callers without Origin/Sec-Fetch-Site. */
export function assertSameOrigin(req: Request): void {
  const fetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite === "cross-site") {
    throw new AppError("VALIDATION", "Cross-site request rejected.");
  }
  const originHeader = req.headers.get("origin")?.trim();
  if (!originHeader) return;
  let origin: string;
  try {
    origin = new URL(originHeader).origin;
  } catch {
    throw new AppError("VALIDATION", "Cross-site request rejected.");
  }
  if (origin === "null") {
    throw new AppError("VALIDATION", "Cross-site request rejected.");
  }
  const reqUrl = new URL(req.url);
  if (origin === reqUrl.origin) return;
  const fwdHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const fwdProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (fwdHost && (!fwdProto || fwdProto === "http" || fwdProto === "https")) {
    const proto = fwdProto || reqUrl.protocol.slice(0, -1);
    try {
      if (origin === new URL(`${proto}://${fwdHost}`).origin) return;
    } catch {
      // Malformed forwarded host; fall through to rejection.
    }
  }
  throw new AppError("VALIDATION", "Cross-site request rejected.");
}

/** Reads a JSON body, capped in size, and validates it. */
export async function readJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  assertSameOrigin(req);
  const contentType = req.headers.get("content-type");
  if (contentType !== null && !contentType.toLowerCase().includes("application/json")) {
    throw new AppError("VALIDATION", "Request body must be JSON.");
  }
  const contentLength = req.headers.get("content-length");
  if (contentLength !== null) {
    const trimmed = contentLength.trim();
    if (!/^\d+$/.test(trimmed)) {
      throw new AppError("VALIDATION", "Invalid Content-Length header.");
    }
    const declared = Number(trimmed);
    if (!Number.isSafeInteger(declared) || declared > LIMITS.bodyMaxBytes) {
      throw new AppError("VALIDATION", "Request body is too large.");
    }
  }
  let raw: string;
  if (!req.body) {
    raw = "";
  } else {
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > LIMITS.bodyMaxBytes) {
          await reader.cancel().catch(() => {});
          throw new AppError("VALIDATION", "Request body is too large.");
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    raw = new TextDecoder().decode(bytes);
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
  const obj = Object.create(null) as Record<string, string>;
  for (const [k, v] of params) if (v !== "") obj[k] = v;
  return schema.parse(obj);
}

/** An id that is not a UUID can never match a record, so it is NOT_FOUND. */
export function parseId(id: string): string {
  if (!UUID_RE.test(id)) throw new AppError("NOT_FOUND", "Not found.");
  return id;
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: PRIVATE_NO_STORE_HEADERS });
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
