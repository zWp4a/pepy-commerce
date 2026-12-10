import { and, eq, inArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Db } from "../../db/client";
import {
  deliveries,
  deliveryLines,
  invoiceLines,
  invoices,
  orderItems,
  orders,
  products,
  sequences,
  stockLevels,
  stockMoves,
} from "../../db/schema";
import { invoiceStatusFor, type LineProgress, type StockMoveKind } from "../../../shared/inventory";

/**
 * El corazón del flujo tipo Odoo: cuánto de cada venta se entregó y se
 * facturó, y el stock que se mueve con cada entrega.
 */

export type Stmt = BatchItem<"sqlite">;

const CLOSED_DELIVERY = ["entregada", "cancelada"];

export async function lineProgress(db: Db, orderId: string): Promise<LineProgress[]> {
  const [items, dLines, iLines, order] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, orderId)),
    db
      .select({ orderItemId: deliveryLines.orderItemId, quantity: deliveryLines.quantity, status: deliveries.status })
      .from(deliveryLines)
      .innerJoin(deliveries, eq(deliveries.id, deliveryLines.deliveryId))
      .where(eq(deliveries.orderId, orderId)),
    db
      .select({ orderItemId: invoiceLines.orderItemId, quantity: invoiceLines.quantity })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .where(and(eq(invoices.orderId, orderId), eq(invoices.status, "emitida"))),
    db.select({ status: orders.status, invoiceStatus: orders.invoiceStatus }).from(orders).where(eq(orders.id, orderId)).limit(1),
  ]);
  // Ventas viejas o importadas: entregadas o facturadas sin detalle.
  const legacyDelivered = order[0]?.status === "entregada" && dLines.length === 0;
  const legacyInvoiced = order[0]?.invoiceStatus === "facturada" && iLines.length === 0;
  return items.map((it) => {
    const mine = dLines.filter((d) => d.orderItemId === it.id);
    return {
      orderItemId: it.id,
      productId: it.productId,
      name: it.productNameSnapshot,
      size: it.size,
      ordered: it.quantity,
      delivered: legacyDelivered ? it.quantity : mine.filter((d) => d.status === "entregada").reduce((s, d) => s + d.quantity, 0),
      inDelivery: mine.filter((d) => !CLOSED_DELIVERY.includes(d.status)).reduce((s, d) => s + d.quantity, 0),
      invoiced: legacyInvoiced ? it.quantity : iLines.filter((l) => l.orderItemId === it.id).reduce((s, l) => s + l.quantity, 0),
      unitPriceCents: it.unitPriceCentsSnapshot,
    };
  });
}

/* Stock ------------------------------------------------------------------- */

export type StockKey = `${string}|${string}`;
export const stockKey = (productId: string, size: string): StockKey => `${productId}|${size}`;

/** Stock en mano por producto y talle. */
export async function onHand(db: Db, productIds?: string[]): Promise<Map<StockKey, number>> {
  if (productIds && productIds.length === 0) return new Map();
  const rows = await db
    .select()
    .from(stockLevels)
    .where(productIds && productIds.length <= 90 ? inArray(stockLevels.productId, productIds) : undefined);
  return new Map(rows.map((r) => [stockKey(r.productId, r.size), r.quantity]));
}

/**
 * Reservado: lo vendido (pendiente o confirmado) que todavía no salió.
 * Disponible = en mano − reservado.
 */
export async function reserved(db: Db, exceptOrderId?: string): Promise<Map<StockKey, number>> {
  const rows = await db.all<{ product_id: string; size: string; qty: number }>(sql`
    SELECT oi.product_id, oi.size,
      SUM(oi.quantity - COALESCE((
        SELECT SUM(dl.quantity) FROM delivery_lines dl JOIN deliveries d ON d.id = dl.delivery_id
        WHERE dl.order_item_id = oi.id AND d.status = 'entregada'), 0)) AS qty
    FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE o.status IN ('pendiente', 'confirmada') AND oi.product_id IS NOT NULL
      ${exceptOrderId ? sql`AND o.id != ${exceptOrderId}` : sql``}
    GROUP BY oi.product_id, oi.size`);
  return new Map(rows.filter((r) => r.qty > 0).map((r) => [stockKey(r.product_id, r.size), Number(r.qty)]));
}

export function stockMoveStmts(
  db: Db,
  m: { productId: string; size: string; delta: number; kind: StockMoveKind; deliveryId?: string | null; note?: string | null; by?: string | null },
): Stmt[] {
  const now = new Date().toISOString();
  return [
    db.insert(stockMoves).values({
      id: crypto.randomUUID(),
      productId: m.productId,
      size: m.size,
      quantity: m.delta,
      kind: m.kind,
      deliveryId: m.deliveryId ?? null,
      note: m.note ?? null,
      createdBy: m.by ?? null,
      createdAt: now,
    }),
    db
      .insert(stockLevels)
      .values({ productId: m.productId, size: m.size, quantity: m.delta, updatedAt: now })
      .onConflictDoUpdate({
        target: [stockLevels.productId, stockLevels.size],
        set: { quantity: sql`${stockLevels.quantity} + ${m.delta}`, updatedAt: now },
      }),
  ];
}

export type Shortage = { name: string; size: string; needed: number; onHand: number };

/**
 * Lo que sale del stock al completar una entrega: solo productos que llevan
 * stock. Devuelve los faltantes si alguno quedaría en negativo.
 */
