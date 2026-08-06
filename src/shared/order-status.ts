export const ORDER_STATUSES = ["pendiente", "confirmada", "pagada", "entregada", "cancelada"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pendiente: ["confirmada", "cancelada"],
  confirmada: ["pagada", "cancelada"],
  pagada: ["entregada", "cancelada"],
  entregada: [],
  cancelada: [],
};

export function isValidTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pendiente: "Pendiente",
  confirmada: "Confirmada",
  pagada: "Pagada",
  entregada: "Entregada",
  cancelada: "Cancelada",
};
