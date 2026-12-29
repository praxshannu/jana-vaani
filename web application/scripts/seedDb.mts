import fs from "node:fs/promises";
import path from "node:path";
import { closePool, getPool, hasDatabaseUrl } from "../src/lib/db.ts";

async function main() {
  if (!hasDatabaseUrl()) {
    console.error("DATABASE_URL is not set. Aborting seed.");
    process.exit(1);
  }

  const schemaSql = await fs.readFile(
    path.join(process.cwd(), "sql", "001_init.sql"),
    "utf8",
  );
  const seedSql = await fs.readFile(
    path.join(process.cwd(), "sql", "002_seed.sql"),
    "utf8",
  );

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(schemaSql);
    await client.query(seedSql);
    await client.query("COMMIT");
    console.log("Database schema and seed data applied successfully.");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await closePool();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
