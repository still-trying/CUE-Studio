import { sql } from "drizzle-orm";
import { getDb } from "./client";
import { rateLimits, workspaces } from "./schema";

/** Creates the workspace row if it is missing. Safe to call repeatedly. */
export async function ensureWorkspace(id: string): Promise<void> {
  await getDb().insert(workspaces).values({ id }).onConflictDoNothing();
}

/** Atomically adds one to the counter for (key, window) and returns the new count. */
export async function incrementRateLimit(key: string, windowStart: Date): Promise<number> {
  const [row] = await getDb()
    .insert(rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning({ count: rateLimits.count });
  return row.count;
}
