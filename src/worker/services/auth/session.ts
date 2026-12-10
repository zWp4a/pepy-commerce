import { and, eq, ne } from "drizzle-orm";
import type { Db } from "../../db/client";
import { sessions, adminUsers } from "../../db/schema";

export const SESSION_COOKIE = "pepy_session";
const SESSION_DAYS = 7;
/** Sin uso durante este tiempo, la sesión se cierra sola. */
const IDLE_HOURS = 12;
/** last_seen_at se actualiza como mucho cada 5 minutos, para no escribir en cada pedido. */
const TOUCH_EVERY_MS = 5 * 60 * 1000;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createSession(
  db: Db,
  adminUserId: string,
  userAgent: string | null,
  ip: string | null = null,
): Promise<{ token: string; expiresAt: Date }> {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    id: tokenHash,
    adminUserId,
    expiresAt: expiresAt.toISOString(),
    userAgent: userAgent?.slice(0, 300) ?? null,
    lastSeenAt: new Date().toISOString(),
    ip,
  });

  return { token, expiresAt };
}

export async function resolveSession(db: Db, token: string) {
  const tokenHash = await sha256Hex(token);
  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      lastSeenAt: sessions.lastSeenAt,
      createdAt: sessions.createdAt,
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
  const lastSeen = new Date(row.lastSeenAt ?? row.createdAt.replace(" ", "T") + "Z").getTime();
  const now = Date.now();
  if (now - lastSeen > IDLE_HOURS * 60 * 60 * 1000) {
    await db.delete(sessions).where(eq(sessions.id, tokenHash));
    return null;
  }
  if (now - lastSeen > TOUCH_EVERY_MS) {
    await db.update(sessions).set({ lastSeenAt: new Date(now).toISOString() }).where(eq(sessions.id, tokenHash));
  }
  return {
    sessionId: tokenHash,
    adminUserId: row.adminUserId,
    adminEmail: row.adminEmail,
    adminName: row.adminName,
    role: row.role,
  };
}

export async function destroySession(db: Db, token: string): Promise<void> {
  const tokenHash = await sha256Hex(token);
  await db.delete(sessions).where(eq(sessions.id, tokenHash));
}

/** Cierra todas las sesiones de un usuario menos la indicada (la actual, si es el mismo). */
export async function revokeSessions(db: Db, adminUserId: string, keepSessionId?: string): Promise<void> {
  await db
    .delete(sessions)
    .where(
      keepSessionId
        ? and(eq(sessions.adminUserId, adminUserId), ne(sessions.id, keepSessionId))
        : eq(sessions.adminUserId, adminUserId),
    );
}
