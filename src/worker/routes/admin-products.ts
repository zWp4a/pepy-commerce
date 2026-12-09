import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { createDb } from "../db/client";
import { products, productImages } from "../db/schema";
import { productInputSchema, MAX_IMAGE_BYTES, ALLOWED_IMAGE_TYPES } from "../../shared/product";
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

adminProductsRoutes.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db.select().from(products).orderBy(desc(products.createdAt));
  const images = await db.select().from(productImages);
  const imagesByProduct = new Map<string, typeof images>();
  for (const img of images) {
    const list = imagesByProduct.get(img.productId) ?? [];
    list.push(img);
    imagesByProduct.set(img.productId, list);
  }
  const result = rows.map((p) => ({ ...p, images: imagesByProduct.get(p.id) ?? [] }));
  return c.json({ products: result });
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
  if (parsed.data.name !== undefined) {
    updates.name = parsed.data.name;
    updates.slug = await uniqueSlug(db, slugify(parsed.data.name), id);
  }
  if (parsed.data.category !== undefined) updates.category = parsed.data.category;
  if (parsed.data.collection !== undefined) updates.collection = parsed.data.collection;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description || null;
  if (parsed.data.priceCents !== undefined) updates.priceCents = parsed.data.priceCents;
  if (parsed.data.sizes !== undefined) updates.sizes = parsed.data.sizes;
  if (parsed.data.active !== undefined) updates.active = parsed.data.active;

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
