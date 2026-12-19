// Local development only: a demo tenant and owner login, linked to yeqira-agent's demo tenant
// (`python -m yeqira.cli.demo seed` there creates the agent side and its WhatsApp number).
import postgres from "postgres";
import { hashPassword, requireEnv } from "./lib.mjs";

const [dbUrl, agentUrl, agentToken] = requireEnv(
  "WEBAPP_DATABASE_URL",
  "AGENT_INTERNAL_API_URL",
  "AGENT_SERVICE_TOKEN",
);
const DEMO = {
  agentRef: "demo-tenant",
  name: "Demo Stores",
  email: "owner@demo.local",
  password: "demo-owner-123",
};

const sql = postgres(dbUrl, { max: 1, onnotice: () => {} });
try {
  const [tenant] = await sql`
    INSERT INTO tenants (agent_ref, name) VALUES (${DEMO.agentRef}, ${DEMO.name})
    ON CONFLICT (agent_ref) DO UPDATE SET name = EXCLUDED.name RETURNING id`;
  const [user] = await sql`SELECT id FROM users WHERE lower(email) = ${DEMO.email}`;
  if (!user) {
    await sql`
      INSERT INTO users (tenant_id, email, name, password_hash, role)
      VALUES (${tenant.id}, ${DEMO.email}, 'Demo Owner', ${await hashPassword(DEMO.password)}, 'owner')`;
  }
  console.log(`demo login: ${DEMO.email} / ${DEMO.password}`);
} finally {
  await sql.end();
}

// Keep the agent's record of this tenant in step (the same call the admin console will make).
try {
  const res = await fetch(`${agentUrl}/v1/tenants/${DEMO.agentRef}`, {
    method: "PUT",
    headers: { authorization: `Bearer ${agentToken}`, "content-type": "application/json" },
    body: JSON.stringify({ name: DEMO.name, has_website: false, commerce_mode: "native" }),
  });
  console.log(res.ok ? "agent tenant synced" : `agent tenant sync failed: HTTP ${res.status}`);
} catch {
  console.log("agent internal API not reachable yet; the agent's demo seed already created its side");
}
