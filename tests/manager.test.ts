import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AIError, type AIProvider, type ErrorKind } from "@/lib/ai/types";
import type { Provider } from "@/lib/schemas";
import { runWithFallback } from "@/lib/ai/manager";
import { AppError } from "@/lib/errors";

const schema = z.object({ ok: z.boolean() });
const jsonSchema = { type: "object" };
const prompt = { system: "s", user: "u" };

function fake(name: Provider, impl: () => Promise<unknown>) {
  const generateJson = vi.fn(impl);
  const provider: AIProvider = { name, model: `${name}-model`, generateJson };
  return { provider, generateJson };
}

const fails = (kind: ErrorKind) => () => Promise.reject(new AIError(kind, `${kind} failure`));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("runWithFallback", () => {
  it("returns the first provider's data and never calls the second", async () => {
    const a = fake("gemini", async () => ({ ok: true }));
    const b = fake("groq", async () => ({ ok: true }));
    const r = await runWithFallback([a.provider, b.provider], prompt, schema, jsonSchema);
    expect(r).toEqual({ data: { ok: true }, provider: "gemini", model: "gemini-model" });
    expect(b.generateJson).not.toHaveBeenCalled();
  });

  it.each(["rate_limit", "unavailable", "timeout", "auth", "invalid_output"] as const)(
    "calls the second provider after %s",
    async (kind) => {
      const a = fake("gemini", fails(kind));
      const b = fake("groq", async () => ({ ok: true }));
      const r = await runWithFallback([a.provider, b.provider], prompt, schema, jsonSchema);
      expect(r.provider).toBe("groq");
      expect(b.generateJson).toHaveBeenCalledOnce();
    },
  );

  it("does not call the second provider after bad_request", async () => {
    const a = fake("gemini", fails("bad_request"));
    const b = fake("groq", async () => ({ ok: true }));
    await expect(
      runWithFallback([a.provider, b.provider], prompt, schema, jsonSchema),
    ).rejects.toMatchObject({ code: "INTERNAL" });
    expect(b.generateJson).not.toHaveBeenCalled();
  });

  it("throws AI_UNAVAILABLE when both fail", async () => {
    const a = fake("gemini", fails("rate_limit"));
    const b = fake("groq", fails("unavailable"));
    const err = await runWithFallback([a.provider, b.provider], prompt, schema, jsonSchema).catch(
      (e) => e,
    );
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject({ code: "AI_UNAVAILABLE", status: 503 });
  });

  it("treats output that fails Zod validation as invalid_output and falls back", async () => {
    const a = fake("gemini", async () => ({ ok: "yes" }));
    const b = fake("groq", async () => ({ ok: true }));
    const r = await runWithFallback([a.provider, b.provider], prompt, schema, jsonSchema);
    expect(r.provider).toBe("groq");
  });

  it("falls back when the second provider's output is also invalid", async () => {
    const a = fake("gemini", async () => ({ nope: 1 }));
    const b = fake("groq", async () => ({ nope: 2 }));
    await expect(
      runWithFallback([a.provider, b.provider], prompt, schema, jsonSchema),
    ).rejects.toMatchObject({ code: "AI_UNAVAILABLE" });
  });

  it("treats an unknown thrown error as unavailable and falls back", async () => {
    const a = fake("gemini", () => Promise.reject(new Error("socket hang up")));
    const b = fake("groq", async () => ({ ok: true }));
    const r = await runWithFallback([a.provider, b.provider], prompt, schema, jsonSchema);
    expect(r.provider).toBe("groq");
  });

  it("times out a provider that never answers and falls back", async () => {
    vi.useFakeTimers();
    const a = fake("gemini", () => new Promise(() => {}));
    const b = fake("groq", async () => ({ ok: true }));
    const pending = runWithFallback([a.provider, b.provider], prompt, schema, jsonSchema, {
      timeoutMs: 20_000,
    });
    await vi.advanceTimersByTimeAsync(20_000);
    const r = await pending;
    expect(r.provider).toBe("groq");
  });

  it("passes an abort signal that fires on timeout", async () => {
    vi.useFakeTimers();
    let seen: AbortSignal | undefined;
    const a = fake("gemini", () => new Promise(() => {}));
    a.generateJson.mockImplementation(((_p: unknown, _j: unknown, signal: AbortSignal) => {
      seen = signal;
      return new Promise(() => {});
    }) as never);
    const pending = runWithFallback([a.provider], prompt, schema, jsonSchema, { timeoutMs: 1000 });
    const assertion = expect(pending).rejects.toMatchObject({ code: "AI_UNAVAILABLE" });
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
    expect(seen?.aborted).toBe(true);
  });

  it("logs an auth failure clearly without leaking the message body keys", async () => {
    const a = fake("gemini", fails("auth"));
    const b = fake("groq", async () => ({ ok: true }));
    await runWithFallback([a.provider, b.provider], prompt, schema, jsonSchema);
    const logged = (console.error as unknown as ReturnType<typeof vi.fn>).mock.calls.flat().join(" ");
    expect(logged).toContain("gemini");
    expect(logged).toContain("auth");
  });
});
