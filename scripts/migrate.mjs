// Applies migrations/*.sql in order, one transaction each, recorded in schema_migrations.
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import postgres from "postgres";
import { requireEnv } from "./lib.mjs";

const [dbUrl] = requireEnv("WEBAPP_DATABASE_URL");
const sql = postgres(dbUrl, { max: 1, onnotice: () => {} });
try {
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`;
  await sql`SELECT pg_advisory_lock(hashtext('yeqira_webapp_migrations'))`;
  const applied = new Map(
    (await sql`SELECT name, checksum FROM schema_migrations`).map((r) => [r.name, r.checksum]),
  );
  const dir = new URL("../migrations/", import.meta.url);
  for (const file of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    const text = await readFile(new URL(file, dir), "utf8");
    const checksum = createHash("sha256").update(text).digest("hex");
    if (applied.has(file)) {
      if (applied.get(file) !== checksum) throw new Error(`${file} changed after it was applied; add a new migration`);
      continue;
    }
    process.stdout.write(`applying ${file} ... `);
    await sql.begin(async (tx) => {
      await tx.unsafe(text);
      await tx`INSERT INTO schema_migrations (name, checksum) VALUES (${file}, ${checksum})`;
    });
    console.log("done");
  }
  console.log("migrations up to date");
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
