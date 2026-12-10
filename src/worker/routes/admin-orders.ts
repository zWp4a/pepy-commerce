import { Hono } from "hono";
import { z } from "zod";
import { and, desc, eq, inArray, like, or } from "drizzle-orm";
import type { AdminVariables } from "../middleware/require-admin";
import { createDb, type Db } from "../db/client";
import { customers, deliveries, orderItems, orders, orderStatusHistory, payments, products } from "../db/schema";
import { ORDER_SOURCES, ORDER_STATUSES, ORDER_STATUS_LABELS, isValidTransition, type OrderStatus } from "../../shared/order-status";
import { ORDER_PAYMENT_STATUSES, PAYMENT_METHOD_IDS, paymentMethodLabel } from "../../shared/payments";
import { DELIVERY_METHODS, DELIVERY_METHOD_IDS, deliveryMethodLabel } from "../../shared/deliveries";
import { formatPrice } from "../../shared/format";
import {
  eventInsert,
  loadEvents,
  loadOrder,
  productNames,
  recomputePaymentStatus,
  upsertCustomer,
  who,
} from "../services/backoffice/orders";
import { emit } from "../integrations/webhooks";

type Ctx = { Bindings: Env; Variables: AdminVariables };
export const adminOrdersRoutes = new Hono<Ctx>();

const listQuery = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  payment: z.enum(ORDER_PAYMENT_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  customerId: z.string().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

adminOrdersRoutes.get("/", async (c) => {
  const parsed = listQuery.safeParse(Object.fromEntries(new URL(c.req.url).searchParams));
  if (!parsed.success) return c.json({ error: "Filtro inválido" }, 400);
  const { status, payment, q, customerId, limit } = parsed.data;
  const db = createDb(c.env.DB);

  const term = q ? `%${q}%` : null;
  const rows = await db
    .select({
      id: orders.id,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      source: orders.source,
      customerId: orders.customerId,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      totalCents: orders.totalCents,
      reference: orders.reference,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(
      and(
        status ? eq(orders.status, status) : undefined,
        payment ? eq(orders.paymentStatus, payment) : undefined,
        customerId ? eq(orders.customerId, customerId) : undefined,
        term
          ? or(like(orders.customerName, term), like(orders.customerPhone, term), like(orders.reference, term), like(orders.id, `${q}%`))
          : undefined,
      ),
    )
    .orderBy(desc(orders.createdAt))
    .limit(limit);

  const ids = rows.map((r) => r.id);
  const [names, dels] = await Promise.all([
    productNames(db, ids),
    ids.length
      ? db
          .select({ orderId: deliveries.orderId, status: deliveries.status, createdAt: deliveries.createdAt })
          .from(deliveries)
          .where(inArray(deliveries.orderId, ids))
          .orderBy(desc(deliveries.createdAt))
      : Promise.resolve([]),
  ]);
  const deliveryByOrder = new Map<string, string>();
  for (const d of dels) {
    if (!deliveryByOrder.has(d.orderId) && d.status !== "cancelada") deliveryByOrder.set(d.orderId, d.status);
  }

  return c.json({
    orders: rows.map((r) => ({
      ...r,
      items: names.get(r.id) ?? [],
      deliveryStatus: deliveryByOrder.get(r.id) ?? null,
    })),
  });
});

adminOrdersRoutes.get("/:id", async (c) => {
  const db = createDb(c.env.DB);
  const id = c.req.param("id");
  const data = await loadOrder(db, id);
  if (!data) return c.json({ error: "Venta no encontrada" }, 404);
  const events = await loadEvents(db, id);
  return c.json({ ...data, events });
});

// ---------------------------------------------------------------------------
// Venta cargada a mano (WhatsApp, Instagram, en persona)
// ---------------------------------------------------------------------------

const manualOrderSchema = z.object({
  customerName: z.string().trim().min(2, "Falta el nombre").max(100),
  customerPhone: z
    .string()
    .trim()
    .min(6, "Falta el teléfono")
    .max(30)
    .regex(/^[0-9+\s().-]+$/, "Teléfono inválido"),
  source: z.enum(ORDER_SOURCES),
  note: z.string().trim().max(500).optional().or(z.literal("")),
  /** Número de la factura o ticket, si se hizo. */
  reference: z.string().trim().max(60).optional().or(z.literal("")),
  confirm: z.boolean().default(true),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        size: z.string().trim().min(1).max(20),
        quantity: z.number().int().min(1).max(99),
        /** Precio distinto al de lista (descuento, precio especial). */
        unitPriceCents: z.number().int().min(0).max(100_000_00).optional(),
      }),
    )
    .min(1, "Agregá al menos un producto")
    .max(50),
});

