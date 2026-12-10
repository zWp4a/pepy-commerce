import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { Button, Card, ErrorText, Field, Loading, PageHeader, inputClass, parseMoney, useLoad } from "../components/ui";
import { createManualOrder } from "../lib/admin-api";
import { fetchAdminProducts } from "../lib/admin-products-api";
import { formatPrice } from "../../lib/format";
import { ORDER_SOURCES, ORDER_SOURCE_LABELS, type OrderSource } from "../../../shared/order-status";

type Line = { key: number; productId: string; size: string; quantity: number; price: string };

/** Venta cargada a mano: lo que se vende por WhatsApp, Instagram o en persona. */
export default function OrderNew() {
  const navigate = useNavigate();
  const { data: products, loading } = useLoad(fetchAdminProducts, []);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [source, setSource] = useState<OrderSource>("whatsapp");
  const [note, setNote] = useState("");
  const [reference, setReference] = useState("");
  const [confirm, setConfirm] = useState(true);
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const byId = useMemo(() => new Map((products ?? []).map((p) => [p.id, p])), [products]);
  const active = (products ?? []).filter((p) => p.active);

  const addLine = (productId: string) => {
    const p = byId.get(productId);
    if (!p) return;
    setLines((ls) => [...ls, { key: Date.now(), productId, size: p.sizes[0] ?? "", quantity: 1, price: String(p.priceCents / 100) }]);
  };
  const patch = (key: number, change: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...change } : l)));

  const total = lines.reduce((s, l) => s + (parseMoney(l.price) ?? 0) * l.quantity, 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) return setError("Agregá al menos un producto");
    setBusy(true);
    setError(null);
    try {
      const { id } = await createManualOrder({
        customerName: name,
        customerPhone: phone,
        source,
        note,
        reference,
        confirm,
        items: lines.map((l) => {
          const listPrice = byId.get(l.productId)?.priceCents;
          const price = parseMoney(l.price) ?? listPrice ?? 0;
          return { productId: l.productId, size: l.size, quantity: l.quantity, ...(price !== listPrice ? { unitPriceCents: price } : {}) };
        }),
      });
      navigate(`/admin/orders/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la venta");
      setBusy(false);
    }
  };

  return (
    <AdminLayout>
      <Link to="/admin/orders" className="text-sm text-slate-500 hover:text-ink">
        ← Ventas
      </Link>
      <div className="mt-3">
        <PageHeader title="Nueva venta" subtitle="Para lo que se vende por WhatsApp, Instagram o en persona." />
      </div>

      {loading && !products ? (
        <Loading />
      ) : (
        <form onSubmit={submit} className="grid gap-6 lg:grid-cols-3">
          <div className="grid content-start gap-6 lg:col-span-2">
            <Card title="Productos">
              {lines.length > 0 && (
                <ul className="mb-4 divide-y divide-slate-100">
                  {lines.map((l) => {
                    const p = byId.get(l.productId);
                    return (
                      <li key={l.key} className="grid grid-cols-12 items-end gap-2 py-3">
                        <p className="col-span-12 text-sm font-medium text-slate-800 sm:col-span-4 sm:pb-2">{p?.name}</p>
                        <Field label="Talle" className="col-span-4 sm:col-span-2">
                          <select className={inputClass} value={l.size} onChange={(e) => patch(l.key, { size: e.target.value })}>
                            {p?.sizes.map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Cant." className="col-span-3 sm:col-span-2">
                          <input
                            type="number"
                            min={1}
                            max={99}
                            className={inputClass}
                            value={l.quantity}
                            onChange={(e) => patch(l.key, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                          />
                        </Field>
                        <Field label="Precio" className="col-span-5 sm:col-span-3">
                          <input className={inputClass} inputMode="decimal" value={l.price} onChange={(e) => patch(l.key, { price: e.target.value })} />
                        </Field>
                        <button
                          type="button"
                          aria-label="Quitar"
                          onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                          className="col-span-12 pb-2 text-left text-xs text-slate-400 hover:text-rose-700 sm:col-span-1 sm:text-center"
                        >
                          Quitar
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <select className={inputClass} value="" onChange={(e) => addLine(e.target.value)}>
                <option value="">+ Agregar producto…</option>
                {active.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatPrice(p.priceCents)}
                  </option>
                ))}
              </select>
              <p className="mt-4 flex justify-between border-t border-slate-100 pt-3 text-base font-semibold text-slate-900">
                <span>Total</span>
                <span className="tabular-nums">{formatPrice(total)}</span>
              </p>
            </Card>
          </div>

          <div className="grid content-start gap-6">
            <Card title="Clienta">
              <div className="grid gap-3">
                <Field label="Nombre">
                  <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
                </Field>
                <Field label="Teléfono" hint="Si ya compró antes, se suma a su ficha.">
                  <input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} required minLength={6} inputMode="tel" />
                </Field>
                <Field label="Origen">
                  <select className={inputClass} value={source} onChange={(e) => setSource(e.target.value as OrderSource)}>
                    {ORDER_SOURCES.filter((s) => s !== "web").map((s) => (
                      <option key={s} value={s}>
                        {ORDER_SOURCE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Número de factura o ticket" hint="Opcional. Si ya la facturaste.">
                  <input className={inputClass} value={reference} maxLength={60} onChange={(e) => setReference(e.target.value)} />
                </Field>
                <Field label="Nota">
                  <textarea className={inputClass} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
                  Ya está confirmada
                </label>
              </div>
            </Card>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" variant="primary" disabled={busy} className="w-full py-3">
              {busy ? "Creando…" : `Crear venta · ${formatPrice(total)}`}
            </Button>
          </div>
        </form>
      )}
    </AdminLayout>
  );
}
