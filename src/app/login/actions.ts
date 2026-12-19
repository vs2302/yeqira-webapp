"use server";

import { redirect } from "next/navigation";
import { audit, sql } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";

export type LoginState = { error?: string; email?: string } | undefined;

export async function login(_state: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };

  const rows = await sql<{ id: string; tenant_id: string; password_hash: string }[]>`
    SELECT u.id, u.tenant_id, u.password_hash
    FROM users u JOIN tenants t ON t.id = u.tenant_id
    WHERE lower(u.email) = lower(${email}) AND t.status = 'active'`;
  const user = rows[0];
  // Same message for unknown email and wrong password.
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return { error: "That email and password don't match.", email };
  }
  await sql`UPDATE users SET last_login_at = now() WHERE id = ${user.id}`;
  await audit(user.tenant_id, user.id, "login");
  await createSession(user.id);
  redirect("/dashboard");
}
