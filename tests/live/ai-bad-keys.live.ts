import { describe, expect, it } from "vitest";
import { GeminiProvider } from "@/lib/ai/gemini";
import { GroqProvider } from "@/lib/ai/groq";
import { runWithFallback } from "@/lib/ai/manager";
import { buildPrompt, directionsJsonSchema } from "@/lib/ai/prompt";
import { AIError } from "@/lib/ai/types";
import { directionsSchema, type Brief } from "@/lib/schemas";

// Real HTTP calls, but with deliberately invalid keys, so no quota is used.
// Proves the real error responses are classified as `auth`, which triggers the fallback.
const brief: Brief = { type: "music", title: "Test", synopsis: "An invented song for a key check.", language: "English" };
const prompt = buildPrompt(brief);
const signal = () => AbortSignal.timeout(20_000);

// Some networks (including Make's sandbox) block POSTs to these hosts. Probe first, and skip loudly.
async function status(url: string, init: RequestInit): Promise<number> {
  try {
    return (await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) })).status;
  } catch {
    return 0;
  }
}
const json = { "Content-Type": "application/json" };
const geminiReachable =
  (await status("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=bad", {
    method: "POST",
    headers: json,
    body: "{}",
  })) === 400;
const groqReachable =
  (await status("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: json, body: "{}" })) === 401;
if (!geminiReachable) console.warn("SKIPPED Gemini key checks: POST to the Gemini API is blocked or unreachable from here.");
if (!groqReachable) console.warn("SKIPPED Groq key checks: POST to the Groq API is blocked or unreachable from here.");

describe("live: invalid API keys", () => {
  it.skipIf(!geminiReachable)("Gemini rejects a bad key and it is classified as auth (not bad_request)", async () => {
    const p = new GeminiProvider("not-a-real-key", "gemini-3.1-flash-lite");
    const err = await p.generateJson(prompt, directionsJsonSchema, signal()).catch((e) => e);
    expect(err).toBeInstanceOf(AIError);
    expect((err as AIError).kind).toBe("auth");
  }, 30_000);

  it.skipIf(!groqReachable)("Groq rejects a bad key and it is classified as auth", async () => {
    const p = new GroqProvider("gsk_not_a_real_key", "openai/gpt-oss-20b");
    const err = await p.generateJson(prompt, directionsJsonSchema, signal()).catch((e) => e);
    expect(err).toBeInstanceOf(AIError);
    expect((err as AIError).kind).toBe("auth");
  }, 30_000);

  it.skipIf(!geminiReachable)("a bad Gemini key falls through to the next provider instead of failing the request", async () => {
    const bad = new GeminiProvider("not-a-real-key", "gemini-3.1-flash-lite");
    const second = { name: "groq" as const, model: "stub", generateJson: async () => ({ directions: [] }) };
    // The stub answers with invalid output, so the run ends in AI_UNAVAILABLE,
    // but only after BOTH providers were tried: the first was auth, the second ran.
    let secondCalled = false;
    second.generateJson = async () => {
      secondCalled = true;
      return { directions: [] };
    };
    await expect(runWithFallback([bad, second], prompt, directionsSchema, directionsJsonSchema)).rejects.toMatchObject({
      code: "AI_UNAVAILABLE",
    });
    expect(secondCalled).toBe(true);
  }, 40_000);
});
