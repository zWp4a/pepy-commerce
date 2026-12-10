import { sqliteTable, text, integer, primaryKey } from "drizzle-orm/sqlite-core";
import { relations, sql } from "drizzle-orm";

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  category: text("category", {
    enum: ["conjuntos", "bodies", "corpinos", "pijamas", "accesorios", "regalos"],
  }).notNull(),
  /** Slug de una colección de `src/shared/collections.ts`, o null. */
  collection: text("collection"),
  description: text("description"),
  priceCents: integer("price_cents").notNull(),
  sizes: text("sizes", { mode: "json" }).$type<string[]>().notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  /** Si se lleva stock: las entregas lo descuentan por talle. */
  trackStock: integer("track_stock", { mode: "boolean" }).notNull().default(false),
  costCents: integer("cost_cents"),
  /** Por talle: con esto o menos, aparece como stock bajo. */
  minStock: integer("min_stock").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
  updatedAt: text("updated_at").notNull().default(sql`(current_timestamp)`),
});

export const productImages = sqliteTable("product_images", {
  id: text("id").primaryKey(),
  productId: text("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  r2Key: text("r2_key").notNull(),
  alt: text("alt"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const customers = sqliteTable("customers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  /** Solo dígitos, con el 598 pasado a 0: ver src/shared/phone.ts. */
  phoneKey: text("phone_key").notNull().unique(),
  email: text("email"),
  department: text("department"),
  city: text("city"),
  address: text("address"),
  addressNotes: text("address_notes"),
  notes: text("notes"),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
  updatedAt: text("updated_at").notNull().default(sql`(current_timestamp)`),
});

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  status: text("status", {
    enum: ["pendiente", "confirmada", "entregada", "cancelada"],
  })
    .notNull()
    .default("pendiente"),
  customerId: text("customer_id").references(() => customers.id, { onDelete: "set null" }),
  paymentStatus: text("payment_status", { enum: ["pendiente", "parcial", "pagado"] })
    .notNull()
    .default("pendiente"),
  source: text("source").notNull().default("web"),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  customerNote: text("customer_note"),
  totalCents: integer("total_cents").notNull(),
  /** Número de comprobante (factura, ticket). Único cuando está. */
  reference: text("reference"),
  invoiceStatus: text("invoice_status", { enum: ["sin_facturar", "parcial", "facturada"] })
    .notNull()
    .default("sin_facturar"),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
  updatedAt: text("updated_at").notNull().default(sql`(current_timestamp)`),
});

export const orderItems = sqliteTable("order_items", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
  productNameSnapshot: text("product_name_snapshot").notNull(),
  unitPriceCentsSnapshot: integer("unit_price_cents_snapshot").notNull(),
  size: text("size").notNull(),
  quantity: integer("quantity").notNull(),
  subtotalCents: integer("subtotal_cents").notNull(),
});

export const orderStatusHistory = sqliteTable("order_status_history", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  fromStatus: text("from_status"),
  toStatus: text("to_status").notNull(),
  changedAt: text("changed_at").notNull().default(sql`(current_timestamp)`),
  changedBy: text("changed_by").references(() => adminUsers.id, { onDelete: "set null" }),
});

export const adminUsers = sqliteTable("admin_users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  role: text("role", { enum: ["admin", "equipo"] }).notNull().default("admin"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  passwordHash: text("password_hash").notNull(),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
  lastLoginAt: text("last_login_at"),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: text("locked_until"),
  /** Secreto TOTP en base32. Con totpEnabled=false es uno pendiente de confirmar. */
  totpSecret: text("totp_secret"),
  totpEnabled: integer("totp_enabled", { mode: "boolean" }).notNull().default(false),
  /** Último paso de 30 s aceptado: impide reusar el mismo código. */
  totpLastStep: integer("totp_last_step"),
  /** Hashes SHA-256 de los códigos de recuperación que quedan sin usar. */
  recoveryCodes: text("recovery_codes", { mode: "json" }).$type<string[]>(),
  passwordChangedAt: text("password_changed_at"),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(), // hash of the session token
  adminUserId: text("admin_user_id")
    .notNull()
    .references(() => adminUsers.id, { onDelete: "cascade" }),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
  userAgent: text("user_agent"),
  lastSeenAt: text("last_seen_at"),
  ip: text("ip"),
});

export const notificationLog = sqliteTable("notification_log", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  channel: text("channel", { enum: ["email", "whatsapp"] }).notNull(),
  status: text("status", { enum: ["sent", "failed"] }).notNull(),
  providerResponse: text("provider_response"),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
});

export const payments = sqliteTable("payments", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  method: text("method").notNull(),
  amountCents: integer("amount_cents").notNull(),
  status: text("status", { enum: ["aprobado", "pendiente", "rechazado", "anulado"] }).notNull(),
  /** Número de operación, comprobante, etc. */
  reference: text("reference"),
  /** Id del pago en la pasarela, cuando la hay. */
  externalId: text("external_id"),
  note: text("note"),
  createdBy: text("created_by").references(() => adminUsers.id, { onDelete: "set null" }),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
  updatedAt: text("updated_at").notNull().default(sql`(current_timestamp)`),
});

