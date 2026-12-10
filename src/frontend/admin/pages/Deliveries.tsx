import { useState } from "react";
import { Link } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { Button, DeliveryBadge, ErrorText, Loading, PageHeader, PaymentBadge, cx, fmtAgo, shortId, useLoad, waLink } from "../components/ui";
import { fetchDeliveries, setDeliveryStatus, withStockCheck, type DeliveryCard } from "../lib/admin-api";
import { formatPrice } from "../../lib/format";
import {
  DELIVERY_STATUS_LABELS,
  OPEN_DELIVERY_STATUSES,
  deliveryMethodLabel,
  nextDeliveryStatuses,
  type DeliveryStatus,
} from "../../../shared/deliveries";

const COLUMN_TONE: Record<string, string> = {
  a_preparar: "border-t-amber-400",
  preparada: "border-t-violet-400",
  en_camino: "border-t-sky-400",
  fallida: "border-t-rose-400",
};

function Ticket({ d, busy, onMove }: { d: DeliveryCard; busy: boolean; onMove: (s: DeliveryStatus) => void }) {
  const [main, ...rest] = nextDeliveryStatuses(d.status).filter((s) => s !== "cancelada" && s !== "a_preparar");
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900">{d.recipientName}</p>
          <p className="text-xs text-slate-500">
            {deliveryMethodLabel(d.method)}
            {d.carrier && ` · ${d.carrier}`}
          </p>
        </div>
        <Link to={`/admin/orders/${d.orderId}`} className="shrink-0 text-xs text-ink tabular-nums hover:underline">
          {shortId(d.orderId)}
        </Link>
      </div>
      {d.address && (
        <p className="mt-2 text-sm text-slate-700">
          {d.address}
          {(d.city || d.department) && <span className="text-slate-500"> · {[d.city, d.department].filter(Boolean).join(", ")}</span>}
        </p>
      )}
      {d.addressNotes && <p className="text-xs text-slate-500">{d.addressNotes}</p>}
      <p className="mt-2 line-clamp-2 text-xs text-slate-500">{d.items.join(", ")}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <PaymentBadge status={d.paymentStatus} />
        {d.paymentStatus !== "pagado" && <span className="text-xs text-slate-500">cobrar {formatPrice(d.totalCents)}</span>}
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        {d.scheduledFor ? `Para el ${d.scheduledFor}` : `Creada ${fmtAgo(d.createdAt)}`}
        {d.trackingCode && ` · ${d.trackingCode}`}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
        {main && (
          <Button size="sm" variant="primary" disabled={busy} onClick={() => onMove(main)}>
            {DELIVERY_STATUS_LABELS[main]} →
          </Button>
        )}
        {rest.map((s) => (
          <Button key={s} size="sm" variant={s === "fallida" ? "danger" : "secondary"} disabled={busy} onClick={() => onMove(s)}>
            {DELIVERY_STATUS_LABELS[s]}
          </Button>
        ))}
        <a
          href={waLink(d.recipientPhone)}
          target="_blank"
          rel="noreferrer"
          className="ml-auto self-center text-xs text-emerald-700 hover:underline"
        >
          WhatsApp
        </a>
      </div>
    </article>
  );
}

/** Tablero de entregas: una columna por etapa, como el kanban de Odoo. */
export default function Deliveries() {
  const [scope, setScope] = useState<"open" | "all">("open");
  const { data, error, loading, reload } = useLoad(() => fetchDeliveries(scope), [scope]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const move = async (id: string, s: DeliveryStatus) => {
    setBusyId(id);
    setMoveError(null);
    try {
      await withStockCheck((allow) => setDeliveryStatus(id, s, undefined, allow));
      await reload();
    } catch (err) {
      setMoveError(err instanceof Error ? err.message : "No se pudo mover");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout>
      <PageHeader
        title="Entregas"
        subtitle="Lo que hay que preparar, lo que salió y lo que volvió."
        actions={
          <div className="flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
            {(["open", "all"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScope(s)}
                className={cx("rounded-md px-3 py-1.5 text-xs font-medium", scope === s ? "bg-ink text-white" : "text-slate-600")}
              >
                {s === "open" ? "En curso" : "Historial"}
              </button>
            ))}
          </div>
        }
      />
      <ErrorText>{error ?? moveError}</ErrorText>
      {loading && !data && <Loading />}

      {data && scope === "open" && (
        <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-4">
          {OPEN_DELIVERY_STATUSES.map((col) => {
            const cards = data.filter((d) => d.status === col);
            return (
              <section key={col} className={cx("w-72 shrink-0 rounded-xl border-t-4 bg-slate-100/70 p-3 sm:w-auto", COLUMN_TONE[col])}>
                <h2 className="mb-3 flex items-center justify-between text-sm font-semibold text-slate-700">
                  {DELIVERY_STATUS_LABELS[col]}
                  <span className="rounded-full bg-white px-2 text-xs text-slate-500 tabular-nums">{cards.length}</span>
                </h2>
                <div className="grid gap-3">
                  {cards.length === 0 && <p className="py-6 text-center text-xs text-slate-400">Nada acá.</p>}
                  {cards.map((d) => (
                    <Ticket key={d.id} d={d} busy={busyId === d.id} onMove={(s) => void move(d.id, s)} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {data && scope === "all" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/60 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Venta</th>
                <th className="px-4 py-2.5 font-medium">Recibe</th>
                <th className="px-4 py-2.5 font-medium">Método</th>
                <th className="px-4 py-2.5 font-medium">Estado</th>
                <th className="px-4 py-2.5 font-medium">Fecha</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <Link to={`/admin/orders/${d.orderId}`} className="text-ink tabular-nums hover:underline">
                      {shortId(d.orderId)}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {d.recipientName}
                    <p className="text-xs text-slate-400">{d.address ?? "—"}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{deliveryMethodLabel(d.method)}</td>
                  <td className="px-4 py-3">
                    <DeliveryBadge status={d.status} />
                  </td>
                  <td className="px-4 py-3 text-slate-500">{fmtAgo(d.deliveredAt ?? d.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
