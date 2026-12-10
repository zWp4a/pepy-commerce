/**
 * Cobros.
 *
 * Cada pago es una fila: una venta puede tener una seña y el resto, o un
 * pago rechazado y otro aprobado. El estado de cobro de la venta se calcula
 * sumando los aprobados contra el total.
 *
 * Los medios de pago viven acá. Los "manuales" se registran desde el panel;
 * las pasarelas (Mercado Pago, etc.) además van a poder crear el link de
 * pago y confirmar solas por webhook cuando estén conectadas: ver
 * src/worker/integrations/payments/.
 */

export const PAYMENT_STATUSES = ["aprobado", "pendiente", "rechazado", "anulado"] as const;
export type PaymentRecordStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_RECORD_LABELS: Record<PaymentRecordStatus, string> = {
  aprobado: "Aprobado",
  pendiente: "Pendiente",
  rechazado: "Rechazado",
  anulado: "Anulado",
};

/** Estado de cobro de la venta entera. */
export const ORDER_PAYMENT_STATUSES = ["pendiente", "parcial", "pagado"] as const;
export type OrderPaymentStatus = (typeof ORDER_PAYMENT_STATUSES)[number];

export const ORDER_PAYMENT_LABELS: Record<OrderPaymentStatus, string> = {
  pendiente: "Sin cobrar",
  parcial: "Cobro parcial",
  pagado: "Cobrado",
};

export function paymentStatusFor(paidCents: number, totalCents: number): OrderPaymentStatus {
  if (paidCents <= 0) return "pendiente";
  return paidCents >= totalCents ? "pagado" : "parcial";
}

export type PaymentMethodInfo = {
  id: string;
  label: string;
  kind: "manual" | "pasarela";
  description: string;
  /** Para las pasarelas: el secreto que tiene que estar cargado para conectarla. */
  secret?: string;
};

export const PAYMENT_METHODS = [
  {
    id: "efectivo",
    label: "Efectivo al recibir",
    kind: "manual",
    description: "Lo cobra quien entrega. Se registra al volver.",
  },
  {
    id: "transferencia",
    label: "Transferencia bancaria",
    kind: "manual",
    description: "Se registra con el número de operación del comprobante.",
  },
  {
    id: "mercadopago",
    label: "Mercado Pago",
    kind: "pasarela",
    description:
      "Por ahora se registra a mano con el número de operación. Conectada, genera el link de pago y confirma sola.",
    secret: "MERCADOPAGO_ACCESS_TOKEN",
  },
  {
    id: "otro",
    label: "Otro",
    kind: "manual",
    description: "Cualquier otro medio. Anotá el detalle en la referencia.",
  },
] as const satisfies readonly PaymentMethodInfo[];

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["id"];
export const PAYMENT_METHOD_IDS = PAYMENT_METHODS.map((m) => m.id) as [PaymentMethod, ...PaymentMethod[]];

export function paymentMethodLabel(id: string): string {
  return PAYMENT_METHODS.find((m) => m.id === id)?.label ?? id;
}
