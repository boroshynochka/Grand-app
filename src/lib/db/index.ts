// Database: Postgres (Supabase or any host) when DATABASE_URL is set,
// otherwise an embedded Postgres (PGlite) in ./.data for local runs.

import "server-only";
import * as schema from "./schema";
import { INIT_SQL } from "./init";

type DB = ReturnType<typeof import("drizzle-orm/postgres-js").drizzle<typeof schema>>;

const g = globalThis as unknown as { __db?: Promise<DB> };

async function create(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const postgres = (await import("postgres")).default;
    const client = postgres(url, { prepare: false, max: 5 });
    await client.unsafe(INIT_SQL);
    return drizzle(client, { schema });
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const dir = process.env.PGLITE_DIR ?? ".data/pglite";
  const { mkdirSync } = await import("node:fs");
  mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  await client.exec(INIT_SQL);
  return drizzle(client, { schema }) as unknown as DB;
}

export function db(): Promise<DB> {
  if (!g.__db) {
    g.__db = create().catch((e) => {
      g.__db = undefined; // retry on the next request
      throw e;
    });
  }
  return g.__db;
}

export { schema };
