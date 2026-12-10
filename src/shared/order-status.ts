/**
 * La venta, el cobro y la entrega van por separado, como en Odoo: una venta
 * puede estar confirmada y sin cobrar, o cobrada y sin entregar. Antes era
 * una sola fila de estados (pendiente → confirmada → pagada → entregada) y
 * no había forma de decir "pagó por Mercado Pago pero todavía no salió".
 *
 * - Venta: lo comercial (este archivo).
 * - Cobro: sale de los pagos registrados (src/shared/payments.ts).
 * - Entrega: sale de las entregas (src/shared/deliveries.ts).
 */

export const ORDER_STATUSES = ["pendiente", "confirmada", "entregada", "cancelada"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pendiente: ["confirmada", "cancelada"],
  confirmada: ["entregada", "cancelada"],
  entregada: [],
  // Se puede reabrir una venta cancelada por error.
  cancelada: ["pendiente"],
};

export function isValidTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: OrderStatus): OrderStatus[] {
  return ALLOWED_TRANSITIONS[from];
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pendiente: "Pendiente",
  confirmada: "Confirmada",
  entregada: "Entregada",
  cancelada: "Cancelada",
};

/** Texto del botón que lleva a cada estado. */
export const ORDER_STATUS_ACTIONS: Record<OrderStatus, string> = {
  pendiente: "Reabrir",
  confirmada: "Confirmar venta",
  entregada: "Marcar entregada",
  cancelada: "Cancelar venta",
};

export const ORDER_SOURCES = ["web", "whatsapp", "instagram", "local", "otro"] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

export const ORDER_SOURCE_LABELS: Record<OrderSource, string> = {
  web: "Web",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  local: "En persona",
  otro: "Otro",
};
