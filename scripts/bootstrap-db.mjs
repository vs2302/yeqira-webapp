// Local development only: creates the webapp database and its role on a PostgreSQL server you
// run yourself (the portable one from yeqira-agent's setup.sh). Production uses IaC.
//   node scripts/bootstrap-db.mjs [--reset]
import postgres from "postgres";
import { requireEnv } from "./lib.mjs";

const [adminUrl, dbUrl] = requireEnv("POSTGRES_ADMIN_URL", "WEBAPP_DATABASE_URL");
const target = new URL(dbUrl);
const role = decodeURIComponent(target.username);
const password = decodeURIComponent(target.password);
const dbName = target.pathname.slice(1);
for (const ident of [role, dbName]) {
  if (!/^[a-z_][a-z0-9_]*$/.test(ident)) throw new Error(`Unsupported identifier: ${ident}`);
}
const reset = process.argv.includes("--reset");

const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
try {
  if (reset) {
    await admin.unsafe(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    console.log(`dropped database ${dbName}`);
  }
  const [{ exists }] = await admin`SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ${role}) AS exists`;
  const [{ q }] = await admin`SELECT quote_literal(${password}) AS q`;
  await admin.unsafe(`${exists ? "ALTER" : "CREATE"} ROLE ${role} LOGIN PASSWORD ${q} NOSUPERUSER NOBYPASSRLS`);
  console.log(`${exists ? "updated" : "created"} role ${role}`);
  const [{ dbExists }] = await admin`
    SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = ${dbName}) AS "dbExists"`;
  if (!dbExists) {
    await admin.unsafe(`CREATE DATABASE ${dbName} OWNER ${role}`);
    console.log(`created database ${dbName}`);
  }
  console.log(`database ${dbName} ready`);
} catch (err) {
  console.error(
    err.code === "ECONNREFUSED"
      ? "Cannot reach PostgreSQL. Start it with yeqira-agent's ./setup.sh --quick"
      : err.message,
  );
  process.exitCode = 1;
} finally {
  await admin.end();
}
