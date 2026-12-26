import type { ZodType } from "zod";
import { AppError } from "@/lib/errors";
import { LIMITS } from "@/lib/limits";
import type { Provider } from "@/lib/schemas";
import { GeminiProvider } from "./gemini";
import { GroqProvider } from "./groq";
import {
  AIError,
  FALLBACK_KINDS,
  type AIProvider,
  type ErrorKind,
  type Prompt,
} from "./types";

export interface RunResult<T> {
  data: T;
  provider: Provider;
  model: string;
}

/** Calls one provider with a hard time limit and validates what comes back. */
async function attempt<T>(
  provider: AIProvider,
  prompt: Prompt,
  schema: ZodType<T>,
  jsonSchema: object,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new AIError("timeout", `${provider.name} did not answer in ${timeoutMs} ms`));
    }, timeoutMs);
  });

  try {
    const raw = await Promise.race([
      provider.generateJson(prompt, jsonSchema, controller.signal),
      timeout,
    ]);
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      throw new AIError("invalid_output", `${provider.name} returned output that failed validation`);
    }
    return parsed.data;
  } finally {
    clearTimeout(timer);
  }
}

function kindOf(err: unknown): ErrorKind {
  return err instanceof AIError ? err.kind : "unavailable";
}

/**
 * Tries each provider in order. Moves on after a fallback-eligible failure,
 * stops at `bad_request`, and throws AI_UNAVAILABLE if all fail.
 */
export async function runWithFallback<T>(
  providers: AIProvider[],
  prompt: Prompt,
  schema: ZodType<T>,
  jsonSchema: object,
  options: { timeoutMs?: number } = {},
): Promise<RunResult<T>> {
  const timeoutMs = options.timeoutMs ?? LIMITS.aiTimeoutMs;

  for (const provider of providers) {
    try {
      const data = await attempt(provider, prompt, schema, jsonSchema, timeoutMs);
      return { data, provider: provider.name, model: provider.model };
    } catch (err) {
      const kind = kindOf(err);
      // Log the provider and kind only. Never log keys or user text.
      const level = kind === "auth" ? "AUTH FAILURE (check the API key)" : "failure";
      console.error(`[ai] ${provider.name} ${level}: ${kind}`);
      if (!FALLBACK_KINDS.has(kind)) {
        throw new AppError("INTERNAL", "The AI request was rejected as malformed.");
      }
    }
  }
  throw new AppError("AI_UNAVAILABLE", "Both AI services are busy.");
}

/** Gemini first, Groq as the fallback. Keys come from server env only. */
export function getProviders(env: NodeJS.ProcessEnv = process.env): AIProvider[] {
  return [
    new GeminiProvider(env.APP_GEMINI_API_KEY, env.GEMINI_MODEL || "gemini-3.1-flash-lite"),
    new GroqProvider(env.GROQ_API_KEY, env.GROQ_MODEL || "openai/gpt-oss-20b"),
  ];
}
