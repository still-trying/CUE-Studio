import { ZodError } from "zod";

/** API error codes and statuses (ARCHITECTURE.md section 5). */
export const ERROR_STATUS = {
  VALIDATION: 400,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  AI_UNAVAILABLE: 503,
  INTERNAL: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
} as const;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = ERROR_STATUS[code];
  }
}

/** Turns any thrown value into the standard `{ error: { code, message } }` response. */
export function errorResponse(err: unknown): Response {
  if (err instanceof AppError) {
    const headers: HeadersInit =
      err.code === "RATE_LIMITED"
        ? { ...PRIVATE_NO_STORE_HEADERS, "Retry-After": "600" }
        : PRIVATE_NO_STORE_HEADERS;
    return Response.json(
      { error: { code: err.code, message: err.message } },
      { status: err.status, headers },
    );
  }
  if (err instanceof ZodError) {
    const message = err.issues[0]?.message ?? "Invalid request.";
    return Response.json(
      { error: { code: "VALIDATION", message } },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
  // Log the kind of failure only; messages can carry connection strings or user text.
  console.error("[internal]", err instanceof Error ? err.name : "unknown error");
  return Response.json(
    { error: { code: "INTERNAL", message: "Something went wrong." } },
    { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
  );
}
