import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { AppError } from "./errors";
import { UUID_RE } from "./schemas";

export const COOKIE_NAME = "cue_ws";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function getSecret(): string {
  const secret = process.env.COOKIE_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("COOKIE_SECRET must be set to at least 32 characters");
  }
  return secret;
}

function getPreviousSecret(): string | null {
  const prev = process.env.COOKIE_SECRET_PREVIOUS;
  return prev && prev.length >= 32 ? prev : null;
}

function sign(id: string, secret: string): string {
  return createHmac("sha256", secret).update(id).digest("base64url");
}

function matchesSecret(id: string, sig: string, secret: string): boolean {
  const expected = Buffer.from(sign(id, secret));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Cookie value: `<workspace uuid>.<hmac>`. */
export function signWorkspaceId(id: string, secret: string = getSecret()): string {
  return `${id}.${sign(id, secret)}`;
}

/** Returns the workspace id if the signature is valid, otherwise null. */
export function verifyCookieValue(value: string, secret?: string): string | null {
  const primary = secret ?? getSecret();
  const parts = value.split(".");
  if (parts.length !== 2) return null;
  const [id, sig] = parts;
  if (!UUID_RE.test(id) || !sig) return null;
  if (matchesSecret(id, sig, primary)) return id;
  if (secret === undefined) {
    const previous = getPreviousSecret();
    if (previous && matchesSecret(id, sig, previous)) return id;
  }
  return null;
}

function cookieValue(req: Request, name: string): string | null {
  const header = req.headers.get("cookie");
  if (!header) return null;
  let found: string | null = null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > -1 && part.slice(0, i).trim() === name) {
      // Reject duplicate cookies to prevent cookie-tossing shadowing.
      if (found !== null) return null;
      found = part.slice(i + 1).trim();
    }
  }
  return found;
}

/** Workspace id from a valid signed cookie, or null. */
export function readWorkspaceId(req: Request): string | null {
  const value = cookieValue(req, COOKIE_NAME);
  return value ? verifyCookieValue(value) : null;
}

/** The workspace every query must be scoped to. */
export async function requireWorkspace(req: Request): Promise<string> {
  const id = readWorkspaceId(req);
  if (!id) throw new AppError("VALIDATION", "Session missing. Reload the page.");
  return id;
}

export function newWorkspaceId(): string {
  return randomUUID();
}

/** Arguments for `response.cookies.set(...)`. */
export function sessionCookie(id: string) {
  return {
    name: COOKIE_NAME,
    value: signWorkspaceId(id),
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  };
}
