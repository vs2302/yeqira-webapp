import "server-only";
import postgres from "postgres";

// The webapp's own database. Agent data is never read from here: it comes from the agent's
// internal API (see agent.ts).
const globalForDb = globalThis as unknown as { webappSql?: postgres.Sql };

function connectionString(): string {
  const url = process.env.WEBAPP_DATABASE_URL;
  if (!url) throw new Error("WEBAPP_DATABASE_URL is not set (run ./setup.sh)");
  return url;
}

// Created on first use (not at import, so builds need no database), and reused across hot
// reloads in development.
function pool(): postgres.Sql {
  return (globalForDb.webappSql ??= postgres(connectionString(), { max: 10 }));
}

export const sql = new Proxy((() => {}) as unknown as postgres.Sql, {
  apply: (_target, _this, args) => Reflect.apply(pool() as unknown as (...a: unknown[]) => unknown, undefined, args),
  get: (_target, prop) => Reflect.get(pool(), prop),
});

export type Role = "owner" | "staff" | "viewer";

export interface UserWithTenant {
  id: string;
  email: string;
  name: string;
  role: Role;
  tenantId: string;
  tenantName: string;
  agentRef: string;
  hasWebsite: boolean;
}

export async function findUserById(id: string): Promise<UserWithTenant | null> {
  const rows = await sql<UserWithTenant[]>`
    SELECT u.id, u.email, u.name, u.role, t.id AS "tenantId", t.name AS "tenantName",
           t.agent_ref AS "agentRef", t.has_website AS "hasWebsite"
    FROM users u JOIN tenants t ON t.id = u.tenant_id
    WHERE u.id = ${id} AND t.status = 'active'`;
  return rows[0] ?? null;
}

export async function audit(tenantId: string, actorUserId: string, action: string, target?: string) {
  await sql`INSERT INTO audit_log (tenant_id, actor_user_id, action, target)
            VALUES (${tenantId}, ${actorUserId}, ${action}, ${target ?? null})`;
}
