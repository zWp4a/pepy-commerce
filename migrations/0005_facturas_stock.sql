-- Flujo de Odoo: venta → factura y entrega (en cualquier orden o juntas), con
-- stock por producto y talle que baja al entregar.
-- Solo agrega columnas y tablas; lo que ya estaba queda igual.

-- Productos: costo, control de stock y mínimo para avisar.
ALTER TABLE products ADD COLUMN track_stock INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN cost_cents INTEGER;
ALTER TABLE products ADD COLUMN min_stock INTEGER NOT NULL DEFAULT 0;

-- Stock en mano por producto y talle.
CREATE TABLE IF NOT EXISTS stock_levels (
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (product_id, size)
);

-- Cada entrada o salida, con su motivo: el stock se puede reconstruir sumando.
CREATE TABLE IF NOT EXISTS stock_moves (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  kind TEXT NOT NULL,
  delivery_id TEXT REFERENCES deliveries(id) ON DELETE SET NULL,
  note TEXT,
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS stock_moves_product_idx ON stock_moves(product_id, created_at);

-- Qué lleva cada entrega (una venta se puede entregar en partes).
CREATE TABLE IF NOT EXISTS delivery_lines (
  id TEXT PRIMARY KEY,
  delivery_id TEXT NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS delivery_lines_delivery_idx ON delivery_lines(delivery_id);
CREATE INDEX IF NOT EXISTS delivery_lines_item_idx ON delivery_lines(order_item_id);

-- Las entregas que ya existían llevaban la venta entera.
INSERT INTO delivery_lines (id, delivery_id, order_item_id, quantity)
SELECT lower(hex(randomblob(16))), d.id, oi.id, oi.quantity
FROM deliveries d JOIN order_items oi ON oi.order_id = d.order_id
WHERE NOT EXISTS (SELECT 1 FROM delivery_lines dl WHERE dl.delivery_id = d.id);

-- Facturas. El número es interno y correlativo; external_number guarda el del
-- CFE si se emite con un proveedor habilitado por DGI.
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'emitida',
  total_cents INTEGER NOT NULL,
  external_number TEXT,
  cancel_reason TEXT,
  cancelled_at TEXT,
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS invoices_order_idx ON invoices(order_id);

CREATE TABLE IF NOT EXISTS invoice_lines (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  subtotal_cents INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS invoice_lines_invoice_idx ON invoice_lines(invoice_id);

-- Numeradores (facturas: F-000001, F-000002…).
CREATE TABLE IF NOT EXISTS sequences (
  name TEXT PRIMARY KEY,
  next INTEGER NOT NULL
);
INSERT OR IGNORE INTO sequences (name, next) VALUES ('factura', 1);

-- Estado de facturación de cada venta. Las que tienen número de comprobante
-- (importadas, o cargadas con su factura) ya se facturaron afuera.
ALTER TABLE orders ADD COLUMN invoice_status TEXT NOT NULL DEFAULT 'sin_facturar';
UPDATE orders SET invoice_status = 'facturada' WHERE reference IS NOT NULL;
