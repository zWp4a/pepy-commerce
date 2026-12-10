import type { OrderSource, OrderStatus } from "../../../shared/order-status";
import type { OrderPaymentStatus, PaymentRecordStatus } from "../../../shared/payments";
import type { DeliveryStatus } from "../../../shared/deliveries";
import type { AdminRole } from "../../../shared/users";
import type { WebhookEvent } from "../../../shared/webhooks";
import type { ExportEntity, ExportResult, ImportEntity, ImportResult } from "../../../shared/data-io";

export async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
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

const send = <T = unknown>(path: string, method: string, body?: unknown) =>
  adminFetch<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

// ---------------------------------------------------------------- Ventas

export type OrderRow = {
  id: string;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  source: OrderSource;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  totalCents: number;
  reference: string | null;
  createdAt: string;
  items: string[];
  deliveryStatus: DeliveryStatus | null;
};

export type OrderItem = {
  id: string;
  productId: string | null;
  productNameSnapshot: string;
  unitPriceCentsSnapshot: number;
  size: string;
  quantity: number;
  subtotalCents: number;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  department: string | null;
  city: string | null;
  address: string | null;
  addressNotes: string | null;
  notes: string | null;
  createdAt: string;
};

export type Payment = {
  id: string;
  method: string;
  amountCents: number;
  status: PaymentRecordStatus;
  reference: string | null;
  note: string | null;
  createdAt: string;
};

export type Delivery = {
  id: string;
  orderId: string;
  method: string;
  status: DeliveryStatus;
  carrier: string | null;
  trackingCode: string | null;
  trackingUrl: string | null;
  recipientName: string;
  recipientPhone: string;
  department: string | null;
  city: string | null;
  address: string | null;
  addressNotes: string | null;
  scheduledFor: string | null;
  costCents: number | null;
  note: string | null;
  deliveredAt: string | null;
  createdAt: string;
};

export type OrderEvent = {
  id: string;
  kind: "sistema" | "estado" | "pago" | "entrega" | "nota" | "cliente";
  message: string;
  createdAt: string;
  author: string | null;
  authorEmail: string | null;
};

export type OrderDetail = {
  order: Omit<OrderRow, "items" | "deliveryStatus"> & { customerNote: string | null; updatedAt: string };
  items: OrderItem[];
  customer: Customer | null;
  payments: Payment[];
  deliveries: Delivery[];
  paidCents: number;
  balanceCents: number;
  events: OrderEvent[];
};

export type OrderFilters = { status?: OrderStatus; payment?: OrderPaymentStatus; q?: string; customerId?: string };

export function fetchOrders(filters: OrderFilters = {}): Promise<OrderRow[]> {
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();
  return adminFetch<{ orders: OrderRow[] }>(`/api/admin/orders${qs ? `?${qs}` : ""}`).then((d) => d.orders);
}

export const fetchOrder = (id: string) => adminFetch<OrderDetail>(`/api/admin/orders/${id}`);
export const updateOrderStatus = (id: string, status: OrderStatus) => send(`/api/admin/orders/${id}/status`, "PATCH", { status });
export const addOrderNote = (id: string, message: string) => send(`/api/admin/orders/${id}/notes`, "POST", { message });

export type NewPayment = { method: string; amountCents: number; reference?: string; note?: string };
export const addPayment = (id: string, p: NewPayment) => send(`/api/admin/orders/${id}/payments`, "POST", p);
export const voidPayment = (id: string, pid: string) => send(`/api/admin/orders/${id}/payments/${pid}/void`, "POST");

export type DeliveryInput = {
  method: string;
  recipientName?: string;
  recipientPhone?: string;
  department?: string;
  city?: string;
  address?: string;
  addressNotes?: string;
  scheduledFor?: string;
  carrier?: string;
  trackingCode?: string;
  trackingUrl?: string;
  costCents?: number | null;
  note?: string;
  saveToCustomer?: boolean;
};
export const addDelivery = (id: string, d: DeliveryInput) => send(`/api/admin/orders/${id}/deliveries`, "POST", d);

