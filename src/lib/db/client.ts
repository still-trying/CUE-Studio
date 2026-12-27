import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/** The query surface the app uses. Neon in production, an in-process Postgres in tests. */
export type AppDb = PgDatabase<PgQueryResultHKT, typeof schema>;

function createDb(): AppDb {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  if (process.env.NODE_ENV === "production" && /[?&]sslmode=disable(?:&|$)/i.test(url)) {
    throw new Error("DATABASE_URL must not disable SSL in production");
  }
  // Pool (WebSocket) mode, because Drizzle transactions need a session.
  const pool = new Pool({
    connectionString: url,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    max: 10,
  });
  pool.on("error", (err: Error) => console.error("[db] pool error:", err.name));
  return drizzle(pool, { schema }) as unknown as AppDb;
}

let db: AppDb | undefined;

/** Server-only. Created on first use so builds work without a database. */
export function getDb(): AppDb {
  db ??= createDb();
  return db;
}

/** Tests only: swap in another database. Pass undefined to reset. */
export function setDbForTests(next: AppDb | undefined): void {
  db = next;
}

export { schema };
