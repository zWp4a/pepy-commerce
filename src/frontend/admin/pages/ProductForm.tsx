import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import {
  fetchAdminProducts,
  fetchProductStock,
  createProduct,
  updateProduct,
  uploadProductImage,
  deleteProductImage,
  moveStock,
  type AdminProduct,
  type StockMove,
  type StockSummary,
} from "../lib/admin-products-api";
import { CATEGORY_LABELS, type ProductCategory } from "../../lib/types";
import { formatPrice } from "../../lib/format";
import { resolveImageUrl } from "../../../shared/image";
import { PRODUCT_CATEGORIES } from "../../../shared/product";
import { COLLECTIONS, type CollectionSlug } from "../../../shared/collections";
import { Badge, Button, Card, Empty, ErrorText, Field, PageHeader, cx, fmtDateTime, inputClass, orderLabel, parseMoney } from "../components/ui";

const toMoney = (cents: number | null | undefined) => (cents == null ? "" : String(cents / 100).replace(".", ","));

export default function ProductForm() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new" || !id;
  const navigate = useNavigate();

  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ProductCategory>("conjuntos");
  const [collection, setCollection] = useState<CollectionSlug | "">("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [sizesText, setSizesText] = useState("");
  const [active, setActive] = useState(true);
  const [trackStock, setTrackStock] = useState(false);
  const [minStock, setMinStock] = useState("0");
  const [loadStatus, setLoadStatus] = useState<"loading" | "ok" | "error">(isNew ? "ok" : "loading");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [uploading, setUploading] = useState(false);

  const fill = (found: AdminProduct) => {
    setProduct(found);
    setName(found.name);
    setCategory(found.category);
    setCollection(found.collection ?? "");
    setDescription(found.description ?? "");
    setPrice(toMoney(found.priceCents));
    setCost(toMoney(found.costCents));
    setSizesText(found.sizes.join(", "));
    setActive(found.active);
    setTrackStock(found.trackStock);
    setMinStock(String(found.minStock));
  };

  const reloadProduct = useCallback(async () => {
    const all = await fetchAdminProducts();
    const found = all.find((p) => p.id === id);
    if (!found) throw new Error("no encontrado");
    setProduct(found);
    return found;
  }, [id]);

  useEffect(() => {
    if (isNew) return;
    reloadProduct()
      .then((found) => {
        fill(found);
        setLoadStatus("ok");
      })
      .catch(() => setLoadStatus("error"));
  }, [isNew, reloadProduct]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSaved(false);
    const sizes = sizesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const priceCents = parseMoney(price);
    if (priceCents == null) return setErrorMessage("Revisá el precio");
    const costCents = cost.trim() ? parseMoney(cost) : null;
    if (cost.trim() && costCents == null) return setErrorMessage("Revisá el costo");
    const input = {
      name,
      category,
      collection: collection || null,
      description,
      priceCents,
      costCents,
      sizes,
      active,
      trackStock,
      minStock: Math.max(0, Number.parseInt(minStock, 10) || 0),
    };
    setSaving(true);
    try {
      if (isNew) {
        const created = await createProduct(input);
        navigate(`/admin/products/${created.id}`, { replace: true });
      } else if (id) {
        await updateProduct(id, input);
        fill(await reloadProduct());
        setSaved(true);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (file: File) => {
    if (!id || isNew) return;
    setUploading(true);
    try {
      await uploadProductImage(id, file);
      await reloadProduct();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "No se pudo subir la imagen");
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!id) return;
    await deleteProductImage(id, imageId);
    await reloadProduct();
  };

  if (loadStatus === "loading") return <AdminLayout><p className="text-sm text-slate-400">Cargando…</p></AdminLayout>;
  if (loadStatus === "error") return <AdminLayout><ErrorText>Producto no encontrado.</ErrorText></AdminLayout>;

  const priceCents = parseMoney(price);
  const costCents = parseMoney(cost);
  const margin = priceCents && costCents != null && cost.trim() ? Math.round(((priceCents - costCents) / priceCents) * 100) : null;

  return (
    <AdminLayout>
      <Link to="/admin/products" className="text-sm text-slate-500 hover:text-ink">
        ← Productos
      </Link>
      <PageHeader
        title={isNew ? "Nuevo producto" : name || "Producto"}
        subtitle={
          product && (
            <span className="flex flex-wrap items-center gap-2">
              <span>Código {product.slug}</span>
              {!product.active && <Badge tone="gray">Oculto en la tienda</Badge>}
              {product.stock?.outOfStock && <Badge tone="red">Agotado</Badge>}
              {product.stock && !product.stock.outOfStock && product.stock.low && <Badge tone="amber">Stock bajo</Badge>}
            </span>
          )
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <form onSubmit={handleSubmit}>
            <Card title="Datos generales">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Nombre" className="sm:col-span-2">
                  <input required className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
                </Field>
                <Field label="Categoría">
                  <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as ProductCategory)}>
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Colección">
                  <select className={inputClass} value={collection} onChange={(e) => setCollection(e.target.value as CollectionSlug | "")}>
                    <option value="">Sin colección</option>
                    {COLLECTIONS.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Precio de venta ($)">
                  <input required inputMode="decimal" className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="1890" />
                </Field>
                <Field label="Costo ($)" hint={margin != null ? `Margen ${margin}%` : "Lo que te cuesta. Solo lo ve el equipo."}>
                  <input inputMode="decimal" className={inputClass} value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Opcional" />
                </Field>
                <Field label="Talles" hint="Separados por coma" className="sm:col-span-2">
                  <input required className={inputClass} value={sizesText} onChange={(e) => setSizesText(e.target.value)} placeholder="S, M, L, XL" />
                </Field>
                <Field label="Descripción" className="sm:col-span-2">
                  <textarea rows={3} className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} />
                </Field>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
                <label className="flex items-start gap-2.5 text-sm text-slate-700">
                  <input type="checkbox" className="mt-0.5" checked={active} onChange={(e) => setActive(e.target.checked)} />
                  <span>
                    Visible en la tienda
                    <span className="block text-xs text-slate-500">Si lo sacás, deja de verse pero queda en las ventas.</span>
                  </span>
                </label>
                <label className="flex items-start gap-2.5 text-sm text-slate-700">
                  <input type="checkbox" className="mt-0.5" checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} />
                  <span>
                    Controla stock
                    <span className="block text-xs text-slate-500">Las entregas descuentan unidades y la tienda no vende lo que no hay.</span>
                  </span>
                </label>
                {trackStock && (
                  <Field label="Avisar con stock bajo desde" hint="Unidades disponibles, sumando todos los talles" className="sm:col-span-2 sm:max-w-xs">
                    <input type="number" min={0} className={inputClass} value={minStock} onChange={(e) => setMinStock(e.target.value)} />
                  </Field>
                )}
              </div>

              <div className="mt-5 flex items-center gap-3">
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? "Guardando…" : isNew ? "Crear producto" : "Guardar cambios"}
                </Button>
                {saved && <span className="text-sm text-emerald-700">Guardado</span>}
              </div>
              {errorMessage && (
                <div className="mt-3">
                  <ErrorText>{errorMessage}</ErrorText>
                </div>
              )}
            </Card>
          </form>

          {product && product.trackStock && <Inventory product={product} onChanged={() => void reloadProduct()} />}
          {product && !product.trackStock && (
            <Card title="Inventario">
              <p className="text-sm text-slate-500">
                Este producto no controla stock: se puede vender sin límite y las entregas no descuentan nada. Marcá <b>Controla stock</b> y guardá para
                cargar unidades por talle.
              </p>
            </Card>
          )}
        </div>

        <Card title="Fotos" className="h-fit">
          {isNew && <p className="text-sm text-slate-500">Guardá el producto para poder subir fotos.</p>}
          {!isNew && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {product?.images.map((img) => (
                  <div key={img.id} className="group relative aspect-square overflow-hidden rounded-lg bg-slate-100">
                    <img src={resolveImageUrl(img.r2Key)} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleDeleteImage(img.id)}
                      className="absolute top-1 right-1 rounded-full bg-white/90 px-2 py-0.5 text-xs text-rose-700 opacity-0 transition group-hover:opacity-100 focus:opacity-100"
                    >
                      Quitar
                    </button>
                  </div>
                ))}
              </div>
              <label className="mt-3 block cursor-pointer rounded-lg border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-500 hover:border-ink/40">
                {uploading ? "Subiendo…" : "Subir foto (JPG, PNG o WEBP, máx 5MB)"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUpload(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </>
          )}
        </Card>
      </div>
    </AdminLayout>
  );
}

