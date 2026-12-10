import { Hono } from "hono";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { createDb } from "../db/client";
import { products, productImages, orders, orderItems, orderStatusHistory } from "../db/schema";
import { createOrderSchema } from "../../shared/order";
import { isWithinRateLimit, clientIp } from "../middleware/rate-limit";
import { resolveImageUrl } from "../../shared/image";
import { eventInsert, loadOrder, upsertCustomer } from "../services/backoffice/orders";
import { emit } from "../integrations/webhooks";
import { onHand, reserved, stockKey } from "../services/backoffice/fulfillment";
import { LOW_STOCK_PUBLIC } from "../../shared/inventory";
import { NotificationService } from "../services/notifications/notification-service";
import { EmailNotificationChannel } from "../services/notifications/email-channel";

export const publicRoutes = new Hono<{ Bindings: Env }>();

const NEW_FOR_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * "Nuevo" sale de la fecha de alta, no de la posición en la lista: una
 * etiqueta que no dice la verdad se nota, y le resta a las que sí.
 * `created_at` lo escribe SQLite (`current_timestamp`), en UTC y sin zona.
 */
function isRecent(createdAt: string, now: number): boolean {
  const t = Date.parse(`${createdAt.replace(" ", "T")}Z`);
  return Number.isFinite(t) && now - t < NEW_FOR_MS;
}

publicRoutes.get("/products", async (c) => {
  const db = createDb(c.env.DB);

  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      category: products.category,
      collection: products.collection,
      description: products.description,
      priceCents: products.priceCents,
      sizes: products.sizes,
      trackStock: products.trackStock,
      createdAt: products.createdAt,
      imageR2Key: productImages.r2Key,
      imageAlt: productImages.alt,
    })
    .from(products)
    .leftJoin(productImages, eq(productImages.productId, products.id))
    .where(eq(products.active, true))
    // El orden de carga es el del catálogo; sin ORDER BY, SQLite no lo
    // garantiza y la galería podía empezar por la segunda foto.
    .orderBy(sql`${products}.rowid`, asc(productImages.sortOrder));

  const byProduct = new Map<string, (typeof rows)[number] & { images: { url: string; alt: string | null }[] }>();
  for (const row of rows) {
    let entry = byProduct.get(row.id);
    if (!entry) {
      entry = { ...row, images: [] };
      byProduct.set(row.id, entry);
    }
    if (row.imageR2Key) {
      entry.images.push({ url: resolveImageUrl(row.imageR2Key), alt: row.imageAlt });
    }
  }

  // Disponibilidad por talle, sin publicar cantidades: solo "agotado" y
  // "últimas unidades". Las cantidades son información del negocio.
  const tracked = [...byProduct.values()].some((p) => p.trackStock);
  const [hand, res] = tracked ? await Promise.all([onHand(db), reserved(db)]) : [new Map(), new Map()];

  const now = Date.now();
  const result = Array.from(byProduct.values()).map(({ imageR2Key, imageAlt, createdAt, trackStock, ...rest }) => {
    const soldOut: string[] = [];
    const lowSizes: string[] = [];
    if (trackStock) {
      for (const size of rest.sizes) {
        const k = stockKey(rest.id, size);
        const available = (hand.get(k) ?? 0) - (res.get(k) ?? 0);
        if (available <= 0) soldOut.push(size);
        else if (available <= LOW_STOCK_PUBLIC) lowSizes.push(size);
      }
    }
    return { ...rest, soldOut, lowSizes, isNew: isRecent(createdAt, now) };
  });

  return c.json({ products: result });
});

