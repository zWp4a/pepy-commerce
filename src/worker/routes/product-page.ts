import { Hono } from "hono";
import { and, asc, eq } from "drizzle-orm";
import { createDb } from "../db/client";
import { products, productImages } from "../db/schema";
import { resolveImageUrl } from "../../shared/image";
import { formatPrice } from "../../shared/format";

/**
 * `/producto/:slug`: la misma app, con el título y la vista previa del producto.
 *
 * Un link compartido por WhatsApp o Instagram muestra lo que dice el HTML, y
 * el HTML de una SPA es el mismo para todas las rutas. Acá se reescriben las
 * etiquetas antes de mandarlo; la app abre la ficha sola al leer la ruta.
 *
 * Para que esta ruta llegue al worker en vez de resolverse como página de la
 * SPA, `wrangler.jsonc` la lista en `assets.run_worker_first`.
 */
export const productPage = new Hono<{ Bindings: Env }>();

productPage.get("/producto/:slug", async (c) => {
  const page = await c.env.ASSETS.fetch(new URL("/", c.req.url));
  const db = createDb(c.env.DB);

  const [product] = await db
    .select({ id: products.id, name: products.name, description: products.description, priceCents: products.priceCents })
    .from(products)
    .where(and(eq(products.slug, c.req.param("slug")), eq(products.active, true)))
    .limit(1);

  // Sin producto, la app muestra el catálogo igual, pero con 404: un link
  // viejo no tiene que quedar indexado como si existiera.
  if (!product) {
    return new Response(page.body, { status: 404, headers: page.headers });
  }

  const [image] = await db
    .select({ r2Key: productImages.r2Key })
    .from(productImages)
    .where(eq(productImages.productId, product.id))
    .orderBy(asc(productImages.sortOrder))
    .limit(1);

  const origin = new URL(c.req.url).origin;
  const title = `${product.name} — ${formatPrice(product.priceCents)} · Pepy`;
  const description = product.description || "Lencería Pepy. Envíos a todo Uruguay, coordinados por WhatsApp.";
  const imageUrl = image ? new URL(resolveImageUrl(image.r2Key), origin).href : `${origin}/img/hero-model.jpg`;
  const url = `${origin}/producto/${encodeURIComponent(c.req.param("slug"))}`;

  const set = (value: string) => ({
    element(el: Element) {
      el.setAttribute("content", value);
    },
  });

  return new HTMLRewriter()
    .on("title", {
      element(el) {
        el.setInnerContent(title);
      },
    })
    .on('meta[name="description"]', set(description))
    .on('meta[property="og:type"]', set("product"))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(description))
    .on('meta[property="og:image"]', set(imageUrl))
    .on('meta[name="twitter:title"]', set(title))
    .on('meta[name="twitter:description"]', set(description))
    .on('meta[name="twitter:image"]', set(imageUrl))
    .on("head", {
      element(el) {
        el.append(`<meta property="og:url" content="${url}" />`, { html: true });
      },
    })
    .transform(page);
});
