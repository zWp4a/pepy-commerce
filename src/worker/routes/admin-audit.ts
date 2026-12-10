import { Hono } from "hono";
import { and, desc, eq, like, lt, type SQL } from "drizzle-orm";
import type { AdminVariables } from "../middleware/require-admin";
import { createDb } from "../db/client";
import { auditLog } from "../db/schema";

type Ctx = { Bindings: Env; Variables: AdminVariables };
export const adminAuditRoutes = new Hono<Ctx>();

/** Últimos movimientos, de a 100. `before` pagina hacia atrás. */
adminAuditRoutes.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const where: SQL[] = [];
  const action = c.req.query("action");
  const actor = c.req.query("actor");
  const before = c.req.query("before");
  if (action) where.push(action === "login" ? like(auditLog.action, "login%") : eq(auditLog.action, action));
  if (actor) where.push(eq(auditLog.actorId, actor));
  if (before) where.push(lt(auditLog.createdAt, before));
  const rows = await db
    .select()
    .from(auditLog)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(auditLog.createdAt))
    .limit(100);
  return c.json({ entries: rows, next: rows.length === 100 ? rows[rows.length - 1]!.createdAt : null });
});
