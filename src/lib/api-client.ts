import type { Brief } from "./schemas";

/** Browser-side helpers. The browser only talks to our own route handlers. */

export type ClientErrorCode =
  | "VALIDATION"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "AI_UNAVAILABLE"
  | "INTERNAL"
  | "OFFLINE";

export class ClientError extends Error {
  constructor(
    readonly code: ClientErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ClientError";
  }
}

/** Short, plain messages from FLOWS.md section 9. */
const MESSAGES: Record<ClientErrorCode, string> = {
  VALIDATION: "Check the brief and try again.",
  NOT_FOUND: "Project not found.",
  RATE_LIMITED: "Too many requests. Try again in a few minutes.",
  AI_UNAVAILABLE: "Both AI services are busy. Your brief is saved.",
  INTERNAL: "Something went wrong. Try again.",
  OFFLINE: "You are offline. Your brief is still here.",
};

export function messageFor(err: unknown): string {
  return err instanceof ClientError ? MESSAGES[err.code] : MESSAGES.INTERNAL;
}

async function call<T>(url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ClientError("OFFLINE", MESSAGES.OFFLINE);
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: { code?: ClientErrorCode } } | null;
    const code = data?.error?.code && data.error.code in MESSAGES ? data.error.code : "INTERNAL";
    throw new ClientError(code, MESSAGES[code]);
  }
  return (await res.json()) as T;
}

/** Makes sure the workspace cookie exists. Call before any other request. */
export function ensureSession(): Promise<void> {
  return call("/api/session");
}

/** POST /api/projects returns `{ id }`. */
export async function createProject(brief: Brief): Promise<string> {
  const { id } = await call<{ id: string }>("/api/projects", brief);
  return id;
}

export function generateDirections(projectId: string): Promise<void> {
  return call(`/api/projects/${projectId}/generate`);
}