export type ManualOrderInput = {
  customerName: string;
  customerPhone: string;
  source: OrderSource;
  note?: string;
  confirm: boolean;
  items: { productId: string; size: string; quantity: number; unitPriceCents?: number }[];
  reference?: string;
};
export const createManualOrder = (input: ManualOrderInput) => send<{ id: string }>(`/api/admin/orders`, "POST", input);

// ---------------------------------------------------------------- Entregas

export type DeliveryCard = Delivery & {
  orderStatus: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  totalCents: number;
  items: string[];
};

export const fetchDeliveries = (scope: "open" | "all" = "open") =>
  adminFetch<{ deliveries: DeliveryCard[] }>(`/api/admin/deliveries?scope=${scope}`).then((d) => d.deliveries);
export const updateDelivery = (id: string, d: Partial<DeliveryInput>) => send(`/api/admin/deliveries/${id}`, "PATCH", d);
export const setDeliveryStatus = (id: string, status: DeliveryStatus, note?: string) =>
  send(`/api/admin/deliveries/${id}/status`, "POST", { status, note });

// ---------------------------------------------------------------- Clientas

export type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  department: string | null;
  city: string | null;
  createdAt: string;
  orders: number;
  spentCents: number;
  lastOrderAt: string | null;
};

export const fetchCustomers = (q = "") =>
  adminFetch<{ customers: CustomerRow[] }>(`/api/admin/customers${q ? `?q=${encodeURIComponent(q)}` : ""}`).then(
    (d) => d.customers,
  );
export const fetchCustomer = (id: string) =>
  adminFetch<{
    customer: Customer;
    orders: { id: string; status: OrderStatus; paymentStatus: OrderPaymentStatus; totalCents: number; reference: string | null; createdAt: string; source: OrderSource }[];
  }>(`/api/admin/customers/${id}`);
export const updateCustomer = (id: string, c: Omit<Customer, "id" | "createdAt">) =>
  send(`/api/admin/customers/${id}`, "PATCH", c);

// ---------------------------------------------------------------- Tablero

export type DashboardData = {
  month: { count: number; totalCents: number };
  toConfirm: number;
  toCollect: { count: number; totalCents: number };
  toShip: number;
  openDeliveries: { status: DeliveryStatus; count: number }[];
  topProducts: { name: string; units: number; totalCents: number }[];
  daily: { day: string; count: number; totalCents: number }[];
};
export const fetchDashboard = () => adminFetch<DashboardData>(`/api/admin/dashboard`);

// ---------------------------------------------------------------- Usuarios

export type AdminUser = {
  id: string;
  email: string;
  name: string | null;
  role: AdminRole;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  totpEnabled: boolean;
  lockedUntil: string | null;
};
export const fetchUsers = () => adminFetch<{ users: AdminUser[] }>(`/api/admin/users`).then((d) => d.users);
export const createUser = (u: { email: string; name: string; role: AdminRole; password: string }) =>
  send(`/api/admin/users`, "POST", u);
export const updateUser = (id: string, u: Partial<Pick<AdminUser, "name" | "role" | "active">>) =>
  send(`/api/admin/users/${id}`, "PATCH", u);
export const setUserPassword = (id: string, password: string) => send(`/api/admin/users/${id}/password`, "POST", { password });
export const resetUser2fa = (id: string) => send(`/api/admin/users/${id}/2fa/reset`, "POST");
export const unlockUser = (id: string) => send(`/api/admin/users/${id}/unlock`, "POST");

// ---------------------------------------------------------------- Integraciones

