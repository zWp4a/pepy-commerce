import { Hono } from "hono";
import { requireAdmin, requireRole, type AdminVariables } from "../middleware/require-admin";
import { adminProductsRoutes } from "./admin-products";
import { adminOrdersRoutes } from "./admin-orders";
import { adminDeliveriesRoutes } from "./admin-deliveries";
import { adminCustomersRoutes } from "./admin-customers";
import { adminUsersRoutes } from "./admin-users";
import { adminIntegrationsRoutes } from "./admin-integrations";
import { adminDashboardRoutes } from "./admin-dashboard";
import { adminMeRoutes } from "./admin-me";
import { adminAuditRoutes } from "./admin-audit";
import { adminDataRoutes } from "./admin-data";

/**
 * El backoffice. Todo pasa por requireAdmin; usuarios, integraciones,
 * actividad e importar/exportar además piden rol admin.
 */
export const adminRoutes = new Hono<{ Bindings: Env; Variables: AdminVariables }>();

adminRoutes.use("*", requireAdmin);

adminRoutes.get("/ping", (c) => c.json({ ok: true, admin: c.get("admin").adminEmail }));

adminRoutes.route("/me", adminMeRoutes);
adminRoutes.route("/dashboard", adminDashboardRoutes);
adminRoutes.route("/orders", adminOrdersRoutes);
adminRoutes.route("/deliveries", adminDeliveriesRoutes);
adminRoutes.route("/customers", adminCustomersRoutes);
adminRoutes.route("/products", adminProductsRoutes);

adminRoutes.use("/users/*", requireRole("admin"));
adminRoutes.use("/users", requireRole("admin"));
adminRoutes.route("/users", adminUsersRoutes);

adminRoutes.use("/integrations/*", requireRole("admin"));
adminRoutes.use("/integrations", requireRole("admin"));
adminRoutes.route("/integrations", adminIntegrationsRoutes);

adminRoutes.use("/audit/*", requireRole("admin"));
adminRoutes.use("/audit", requireRole("admin"));
adminRoutes.route("/audit", adminAuditRoutes);

// Importar y exportar: datos de clientas en volumen, solo administración.
adminRoutes.use("/data/*", requireRole("admin"));
adminRoutes.route("/data", adminDataRoutes);
