import { Hono } from "hono";
import { z } from "zod";
import { and, asc, eq, ne } from "drizzle-orm";
import type { AdminVariables } from "../middleware/require-admin";
import { createDb, type Db } from "../db/client";
import { adminUsers, sessions } from "../db/schema";
import { hashPassword } from "../services/auth/password";
import { ADMIN_ROLES } from "../../shared/users";

type Ctx = { Bindings: Env; Variables: AdminVariables };
export const adminUsersRoutes = new Hono<Ctx>();

const PASSWORD = z.string().min(10, "La contraseña tiene que tener al menos 10 caracteres").max(200);

adminUsersRoutes.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
      active: adminUsers.active,
      lastLoginAt: adminUsers.lastLoginAt,
      createdAt: adminUsers.createdAt,
    })
    .from(adminUsers)
    .orderBy(asc(adminUsers.createdAt));
  return c.json({ users: rows });
});

adminUsersRoutes.post("/", async (c) => {
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email("Email inválido"),
      name: z.string().trim().min(2, "Falta el nombre").max(80),
      role: z.enum(ADMIN_ROLES),
      password: PASSWORD,
    })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const db = createDb(c.env.DB);
  const [exists] = await db.select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.email, parsed.data.email)).limit(1);
  if (exists) return c.json({ error: "Ya hay un usuario con ese email" }, 409);
  const id = crypto.randomUUID();
  await db.insert(adminUsers).values({
    id,
    email: parsed.data.email,
    name: parsed.data.name,
    role: parsed.data.role,
    passwordHash: await hashPassword(parsed.data.password),
  });
  return c.json({ id }, 201);
});

/** Siempre tiene que quedar al menos un administrador activo. */
async function otherActiveAdmins(db: Db, exceptId: string): Promise<number> {
  const rows = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(and(eq(adminUsers.role, "admin"), eq(adminUsers.active, true), ne(adminUsers.id, exceptId)));
  return rows.length;
}

adminUsersRoutes.patch("/:id", async (c) => {
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(80).optional(),
      role: z.enum(ADMIN_ROLES).optional(),
      active: z.boolean().optional(),
    })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, id)).limit(1);
  if (!user) return c.json({ error: "Usuario no encontrado" }, 404);

  const losesAdmin =
    user.role === "admin" && user.active && (parsed.data.role === "equipo" || parsed.data.active === false);
  if (losesAdmin && (await otherActiveAdmins(db, id)) === 0) {
    return c.json({ error: "Tiene que quedar al menos un administrador activo" }, 400);
  }

  await db.update(adminUsers).set(parsed.data).where(eq(adminUsers.id, id));
  // Desactivar corta las sesiones abiertas.
  if (parsed.data.active === false) await db.delete(sessions).where(eq(sessions.adminUserId, id));
  return c.json({ ok: true });
});

adminUsersRoutes.post("/:id/password", async (c) => {
  const parsed = z.object({ password: PASSWORD }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Contraseña inválida" }, 400);
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const result = await db
    .update(adminUsers)
    .set({ passwordHash: await hashPassword(parsed.data.password) })
    .where(eq(adminUsers.id, id))
    .returning({ id: adminUsers.id });
  if (result.length === 0) return c.json({ error: "Usuario no encontrado" }, 404);
  // Cambiar la contraseña cierra las otras sesiones de ese usuario.
  await db.delete(sessions).where(and(eq(sessions.adminUserId, id), ne(sessions.adminUserId, c.get("admin").adminUserId)));
  return c.json({ ok: true });
});
