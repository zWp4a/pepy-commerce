import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import {
  Card,
  DeliveryBadge,
  Empty,
  ErrorText,
  Loading,
  OrderBadge,
  PageHeader,
  PaymentBadge,
  InvoiceStatusBadge,
  cx,
  fmtAgo,
  inputClass,
  orderLabel,
  useLoad,
} from "../components/ui";
import { fetchOrders } from "../lib/admin-api";
import { formatPrice } from "../../lib/format";
import { ORDER_SOURCE_LABELS, ORDER_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from "../../../shared/order-status";
import { ORDER_PAYMENT_LABELS, ORDER_PAYMENT_STATUSES, type OrderPaymentStatus } from "../../../shared/payments";
import { INVOICE_STATUSES, ORDER_INVOICE_LABELS, type OrderInvoiceStatus } from "../../../shared/inventory";

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition",
        on ? "bg-ink text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300",
      )}
    >
      {children}
    </button>
  );
}

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const status = (params.get("status") as OrderStatus | null) ?? undefined;
  const payment = (params.get("payment") as OrderPaymentStatus | null) ?? undefined;
  const invoice = (params.get("invoice") as OrderInvoiceStatus | null) ?? undefined;
  const q = params.get("q") ?? "";
  const [text, setText] = useState(q);

  // La búsqueda espera a que se deje de escribir.
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (text !== q) set("q", text || undefined);
    }, 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const set = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const { data, error, loading } = useLoad(() => fetchOrders({ status, payment, invoice, q }), [status, payment, invoice, q]);

  return (
    <AdminLayout>
      <PageHeader
        title="Ventas"
        subtitle="Pedidos de la web y ventas cargadas a mano."
        actions={
          <Link to="/admin/orders/new" className="rounded-lg bg-ink px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#33336b]">
            + Nueva venta
          </Link>
        }
      />

      <div className="mb-4 grid gap-3">
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Buscar por nombre, teléfono, venta o factura…"
          className={cx(inputClass, "max-w-md")}
        />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Venta</span>
          <Chip on={!status} onClick={() => set("status", undefined)}>
            Todas
          </Chip>
          {ORDER_STATUSES.map((s) => (
            <Chip key={s} on={status === s} onClick={() => set("status", status === s ? undefined : s)}>
              {ORDER_STATUS_LABELS[s]}
            </Chip>
          ))}
          <span className="ml-2 text-xs text-slate-400">Cobro</span>
          {ORDER_PAYMENT_STATUSES.map((s) => (
            <Chip key={s} on={payment === s} onClick={() => set("payment", payment === s ? undefined : s)}>
              {ORDER_PAYMENT_LABELS[s]}
            </Chip>
          ))}
          <span className="ml-2 text-xs text-slate-400">Factura</span>
          {INVOICE_STATUSES.map((s) => (
            <Chip key={s} on={invoice === s} onClick={() => set("invoice", invoice === s ? undefined : s)}>
              {ORDER_INVOICE_LABELS[s]}
            </Chip>
          ))}
        </div>
      </div>

      <ErrorText>{error}</ErrorText>
      <Card padded={false}>
        {loading && !data && <Loading />}
        {data && data.length === 0 && <Empty>No hay ventas con ese filtro.</Empty>}
        {data && data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/60 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Venta</th>
                  <th className="px-4 py-2.5 font-medium">Clienta</th>
                  <th className="hidden px-4 py-2.5 font-medium md:table-cell">Productos</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                  <th className="px-4 py-2.5 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {data.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => navigate(`/admin/orders/${o.id}`)}
                    className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 align-top">
                      <Link to={`/admin/orders/${o.id}`} className="font-medium text-ink tabular-nums" onClick={(e) => e.stopPropagation()}>
                        {orderLabel(o)}
                      </Link>
                      <p className="text-xs text-slate-400">
                        {fmtAgo(o.createdAt)} · {ORDER_SOURCE_LABELS[o.source] ?? o.source}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <p className="font-medium text-slate-800">{o.customerName}</p>
                      <p className="text-xs text-slate-400">{o.customerPhone}</p>
                    </td>
                    <td className="hidden max-w-xs px-4 py-3 align-top text-slate-600 md:table-cell">
                      <p className="line-clamp-2">{o.items.join(", ")}</p>
                    </td>
                    <td className="px-4 py-3 text-right align-top font-medium text-slate-900 tabular-nums">{formatPrice(o.totalCents)}</td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap gap-1">
                        <OrderBadge status={o.status} />
                        {o.status !== "cancelada" && <PaymentBadge status={o.paymentStatus} />}
                        {o.status !== "cancelada" && o.invoiceStatus !== "facturada" && <InvoiceStatusBadge status={o.invoiceStatus} />}
                        {o.deliveryStatus && o.status !== "entregada" && <DeliveryBadge status={o.deliveryStatus} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AdminLayout>
  );
}
