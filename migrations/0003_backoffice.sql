-- Backoffice: clientes, cobros, entregas, historial de la venta, webhooks y roles.
--
-- La venta deja de tener un solo estado que mezclaba todo (pendiente →
-- confirmada → pagada → entregada). Ahora:
--   orders.status          lo comercial: pendiente, confirmada, entregada, cancelada
--   orders.payment_status  sale de los pagos: pendiente, parcial, pagado
--   deliveries             una fila por envío, con su propio estado
--
-- Las ventas que ya estaban se traducen sin perder nada (ver abajo).

CREATE TABLE `customers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`phone_key` text NOT NULL,
	`email` text,
	`department` text,
	`city` text,
	`address` text,
	`address_notes` text,
	`notes` text,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL
);
CREATE UNIQUE INDEX `customers_phone_key_unique` ON `customers` (`phone_key`);

CREATE TABLE `payments` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL REFERENCES `orders`(`id`) ON DELETE cascade,
	`method` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`status` text NOT NULL,
	`reference` text,
	`external_id` text,
	`note` text,
	`created_by` text REFERENCES `admin_users`(`id`) ON DELETE set null,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL
);
CREATE INDEX `payments_order_idx` ON `payments` (`order_id`);
CREATE INDEX `payments_external_idx` ON `payments` (`external_id`);

CREATE TABLE `deliveries` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL REFERENCES `orders`(`id`) ON DELETE cascade,
	`method` text NOT NULL,
	`status` text DEFAULT 'a_preparar' NOT NULL,
	`carrier` text,
	`tracking_code` text,
	`tracking_url` text,
	`recipient_name` text NOT NULL,
	`recipient_phone` text NOT NULL,
	`department` text,
	`city` text,
	`address` text,
	`address_notes` text,
	`scheduled_for` text,
	`cost_cents` integer,
	`external_id` text,
	`note` text,
	`delivered_at` text,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL
);
CREATE INDEX `deliveries_order_idx` ON `deliveries` (`order_id`);
CREATE INDEX `deliveries_status_idx` ON `deliveries` (`status`);

CREATE TABLE `order_events` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL REFERENCES `orders`(`id`) ON DELETE cascade,
	`kind` text NOT NULL,
	`message` text NOT NULL,
	`admin_user_id` text REFERENCES `admin_users`(`id`) ON DELETE set null,
	`created_at` text DEFAULT (current_timestamp) NOT NULL
);
CREATE INDEX `order_events_order_idx` ON `order_events` (`order_id`, `created_at`);

CREATE TABLE `webhook_endpoints` (
	`id` text PRIMARY KEY NOT NULL,
	`url` text NOT NULL,
	`description` text,
	`secret` text NOT NULL,
	`events` text NOT NULL,
	`active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL
);

CREATE TABLE `webhook_log` (
	`id` text PRIMARY KEY NOT NULL,
	`endpoint_id` text NOT NULL REFERENCES `webhook_endpoints`(`id`) ON DELETE cascade,
	`event` text NOT NULL,
	`status_code` integer,
	`ok` integer NOT NULL,
	`error` text,
	`duration_ms` integer,
	`created_at` text DEFAULT (current_timestamp) NOT NULL
);
CREATE INDEX `webhook_log_endpoint_idx` ON `webhook_log` (`endpoint_id`, `created_at`);

ALTER TABLE `orders` ADD COLUMN `customer_id` text REFERENCES `customers`(`id`) ON DELETE set null;
ALTER TABLE `orders` ADD COLUMN `payment_status` text DEFAULT 'pendiente' NOT NULL;
ALTER TABLE `orders` ADD COLUMN `source` text DEFAULT 'web' NOT NULL;
CREATE INDEX `orders_customer_idx` ON `orders` (`customer_id`);
CREATE INDEX `orders_status_idx` ON `orders` (`status`, `created_at`);

ALTER TABLE `admin_users` ADD COLUMN `name` text;
ALTER TABLE `admin_users` ADD COLUMN `role` text DEFAULT 'admin' NOT NULL;
ALTER TABLE `admin_users` ADD COLUMN `active` integer DEFAULT 1 NOT NULL;

-- ---------------------------------------------------------------------------
-- Datos que ya estaban
-- ---------------------------------------------------------------------------

