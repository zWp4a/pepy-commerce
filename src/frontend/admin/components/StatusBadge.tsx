import { ORDER_STATUS_LABELS, type OrderStatus } from "../../../shared/order-status";

const STYLES: Record<OrderStatus, string> = {
  pendiente: "bg-amber-100 text-amber-800",
  confirmada: "bg-blue-100 text-blue-800",
  pagada: "bg-emerald-100 text-emerald-800",
  entregada: "bg-ink/10 text-ink/70",
  cancelada: "bg-red-100 text-red-700",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${STYLES[status]}`}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
