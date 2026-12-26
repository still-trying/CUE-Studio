import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

type Db = ReturnType<typeof createDb>;

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  // Pool (WebSocket) mode, because Drizzle transactions need a session.
  return drizzle(new Pool({ connectionString: url }), { schema });
}

let db: Db | undefined;

/** Server-only. Created on first use so builds work without a database. */
export function getDb(): Db {
  db ??= createDb();
  return db;
}

export { schema };
