import { Hono } from "hono";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { AdminVariables } from "../middleware/require-admin";
import { createDb } from "../db/client";
import { deliveries, orderItems, orders } from "../db/schema";
import { OPEN_DELIVERY_STATUSES } from "../../shared/deliveries";

type Ctx = { Bindings: Env; Variables: AdminVariables };
export const adminDashboardRoutes = new Hono<Ctx>();

/**
 * El tablero de inicio: lo que hay que hacer hoy y cómo viene el mes.
 * Las fechas son UTC (así las guarda SQLite); para Uruguay el corte del
 * mes se corre 3 horas, suficiente para un tablero.
 */
adminDashboardRoutes.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const monthStart = sql`strftime('%Y-%m-01 00:00:00', 'now')`;
  const notCancelled = ne(orders.status, "cancelada");

  const [month, toConfirm, toCollect, openDeliveries, top, daily] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)`, totalCents: sql<number>`coalesce(sum(${orders.totalCents}), 0)` })
      .from(orders)
      .where(and(notCancelled, sql`${orders.createdAt} >= ${monthStart}`)),
    db.select({ count: sql<number>`count(*)` }).from(orders).where(eq(orders.status, "pendiente")),
    db
      .select({ count: sql<number>`count(*)`, totalCents: sql<number>`coalesce(sum(${orders.totalCents}), 0)` })
      .from(orders)
      .where(and(notCancelled, ne(orders.paymentStatus, "pagado"), ne(orders.status, "pendiente"))),
    db
      .select({ status: deliveries.status, count: sql<number>`count(*)` })
      .from(deliveries)
      .where(inArray(deliveries.status, OPEN_DELIVERY_STATUSES))
      .groupBy(deliveries.status),
    db
      .select({
        name: orderItems.productNameSnapshot,
        units: sql<number>`sum(${orderItems.quantity})`,
        totalCents: sql<number>`sum(${orderItems.subtotalCents})`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(notCancelled, sql`${orders.createdAt} >= ${monthStart}`))
      .groupBy(orderItems.productNameSnapshot)
      .orderBy(desc(sql`sum(${orderItems.quantity})`))
      .limit(5),
    db
      .select({
        day: sql<string>`date(${orders.createdAt})`,
        count: sql<number>`count(*)`,
        totalCents: sql<number>`sum(${orders.totalCents})`,
      })
      .from(orders)
      .where(and(notCancelled, sql`${orders.createdAt} >= datetime('now', '-13 days', 'start of day')`))
      .groupBy(sql`date(${orders.createdAt})`),
  ]);

  // Las ventas confirmadas sin ninguna entrega creada: hay que despacharlas.
  const toShip = await db
    .select({ count: sql<number>`count(*)` })
    .from(orders)
    .where(
      and(
        eq(orders.status, "confirmada"),
        sql`not exists (select 1 from ${deliveries} where ${deliveries.orderId} = ${orders.id} and ${deliveries.status} <> 'cancelada')`,
      ),
    );

  return c.json({
    month: month[0],
    toConfirm: toConfirm[0]?.count ?? 0,
    toCollect: toCollect[0],
    toShip: toShip[0]?.count ?? 0,
    openDeliveries,
    topProducts: top,
    daily,
  });
});
