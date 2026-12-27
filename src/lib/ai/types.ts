import type { Provider } from "@/lib/schemas";

export type ErrorKind =
  | "rate_limit"
  | "unavailable"
  | "timeout"
  | "auth"
  | "invalid_output"
  | "bad_request";

export interface Prompt {
  system: string;
  user: string;
}

export interface AIProvider {
  name: Provider;
  model: string;
  generateJson(p: Prompt, jsonSchema: object, signal: AbortSignal): Promise<unknown>;
}

/** A provider failure, already sorted into a kind the manager understands. */
export class AIError extends Error {
  readonly kind: ErrorKind;

  constructor(kind: ErrorKind, message: string) {
    super(message);
    this.name = "AIError";
    this.kind = kind;
  }
}

/** Kinds after which the next provider is tried. `bad_request` is our bug, so it stops. */
export const FALLBACK_KINDS: ReadonlySet<ErrorKind> = new Set([
  "rate_limit",
  "unavailable",
  "timeout",
  "auth",
  "invalid_output",
]);

/** Maps an HTTP status from a provider to an ErrorKind. */
export function classifyStatus(status: number | undefined, message = ""): ErrorKind {
  if (status === 429) return "rate_limit";
  if (status === 401 || status === 403) return "auth";
  if (status === 408 || status === 504) return "timeout";
  // Gemini reports a bad key as 400 INVALID_ARGUMENT, not 401.
  if (status === 400 && /API_KEY_INVALID|API key not valid|API_KEY_EXPIRED|API_KEY_SERVICE_BLOCKED/i.test(message)) return "auth";
  if (status === 400 || status === 422) return "bad_request";
  // 404 usually means a retired model: the other provider can still answer.
  return "unavailable";
}
