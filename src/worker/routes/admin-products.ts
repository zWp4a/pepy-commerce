import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { createDb } from "../db/client";
import { products, productImages, stockMoves, adminUsers, deliveries, orders } from "../db/schema";
import { productInputSchema, stockOperationSchema, MAX_IMAGE_BYTES, ALLOWED_IMAGE_TYPES } from "../../shared/product";
import { onHand, reserved, stockKey, stockMoveStmts, type Stmt } from "../services/backoffice/fulfillment";
import type { AdminVariables } from "../middleware/require-admin";

export const adminProductsRoutes = new Hono<{ Bindings: Env; Variables: AdminVariables }>();

function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function uniqueSlug(db: ReturnType<typeof createDb>, base: string, excludeId?: string): Promise<string> {
  let slug = base || "producto";
  let n = 1;
  while (true) {
    const existing = await db.select({ id: products.id }).from(products).where(eq(products.slug, slug)).limit(1);
    if (!existing[0] || existing[0].id === excludeId) return slug;
    n += 1;
    slug = `${base}-${n}`;
  }
}

/** Stock por talle: en mano, reservado (vendido sin entregar) y disponible. */
function stockSummary(
  p: { id: string; sizes: string[]; trackStock: boolean; minStock: number },
  hand: Map<string, number>,
  res: Map<string, number>,
) {
  if (!p.trackStock) return null;
  const known = new Set(p.sizes);
  for (const k of hand.keys()) if (k.startsWith(`${p.id}|`)) known.add(k.slice(p.id.length + 1));
  const bySize = [...known].map((size) => {
    const k = stockKey(p.id, size);
    const h = hand.get(k) ?? 0;
    const r = res.get(k) ?? 0;
    return { size, onHand: h, reserved: r, available: h - r };
  });
  const onHandTotal = bySize.reduce((s, x) => s + x.onHand, 0);
  const reservedTotal = bySize.reduce((s, x) => s + x.reserved, 0);
  const available = onHandTotal - reservedTotal;
  return {
    bySize,
    onHand: onHandTotal,
    reserved: reservedTotal,
    available,
    low: available <= p.minStock,
    outOfStock: bySize.every((x) => x.available <= 0),
  };
}

adminProductsRoutes.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const [rows, images, hand, res] = await Promise.all([
    db.select().from(products).orderBy(desc(products.createdAt)),
    db.select().from(productImages),
    onHand(db),
    reserved(db),
  ]);
  const imagesByProduct = new Map<string, typeof images>();
  for (const img of images) {
    const list = imagesByProduct.get(img.productId) ?? [];
    list.push(img);
    imagesByProduct.set(img.productId, list);
  }
  const result = rows.map((p) => ({
    ...p,
    images: (imagesByProduct.get(p.id) ?? []).sort((a, b) => a.sortOrder - b.sortOrder),
    stock: stockSummary(p, hand, res),
  }));
  return c.json({ products: result });
});

adminProductsRoutes.get("/:id/stock", async (c) => {
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const [p] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!p) return c.json({ error: "Producto no encontrado" }, 404);
  const [hand, res, moves] = await Promise.all([
    onHand(db, [id]),
    reserved(db),
    db
      .select({
        id: stockMoves.id,
        size: stockMoves.size,
        quantity: stockMoves.quantity,
        kind: stockMoves.kind,
        note: stockMoves.note,
        createdAt: stockMoves.createdAt,
        deliveryId: stockMoves.deliveryId,
        orderId: deliveries.orderId,
        orderReference: orders.reference,
        by: adminUsers.name,
      })
      .from(stockMoves)
      .leftJoin(adminUsers, eq(adminUsers.id, stockMoves.createdBy))
      .leftJoin(deliveries, eq(deliveries.id, stockMoves.deliveryId))
      .leftJoin(orders, eq(orders.id, deliveries.orderId))
      .where(eq(stockMoves.productId, id))
      .orderBy(desc(stockMoves.createdAt))
      .limit(200),
  ]);
  return c.json({ stock: stockSummary({ ...p, trackStock: true }, hand, res), moves });
});

