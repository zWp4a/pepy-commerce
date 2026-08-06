import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { StatusBadge } from "../components/StatusBadge";
import { fetchOrder, updateOrderStatus, type OrderDetail as OrderDetailData } from "../lib/admin-api";
import { formatPrice } from "../../lib/format";
import { ORDER_STATUS_LABELS, isValidTransition, type OrderStatus } from "../../../shared/order-status";

function formatDateTime(iso: string): string {
  return new Date(iso.replace(" ", "T") + "Z").toLocaleString("es-UY");
}

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<OrderDetailData | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [updating, setUpdating] = useState<OrderStatus | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const load = () => {
    if (!id) return;
    setStatus("loading");
    fetchOrder(id)
      .then((d) => {
        setData(d);
        setStatus("ok");
      })
      .catch(() => setStatus("error"));
  };

  useEffect(load, [id]);

  const handleTransition = async (next: OrderStatus) => {
    if (!id) return;
    setUpdating(next);
    setErrorMessage("");
    try {
      await updateOrderStatus(id, next);
      load();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "No se pudo actualizar el estado");
    } finally {
      setUpdating(null);
    }
  };

  return (
    <AdminLayout>
      <Link to="/admin" className="text-sm text-pepy hover:underline">
        ← Volver a ventas
      </Link>

      {status === "loading" && <p className="mt-6 text-sm text-ink/50">Cargando…</p>}
      {status === "error" && <p className="mt-6 text-sm text-red-600">No se pudo cargar la venta.</p>}

      {status === "ok" && data && (
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="rounded-2xl border border-ink/10 bg-white p-6">
              <div className="flex items-center justify-between">
                <h1 className="font-serif text-2xl text-ink">{data.order.customerName}</h1>
                <StatusBadge status={data.order.status} />
              </div>
              <p className="mt-1 text-sm text-ink/60">{data.order.customerPhone}</p>
              {data.order.customerNote && (
                <p className="mt-3 rounded-xl bg-ink/5 p-3 text-sm text-ink/70">"{data.order.customerNote}"</p>
              )}

              <div className="mt-6 divide-y divide-ink/5 border-t border-ink/5">
                {data.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-medium text-ink">{item.productNameSnapshot}</p>
                      <p className="text-ink/50">
                        Talle {item.size} · x{item.quantity}
                      </p>
                    </div>
                    <p className="text-ink">{formatPrice(item.subtotalCents)}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-ink/10 pt-3 text-base font-medium text-ink">
                <span>Total</span>
                <span>{formatPrice(data.order.totalCents)}</span>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-6">
              <h2 className="text-sm font-medium text-ink">Historial</h2>
              <ul className="mt-3 space-y-2 text-sm text-ink/60">
                {data.history.map((h) => (
                  <li key={h.id}>
                    {h.fromStatus ? `${ORDER_STATUS_LABELS[h.fromStatus]} → ` : ""}
                    {ORDER_STATUS_LABELS[h.toStatus]} · {formatDateTime(h.changedAt)}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-2xl border border-ink/10 bg-white p-6">
            <h2 className="text-sm font-medium text-ink">Cambiar estado</h2>
            <div className="mt-3 flex flex-col gap-2">
              {(["pendiente", "confirmada", "pagada", "entregada", "cancelada"] as const)
                .filter((s) => isValidTransition(data.order.status, s))
                .map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={updating !== null}
                    onClick={() => handleTransition(s)}
                    className="rounded-full border border-ink/15 px-4 py-2 text-sm font-medium text-ink transition hover:bg-ink/5 disabled:opacity-50"
                  >
                    {updating === s ? "Actualizando…" : `Marcar como ${ORDER_STATUS_LABELS[s]}`}
                  </button>
                ))}
              {!(["pendiente", "confirmada", "pagada", "entregada", "cancelada"] as const).some((s) =>
                isValidTransition(data.order.status, s),
              ) && <p className="text-sm text-ink/50">Esta venta ya está en un estado final.</p>}
            </div>
            {errorMessage && <p className="mt-3 text-sm text-red-600">{errorMessage}</p>}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
