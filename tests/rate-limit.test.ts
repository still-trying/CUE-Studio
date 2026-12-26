import { describe, expect, it } from "vitest";
import { checkRateLimit, getClientIp, hashIp, type RateStore } from "@/lib/rate-limit";

function memoryStore(): RateStore & { size: () => number } {
  const m = new Map<string, number>();
  return {
    async increment(key, windowStart) {
      const k = `${key}|${windowStart.toISOString()}`;
      const n = (m.get(k) ?? 0) + 1;
      m.set(k, n);
      return n;
    },
    size: () => m.size,
  };
}

const t0 = new Date("2026-03-10T12:00:00Z");
const minutesLater = (m: number) => new Date(t0.getTime() + m * 60_000);

describe("checkRateLimit", () => {
  it("allows 10 requests and refuses the 11th in 10 minutes", async () => {
    const store = memoryStore();
    for (let i = 1; i <= 10; i++) expect(await checkRateLimit("ip-a", store, minutesLater(i % 9))).toBe(true);
    expect(await checkRateLimit("ip-a", store, minutesLater(9))).toBe(false);
  });

  it("allows the same IP again in the next 10 minute window", async () => {
    const store = memoryStore();
    for (let i = 0; i < 11; i++) await checkRateLimit("ip-a", store, t0);
    expect(await checkRateLimit("ip-a", store, minutesLater(10))).toBe(true);
  });

  it("counts each IP separately", async () => {
    const store = memoryStore();
    for (let i = 0; i < 11; i++) await checkRateLimit("ip-a", store, t0);
    expect(await checkRateLimit("ip-b", store, t0)).toBe(true);
  });

  it("refuses everyone after 200 requests in a day", async () => {
    const store = memoryStore();
    let allowed = 0;
    for (let i = 0; i < 230; i++) {
      // 23 distinct IPs x 10 requests: no single IP hits its own limit.
      if (await checkRateLimit(`ip-${i % 23}`, store, t0)) allowed++;
    }
    expect(allowed).toBe(200);
    expect(await checkRateLimit("fresh-ip", store, minutesLater(30))).toBe(false);
  });

  it("starts a new day with a fresh global count", async () => {
    const store = memoryStore();
    for (let i = 0; i < 230; i++) await checkRateLimit(`ip-${i % 23}`, store, t0);
    const nextDay = new Date("2026-03-11T00:01:00Z");
    expect(await checkRateLimit("fresh-ip", store, nextDay)).toBe(true);
  });

  it("does not spend global quota on requests an IP limit already refused", async () => {
    const store = memoryStore();
    for (let i = 0; i < 50; i++) await checkRateLimit("noisy", store, t0);
    // 10 allowed from "noisy"; the other 40 must not count globally.
    let allowed = 0;
    for (let i = 0; i < 190; i++) if (await checkRateLimit(`ip-${i % 19}`, store, t0)) allowed++;
    expect(allowed).toBe(190);
  });
});

describe("IP helpers", () => {
  it("hashes an IP without exposing it, and consistently", () => {
    const s = "test-secret-test-secret-test-secret-1234";
    const h = hashIp("203.0.113.9", s);
    expect(h).toBe(hashIp("203.0.113.9", s));
    expect(h).not.toContain("203");
    expect(h).not.toBe(hashIp("203.0.113.10", s));
  });

  it("takes the first address in x-forwarded-for", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" } });
    expect(getClientIp(req)).toBe("203.0.113.9");
  });

  it("falls back to 'unknown' with no proxy headers", () => {
    expect(getClientIp(new Request("http://x"))).toBe("unknown");
  });
});