export const deliveries = sqliteTable("deliveries", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  method: text("method").notNull(),
  status: text("status", {
    enum: ["a_preparar", "preparada", "en_camino", "entregada", "fallida", "cancelada"],
  })
    .notNull()
    .default("a_preparar"),
  /** Quién lo lleva: nombre del cadete, "DAC", etc. */
  carrier: text("carrier"),
  trackingCode: text("tracking_code"),
  trackingUrl: text("tracking_url"),
  recipientName: text("recipient_name").notNull(),
  recipientPhone: text("recipient_phone").notNull(),
  department: text("department"),
  city: text("city"),
  address: text("address"),
  addressNotes: text("address_notes"),
  /** Fecha prevista, AAAA-MM-DD. */
  scheduledFor: text("scheduled_for"),
  costCents: integer("cost_cents"),
  externalId: text("external_id"),
  note: text("note"),
  deliveredAt: text("delivered_at"),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
  updatedAt: text("updated_at").notNull().default(sql`(current_timestamp)`),
});

/** El "chatter" de Odoo: todo lo que le pasa a una venta, en orden. */
export const orderEvents = sqliteTable("order_events", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["sistema", "estado", "pago", "entrega", "nota", "cliente"] }).notNull(),
  message: text("message").notNull(),
  adminUserId: text("admin_user_id").references(() => adminUsers.id, { onDelete: "set null" }),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
});

/** Webhooks salientes: avisos firmados a otros sistemas (n8n, Make, una planilla...). */
export const webhookEndpoints = sqliteTable("webhook_endpoints", {
  id: text("id").primaryKey(),
  url: text("url").notNull(),
  description: text("description"),
  secret: text("secret").notNull(),
  events: text("events", { mode: "json" }).$type<string[]>().notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
});

export const webhookLog = sqliteTable("webhook_log", {
  id: text("id").primaryKey(),
  endpointId: text("endpoint_id")
    .notNull()
    .references(() => webhookEndpoints.id, { onDelete: "cascade" }),
  event: text("event").notNull(),
  statusCode: integer("status_code"),
  ok: integer("ok", { mode: "boolean" }).notNull(),
  error: text("error"),
  durationMs: integer("duration_ms"),
  createdAt: text("created_at").notNull().default(sql`(current_timestamp)`),
});

export const stockLevels = sqliteTable(
  "stock_levels",
  {
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    size: text("size").notNull(),
    quantity: integer("quantity").notNull().default(0),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.size] })],
);

export const stockMoves = sqliteTable("stock_moves", {
  id: text("id").primaryKey(),
  productId: text("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  size: text("size").notNull(),
  /** Positivo entra, negativo sale. */
  quantity: integer("quantity").notNull(),
  kind: text("kind", { enum: ["entrega", "ingreso", "ajuste", "devolucion"] }).notNull(),
  deliveryId: text("delivery_id").references(() => deliveries.id, { onDelete: "set null" }),
  note: text("note"),
  createdBy: text("created_by").references(() => adminUsers.id, { onDelete: "set null" }),
  createdAt: text("created_at").notNull(),
});

export const deliveryLines = sqliteTable("delivery_lines", {
  id: text("id").primaryKey(),
  deliveryId: text("delivery_id")
    .notNull()
    .references(() => deliveries.id, { onDelete: "cascade" }),
  orderItemId: text("order_item_id")
    .notNull()
    .references(() => orderItems.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull(),
});

export const invoices = sqliteTable("invoices", {
  id: text("id").primaryKey(),
  number: text("number").notNull().unique(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  status: text("status", { enum: ["emitida", "anulada"] }).notNull().default("emitida"),
  totalCents: integer("total_cents").notNull(),
  externalNumber: text("external_number"),
  cancelReason: text("cancel_reason"),
  cancelledAt: text("cancelled_at"),
  createdBy: text("created_by").references(() => adminUsers.id, { onDelete: "set null" }),
  createdAt: text("created_at").notNull(),
});

export const invoiceLines = sqliteTable("invoice_lines", {
  id: text("id").primaryKey(),
  invoiceId: text("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  orderItemId: text("order_item_id")
    .notNull()
    .references(() => orderItems.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  subtotalCents: integer("subtotal_cents").notNull(),
});

export const sequences = sqliteTable("sequences", {
  name: text("name").primaryKey(),
  next: integer("next").notNull(),
});

export const auditLog = sqliteTable("audit_log", {
  id: text("id").primaryKey(),
  createdAt: text("created_at").notNull(),
  actorId: text("actor_id").references(() => adminUsers.id, { onDelete: "set null" }),
  actorEmail: text("actor_email"),
  action: text("action").notNull(),
  entity: text("entity"),
  entityId: text("entity_id"),
  detail: text("detail"),
  ip: text("ip"),
});

export const productsRelations = relations(products, ({ many }) => ({
  images: many(productImages),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
  statusHistory: many(orderStatusHistory),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));
