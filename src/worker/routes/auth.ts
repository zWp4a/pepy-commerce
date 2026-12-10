import { Hono } from "hono";
import { setCookie, deleteCookie, getCookie } from "hono/cookie";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { createDb } from "../db/client";
import { adminUsers } from "../db/schema";
import { verifyPassword } from "../services/auth/password";
import { createSession, destroySession, resolveSession, SESSION_COOKIE } from "../services/auth/session";
import { verifyTotp, normalizeRecoveryCode, sha256Hex } from "../services/auth/totp";
import { audit } from "../services/audit";
import { isWithinRateLimit, clientIp } from "../middleware/rate-limit";
import type { AdminVariables } from "../middleware/require-admin";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
  /** Código de 6 dígitos de la app, o un código de recuperación. */
  code: z.string().trim().max(40).optional(),
});

/** Intentos fallidos seguidos antes de bloquear la cuenta. */
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const GENERIC_ERROR = `Email, contraseña o código incorrectos. Después de ${MAX_FAILED} intentos fallidos la cuenta se bloquea ${LOCK_MINUTES} minutos.`;
const DUMMY_HASH = "pbkdf2$210000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAA";

function isSecureRequest(url: string): boolean {
  return new URL(url).protocol === "https:";
}

export const authRoutes = new Hono<{ Bindings: Env; Variables: AdminVariables }>();

authRoutes.post("/login", async (c) => {
  const ip = clientIp(c.req.raw.headers);
  if (!(await isWithinRateLimit(c.env.LOGIN_LIMITER, ip))) {
    return c.json({ error: "Demasiados intentos. Probá de nuevo en un minuto." }, 429);
  }

  const parsed = loginSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Email o contraseña inválidos" }, 400);
  const { email, password, code } = parsed.data;

  // Límite también por cuenta, para que repartir los intentos entre IPs no sirva.
  if (!(await isWithinRateLimit(c.env.LOGIN_LIMITER, `cuenta:${email}`))) {
    return c.json({ error: "Demasiados intentos. Probá de nuevo en un minuto." }, 429);
  }

  const db = createDb(c.env.DB);
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);

  // Siempre se compara un hash, exista o no el email: mismo tiempo de respuesta.
  const validPassword = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user) return c.json({ error: GENERIC_ERROR }, 401);

  const now = Date.now();
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > now) {
    await audit(db, { actorId: user.id, actorEmail: user.email, action: "login_bloqueado", detail: "intento con la cuenta bloqueada", ip });
    return c.json({ error: GENERIC_ERROR }, 401);
  }

  const fail = async (detail: string) => {
    const failed = user.failedLogins + 1;
    const lock = failed >= MAX_FAILED;
    await db
      .update(adminUsers)
      .set({
        failedLogins: lock ? 0 : failed,
        lockedUntil: lock ? new Date(now + LOCK_MINUTES * 60_000).toISOString() : user.lockedUntil,
      })
      .where(eq(adminUsers.id, user.id));
    await audit(db, {
      actorId: user.id,
      actorEmail: user.email,
      action: lock ? "login_bloqueado" : "login_fallido",
      detail: lock ? `${detail}; cuenta bloqueada ${LOCK_MINUTES} min` : detail,
      ip,
    });
    return c.json({ error: GENERIC_ERROR }, 401);
  };

  if (!validPassword) return fail("contraseña incorrecta");
  if (!user.active) return c.json({ error: GENERIC_ERROR }, 401);

  // Segundo factor.
  let totpStep: number | null = user.totpLastStep;
  let recoveryLeft = user.recoveryCodes;
  let usedRecovery = false;
  if (user.totpEnabled && user.totpSecret) {
    // Contraseña correcta pero falta el código: se pide sin crear sesión.
    if (!code) return c.json({ needsCode: true });
    const step = await verifyTotp(user.totpSecret, code, user.totpLastStep);
    if (step !== null) {
      totpStep = step;
    } else {
      const hash = await sha256Hex(normalizeRecoveryCode(code));
      const codes = user.recoveryCodes ?? [];
      if (!normalizeRecoveryCode(code) || !codes.includes(hash)) return fail("código incorrecto");
      recoveryLeft = codes.filter((h) => h !== hash);
      usedRecovery = true;
    }
  }

  const { token, expiresAt } = await createSession(db, user.id, c.req.header("User-Agent") ?? null, ip);
  await db
    .update(adminUsers)
    .set({
      lastLoginAt: new Date(now).toISOString(),
      failedLogins: 0,
      lockedUntil: null,
      totpLastStep: totpStep,
      recoveryCodes: recoveryLeft,
    })
    .where(eq(adminUsers.id, user.id));
  await audit(db, { actorId: user.id, actorEmail: user.email, action: "login_ok", ip });
  if (usedRecovery) {
    await audit(db, {
      actorId: user.id,
      actorEmail: user.email,
      action: "codigo_recuperacion_usado",
      detail: `quedan ${recoveryLeft?.length ?? 0}`,
      ip,
    });
  }

  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isSecureRequest(c.req.url),
    sameSite: "Strict",
    path: "/api",
    expires: expiresAt,
  });

  return c.json({ email: user.email });
});

authRoutes.post("/logout", async (c) => {
  // Mismo requisito que el resto de las escrituras: evita que otro sitio te desloguee.
  if (c.req.header("X-Pepy-Admin") !== "1") return c.json({ error: "Solicitud rechazada" }, 403);
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    const db = createDb(c.env.DB);
    const session = await resolveSession(db, token);
    await destroySession(db, token);
    if (session) {
      await audit(db, {
        actorId: session.adminUserId,
        actorEmail: session.adminEmail,
        action: "logout",
        ip: clientIp(c.req.raw.headers),
      });
    }
  }
  deleteCookie(c, SESSION_COOKIE, { path: "/api" });
  return c.json({ ok: true });
});

authRoutes.get("/me", async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return c.json({ admin: null });
  const db = createDb(c.env.DB);
  const session = await resolveSession(db, token);
  return c.json({
    admin: session
      ? { id: session.adminUserId, email: session.adminEmail, name: session.adminName, role: session.role }
      : null,
  });
});
