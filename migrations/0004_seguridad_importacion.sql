-- Seguridad del backoffice e importación desde Excel.
-- Solo agrega columnas y tablas: no borra ni cambia datos existentes.

-- Bloqueo por intentos fallidos y segundo factor (TOTP).
ALTER TABLE admin_users ADD COLUMN failed_logins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE admin_users ADD COLUMN locked_until TEXT;
ALTER TABLE admin_users ADD COLUMN totp_secret TEXT;
ALTER TABLE admin_users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE admin_users ADD COLUMN totp_last_step INTEGER;
ALTER TABLE admin_users ADD COLUMN recovery_codes TEXT;
ALTER TABLE admin_users ADD COLUMN password_changed_at TEXT;

-- Sesiones: se cierran solas tras 12 h sin uso.
ALTER TABLE sessions ADD COLUMN last_seen_at TEXT;
ALTER TABLE sessions ADD COLUMN ip TEXT;
UPDATE sessions SET last_seen_at = replace(created_at, ' ', 'T') || 'Z' WHERE last_seen_at IS NULL;

-- Número de comprobante (factura, ticket) para ventas importadas o cargadas a mano.
ALTER TABLE orders ADD COLUMN reference TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS orders_reference_uq ON orders(reference) WHERE reference IS NOT NULL;

-- Registro de actividad: quién hizo qué y desde dónde.
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  actor_id TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  detail TEXT,
  ip TEXT
);
CREATE INDEX IF NOT EXISTS audit_log_created_idx ON audit_log(created_at);
CREATE INDEX IF NOT EXISTS audit_log_action_idx ON audit_log(action);
