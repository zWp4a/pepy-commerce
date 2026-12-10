/** Facturación y stock: estados y etiquetas que comparten panel y servidor. */

export const INVOICE_STATUSES = ["sin_facturar", "parcial", "facturada"] as const;
export type OrderInvoiceStatus = (typeof INVOICE_STATUSES)[number];
export const ORDER_INVOICE_LABELS: Record<OrderInvoiceStatus, string> = {
  sin_facturar: "Sin facturar",
  parcial: "Facturada en parte",
  facturada: "Facturada",
};

export type InvoiceRecordStatus = "emitida" | "anulada";
export const INVOICE_RECORD_LABELS: Record<InvoiceRecordStatus, string> = { emitida: "Emitida", anulada: "Anulada" };

export const STOCK_MOVE_KINDS = ["entrega", "ingreso", "ajuste", "devolucion"] as const;
export type StockMoveKind = (typeof STOCK_MOVE_KINDS)[number];
export const STOCK_MOVE_LABELS: Record<StockMoveKind, string> = {
  entrega: "Entrega a clienta",
  ingreso: "Ingreso de mercadería",
  ajuste: "Ajuste por conteo",
  devolucion: "Devolución",
};

/** Cuánto de cada línea de la venta va pedido, entregado, en camino y facturado. */
export type LineProgress = {
  orderItemId: string;
  productId: string | null;
  name: string;
  size: string;
  ordered: number;
  delivered: number;
  /** En entregas abiertas (a preparar, lista, en camino, no entregada). */
  inDelivery: number;
  invoiced: number;
  unitPriceCents: number;
};

export const toDeliver = (l: LineProgress) => Math.max(l.ordered - l.delivered - l.inDelivery, 0);
export const toInvoice = (l: LineProgress) => Math.max(l.ordered - l.invoiced, 0);

export function invoiceStatusFor(lines: LineProgress[]): OrderInvoiceStatus {
  const ordered = lines.reduce((s, l) => s + l.ordered, 0);
  const invoiced = lines.reduce((s, l) => s + Math.min(l.invoiced, l.ordered), 0);
  if (invoiced === 0) return "sin_facturar";
  return invoiced >= ordered ? "facturada" : "parcial";
}

/** Con esto o menos disponible, la tienda muestra "últimas unidades". */
export const LOW_STOCK_PUBLIC = 2;
