import { Hono } from "hono";
import { z } from "zod";
import { eq } from "drizzle-orm";
import type { AdminVariables } from "../middleware/require-admin";
import { createDb } from "../db/client";
import { adminUsers, sessions } from "../db/schema";
import { hashPassword, verifyPassword } from "../services/auth/password";
import { revokeSessions } from "../services/auth/session";
import {
  generateTotpSecret,
  otpauthUri,
  verifyTotp,
  generateRecoveryCodes,
  hashRecoveryCodes,
} from "../services/auth/totp";
import { audit } from "../services/audit";
import { clientIp, isWithinRateLimit } from "../middleware/rate-limit";

/** "Mi cuenta": cada usuario, sea admin o equipo, maneja su contraseña y su segundo factor. */
type Ctx = { Bindings: Env; Variables: AdminVariables };
export const adminMeRoutes = new Hono<Ctx>();

export const PASSWORD_SCHEMA = z
  .string()
  .min(10, "La contraseña tiene que tener al menos 10 caracteres")
  .max(200)
  .refine((p) => new Set(p).size >= 5, "La contraseña es demasiado repetitiva");

async function loadMe(c: { env: Env; get: (k: "admin") => AdminVariables["admin"] }) {
  const db = createDb(c.env.DB);
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, c.get("admin").adminUserId)).limit(1);
  return { db, user: user! };
}

/** Las acciones sensibles piden la contraseña de nuevo; se limitan como el login. */
async function checkPassword(c: Parameters<typeof loadMe>[0], hash: string, password: unknown) {
  if (!(await isWithinRateLimit(c.env.LOGIN_LIMITER, `reauth:${c.get("admin").adminUserId}`))) return "limit";
  if (typeof password !== "string" || !password) return "bad";
  return (await verifyPassword(password, hash)) ? "ok" : "bad";
}

adminMeRoutes.get("/", async (c) => {
  const { db, user } = await loadMe(c);
  const mySessions = await db
    .select({ id: sessions.id, createdAt: sessions.createdAt, lastSeenAt: sessions.lastSeenAt, userAgent: sessions.userAgent, ip: sessions.ip })
    .from(sessions)
    .where(eq(sessions.adminUserId, user.id));
  return c.json({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    totpEnabled: user.totpEnabled,
    recoveryCodesLeft: user.totpEnabled ? (user.recoveryCodes?.length ?? 0) : 0,
    passwordChangedAt: user.passwordChangedAt,
    lastLoginAt: user.lastLoginAt,
    sessions: mySessions.map((s) => ({
      current: s.id === c.get("admin").sessionId,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      userAgent: s.userAgent,
      ip: s.ip,
    })),
  });
});

adminMeRoutes.post("/password", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = z.object({ current: z.string(), password: PASSWORD_SCHEMA }).safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const { db, user } = await loadMe(c);
  const check = await checkPassword(c, user.passwordHash, parsed.data.current);
  if (check === "limit") return c.json({ error: "Demasiados intentos. Esperá un minuto." }, 429);
  if (check === "bad") return c.json({ error: "La contraseña actual no es correcta" }, 400);
  if (parsed.data.password.toLowerCase().includes(user.email.split("@")[0]!.toLowerCase())) {
    return c.json({ error: "La contraseña no puede contener tu email" }, 400);
  }
  await db
    .update(adminUsers)
    .set({ passwordHash: await hashPassword(parsed.data.password), passwordChangedAt: new Date().toISOString() })
    .where(eq(adminUsers.id, user.id));
  await revokeSessions(db, user.id, c.get("admin").sessionId);
  await audit(db, { actorId: user.id, actorEmail: user.email, action: "password_cambiada", detail: "por el mismo usuario; se cerraron las demás sesiones", ip: clientIp(c.req.raw.headers) });
  return c.json({ ok: true });
});

adminMeRoutes.post("/sessions/revoke-others", async (c) => {
  const { db, user } = await loadMe(c);
  await revokeSessions(db, user.id, c.get("admin").sessionId);
  await audit(db, { actorId: user.id, actorEmail: user.email, action: "sesiones_cerradas", ip: clientIp(c.req.raw.headers) });
  return c.json({ ok: true });
});

