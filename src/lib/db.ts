import postgres from "npm:postgres";

const dbUrl = Deno.env.get("DB_URL");
if (!dbUrl) {
  throw new Error("Missing DB_URL in environment variables.");
}

/**
 * Singleton Postgres client using porsager/postgres.
 *
 * Usage:
 *   import db from "@/lib/db.ts";
 *   const rows = await db`SELECT 1`;
 */
const db = postgres(dbUrl, {
  max: 5,
  idle_timeout: 30,
});

export default db;