export type IntegrationMode = "manual" | "conectado" | "sin_conectar";
export type WebhookLogEntry = {
  id: string;
  event: string;
  statusCode: number | null;
  ok: boolean;
  error: string | null;
  durationMs: number | null;
  createdAt: string;
};
export type WebhookEndpoint = {
  id: string;
  url: string;
  description: string | null;
  secret: string;
  events: WebhookEvent[];
  active: boolean;
  createdAt: string;
  last: WebhookLogEntry | null;
};
export type IntegrationsData = {
  payments: { id: string; label: string; kind: string; description: string; secret?: string; mode: IntegrationMode }[];
  deliveries: { id: string; label: string; description: string; secret?: string; mode: IntegrationMode }[];
  notifications: { email: boolean };
  webhooks: WebhookEndpoint[];
};
export const fetchIntegrations = () => adminFetch<IntegrationsData>(`/api/admin/integrations`);
export const createWebhook = (w: { url: string; description?: string; events: WebhookEvent[] }) =>
  send(`/api/admin/integrations/webhooks`, "POST", w);
export const updateWebhook = (
  id: string,
  w: Partial<{ url: string; description: string; events: WebhookEvent[]; active: boolean; rotateSecret: boolean }>,
) => send(`/api/admin/integrations/webhooks/${id}`, "PATCH", w);
export const deleteWebhook = (id: string) => send(`/api/admin/integrations/webhooks/${id}`, "DELETE");
export const testWebhook = (id: string) =>
  send<{ ok: boolean; statusCode: number | null; error: string | null }>(`/api/admin/integrations/webhooks/${id}/test`, "POST");
export const fetchWebhookLog = (id: string) =>
  adminFetch<{ log: WebhookLogEntry[] }>(`/api/admin/integrations/webhooks/${id}/log`).then((d) => d.log);

// ---------------------------------------------------------------- Mi cuenta

export type MySession = { current: boolean; createdAt: string; lastSeenAt: string | null; userAgent: string | null; ip: string | null };
export type MyAccount = {
  id: string;
  email: string;
  name: string | null;
  role: AdminRole;
  totpEnabled: boolean;
  recoveryCodesLeft: number;
  passwordChangedAt: string | null;
  lastLoginAt: string | null;
  sessions: MySession[];
};
export const fetchMyAccount = () => adminFetch<MyAccount>(`/api/admin/me`);
export const changeMyPassword = (current: string, password: string) => send(`/api/admin/me/password`, "POST", { current, password });
export const revokeOtherSessions = () => send(`/api/admin/me/sessions/revoke-others`, "POST");
export const setup2fa = (password: string) => send<{ secret: string; uri: string }>(`/api/admin/me/2fa/setup`, "POST", { password });
export const enable2fa = (code: string) => send<{ recoveryCodes: string[] }>(`/api/admin/me/2fa/enable`, "POST", { code });
export const disable2fa = (password: string) => send(`/api/admin/me/2fa/disable`, "POST", { password });
export const regenerateRecoveryCodes = (password: string) =>
  send<{ recoveryCodes: string[] }>(`/api/admin/me/2fa/recovery-codes`, "POST", { password });

// ---------------------------------------------------------------- Actividad

export type AuditEntry = {
  id: string;
  createdAt: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entity: string | null;
  entityId: string | null;
  detail: string | null;
  ip: string | null;
};
export const fetchAudit = (params: { action?: string; before?: string }) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
  return adminFetch<{ entries: AuditEntry[]; next: string | null }>(`/api/admin/audit?${q}`);
};

// ---------------------------------------------------------------- Importar / exportar

export const importRows = (
  entity: ImportEntity,
  body: { rows: Record<string, string>[]; dryRun: boolean; skipExisting?: boolean; fileName?: string },
) => send<ImportResult>(`/api/admin/data/import/${entity}`, "POST", body);
export const exportRows = (entity: ExportEntity, range: { from?: string; to?: string } = {}) => {
  const q = new URLSearchParams(Object.entries(range).filter(([, v]) => v) as [string, string][]);
  return adminFetch<ExportResult>(`/api/admin/data/export/${entity}?${q}`);
};
