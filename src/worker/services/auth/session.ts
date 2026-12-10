import { eq } from "drizzle-orm";
import type { Db } from "../../db/client";
import { sessions, adminUsers } from "../../db/schema";

export const SESSION_COOKIE = "pepy_session";
const SESSION_DAYS = 7;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createSession(
  db: Db,
  adminUserId: string,
  userAgent: string | null,
): Promise<{ token: string; expiresAt: Date }> {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    id: tokenHash,
    adminUserId,
    expiresAt: expiresAt.toISOString(),
    userAgent,
  });

  return { token, expiresAt };
}

export async function resolveSession(db: Db, token: string) {
  const tokenHash = await sha256Hex(token);
  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      adminUserId: adminUsers.id,
      adminEmail: adminUsers.email,
      adminName: adminUsers.name,
      role: adminUsers.role,
      active: adminUsers.active,
    })
    .from(sessions)
    .innerJoin(adminUsers, eq(adminUsers.id, sessions.adminUserId))
    .where(eq(sessions.id, tokenHash))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  // Un usuario desactivado pierde el acceso en el próximo pedido, aunque
  // tenga una sesión abierta.
  if (!row.active) {
    await db.delete(sessions).where(eq(sessions.id, tokenHash));
    return null;
  }
  if (new Date(row.expiresAt).getTime() < Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, tokenHash));
    return null;
  }
  return { adminUserId: row.adminUserId, adminEmail: row.adminEmail, adminName: row.adminName, role: row.role };
}

export async function destroySession(db: Db, token: string): Promise<void> {
  const tokenHash = await sha256Hex(token);
  await db.delete(sessions).where(eq(sessions.id, tokenHash));
}
