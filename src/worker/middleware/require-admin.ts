import { createMiddleware } from "hono/factory";
import { getCookie } from "hono/cookie";
import { createDb } from "../db/client";
import { resolveSession, SESSION_COOKIE } from "../services/auth/session";

import type { AdminRole } from "../../shared/users";

export type AdminVariables = {
  admin: { sessionId: string; adminUserId: string; adminEmail: string; adminName: string | null; role: AdminRole };
};

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export const requireAdmin = createMiddleware<{ Bindings: Env; Variables: AdminVariables }>(async (c, next) => {
  // Defense-in-depth on top of the SameSite=Strict session cookie: mutating
  // requests must carry a custom header, which a cross-site form/link can't set.
  if (!SAFE_METHODS.has(c.req.method) && c.req.header("X-Pepy-Admin") !== "1") {
    return c.json({ error: "Solicitud rechazada" }, 403);
  }

  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return c.json({ error: "No autenticado" }, 401);

  const db = createDb(c.env.DB);
  const session = await resolveSession(db, token);
  if (!session) return c.json({ error: "Sesión inválida o vencida" }, 401);

  c.set("admin", session);
  await next();
});

/** Solo para lo sensible: usuarios, claves e integraciones. Va después de requireAdmin. */
export const requireRole = (role: AdminRole) =>
  createMiddleware<{ Bindings: Env; Variables: AdminVariables }>(async (c, next) => {
    if (c.get("admin").role !== role) return c.json({ error: "No tenés permiso para esto" }, 403);
    await next();
  });
