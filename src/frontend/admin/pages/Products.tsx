import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { fetchAdminProducts, type AdminProduct } from "../lib/admin-products-api";
import { formatPrice } from "../../lib/format";
import { CATEGORY_LABELS, type ProductCategory } from "../../lib/types";
import { resolveImageUrl } from "../../../shared/image";
import { PRODUCT_CATEGORIES } from "../../../shared/product";
import { getCollection } from "../../../shared/collections";
import { Badge, Card, Empty, ErrorText, Loading, PageHeader, cx, inputClass, useLoad } from "../components/ui";

type StockFilter = "todos" | "bajo" | "agotado" | "sin_control";

function margin(p: AdminProduct): number | null {
  if (p.costCents == null || p.priceCents <= 0) return null;
  return Math.round(((p.priceCents - p.costCents) / p.priceCents) * 100);
}

function StockCell({ p }: { p: AdminProduct }) {
  if (!p.stock) return <span className="text-xs text-slate-400">Sin control</span>;
  const s = p.stock;
  return (
    <div className="flex items-center justify-end gap-2">
      <span className={cx("font-medium tabular-nums", s.available <= 0 ? "text-rose-700" : s.low ? "text-amber-700" : "text-slate-800")}>
        {s.available}
      </span>
      {s.outOfStock ? <Badge tone="red">Agotado</Badge> : s.low ? <Badge tone="amber">Bajo</Badge> : null}
    </div>
  );
}

export default function Products() {
  const navigate = useNavigate();
  const { data, error, loading } = useLoad(fetchAdminProducts, []);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<ProductCategory | "">("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("todos");
  const [showInactive, setShowInactive] = useState(true);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data ?? []).filter((p) => {
      if (needle && !`${p.name} ${p.slug}`.toLowerCase().includes(needle)) return false;
      if (category && p.category !== category) return false;
      if (!showInactive && !p.active) return false;
      if (stockFilter === "bajo" && !(p.stock?.low ?? false)) return false;
      if (stockFilter === "agotado" && !(p.stock?.outOfStock ?? false)) return false;
      if (stockFilter === "sin_control" && p.trackStock) return false;
      return true;
    });
  }, [data, q, category, stockFilter, showInactive]);

  const totals = useMemo(() => {
    const list = data ?? [];
    const tracked = list.filter((p) => p.stock);
    return {
      count: list.length,
      units: tracked.reduce((s, p) => s + (p.stock?.onHand ?? 0), 0),
      value: tracked.reduce((s, p) => s + Math.max(p.stock?.onHand ?? 0, 0) * (p.costCents ?? 0), 0),
      low: tracked.filter((p) => p.stock?.low).length,
    };
  }, [data]);

  return (
    <AdminLayout>
      <PageHeader
        title="Productos"
        subtitle="Catálogo, precios, costos y stock por talle."
        actions={
          <Link to="/admin/products/new" className="rounded-lg bg-ink px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#33336b]">
            Nuevo producto
          </Link>
        }
      />

      {data && (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Productos", String(totals.count)],
            ["Unidades en stock", String(totals.units)],
            ["Stock valorizado (costo)", formatPrice(totals.value)],
            ["Con stock bajo", String(totals.low)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">{value}</p>
            </div>
          ))}
        </div>
      )}

      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3">
          <input className={cx(inputClass, "sm:max-w-xs")} placeholder="Buscar por nombre o código" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className={cx(inputClass.replace("w-full ", ""), "w-auto")} value={category} onChange={(e) => setCategory(e.target.value as ProductCategory | "")}>
            <option value="">Todas las categorías</option>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
          <div className="flex rounded-lg border border-slate-300 p-0.5 text-xs">
            {(
              [
                ["todos", "Todos"],
                ["bajo", "Stock bajo"],
                ["agotado", "Agotados"],
                ["sin_control", "Sin control"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStockFilter(k)}
                className={cx("rounded-md px-2.5 py-1.5", stockFilter === k ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-100")}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="ml-auto flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
            Mostrar ocultos
          </label>
        </div>

        {loading && !data && <Loading />}
        {error && (
          <div className="p-4">
            <ErrorText>{error}</ErrorText>
          </div>
        )}
        {data && rows.length === 0 && <Empty>No hay productos con esos filtros.</Empty>}
        {data && rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Producto</th>
                  <th className="px-3 py-2 font-medium">Categoría</th>
                  <th className="px-3 py-2 text-right font-medium">Precio</th>
                  <th className="px-3 py-2 text-right font-medium">Costo</th>
                  <th className="px-3 py-2 text-right font-medium">Margen</th>
                  <th className="px-3 py-2 text-right font-medium">En mano</th>
                  <th className="px-3 py-2 text-right font-medium">Reservado</th>
                  <th className="px-4 py-2 text-right font-medium">Disponible</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((p) => {
                  const m = margin(p);
                  const coll = getCollection(p.collection);
                  return (
                    <tr key={p.id} onClick={() => navigate(`/admin/products/${p.id}`)} className={cx("cursor-pointer hover:bg-slate-50", !p.active && "opacity-55")}>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                            {p.images[0] && <img src={resolveImageUrl(p.images[0].r2Key)} alt="" className="h-full w-full object-cover" loading="lazy" />}
                          </div>
                          <div className="min-w-0">
                            <Link to={`/admin/products/${p.id}`} className="font-medium text-slate-900 hover:underline" onClick={(e) => e.stopPropagation()}>
                              {p.name}
                            </Link>
                            <p className="truncate text-xs text-slate-400">
                              {p.slug}
                              {coll ? ` · ${coll.name}` : ""}
                              {!p.active ? " · oculto" : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{CATEGORY_LABELS[p.category]}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatPrice(p.priceCents)}</td>
                      <td className="px-3 py-2.5 text-right text-slate-500 tabular-nums">{p.costCents != null ? formatPrice(p.costCents) : "—"}</td>
                      <td className="px-3 py-2.5 text-right text-slate-500 tabular-nums">{m != null ? `${m}%` : "—"}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{p.stock ? p.stock.onHand : ""}</td>
                      <td className="px-3 py-2.5 text-right text-slate-500 tabular-nums">{p.stock ? p.stock.reserved || "" : ""}</td>
                      <td className="px-4 py-2.5 text-right">
                        <StockCell p={p} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AdminLayout>
  );
}