/** Paso 1: genera un secreto pendiente. No se activa hasta confirmar un código. */
adminMeRoutes.post("/2fa/setup", async (c) => {
  const body = await c.req.json().catch(() => null);
  const { db, user } = await loadMe(c);
  if (user.totpEnabled) return c.json({ error: "El segundo factor ya está activo" }, 400);
  const check = await checkPassword(c, user.passwordHash, body?.password);
  if (check === "limit") return c.json({ error: "Demasiados intentos. Esperá un minuto." }, 429);
  if (check === "bad") return c.json({ error: "La contraseña no es correcta" }, 400);
  const secret = generateTotpSecret();
  await db.update(adminUsers).set({ totpSecret: secret, totpEnabled: false }).where(eq(adminUsers.id, user.id));
  return c.json({ secret, uri: otpauthUri(secret, user.email) });
});

/** Paso 2: confirma con un código de la app; devuelve los códigos de recuperación una sola vez. */
adminMeRoutes.post("/2fa/enable", async (c) => {
  const body = await c.req.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code : "";
  const { db, user } = await loadMe(c);
  if (user.totpEnabled) return c.json({ error: "El segundo factor ya está activo" }, 400);
  if (!user.totpSecret) return c.json({ error: "Primero generá el código QR" }, 400);
  if (!(await isWithinRateLimit(c.env.LOGIN_LIMITER, `reauth:${user.id}`))) {
    return c.json({ error: "Demasiados intentos. Esperá un minuto." }, 429);
  }
  const step = await verifyTotp(user.totpSecret, code, null);
  if (step === null) return c.json({ error: "El código no coincide. Revisá que la hora del celular esté bien." }, 400);
  const codes = generateRecoveryCodes();
  await db
    .update(adminUsers)
    .set({ totpEnabled: true, totpLastStep: step, recoveryCodes: await hashRecoveryCodes(codes) })
    .where(eq(adminUsers.id, user.id));
  await revokeSessions(db, user.id, c.get("admin").sessionId);
  await audit(db, { actorId: user.id, actorEmail: user.email, action: "2fa_activado", ip: clientIp(c.req.raw.headers) });
  return c.json({ recoveryCodes: codes });
});

adminMeRoutes.post("/2fa/recovery-codes", async (c) => {
  const body = await c.req.json().catch(() => null);
  const { db, user } = await loadMe(c);
  if (!user.totpEnabled) return c.json({ error: "El segundo factor no está activo" }, 400);
  const check = await checkPassword(c, user.passwordHash, body?.password);
  if (check === "limit") return c.json({ error: "Demasiados intentos. Esperá un minuto." }, 429);
  if (check === "bad") return c.json({ error: "La contraseña no es correcta" }, 400);
  const codes = generateRecoveryCodes();
  await db.update(adminUsers).set({ recoveryCodes: await hashRecoveryCodes(codes) }).where(eq(adminUsers.id, user.id));
  await audit(db, { actorId: user.id, actorEmail: user.email, action: "codigos_recuperacion_regenerados", ip: clientIp(c.req.raw.headers) });
  return c.json({ recoveryCodes: codes });
});

adminMeRoutes.post("/2fa/disable", async (c) => {
  const body = await c.req.json().catch(() => null);
  const { db, user } = await loadMe(c);
  if (!user.totpEnabled) return c.json({ error: "El segundo factor no está activo" }, 400);
  const check = await checkPassword(c, user.passwordHash, body?.password);
  if (check === "limit") return c.json({ error: "Demasiados intentos. Esperá un minuto." }, 429);
  if (check === "bad") return c.json({ error: "La contraseña no es correcta" }, 400);
  await db
    .update(adminUsers)
    .set({ totpEnabled: false, totpSecret: null, totpLastStep: null, recoveryCodes: null })
    .where(eq(adminUsers.id, user.id));
  await audit(db, { actorId: user.id, actorEmail: user.email, action: "2fa_desactivado", ip: clientIp(c.req.raw.headers) });
  return c.json({ ok: true });
});
