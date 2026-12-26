import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { getDb } from "@/lib/db/client";
import { ensureWorkspace, incrementRateLimit } from "@/lib/db/queries";
import { projects, workspaces } from "@/lib/db/schema";
import { checkRateLimit } from "@/lib/rate-limit";

// Needs a reachable DATABASE_URL with the migration applied.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Neon is unreachable from some networks (including Make's sandbox). Probe first, and skip loudly.
const reachable = await Promise.race([
  getDb().execute(sql`select 1`).then(() => true, () => false),
  new Promise<boolean>((r) => setTimeout(() => r(false), 10_000)),
]);
if (!reachable) console.warn("SKIPPED database checks: DATABASE_URL is not reachable from here. Run them where Neon is reachable.");

const created: string[] = [];
afterAll(async () => {
  if (!reachable) return;
  for (const id of created) await getDb().delete(workspaces).where(eq(workspaces.id, id));
});

describe.skipIf(!reachable)("live: database", () => {
  it("ensureWorkspace is idempotent", async () => {
    const id = randomUUID();
    created.push(id);
    await ensureWorkspace(id);
    await ensureWorkspace(id);
    const rows = await getDb().select().from(workspaces).where(eq(workspaces.id, id));
    expect(rows).toHaveLength(1);
  });

  it("incrementRateLimit is atomic under concurrent requests", async () => {
    const key = `test-${randomUUID()}`;
    const window = new Date("2026-01-01T00:00:00Z");
    const counts = await Promise.all(Array.from({ length: 20 }, () => incrementRateLimit(key, window)));
    expect([...counts].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it("refuses the 11th request in the same window", async () => {
    const ip = `test-${randomUUID()}`;
    const now = new Date("2026-01-01T12:00:00Z");
    const results: boolean[] = [];
    for (let i = 0; i < 11; i++) results.push(await checkRateLimit(ip, undefined, now));
    // The shared global counter may already be spent, so only the per-IP limit is asserted.
    expect(results[10]).toBe(false);
  });

  it("rolls a transaction back on error", async () => {
    const id = randomUUID();
    created.push(id);
    await expect(
      getDb().transaction(async (tx) => {
        await tx.insert(workspaces).values({ id });
        await tx.insert(projects).values({
          workspaceId: id,
          type: "music",
          title: "T",
          brief: { type: "music", title: "T", synopsis: "x".repeat(20), language: "English" },
        });
        throw new Error("force rollback");
      }),
    ).rejects.toThrow("force rollback");
    const rows = await getDb().select().from(workspaces).where(eq(workspaces.id, id));
    expect(rows).toHaveLength(0);
  });
});
