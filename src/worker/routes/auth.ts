import { Hono } from "hono";
import { setCookie, deleteCookie, getCookie } from "hono/cookie";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { createDb } from "../db/client";
import { adminUsers } from "../db/schema";
import { verifyPassword } from "../services/auth/password";
import { createSession, destroySession, resolveSession, SESSION_COOKIE } from "../services/auth/session";
import { isWithinRateLimit, clientIp } from "../middleware/rate-limit";
import type { AdminVariables } from "../middleware/require-admin";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

function isSecureRequest(url: string): boolean {
  return new URL(url).protocol === "https:";
}

export const authRoutes = new Hono<{ Bindings: Env; Variables: AdminVariables }>();

authRoutes.post("/login", async (c) => {
  const allowed = await isWithinRateLimit(c.env.LOGIN_LIMITER, clientIp(c.req.raw.headers));
  if (!allowed) {
    return c.json({ error: "Demasiados intentos. Probá de nuevo en un minuto." }, 429);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Email o contraseña inválidos" }, 400);

  const db = createDb(c.env.DB);
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, parsed.data.email)).limit(1);

  // Always run a hash comparison, even for unknown emails, so response timing
  // doesn't reveal whether the email exists.
  const validPassword = user
    ? await verifyPassword(parsed.data.password, user.passwordHash)
    : await verifyPassword(parsed.data.password, "pbkdf2$210000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAA");

  if (!user || !validPassword || !user.active) {
    return c.json({ error: "Email o contraseña inválidos" }, 401);
  }

  const { token, expiresAt } = await createSession(db, user.id, c.req.header("User-Agent") ?? null);
  await db.update(adminUsers).set({ lastLoginAt: new Date().toISOString() }).where(eq(adminUsers.id, user.id));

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
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    const db = createDb(c.env.DB);
    await destroySession(db, token);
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
