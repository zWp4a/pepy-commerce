import type { OrderStatus } from "../../../shared/order-status";

export type OrderSummary = {
  id: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  totalCents: number;
  createdAt: string;
};

export type OrderItem = {
  id: string;
  orderId: string;
  productId: string | null;
  productNameSnapshot: string;
  unitPriceCentsSnapshot: number;
  size: string;
  quantity: number;
  subtotalCents: number;
};

export type OrderStatusHistoryEntry = {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedAt: string;
  changedBy: string | null;
};

export type OrderDetail = {
  order: OrderSummary & { customerNote: string | null; updatedAt: string };
  items: OrderItem[];
  history: OrderStatusHistoryEntry[];
};

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", "X-Pepy-Admin": "1", ...init?.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Error ${res.status}`);
  }
  return (await res.json()) as T;
}

export function fetchOrders(status?: OrderStatus): Promise<OrderSummary[]> {
  const qs = status ? `?status=${status}` : "";
  return adminFetch<{ orders: OrderSummary[] }>(`/api/admin/orders${qs}`).then((d) => d.orders);
}

export function fetchOrder(id: string): Promise<OrderDetail> {
  return adminFetch<OrderDetail>(`/api/admin/orders/${id}`);
}

export function updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
  return adminFetch(`/api/admin/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }).then(
    () => undefined,
  );
}
