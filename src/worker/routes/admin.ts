import { Hono } from "hono";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { requireAdmin, type AdminVariables } from "../middleware/require-admin";
import { createDb } from "../db/client";
import { orders, orderItems, orderStatusHistory } from "../db/schema";
import { ORDER_STATUSES, isValidTransition, type OrderStatus } from "../../shared/order-status";
import { adminProductsRoutes } from "./admin-products";

export const adminRoutes = new Hono<{ Bindings: Env; Variables: AdminVariables }>();

adminRoutes.use("*", requireAdmin);

adminRoutes.get("/ping", (c) => c.json({ ok: true, admin: c.get("admin").adminEmail }));

adminRoutes.route("/products", adminProductsRoutes);

const statusQuerySchema = z.enum(ORDER_STATUSES).optional();

adminRoutes.get("/orders", async (c) => {
  const db = createDb(c.env.DB);
  const statusParam = statusQuerySchema.safeParse(c.req.query("status") || undefined);
  if (!statusParam.success) return c.json({ error: "Estado inválido" }, 400);

  const rows = await db
    .select({
      id: orders.id,
      status: orders.status,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      totalCents: orders.totalCents,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(statusParam.data ? eq(orders.status, statusParam.data) : undefined)
    .orderBy(desc(orders.createdAt));

  return c.json({ orders: rows });
});

adminRoutes.get("/orders/:id", async (c) => {
  const db = createDb(c.env.DB);
  const id = c.req.param("id");

  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return c.json({ error: "Venta no encontrada" }, 404);

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
  const history = await db
    .select()
    .from(orderStatusHistory)
    .where(eq(orderStatusHistory.orderId, id))
    .orderBy(desc(orderStatusHistory.changedAt));

  return c.json({ order, items, history });
});

const updateStatusSchema = z.object({ status: z.enum(ORDER_STATUSES) });

adminRoutes.patch("/orders/:id/status", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Estado inválido" }, 400);

  const db = createDb(c.env.DB);
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return c.json({ error: "Venta no encontrada" }, 404);

  const from = order.status as OrderStatus;
  const to = parsed.data.status;
  if (from === to) return c.json({ error: "La venta ya está en ese estado" }, 400);
  if (!isValidTransition(from, to)) {
    return c.json({ error: `No se puede pasar de "${from}" a "${to}"` }, 400);
  }

  const admin = c.get("admin");
  await db.batch([
    db
      .update(orders)
      .set({ status: to, updatedAt: new Date().toISOString() })
      .where(and(eq(orders.id, id), eq(orders.status, from))),
    db.insert(orderStatusHistory).values({
      id: crypto.randomUUID(),
      orderId: id,
      fromStatus: from,
      toStatus: to,
      changedBy: admin.adminUserId,
    }),
  ]);

  return c.json({ ok: true, status: to });
});
