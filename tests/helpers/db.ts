import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { setDbForTests, type AppDb } from "@/lib/db/client";
import { ensureWorkspace } from "@/lib/db/queries";
import * as schema from "@/lib/db/schema";

/** A real Postgres (in-process) with the project's own migration applied. */
export async function useTestDb() {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  setDbForTests(db as unknown as AppDb);
  return { db, close: () => client.close() };
}

export async function newWorkspace(): Promise<string> {
  const id = crypto.randomUUID();
  await ensureWorkspace(id);
  return id;
}
