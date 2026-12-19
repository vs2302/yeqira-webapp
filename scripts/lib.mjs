// Shared helpers for the webapp's database scripts (plain Node, no build step).
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb);

export function requireEnv(...names) {
  const missing = names.filter((n) => !process.env[n]);
  if (missing.length) {
    console.error(`Set ${missing.join(", ")} in .env.local`);
    process.exit(1);
  }
  return names.map((n) => process.env[n]);
}

// Same format as src/lib/password.ts: scrypt$<salt>$<hash>, base64url.
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64url")}$${Buffer.from(hash).toString("base64url")}`;
}
