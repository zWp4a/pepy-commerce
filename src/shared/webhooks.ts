/**
 * Eventos que el backoffice puede avisar a otros sistemas por webhook.
 * Cada aviso es un POST con JSON, firmado: ver docs/INTEGRACIONES.md.
 */
export const WEBHOOK_EVENTS = [
  "order.created",
  "order.status_changed",
  "payment.recorded",
  "payment.voided",
  "delivery.created",
  "delivery.status_changed",
  "invoice.created",
  "invoice.cancelled",
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

export const WEBHOOK_EVENT_LABELS: Record<WebhookEvent, string> = {
  "order.created": "Venta nueva",
  "order.status_changed": "Cambio de estado de una venta",
  "payment.recorded": "Cobro registrado",
  "payment.voided": "Cobro anulado",
  "delivery.created": "Entrega creada",
  "delivery.status_changed": "Cambio de estado de una entrega",
  "invoice.created": "Factura emitida",
  "invoice.cancelled": "Factura anulada",
};
