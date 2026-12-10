import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { deliveryLinesFor, lineProgress, orderInvoices } from "./fulfillment";
import type { Db } from "../../db/client";
import { adminUsers, customers, deliveries, orderEvents, orderItems, orders, payments } from "../../db/schema";
import { paymentStatusFor, type OrderPaymentStatus } from "../../../shared/payments";
import { phoneKey } from "../../../shared/phone";

export type EventKind = "sistema" | "estado" | "pago" | "entrega" | "nota" | "cliente";

/** Una línea del historial de la venta. Devuelve la consulta para meterla en un batch. */
export function eventInsert(db: Db, orderId: string, kind: EventKind, message: string, adminUserId?: string | null) {
  return db.insert(orderEvents).values({
    id: crypto.randomUUID(),
    orderId,
    kind,
    message,
    adminUserId: adminUserId ?? null,
  });
}

/**
 * Busca a la clienta por teléfono y la crea si no existe. Si existe, le
 * actualiza el nombre y el teléfono tal como los escribió esta vez; la
 * dirección y las notas no se tocan.
 */
export async function upsertCustomer(db: Db, input: { name: string; phone: string }): Promise<string | null> {
  const key = phoneKey(input.phone);
  if (!key) return null;
  const [existing] = await db.select({ id: customers.id }).from(customers).where(eq(customers.phoneKey, key)).limit(1);
  if (existing) {
    await db
      .update(customers)
      .set({ name: input.name, phone: input.phone, updatedAt: new Date().toISOString() })
      .where(eq(customers.id, existing.id));
    return existing.id;
  }
  const id = crypto.randomUUID();
  await db.insert(customers).values({ id, name: input.name, phone: input.phone, phoneKey: key });
  return id;
}

/** Recalcula el estado de cobro sumando los pagos aprobados. */
export async function recomputePaymentStatus(db: Db, orderId: string): Promise<OrderPaymentStatus | null> {
  const [order] = await db.select({ totalCents: orders.totalCents }).from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return null;
  const approved = await db
    .select({ amountCents: payments.amountCents })
    .from(payments)
    .where(and(eq(payments.orderId, orderId), eq(payments.status, "aprobado")));
  const paid = approved.reduce((sum, p) => sum + p.amountCents, 0);
  const status = paymentStatusFor(paid, order.totalCents);
  await db.update(orders).set({ paymentStatus: status, updatedAt: new Date().toISOString() }).where(eq(orders.id, orderId));
  return status;
}

/** La venta completa: lo que muestra el panel y lo que viaja en los webhooks. */
export async function loadOrder(db: Db, id: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return null;

  const [items, orderPayments, orderDeliveries, customerRows] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select().from(payments).where(eq(payments.orderId, id)).orderBy(asc(payments.createdAt)),
    db.select().from(deliveries).where(eq(deliveries.orderId, id)).orderBy(asc(deliveries.createdAt)),
    order.customerId ? db.select().from(customers).where(eq(customers.id, order.customerId)).limit(1) : Promise.resolve([]),
  ]);

  const paidCents = orderPayments.filter((p) => p.status === "aprobado").reduce((sum, p) => sum + p.amountCents, 0);
  const [lines, orderInvoiceList, dLines] = await Promise.all([
    lineProgress(db, id),
    orderInvoices(db, id),
    deliveryLinesFor(db, orderDeliveries.map((d) => d.id)),
  ]);

  return {
    order,
    items,
    /** Cuánto de cada línea se entregó y se facturó. */
    lines,
    invoices: orderInvoiceList,
    customer: customerRows[0] ?? null,
    payments: orderPayments,
    deliveries: orderDeliveries.map((d) => ({ ...d, lines: dLines.get(d.id) ?? [] })),
    paidCents,
    balanceCents: Math.max(order.totalCents - paidCents, 0),
  };
}

export type LoadedOrder = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

export async function loadEvents(db: Db, orderId: string) {
  return db
    .select({
      id: orderEvents.id,
      kind: orderEvents.kind,
      message: orderEvents.message,
      createdAt: orderEvents.createdAt,
      author: adminUsers.name,
      authorEmail: adminUsers.email,
    })
    .from(orderEvents)
    .leftJoin(adminUsers, eq(adminUsers.id, orderEvents.adminUserId))
    .where(eq(orderEvents.orderId, orderId))
    .orderBy(desc(orderEvents.createdAt));
}

/** Nombre visible de quien hizo algo, para el historial. */
export function who(admin: { adminName: string | null; adminEmail: string }): string {
  return admin.adminName || admin.adminEmail;
}

export async function productNames(db: Db, orderIds: string[]) {
  if (orderIds.length === 0) return new Map<string, string[]>();
  const rows = await db
    .select({ orderId: orderItems.orderId, name: orderItems.productNameSnapshot, qty: orderItems.quantity })
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds));
  const map = new Map<string, string[]>();
  for (const r of rows) {
    const list = map.get(r.orderId) ?? [];
    list.push(r.qty > 1 ? `${r.name} ×${r.qty}` : r.name);
    map.set(r.orderId, list);
  }
  return map;
}
