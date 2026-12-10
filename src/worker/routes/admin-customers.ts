import { Hono } from "hono";
import { z } from "zod";
import { desc, eq, like, or, sql } from "drizzle-orm";
import type { AdminVariables } from "../middleware/require-admin";
import { createDb } from "../db/client";
import { customers, orders } from "../db/schema";
import { phoneKey } from "../../shared/phone";

type Ctx = { Bindings: Env; Variables: AdminVariables };
export const adminCustomersRoutes = new Hono<Ctx>();

adminCustomersRoutes.get("/", async (c) => {
  const q = (c.req.query("q") ?? "").trim().slice(0, 100);
  const db = createDb(c.env.DB);
  const term = `%${q}%`;
  const rows = await db
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      department: customers.department,
      city: customers.city,
      createdAt: customers.createdAt,
      orders: sql<number>`count(${orders.id})`,
      spentCents: sql<number>`coalesce(sum(case when ${orders.status} <> 'cancelada' then ${orders.totalCents} end), 0)`,
      lastOrderAt: sql<string | null>`max(${orders.createdAt})`,
    })
    .from(customers)
    .leftJoin(orders, eq(orders.customerId, customers.id))
    .where(q ? or(like(customers.name, term), like(customers.phone, term), like(customers.phoneKey, `%${phoneKey(q)}%`)) : undefined)
    .groupBy(customers.id)
    .orderBy(desc(sql`max(${orders.createdAt})`))
    .limit(500);
  return c.json({ customers: rows });
});

adminCustomersRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const [customer] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  if (!customer) return c.json({ error: "Clienta no encontrada" }, 404);
  const customerOrders = await db
    .select({
      id: orders.id,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      totalCents: orders.totalCents,
      reference: orders.reference,
      createdAt: orders.createdAt,
      source: orders.source,
    })
    .from(orders)
    .where(eq(orders.customerId, id))
    .orderBy(desc(orders.createdAt));
  return c.json({ customer, orders: customerOrders });
});

const customerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .min(6)
    .max(30)
    .regex(/^[0-9+\s().-]+$/, "Teléfono inválido"),
  email: z.string().trim().email("Email inválido").max(120).optional().or(z.literal("")),
  department: z.string().trim().max(40).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  addressNotes: z.string().trim().max(300).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

const n = (v: string | undefined) => (v ? v : null);

adminCustomersRoutes.patch("/:id", async (c) => {
  const parsed = customerSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const d = parsed.data;
  const key = phoneKey(d.phone);
  const [clash] = await db.select({ id: customers.id }).from(customers).where(eq(customers.phoneKey, key)).limit(1);
  if (clash && clash.id !== id) return c.json({ error: "Ya hay otra clienta con ese teléfono" }, 409);

  const result = await db
    .update(customers)
    .set({
      name: d.name,
      phone: d.phone,
      phoneKey: key,
      email: n(d.email),
      department: n(d.department),
      city: n(d.city),
      address: n(d.address),
      addressNotes: n(d.addressNotes),
      notes: n(d.notes),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(customers.id, id))
    .returning({ id: customers.id });
  if (result.length === 0) return c.json({ error: "Clienta no encontrada" }, 404);
  return c.json({ ok: true });
});
