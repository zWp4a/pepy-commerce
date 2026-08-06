import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { StatusBadge } from "../components/StatusBadge";
import { fetchOrders, type OrderSummary } from "../lib/admin-api";
import { formatPrice } from "../../lib/format";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from "../../../shared/order-status";

function formatDate(iso: string): string {
  return new Date(iso.replace(" ", "T") + "Z").toLocaleString("es-UY", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Dashboard() {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [filter, setFilter] = useState<OrderStatus | "todas">("todas");
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");

  const load = () => {
    setStatus("loading");
    fetchOrders(filter === "todas" ? undefined : filter)
      .then((data) => {
        setOrders(data);
        setStatus("ok");
      })
      .catch(() => setStatus("error"));
  };

  useEffect(load, [filter]);

  return (
    <AdminLayout>
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-2xl text-ink">Ventas</h1>
        <button type="button" onClick={load} className="text-sm text-pepy hover:underline">
          Actualizar
        </button>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
        {(["todas", ...ORDER_STATUSES] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
              filter === s ? "bg-ink text-white" : "bg-ink/5 text-ink/70 hover:bg-ink/10"
            }`}
          >
            {s === "todas" ? "Todas" : ORDER_STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-ink/10 bg-white">
        {status === "loading" && <p className="p-6 text-sm text-ink/50">Cargando…</p>}
        {status === "error" && <p className="p-6 text-sm text-red-600">No se pudieron cargar las ventas.</p>}
        {status === "ok" && orders.length === 0 && <p className="p-6 text-sm text-ink/50">No hay ventas todavía.</p>}
        {status === "ok" && orders.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink/10 text-xs text-ink/50 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Fecha</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-ink/5 last:border-0 hover:bg-ink/[0.02]">
                  <td className="px-4 py-3 text-ink/60">{formatDate(o.createdAt)}</td>
                  <td className="px-4 py-3">
                    <Link to={`/admin/orders/${o.id}`} className="font-medium text-ink hover:text-pepy">
                      {o.customerName}
                    </Link>
                    <p className="text-xs text-ink/50">{o.customerPhone}</p>
                  </td>
                  <td className="px-4 py-3 text-ink">{formatPrice(o.totalCents)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={o.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AdminLayout>
  );
}
