import { Hono } from "hono";
import { publicRoutes } from "./routes/public";
import { authRoutes } from "./routes/auth";
import { adminRoutes } from "./routes/admin";
import { productPage } from "./routes/product-page";

const app = new Hono<{ Bindings: Env }>();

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