publicRoutes.post("/orders", async (c) => {
  const ip = clientIp(c.req.raw.headers);
  const allowed = await isWithinRateLimit(c.env.ORDER_LIMITER, ip);
  if (!allowed) {
    return c.json({ error: "Demasiados pedidos en poco tiempo. Probá de nuevo en un minuto." }, 429);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  }
  const input = parsed.data;

  // Honeypot: silently "succeed" without persisting anything, so bots don't learn they were caught.
  if (input.website) {
    return c.json({ id: crypto.randomUUID() });
  }

  const db = createDb(c.env.DB);

  const productIds = [...new Set(input.items.map((i) => i.productId))];
  const dbProducts = await db.select().from(products).where(inArray(products.id, productIds));
  const productById = new Map(dbProducts.map((p) => [p.id, p]));

  const resolvedItems: {
    productId: string;
    productNameSnapshot: string;
    unitPriceCentsSnapshot: number;
    size: string;
    quantity: number;
    subtotalCents: number;
  }[] = [];

  for (const item of input.items) {
    const product = productById.get(item.productId);
    if (!product || !product.active) {
      return c.json({ error: "Uno de los productos ya no está disponible." }, 400);
    }
    if (!product.sizes.includes(item.size)) {
      return c.json({ error: `El talle ${item.size} no está disponible para ${product.name}.` }, 400);
    }
    resolvedItems.push({
      productId: product.id,
      productNameSnapshot: product.name,
      unitPriceCentsSnapshot: product.priceCents,
      size: item.size,
      quantity: item.quantity,
      subtotalCents: product.priceCents * item.quantity,
    });
  }

  // Productos con stock: no se vende lo que no hay (descontando lo ya
  // vendido que todavía no salió).
  if (dbProducts.some((p) => p.trackStock)) {
    const [hand, res] = await Promise.all([onHand(db, productIds), reserved(db)]);
    const wanted = new Map<string, number>();
    for (const i of resolvedItems) {
      const k = stockKey(i.productId, i.size);
      wanted.set(k, (wanted.get(k) ?? 0) + i.quantity);
    }
    for (const i of resolvedItems) {
      if (!productById.get(i.productId)?.trackStock) continue;
      const k = stockKey(i.productId, i.size);
      const available = Math.max((hand.get(k) ?? 0) - (res.get(k) ?? 0), 0);
      if ((wanted.get(k) ?? 0) > available) {
        return c.json(
          {
            error:
              available === 0
                ? `${i.productNameSnapshot} talle ${i.size} se agotó.`
                : `De ${i.productNameSnapshot} talle ${i.size} quedan ${available}.`,
          },
          409,
        );
      }
    }
  }

  const totalCents = resolvedItems.reduce((sum, i) => sum + i.subtotalCents, 0);
  const orderId = crypto.randomUUID();
  const customerId = await upsertCustomer(db, { name: input.customerName, phone: input.customerPhone });

  await db.batch([
    db.insert(orders).values({
      id: orderId,
      status: "pendiente",
      customerId,
      source: "web",
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerNote: input.customerNote || null,
      totalCents,
    }),
    ...resolvedItems.map((item) =>
      db.insert(orderItems).values({
        id: crypto.randomUUID(),
        orderId,
        ...item,
      }),
    ),
    db.insert(orderStatusHistory).values({
      id: crypto.randomUUID(),
      orderId,
      fromStatus: null,
      toStatus: "pendiente",
    }),
    eventInsert(db, orderId, "sistema", "Pedido recibido desde la web"),
  ]);

  const notificationService = new NotificationService(db, [
    new EmailNotificationChannel(c.env.RESEND_API_KEY, c.env.RESEND_FROM_EMAIL, c.env.PEPY_NOTIFICATION_EMAIL),
  ]);
  c.executionCtx.waitUntil(
    notificationService.notifyNewOrder({
      id: orderId,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerNote: input.customerNote || null,
      totalCents,
      items: resolvedItems,
    }),
  );

  c.executionCtx.waitUntil(loadOrder(db, orderId).then((payload) => emit(db, "order.created", payload)));

  return c.json({ id: orderId }, 201);
});

publicRoutes.get("/images/:key{.+}", async (c) => {
  const key = c.req.param("key");
  const object = await c.env.IMAGES.get(key);
  if (!object) return c.notFound();

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("ETag", object.httpEtag);

  return new Response(object.body, { headers });
});