export async function deliveryStockOut(
  db: Db,
  deliveryId: string,
  by: string | null,
  lines?: { orderItemId: string; quantity: number }[],
): Promise<{ stmts: Stmt[]; shortages: Shortage[] }> {
  const rows = lines
    ? lines
    : await db.select({ orderItemId: deliveryLines.orderItemId, quantity: deliveryLines.quantity }).from(deliveryLines).where(eq(deliveryLines.deliveryId, deliveryId));
  if (rows.length === 0) return { stmts: [], shortages: [] };
  const items = await db
    .select({ id: orderItems.id, productId: orderItems.productId, size: orderItems.size, name: orderItems.productNameSnapshot, track: products.trackStock })
    .from(orderItems)
    .leftJoin(products, eq(products.id, orderItems.productId))
    .where(inArray(orderItems.id, rows.map((r) => r.orderItemId)));
  const byId = new Map(items.map((i) => [i.id, i]));
  const tracked = rows
    .map((r) => ({ ...r, item: byId.get(r.orderItemId) }))
    .filter((r) => r.item?.productId && r.item.track && r.quantity > 0);
  const levels = await onHand(db, [...new Set(tracked.map((t) => t.item!.productId!))]);
  const need = new Map<StockKey, { name: string; size: string; qty: number }>();
  for (const t of tracked) {
    const k = stockKey(t.item!.productId!, t.item!.size);
    const prev = need.get(k);
    need.set(k, { name: t.item!.name, size: t.item!.size, qty: (prev?.qty ?? 0) + t.quantity });
  }
  const shortages: Shortage[] = [];
  for (const [k, n] of need) {
    const have = levels.get(k) ?? 0;
    if (have < n.qty) shortages.push({ name: n.name, size: n.size, needed: n.qty, onHand: have });
  }
  const stmts = tracked.flatMap((t) =>
    stockMoveStmts(db, { productId: t.item!.productId!, size: t.item!.size, delta: -t.quantity, kind: "entrega", deliveryId, by }),
  );
  return { stmts, shortages };
}

/* Facturas ---------------------------------------------------------------- */

/** Arma la factura con el próximo número, en la misma tanda que la actualización del numerador. */
export function invoiceStmts(
  db: Db,
  input: {
    invoiceId: string;
    orderId: string;
    lines: { orderItemId: string; quantity: number; unitPriceCents: number }[];
    externalNumber?: string | null;
    by: string | null;
  },
): Stmt[] {
  const total = input.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  return [
    db.insert(invoices).values({
      id: input.invoiceId,
      number: sql`(SELECT printf('F-%06d', next) FROM sequences WHERE name = 'factura')`,
      orderId: input.orderId,
      status: "emitida",
      totalCents: total,
      externalNumber: input.externalNumber || null,
      createdBy: input.by,
      createdAt: new Date().toISOString(),
    }),
    db.update(sequences).set({ next: sql`${sequences.next} + 1` }).where(eq(sequences.name, "factura")),
    ...input.lines.map((l) =>
      db.insert(invoiceLines).values({
        id: crypto.randomUUID(),
        invoiceId: input.invoiceId,
        orderItemId: l.orderItemId,
        quantity: l.quantity,
        unitPriceCents: l.unitPriceCents,
        subtotalCents: l.quantity * l.unitPriceCents,
      }),
    ),
  ];
}

export async function recomputeInvoiceStatus(db: Db, orderId: string) {
  const status = invoiceStatusFor(await lineProgress(db, orderId));
  await db.update(orders).set({ invoiceStatus: status }).where(eq(orders.id, orderId));
  return status;
}

/** ¿Ya salió todo lo vendido? (para pasar la venta a entregada). */
export async function fullyDelivered(db: Db, orderId: string): Promise<boolean> {
  const lines = await lineProgress(db, orderId);
  return lines.length > 0 && lines.every((l) => l.delivered >= l.ordered);
}

export async function orderInvoices(db: Db, orderId: string) {
  const list = await db.select().from(invoices).where(eq(invoices.orderId, orderId)).orderBy(invoices.createdAt);
  const lines = list.length
    ? await db
        .select({ l: invoiceLines, name: orderItems.productNameSnapshot, size: orderItems.size })
        .from(invoiceLines)
        .innerJoin(orderItems, eq(orderItems.id, invoiceLines.orderItemId))
        .where(inArray(invoiceLines.invoiceId, list.map((i) => i.id)))
    : [];
  return list.map((inv) => ({
    ...inv,
    lines: lines.filter((x) => x.l.invoiceId === inv.id).map((x) => ({ ...x.l, name: x.name, size: x.size })),
  }));
}

export async function deliveryLinesFor(db: Db, deliveryIds: string[]) {
  if (deliveryIds.length === 0) return new Map<string, { orderItemId: string; quantity: number; name: string; size: string }[]>();
  const rows = await db
    .select({ deliveryId: deliveryLines.deliveryId, orderItemId: deliveryLines.orderItemId, quantity: deliveryLines.quantity, name: orderItems.productNameSnapshot, size: orderItems.size })
    .from(deliveryLines)
    .innerJoin(orderItems, eq(orderItems.id, deliveryLines.orderItemId))
    .where(inArray(deliveryLines.deliveryId, deliveryIds));
  const map = new Map<string, { orderItemId: string; quantity: number; name: string; size: string }[]>();
  for (const r of rows) map.set(r.deliveryId, [...(map.get(r.deliveryId) ?? []), r]);
  return map;
}