adminOrdersRoutes.post("/", async (c) => {
  const parsed = manualOrderSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const input = parsed.data;
  const admin = c.get("admin");
  const db = createDb(c.env.DB);

  const ids = [...new Set(input.items.map((i) => i.productId))];
  const found = await db.select().from(products).where(inArray(products.id, ids));
  const byId = new Map(found.map((p) => [p.id, p]));

  const lines = [];
  for (const item of input.items) {
    const product = byId.get(item.productId);
    if (!product) return c.json({ error: "Uno de los productos no existe" }, 400);
    if (!product.sizes.includes(item.size)) {
      return c.json({ error: `${product.name} no tiene talle ${item.size}` }, 400);
    }
    const unit = item.unitPriceCents ?? product.priceCents;
    lines.push({
      id: crypto.randomUUID(),
      productId: product.id,
      productNameSnapshot: product.name,
      unitPriceCentsSnapshot: unit,
      size: item.size,
      quantity: item.quantity,
      subtotalCents: unit * item.quantity,
    });
  }

  const totalCents = lines.reduce((s, l) => s + l.subtotalCents, 0);
  const reference = input.reference || null;
  if (reference) {
    const [taken] = await db.select({ id: orders.id }).from(orders).where(eq(orders.reference, reference)).limit(1);
    if (taken) return c.json({ error: `Ya hay una venta con el número ${reference}` }, 409);
  }
  const customerId = await upsertCustomer(db, { name: input.customerName, phone: input.customerPhone });
  const orderId = crypto.randomUUID();
  const status: OrderStatus = input.confirm ? "confirmada" : "pendiente";

  await db.batch([
    db.insert(orders).values({
      id: orderId,
      status,
      customerId,
      source: input.source,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerNote: input.note || null,
      totalCents,
      reference,
    }),
    ...lines.map((l) => db.insert(orderItems).values({ ...l, orderId })),
    db.insert(orderStatusHistory).values({
      id: crypto.randomUUID(),
      orderId,
      fromStatus: null,
      toStatus: status,
      changedBy: admin.adminUserId,
    }),
    eventInsert(
      db,
      orderId,
      "sistema",
      `Venta cargada a mano por ${who(admin)} (${input.source})${input.confirm ? ", ya confirmada" : ""}`,
      admin.adminUserId,
    ),
  ]);

  const payload = await loadOrder(db, orderId);
  c.executionCtx.waitUntil(emit(db, "order.created", payload));
  return c.json({ id: orderId }, 201);
});

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------

adminOrdersRoutes.patch("/:id/status", async (c) => {
  const parsed = z.object({ status: z.enum(ORDER_STATUSES) }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Estado inválido" }, 400);
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const admin = c.get("admin");

  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return c.json({ error: "Venta no encontrada" }, 404);
  const from = order.status as OrderStatus;
  const to = parsed.data.status;
  if (from === to) return c.json({ error: "La venta ya está en ese estado" }, 400);
  if (!isValidTransition(from, to)) {
    return c.json({ error: `No se puede pasar de ${ORDER_STATUS_LABELS[from]} a ${ORDER_STATUS_LABELS[to]}` }, 400);
  }

  await changeOrderStatus(db, id, from, to, admin);
  const payload = await loadOrder(db, id);
  c.executionCtx.waitUntil(emit(db, "order.status_changed", { from, to, ...payload }));
  return c.json({ ok: true, status: to });
});

export async function changeOrderStatus(
  db: Db,
  id: string,
  from: OrderStatus,
  to: OrderStatus,
  admin: AdminVariables["admin"] | null,
  reason?: string,
) {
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
      changedBy: admin?.adminUserId ?? null,
    }),
    eventInsert(
      db,
      id,
      "estado",
      `${ORDER_STATUS_LABELS[from]} → ${ORDER_STATUS_LABELS[to]}${reason ? ` (${reason})` : ""}`,
      admin?.adminUserId,
    ),
  ]);
}

// ---------------------------------------------------------------------------
// Notas internas
// ---------------------------------------------------------------------------

adminOrdersRoutes.post("/:id/notes", async (c) => {
  const parsed = z
    .object({ message: z.string().trim().min(1, "Escribí algo").max(2000) })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Nota inválida" }, 400);
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const [order] = await db.select({ id: orders.id }).from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return c.json({ error: "Venta no encontrada" }, 404);
  await eventInsert(db, id, "nota", parsed.data.message, c.get("admin").adminUserId);
  return c.json({ ok: true }, 201);
});

// ---------------------------------------------------------------------------
// Cobros
// ---------------------------------------------------------------------------

