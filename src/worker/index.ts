import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { securityHeaders } from "./middleware/security-headers";
import { publicRoutes } from "./routes/public";
import { authRoutes } from "./routes/auth";
import { adminRoutes } from "./routes/admin";
import { productPage } from "./routes/product-page";

const app = new Hono<{ Bindings: Env }>();

app.use("*", securityHeaders);
// Nada del panel necesita mandar más de esto; una importación de 2.000 filas ocupa ~1 MB.
// Las fotos de producto van por su propia ruta, con su propio límite.
app.use("/api/auth/*", bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: "Pedido demasiado grande" }, 413) }));
app.use("/api/admin/data/*", bodyLimit({ maxSize: 3 * 1024 * 1024, onError: (c) => c.json({ error: "El archivo es demasiado grande" }, 413) }));

app.onError((err, c) => {
  // Nunca se devuelve el detalle del error: queda en los logs de Cloudflare.
  console.error(err);
  return c.json({ error: "Error interno. Probá de nuevo." }, 500);
});

app.get("/api/health", (c) => c.json({ ok: true, service: "pepy-api" }));
app.route("/api", publicRoutes);
app.route("/api/auth", authRoutes);
app.route("/api/admin", adminRoutes);
app.route("/", productPage);

// Anything else (client-side routes like /admin, /admin/login) falls through
// to the static assets binding, which serves index.html for the SPA.
app.get("*", (c) => {
  if (c.req.path.startsWith("/api/")) return c.notFound();
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
