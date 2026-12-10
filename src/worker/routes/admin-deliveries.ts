import { Hono } from "hono";
import { z } from "zod";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { AdminVariables } from "../middleware/require-admin";
import { createDb } from "../db/client";
import { deliveries, orders } from "../db/schema";
import {
  DELIVERY_STATUSES,
  DELIVERY_STATUS_LABELS,
  OPEN_DELIVERY_STATUSES,
  deliveryMethodLabel,
  isValidDeliveryTransition,
  type DeliveryStatus,
} from "../../shared/deliveries";
import { eventInsert, loadOrder, productNames } from "../services/backoffice/orders";
import { emit } from "../integrations/webhooks";
import { closeIfDelivered, deliveryFieldsSchema } from "./admin-orders";
import { deliveryLinesFor, deliveryStockOut, type Stmt } from "../services/backoffice/fulfillment";

type Ctx = { Bindings: Env; Variables: AdminVariables };
export const adminDeliveriesRoutes = new Hono<Ctx>();

adminDeliveriesRoutes.get("/", async (c) => {
  const scope = c.req.query("scope") === "all" ? "all" : "open";
  const db = createDb(c.env.DB);
  const rows = await db
    .select({
      delivery: deliveries,
      orderStatus: orders.status,
      paymentStatus: orders.paymentStatus,
      totalCents: orders.totalCents,
    })
    .from(deliveries)
    .innerJoin(orders, eq(orders.id, deliveries.orderId))
    .where(scope === "open" ? inArray(deliveries.status, OPEN_DELIVERY_STATUSES) : undefined)
    .orderBy(scope === "open" ? asc(deliveries.createdAt) : desc(deliveries.createdAt))
    .limit(500);
  const names = await productNames(
    db,
    rows.map((r) => r.delivery.orderId),
  );
  const lines = await deliveryLinesFor(db, rows.map((r) => r.delivery.id).slice(0, 90));
  return c.json({
    deliveries: rows.map((r) => ({
      ...r.delivery,
      lines: lines.get(r.delivery.id) ?? [],
      orderStatus: r.orderStatus,
      paymentStatus: r.paymentStatus,
      totalCents: r.totalCents,
      items: names.get(r.delivery.orderId) ?? [],
    })),
  });
});

const blankToNull = (v: string | undefined | null) => (v ? v : null);

adminDeliveriesRoutes.patch("/:id", async (c) => {
  const parsed = deliveryFieldsSchema.partial().safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const [current] = await db.select().from(deliveries).where(eq(deliveries.id, id)).limit(1);
  if (!current) return c.json({ error: "Entrega no encontrada" }, 404);

  const d = parsed.data;
  const updates: Partial<typeof deliveries.$inferInsert> = { updatedAt: new Date().toISOString() };
  if (d.method !== undefined) updates.method = d.method;
  if (d.recipientName !== undefined) updates.recipientName = d.recipientName;
  if (d.recipientPhone !== undefined) updates.recipientPhone = d.recipientPhone;
  for (const key of [
    "department",
    "city",
    "address",
    "addressNotes",
    "scheduledFor",
    "carrier",
    "trackingCode",
    "trackingUrl",
    "note",
  ] as const) {
    if (d[key] !== undefined) updates[key] = blankToNull(d[key]);
  }
  if (d.costCents !== undefined) updates.costCents = d.costCents;

  await db.batch([
    db.update(deliveries).set(updates).where(eq(deliveries.id, id)),
    eventInsert(db, current.orderId, "entrega", "Datos de la entrega actualizados", c.get("admin").adminUserId),
  ]);
  return c.json({ ok: true });
});

adminDeliveriesRoutes.post("/:id/status", async (c) => {
  const parsed = z
    .object({ status: z.enum(DELIVERY_STATUSES), note: z.string().trim().max(300).optional(), allowNegative: z.boolean().optional() })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Estado inválido" }, 400);
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const admin = c.get("admin");

  const [current] = await db.select().from(deliveries).where(eq(deliveries.id, id)).limit(1);
  if (!current) return c.json({ error: "Entrega no encontrada" }, 404);
  const from = current.status as DeliveryStatus;
  const to = parsed.data.status;
  if (!isValidDeliveryTransition(from, to)) {
    return c.json({ error: `No se puede pasar de ${DELIVERY_STATUS_LABELS[from]} a ${DELIVERY_STATUS_LABELS[to]}` }, 400);
  }

  // Al entregarse, sale del stock lo que lleva (solo productos con stock).
  let stockStmts: Stmt[] = [];
  if (to === "entregada") {
    const out = await deliveryStockOut(db, id, admin.adminUserId);
    if (out.shortages.length && !parsed.data.allowNegative) {
      return c.json({ error: "No alcanza el stock", shortages: out.shortages }, 409);
    }
    stockStmts = out.stmts;
  }

  const now = new Date().toISOString();
  await db.batch([
    db
      .update(deliveries)
      .set({ status: to, updatedAt: now, ...(to === "entregada" ? { deliveredAt: now } : {}) })
      .where(and(eq(deliveries.id, id), eq(deliveries.status, from))),
    eventInsert(
      db,
      current.orderId,
      "entrega",
      `${deliveryMethodLabel(current.method)}: ${DELIVERY_STATUS_LABELS[from]} → ${DELIVERY_STATUS_LABELS[to]}${
        parsed.data.note ? ` (${parsed.data.note})` : ""
      }`,
      admin.adminUserId,
    ),
    ...stockStmts,
  ]);

  // Si con esta entrega salió todo lo vendido, la venta queda entregada.
  if (to === "entregada") await closeIfDelivered(db, current.orderId, admin);

  const payload = await loadOrder(db, current.orderId);
  c.executionCtx.waitUntil(emit(db, "delivery.status_changed", { deliveryId: id, from, to, ...payload }));
  return c.json({ ok: true, status: to });
});
