import { Link } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { Card, Empty, ErrorText, Loading, PageHeader, cx, useLoad } from "../components/ui";
import { fetchDashboard } from "../lib/admin-api";
import { useAdminAuth } from "../lib/admin-auth-context";
import { formatPrice } from "../../lib/format";
import { DELIVERY_STATUS_LABELS, OPEN_DELIVERY_STATUSES } from "../../../shared/deliveries";

function Kpi({ label, value, detail, to, tone = "default" }: { label: string; value: string; detail?: string; to?: string; tone?: "default" | "alert" }) {
  const body = (
    <div
      className={cx(
        "h-full rounded-xl border bg-white p-5 transition",
        tone === "alert" ? "border-amber-200 bg-amber-50/40" : "border-slate-200",
        to && "hover:border-ink/40 hover:shadow-sm",
      )}
    >
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-slate-900 tabular-nums">{value}</p>
      {detail && <p className="mt-1 text-sm text-slate-500">{detail}</p>}
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

function last14(daily: { day: string; totalCents: number; count: number }[]) {
  const byDay = new Map(daily.map((d) => [d.day, d]));
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400000);
    const key = d.toISOString().slice(0, 10);
    return { key, label: d.getUTCDate(), totalCents: byDay.get(key)?.totalCents ?? 0, count: byDay.get(key)?.count ?? 0 };
  });
}

export default function Dashboard() {
  const { admin } = useAdminAuth();
  const { data, error, loading } = useLoad(fetchDashboard, []);
  const firstName = (admin?.name || "").split(" ")[0];

  return (
    <AdminLayout>
      <PageHeader title={firstName ? `Hola, ${firstName}` : "Inicio"} subtitle="Lo que hay que hacer hoy y cómo viene el mes." />
      {loading && !data && <Loading />}
      <ErrorText>{error}</ErrorText>
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Kpi
              label="Por confirmar"
              value={String(data.toConfirm)}
              detail="Pedidos nuevos de la web"
              to="/admin/orders?status=pendiente"
              tone={data.toConfirm > 0 ? "alert" : "default"}
            />
            <Kpi
              label="Por despachar"
              value={String(data.toShip)}
              detail="Confirmadas sin entrega"
              to="/admin/orders?status=confirmada"
              tone={data.toShip > 0 ? "alert" : "default"}
            />
            <Kpi
              label="Por facturar"
              value={String(data.toInvoice)}
              detail="Confirmadas o entregadas sin factura"
              to="/admin/orders?invoice=sin_facturar"
              tone={data.toInvoice > 0 ? "alert" : "default"}
            />
            <Kpi
              label="Por cobrar"
              value={formatPrice(data.toCollect.totalCents)}
              detail={`${data.toCollect.count} ${data.toCollect.count === 1 ? "venta" : "ventas"}`}
              to="/admin/orders?payment=pendiente"
            />
            <Kpi
              label="Vendido este mes"
              value={formatPrice(data.month.totalCents)}
              detail={`${data.month.count} ${data.month.count === 1 ? "venta" : "ventas"}${
                data.month.count ? ` · ticket ${formatPrice(Math.round(data.month.totalCents / data.month.count))}` : ""
              }`}
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card title="Últimos 14 días" className="lg:col-span-2">
              {(() => {
                const days = last14(data.daily);
                const max = Math.max(...days.map((d) => d.totalCents), 1);
                return (
                  <div className="flex h-44 gap-1.5">
                    {days.map((d) => (
                      <div key={d.key} className="group flex flex-1 flex-col items-center gap-1">
                        <div className="relative flex w-full flex-1 items-end">
                          <div
                            className={cx("w-full rounded-t", d.totalCents ? "bg-ink/80 group-hover:bg-ink" : "bg-slate-100")}
                            style={{ height: `${Math.max((d.totalCents / max) * 100, d.totalCents ? 4 : 2)}%` }}
                            title={`${d.count} ventas · ${formatPrice(d.totalCents)}`}
                          />
                        </div>
                        <span className="text-[10px] text-slate-400 tabular-nums">{d.label}</span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </Card>

            <Card title="Entregas en curso" actions={<Link to="/admin/deliveries" className="text-xs text-ink hover:underline">Ver tablero →</Link>}>
              <ul className="space-y-2.5">
                {OPEN_DELIVERY_STATUSES.map((s) => {
                  const n = data.openDeliveries.find((d) => d.status === s)?.count ?? 0;
                  return (
                    <li key={s} className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">{DELIVERY_STATUS_LABELS[s]}</span>
                      <span className={cx("font-semibold tabular-nums", n ? "text-slate-900" : "text-slate-300")}>{n}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>

          {data.lowStock.length > 0 && (
            <Card
              title="Stock bajo"
              className="mt-6"
              padded={false}
              actions={
                <Link to="/admin/products" className="text-xs text-ink hover:underline">
                  Ver productos →
                </Link>
              }
            >
              <ul className="divide-y divide-slate-100">
                {data.lowStock.map((p) => (
                  <li key={p.id}>
                    <Link to={`/admin/products/${p.id}`} className="flex items-center justify-between px-5 py-2.5 text-sm hover:bg-slate-50">
                      <span className="font-medium text-slate-800">{p.name}</span>
                      <span className={cx("tabular-nums", p.available <= 0 ? "font-semibold text-rose-700" : "text-amber-700")}>
                        {p.available <= 0 ? "Agotado" : `Quedan ${p.available}`}
                        <span className="ml-2 text-xs text-slate-400">mín. {p.minStock}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Lo más vendido este mes" className="mt-6" padded={false}>
            {data.topProducts.length === 0 ? (
              <Empty>Todavía no hay ventas este mes.</Empty>
            ) : (
              <table className="w-full text-sm">
                <tbody>
                  {data.topProducts.map((p, i) => (
                    <tr key={p.name} className="border-b border-slate-100 last:border-0">
                      <td className="w-10 py-3 pl-5 text-slate-400 tabular-nums">{i + 1}</td>
                      <td className="py-3 font-medium text-slate-800">{p.name}</td>
                      <td className="py-3 text-right text-slate-500 tabular-nums">{p.units} u.</td>
                      <td className="py-3 pr-5 text-right text-slate-800 tabular-nums">{formatPrice(p.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </AdminLayout>
  );
}