-- 1. Una clienta por teléfono. La clave es la misma que src/shared/phone.ts:
--    solo dígitos y el 598 pasado a 0. Se queda con nombre y teléfono del
--    último pedido. (Sin tablas temporales: D1 no las garantiza.)
INSERT INTO `customers` (`id`, `name`, `phone`, `phone_key`, `created_at`)
WITH `keyed` AS (
	SELECT o.`id`, o.`customer_name`, o.`customer_phone`, o.`created_at`,
	CASE
		WHEN replace(replace(replace(replace(replace(replace(o.`customer_phone`, ' ', ''), '-', ''), '(', ''), ')', ''), '+', ''), '.', '') LIKE '598%'
		THEN '0' || substr(replace(replace(replace(replace(replace(replace(o.`customer_phone`, ' ', ''), '-', ''), '(', ''), ')', ''), '+', ''), '.', ''), 4)
		ELSE replace(replace(replace(replace(replace(replace(o.`customer_phone`, ' ', ''), '-', ''), '(', ''), ')', ''), '+', ''), '.', '')
	END AS `phone_key`
	FROM `orders` o
),
`ranked` AS (
	SELECT *,
		ROW_NUMBER() OVER (PARTITION BY `phone_key` ORDER BY `created_at` DESC) AS `rn`,
		MIN(`created_at`) OVER (PARTITION BY `phone_key`) AS `first_at`
	FROM `keyed`
	WHERE `phone_key` <> ''
)
SELECT lower(hex(randomblob(16))), `customer_name`, `customer_phone`, `phone_key`, `first_at`
FROM `ranked`
WHERE `rn` = 1;

UPDATE `orders`
SET `customer_id` = (
	SELECT c.`id` FROM `customers` c
	WHERE c.`phone_key` = (
		SELECT CASE
		WHEN replace(replace(replace(replace(replace(replace(o2.`customer_phone`, ' ', ''), '-', ''), '(', ''), ')', ''), '+', ''), '.', '') LIKE '598%'
		THEN '0' || substr(replace(replace(replace(replace(replace(replace(o2.`customer_phone`, ' ', ''), '-', ''), '(', ''), ')', ''), '+', ''), '.', ''), 4)
		ELSE replace(replace(replace(replace(replace(replace(o2.`customer_phone`, ' ', ''), '-', ''), '(', ''), ')', ''), '+', ''), '.', '')
	END
		FROM `orders` o2 WHERE o2.`id` = `orders`.`id`
	)
);

-- 2. "Pagada" y "entregada" implicaban cobro: se registra un pago por el total.
INSERT INTO `payments` (`id`, `order_id`, `method`, `amount_cents`, `status`, `note`, `created_at`, `updated_at`)
SELECT lower(hex(randomblob(16))), `id`, 'otro', `total_cents`, 'aprobado',
	'Cobro registrado antes del backoffice (el medio no se guardaba).', `updated_at`, `updated_at`
FROM `orders`
WHERE `status` IN ('pagada', 'entregada');

UPDATE `orders` SET `payment_status` = 'pagado' WHERE `status` IN ('pagada', 'entregada');

-- 3. "Entregada" tenía una entrega hecha.
INSERT INTO `deliveries` (`id`, `order_id`, `method`, `status`, `recipient_name`, `recipient_phone`, `note`, `delivered_at`, `created_at`, `updated_at`)
SELECT lower(hex(randomblob(16))), `id`, 'retiro', 'entregada', `customer_name`, `customer_phone`,
	'Entrega registrada antes del backoffice (el método no se guardaba).', `updated_at`, `updated_at`, `updated_at`
FROM `orders`
WHERE `status` = 'entregada';

-- 4. "Pagada" ya no es un estado de la venta: es confirmada y cobrada.
UPDATE `orders` SET `status` = 'confirmada' WHERE `status` = 'pagada';

-- 5. El historial de estados pasa al historial nuevo.
INSERT INTO `order_events` (`id`, `order_id`, `kind`, `message`, `admin_user_id`, `created_at`)
SELECT lower(hex(randomblob(16))), `order_id`, 'estado',
	CASE
		WHEN `from_status` IS NULL THEN 'Pedido recibido desde la web'
		ELSE 'Estado: ' || `from_status` || ' → ' || `to_status`
	END,
	`changed_by`, `changed_at`
FROM `order_status_history`;