/* ------------------------------------------------------------------ inventario */

type OpKind = "ingreso" | "ajuste" | "devolucion";
const OP_COPY: Record<OpKind, { title: string; help: string; button: string; field: string }> = {
  ingreso: {
    title: "Ingreso de mercadería",
    help: "Lo que llegó del taller o del proveedor. Se suma a lo que hay.",
    button: "Registrar ingreso",
    field: "Entran",
  },
  ajuste: {
    title: "Ajuste por conteo",
    help: "Contaste y no coincide: poné lo que hay de verdad. Solo cambian los talles que completes.",
    button: "Guardar conteo",
    field: "Contado",
  },
  devolucion: {
    title: "Devolución",
    help: "Una clienta devolvió una prenda en condiciones de volver a venderse.",
    button: "Registrar devolución",
    field: "Vuelven",
  },
};

const MOVE_LABEL = { entrega: "Entrega", ingreso: "Ingreso", ajuste: "Ajuste", devolucion: "Devolución" } as const;
const MOVE_TONE = { entrega: "blue", ingreso: "green", ajuste: "amber", devolucion: "violet" } as const;

function Inventory({ product, onChanged }: { product: AdminProduct; onChanged: () => void }) {
  const [stock, setStock] = useState<StockSummary | null>(product.stock);
  const [moves, setMoves] = useState<StockMove[] | null>(null);
  const [op, setOp] = useState<OpKind | null>(null);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetchProductStock(product.id)
      .then((d) => {
        setStock(d.stock);
        setMoves(d.moves);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "No se pudo cargar el stock"));
  }, [product.id]);

  useEffect(load, [load]);

  const open = (k: OpKind) => {
    setOp(k);
    setQty({});
    setNote("");
    setError("");
  };

  const submit = async () => {
    if (!op) return;
    const lines = Object.entries(qty)
      .filter(([, v]) => v.trim() !== "")
      .map(([size, v]) => ({ size, quantity: Number.parseInt(v, 10) }));
    if (lines.length === 0) return setError("Completá al menos un talle");
    if (lines.some((l) => !Number.isFinite(l.quantity) || l.quantity < 0)) return setError("Las cantidades tienen que ser números enteros");
    if (op !== "ajuste" && lines.every((l) => l.quantity === 0)) return setError("Poné cuántas unidades");
    setBusy(true);
    setError("");
    try {
      await moveStock(product.id, { kind: op, lines: lines.filter((l) => op === "ajuste" || l.quantity > 0), note: note || undefined });
      setOp(null);
      load();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setBusy(false);
    }
  };

  const rows = stock?.bySize ?? [];

  return (
    <Card
      title="Inventario"
      padded={false}
      actions={
        <div className="flex gap-1.5">
          <Button size="sm" variant="primary" onClick={() => open("ingreso")}>
            + Ingreso
          </Button>
          <Button size="sm" onClick={() => open("ajuste")}>
            Ajustar
          </Button>
          <Button size="sm" onClick={() => open("devolucion")}>
            Devolución
          </Button>
        </div>
      }
    >
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs text-slate-500">
          <tr>
            <th className="px-5 py-2 font-medium">Talle</th>
            <th className="px-3 py-2 text-right font-medium">En mano</th>
            <th className="px-3 py-2 text-right font-medium" title="Vendido y todavía no entregado">
              Reservado
            </th>
            <th className="px-5 py-2 text-right font-medium">Disponible</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.size}>
              <td className="px-5 py-2 font-medium text-slate-800">{r.size}</td>
              <td className={cx("px-3 py-2 text-right tabular-nums", r.onHand < 0 && "text-rose-700")}>{r.onHand}</td>
              <td className="px-3 py-2 text-right text-slate-500 tabular-nums">{r.reserved || "—"}</td>
              <td className={cx("px-5 py-2 text-right font-semibold tabular-nums", r.available <= 0 ? "text-rose-700" : "text-slate-900")}>{r.available}</td>
            </tr>
          ))}
        </tbody>
        {stock && (
          <tfoot className="border-t border-slate-200 bg-slate-50/60 text-sm">
            <tr>
              <td className="px-5 py-2 font-medium text-slate-600">Total</td>
              <td className="px-3 py-2 text-right font-medium tabular-nums">{stock.onHand}</td>
              <td className="px-3 py-2 text-right text-slate-500 tabular-nums">{stock.reserved}</td>
              <td className="px-5 py-2 text-right font-semibold tabular-nums">{stock.available}</td>
            </tr>
          </tfoot>
        )}
      </table>

      {op && (
        <div className="border-t border-slate-200 bg-sky-50/40 px-5 py-4">
          <p className="text-sm font-semibold text-slate-800">{OP_COPY[op].title}</p>
          <p className="mt-0.5 text-xs text-slate-500">{OP_COPY[op].help}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {rows.map((r) => (
              <label key={r.size} className="w-24">
                <span className="mb-1 block text-xs text-slate-600">
                  {r.size} <span className="text-slate-400">({op === "ajuste" ? `hay ${r.onHand}` : OP_COPY[op].field.toLowerCase()})</span>
                </span>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  className={inputClass}
                  value={qty[r.size] ?? ""}
                  onChange={(e) => setQty((q) => ({ ...q, [r.size]: e.target.value }))}
                />
              </label>
            ))}
          </div>
          <Field label="Nota (opcional)" className="mt-3 max-w-md">
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder={op === "ingreso" ? "Taller, remito…" : "Motivo"} />
          </Field>
          {error && (
            <div className="mt-3">
              <ErrorText>{error}</ErrorText>
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <Button variant="primary" onClick={submit} disabled={busy}>
              {busy ? "Guardando…" : OP_COPY[op].button}
            </Button>
            <Button variant="ghost" onClick={() => setOp(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      <div className="border-t border-slate-200">
        <p className="px-5 pt-4 pb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Movimientos</p>
        {!moves && <p className="px-5 pb-4 text-sm text-slate-400">Cargando…</p>}
        {moves && moves.length === 0 && <Empty>Todavía no hay movimientos. Empezá con un ingreso.</Empty>}
        {moves && moves.length > 0 && (
          <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {moves.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-5 py-2 text-sm">
                <Badge tone={MOVE_TONE[m.kind]}>{MOVE_LABEL[m.kind]}</Badge>
                <span className="w-10 font-medium text-slate-700">{m.size}</span>
                <span className={cx("w-12 text-right font-semibold tabular-nums", m.quantity < 0 ? "text-rose-700" : "text-emerald-700")}>
                  {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                </span>
                <span className="min-w-0 flex-1 truncate text-slate-500">
                  {m.orderId ? (
                    <Link to={`/admin/orders/${m.orderId}`} className="text-ink hover:underline">
                      Venta {orderLabel({ id: m.orderId, reference: m.orderReference })}
                    </Link>
                  ) : (
                    m.note
                  )}
                  {m.orderId && m.note ? ` · ${m.note}` : ""}
                </span>
                <span className="text-xs whitespace-nowrap text-slate-400">
                  {fmtDateTime(m.createdAt)}
                  {m.by ? ` · ${m.by}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {product.costCents != null && stock && (
        <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          Valor del stock a costo: <b className="text-slate-700">{formatPrice(Math.max(stock.onHand, 0) * product.costCents)}</b>
        </p>
      )}
    </Card>
  );
}