adminProductsRoutes.post("/:id/stock", async (c) => {
  const id = c.req.param("id");
  const admin = c.get("admin");
  const parsed = stockOperationSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const db = createDb(c.env.DB);
  const [p] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!p) return c.json({ error: "Producto no encontrado" }, 404);
  if (!p.trackStock) return c.json({ error: "Este producto no controla stock. Activalo primero." }, 400);

  const { kind, lines, note } = parsed.data;
  const hand = await onHand(db, [id]);
  const stmts: Stmt[] = [];
  for (const l of lines) {
    // Ajuste: lo que se contó reemplaza lo que había, vía la diferencia.
    const delta = kind === "ajuste" ? l.quantity - (hand.get(stockKey(id, l.size)) ?? 0) : l.quantity;
    if (delta === 0) continue;
    stmts.push(...stockMoveStmts(db, { productId: id, size: l.size, delta, kind, note: note || null, by: admin.adminUserId }));
  }
  if (stmts.length === 0) return c.json({ ok: true, changed: 0 });
  const [first, ...rest] = stmts;
  await db.batch([first!, ...rest]);
  return c.json({ ok: true, changed: stmts.length / 2 });
});

adminProductsRoutes.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = productInputSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);

  const db = createDb(c.env.DB);
  const slug = await uniqueSlug(db, slugify(parsed.data.name));
  const id = crypto.randomUUID();

  await db.insert(products).values({
    id,
    name: parsed.data.name,
    slug,
    category: parsed.data.category,
    collection: parsed.data.collection ?? null,
    description: parsed.data.description || null,
    priceCents: parsed.data.priceCents,
    sizes: parsed.data.sizes,
    active: parsed.data.active ?? true,
    trackStock: parsed.data.trackStock ?? false,
    costCents: parsed.data.costCents ?? null,
    minStock: parsed.data.minStock ?? 0,
  });

  return c.json({ id }, 201);
});

adminProductsRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = productInputSchema.partial().safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);

  const db = createDb(c.env.DB);
  const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!existing) return c.json({ error: "Producto no encontrado" }, 404);

  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  // El código (slug) no cambia al renombrar: rompería links compartidos
  // y las planillas que lo usan para actualizar.
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.category !== undefined) updates.category = parsed.data.category;
  if (parsed.data.collection !== undefined) updates.collection = parsed.data.collection;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description || null;
  if (parsed.data.priceCents !== undefined) updates.priceCents = parsed.data.priceCents;
  if (parsed.data.sizes !== undefined) updates.sizes = parsed.data.sizes;
  if (parsed.data.active !== undefined) updates.active = parsed.data.active;
  if (parsed.data.trackStock !== undefined) updates.trackStock = parsed.data.trackStock;
  if (parsed.data.costCents !== undefined) updates.costCents = parsed.data.costCents;
  if (parsed.data.minStock !== undefined) updates.minStock = parsed.data.minStock;

  await db.update(products).set(updates).where(eq(products.id, id));
  return c.json({ ok: true });
});

adminProductsRoutes.post("/:id/images", async (c) => {
  const productId = c.req.param("id");
  const db = createDb(c.env.DB);
  const [product] = await db.select({ id: products.id }).from(products).where(eq(products.id, productId)).limit(1);
  if (!product) return c.json({ error: "Producto no encontrado" }, 404);

  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return c.json({ error: "Falta el archivo" }, 400);
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return c.json({ error: "Formato no soportado. Usá JPG, PNG o WEBP." }, 400);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return c.json({ error: "La imagen supera los 5MB." }, 400);
  }

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const r2Key = `products/${productId}/${crypto.randomUUID()}.${ext}`;
  await c.env.IMAGES.put(r2Key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });

  const imageId = crypto.randomUUID();
  await db.insert(productImages).values({ id: imageId, productId, r2Key, alt: null, sortOrder: 0 });

  return c.json({ id: imageId, r2Key }, 201);
});

adminProductsRoutes.delete("/:id/images/:imageId", async (c) => {
  const { id: productId, imageId } = c.req.param();
  const db = createDb(c.env.DB);
  const [image] = await db
    .select()
    .from(productImages)
    .where(eq(productImages.id, imageId))
    .limit(1);
  if (!image || image.productId !== productId) return c.json({ error: "Imagen no encontrada" }, 404);

  await c.env.IMAGES.delete(image.r2Key);
  await db.delete(productImages).where(eq(productImages.id, imageId));
  return c.json({ ok: true });
});