const paymentSchema = z.object({
  method: z.enum(PAYMENT_METHOD_IDS),
  amountCents: z.number().int().min(1, "El monto tiene que ser mayor a 0").max(100_000_00),
  reference: z.string().trim().max(120).optional().or(z.literal("")),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

adminOrdersRoutes.post("/:id/payments", async (c) => {
  const parsed = paymentSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const admin = c.get("admin");

  const current = await loadOrder(db, id);
  if (!current) return c.json({ error: "Venta no encontrada" }, 404);
  if (current.order.status === "cancelada") return c.json({ error: "La venta está cancelada" }, 400);
  if (parsed.data.amountCents > current.balanceCents) {
    return c.json({ error: `El monto supera lo que falta cobrar (${formatPrice(current.balanceCents)})` }, 400);
  }

  const paymentId = crypto.randomUUID();
  await db.batch([
    db.insert(payments).values({
      id: paymentId,
      orderId: id,
      method: parsed.data.method,
      amountCents: parsed.data.amountCents,
      status: "aprobado",
      reference: parsed.data.reference || null,
      note: parsed.data.note || null,
      createdBy: admin.adminUserId,
    }),
    eventInsert(
      db,
      id,
      "pago",
      `Cobro de ${formatPrice(parsed.data.amountCents)} por ${paymentMethodLabel(parsed.data.method)}${
        parsed.data.reference ? ` (ref. ${parsed.data.reference})` : ""
      }`,
      admin.adminUserId,
    ),
  ]);
  await recomputePaymentStatus(db, id);

  const payload = await loadOrder(db, id);
  c.executionCtx.waitUntil(emit(db, "payment.recorded", { paymentId, ...payload }));
  return c.json({ id: paymentId }, 201);
});

adminOrdersRoutes.post("/:id/payments/:pid/void", async (c) => {
  const { id, pid } = c.req.param();
  const db = createDb(c.env.DB);
  const admin = c.get("admin");
  const [payment] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.id, pid), eq(payments.orderId, id)))
    .limit(1);
  if (!payment) return c.json({ error: "Cobro no encontrado" }, 404);
  if (payment.status === "anulado") return c.json({ error: "Ya está anulado" }, 400);

  await db.batch([
    db.update(payments).set({ status: "anulado", updatedAt: new Date().toISOString() }).where(eq(payments.id, pid)),
    eventInsert(
      db,
      id,
      "pago",
      `Cobro anulado: ${formatPrice(payment.amountCents)} por ${paymentMethodLabel(payment.method)}`,
      admin.adminUserId,
    ),
  ]);
  await recomputePaymentStatus(db, id);
  const payload = await loadOrder(db, id);
  c.executionCtx.waitUntil(emit(db, "payment.voided", { paymentId: pid, ...payload }));
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Entregas de esta venta
// ---------------------------------------------------------------------------

export const deliveryFieldsSchema = z.object({
  method: z.enum(DELIVERY_METHOD_IDS),
  recipientName: z.string().trim().min(2).max(100).optional(),
  recipientPhone: z.string().trim().min(6).max(30).optional(),
  department: z.string().trim().max(40).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  addressNotes: z.string().trim().max(300).optional().or(z.literal("")),
  scheduledFor: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
    .optional()
    .or(z.literal("")),
  carrier: z.string().trim().max(80).optional().or(z.literal("")),
  trackingCode: z.string().trim().max(80).optional().or(z.literal("")),
  trackingUrl: z.string().trim().url("Link de seguimiento inválido").max(300).optional().or(z.literal("")),
  costCents: z.number().int().min(0).max(100_000_00).optional().nullable(),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

const createDeliverySchema = deliveryFieldsSchema.extend({
  /** Guardar esta dirección en la ficha de la clienta. */
  saveToCustomer: z.boolean().default(true),
});

const blankToNull = (v: string | undefined | null) => (v ? v : null);

adminOrdersRoutes.post("/:id/deliveries", async (c) => {
  const parsed = createDeliverySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const input = parsed.data;
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const admin = c.get("admin");

  const current = await loadOrder(db, id);
  if (!current) return c.json({ error: "Venta no encontrada" }, 404);
  if (current.order.status === "cancelada") return c.json({ error: "La venta está cancelada" }, 400);

  const method = DELIVERY_METHODS.find((m) => m.id === input.method)!;
  if (method.needsAddress && !input.address) {
    return c.json({ error: "Falta la dirección de entrega" }, 400);
  }

  const deliveryId = crypto.randomUUID();
  const recipientName = input.recipientName || current.customer?.name || current.order.customerName;
  const recipientPhone = input.recipientPhone || current.customer?.phone || current.order.customerPhone;

  await db.batch([
    db.insert(deliveries).values({
      id: deliveryId,
      orderId: id,
      method: input.method,
      recipientName,
      recipientPhone,
      department: blankToNull(input.department),
      city: blankToNull(input.city),
      address: blankToNull(input.address),
      addressNotes: blankToNull(input.addressNotes),
      scheduledFor: blankToNull(input.scheduledFor),
      carrier: blankToNull(input.carrier),
      trackingCode: blankToNull(input.trackingCode),
      trackingUrl: blankToNull(input.trackingUrl),
      costCents: input.costCents ?? null,
      note: blankToNull(input.note),
    }),
    eventInsert(
      db,
      id,
      "entrega",
      `Entrega creada: ${deliveryMethodLabel(input.method)}${input.address ? ` a ${input.address}` : ""}`,
      admin.adminUserId,
    ),
    ...(input.saveToCustomer && current.customer && method.needsAddress
      ? [
          db
            .update(customers)
            .set({
              department: blankToNull(input.department),
              city: blankToNull(input.city),
              address: blankToNull(input.address),
              addressNotes: blankToNull(input.addressNotes),
              updatedAt: new Date().toISOString(),
            })
            .where(eq(customers.id, current.customer.id)),
        ]
      : []),
  ]);

  const payload = await loadOrder(db, id);
  c.executionCtx.waitUntil(emit(db, "delivery.created", { deliveryId, ...payload }));
  return c.json({ id: deliveryId }, 201);
});
