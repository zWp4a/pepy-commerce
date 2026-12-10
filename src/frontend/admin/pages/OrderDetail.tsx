import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { DeliveryForm, LinePicker } from "../components/DeliveryForm";
import {
  Badge,
  Button,
  Card,
  DeliveryBadge,
  ErrorText,
  InvoiceStatusBadge,
  Field,
  Loading,
  OrderBadge,
  PaymentBadge,
  cx,
  fmtAgo,
  fmtDateTime,
  inputClass,
  parseMoney,
  orderLabel,
  shortId,
  useLoad,
  waLink,
} from "../components/ui";
import {
  withStockCheck,
  addDelivery,
  addOrderNote,
  addPayment,
  cancelInvoice,
  createInvoice,
  fetchOrder,
  invoiceAndDeliver,
  setDeliveryStatus,
  setInvoiceExternalNumber,
  updateOrderStatus,
  voidPayment,
  type Delivery,
  type Invoice,
  type OrderDetail as Detail,
  type OrderEvent,
} from "../lib/admin-api";
import { toDeliver, toInvoice, type LineProgress } from "../../../shared/inventory";
import { formatPrice } from "../../lib/format";
import {
  ORDER_SOURCE_LABELS,
  ORDER_STATUS_ACTIONS,
  ORDER_STATUS_LABELS,
  nextStatuses,
  type OrderStatus,
} from "../../../shared/order-status";
import { PAYMENT_METHODS, PAYMENT_RECORD_LABELS, paymentMethodLabel } from "../../../shared/payments";
import { DELIVERY_STATUS_LABELS, deliveryMethodLabel, nextDeliveryStatuses } from "../../../shared/deliveries";

const STEPS: OrderStatus[] = ["pendiente", "confirmada", "entregada"];

/** La barra de etapas de arriba, como en Odoo. */
function StatusBar({ status }: { status: OrderStatus }) {
  if (status === "cancelada") return <OrderBadge status="cancelada" />;
  const at = STEPS.indexOf(status);
  return (
    <ol className="flex overflow-hidden rounded-lg ring-1 ring-slate-200">
      {STEPS.map((s, i) => (
        <li
          key={s}
          className={cx(
            "px-3 py-1.5 text-xs font-medium",
            i < at && "bg-slate-50 text-slate-500",
            i === at && "bg-ink text-white",
            i > at && "bg-white text-slate-400",
            i > 0 && "border-l border-slate-200",
          )}
        >
          {ORDER_STATUS_LABELS[s]}
        </li>
      ))}
    </ol>
  );
}

function PaymentForm({ balanceCents, onSubmit, onCancel }: { balanceCents: number; onSubmit: (p: Parameters<typeof addPayment>[1]) => Promise<void>; onCancel: () => void }) {
  const [method, setMethod] = useState<string>("efectivo");
  const [amount, setAmount] = useState(String(balanceCents / 100));
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const info = PAYMENT_METHODS.find((m) => m.id === method)!;

  return (
    <form
      className="grid gap-3 rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200"
      onSubmit={async (e) => {
        e.preventDefault();
        const cents = parseMoney(amount);
        if (!cents) return setError("Monto inválido");
        setBusy(true);
        setError(null);
        try {
          await onSubmit({ method, amountCents: cents, reference });
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo registrar");
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Medio">
          <select className={inputClass} value={method} onChange={(e) => setMethod(e.target.value)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Monto">
          <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Referencia">
          <input className={inputClass} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="N.º de operación" />
        </Field>
      </div>
      <p className="text-xs text-slate-500">{info.description}</p>
      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? "Registrando…" : "Registrar cobro"}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function DeliveryItem({ d, onStatus }: { d: Delivery; onStatus: (id: string, s: Delivery["status"]) => Promise<void> }) {
  const next = nextDeliveryStatuses(d.status);
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-slate-800">
          {deliveryMethodLabel(d.method)}
          {d.carrier && <span className="font-normal text-slate-500"> · {d.carrier}</span>}
        </p>
        <DeliveryBadge status={d.status} />
      </div>
      {d.lines.length > 0 && (
        <p className="mt-1 text-xs text-slate-500">{d.lines.map((l) => `${l.quantity}× ${l.name} (${l.size})`).join(" · ")}</p>
      )}
      <p className="mt-1 text-sm text-slate-600">
        {d.recipientName} · {d.recipientPhone}
      </p>
      {d.address && (
        <p className="text-sm text-slate-600">
          {d.address}
          {d.city && `, ${d.city}`}
          {d.department && ` (${d.department})`}
          {d.addressNotes && <span className="text-slate-400"> — {d.addressNotes}</span>}
        </p>
      )}
      <p className="mt-1 text-xs text-slate-400">
        {d.scheduledFor && `Prevista ${d.scheduledFor} · `}
        {d.trackingCode && `Seguimiento ${d.trackingCode} · `}
        {d.costCents != null && `Envío ${formatPrice(d.costCents)} · `}
        Creada {fmtAgo(d.createdAt)}
        {d.deliveredAt && ` · Entregada ${fmtDateTime(d.deliveredAt)}`}
      </p>
      {next.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {next.map((s, i) => (
            <Button key={s} size="sm" variant={i === 0 && s !== "cancelada" ? "primary" : s === "cancelada" || s === "fallida" ? "danger" : "secondary"} onClick={() => onStatus(d.id, s)}>
              {DELIVERY_STATUS_LABELS[s]}
            </Button>
          ))}
        </div>
      )}
    </li>
  );
}



function InvoiceForm({ lines, onSubmit, onCancel }: { lines: LineProgress[]; onSubmit: (b: Parameters<typeof createInvoice>[1]) => Promise<void>; onCancel: () => void }) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [ext, setExt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const picked = lines.filter((l) => toInvoice(l) > 0).map((l) => ({ orderItemId: l.orderItemId, quantity: qty[l.orderItemId] ?? toInvoice(l) }));
  const total = picked.reduce((s, p) => s + p.quantity * (lines.find((l) => l.orderItemId === p.orderItemId)?.unitPriceCents ?? 0), 0);
  const partial = picked.some((p) => p.quantity !== toInvoice(lines.find((l) => l.orderItemId === p.orderItemId)!));
  return (
    <form
      className="grid gap-3 rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200"
      onSubmit={async (e) => {
        e.preventDefault();
        if (picked.every((p) => p.quantity === 0)) return setError("Elegí al menos una prenda");
        setBusy(true);
        setError(null);
        try {
          await onSubmit({ ...(partial ? { lines: picked } : {}), externalNumber: ext || undefined });
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo facturar");
          setBusy(false);
        }
      }}
    >
      <LinePicker lines={lines} remaining={toInvoice} qty={qty} setQty={setQty} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field label="N.º de CFE (opcional)" hint="Si la emitiste con tu proveedor de facturación electrónica" className="max-w-xs flex-1">
          <input className={inputClass} value={ext} onChange={(e) => setExt(e.target.value)} placeholder="A-123456" />
        </Field>
        <p className="text-sm text-slate-600">
          Total a facturar <b className="text-base text-slate-900 tabular-nums">{formatPrice(total)}</b>
        </p>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? "Facturando…" : "Emitir factura"}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function InvoiceItem({ inv, onExternal, onCancel, busy }: { inv: Invoice; onExternal: (v: string) => Promise<void>; onCancel: (reason: string) => Promise<void>; busy: boolean }) {
  const [editing, setEditing] = useState(false);
  const [ext, setExt] = useState(inv.externalNumber ?? "");
  const off = inv.status === "anulada";
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={cx("font-medium tabular-nums", off ? "text-slate-400 line-through" : "text-slate-800")}>
          Factura {inv.number} · {formatPrice(inv.totalCents)}
        </p>
        <Badge tone={off ? "gray" : "green"}>{off ? "Anulada" : "Emitida"}</Badge>
      </div>
      <p className="mt-0.5 text-xs text-slate-500">
        {inv.lines.map((l) => `${l.quantity}× ${l.name} (${l.size})`).join(" · ")}
      </p>
      <p className="mt-0.5 text-xs text-slate-400">
        {fmtDateTime(inv.createdAt)}
        {inv.externalNumber && !editing && ` · CFE ${inv.externalNumber}`}
        {off && inv.cancelReason && ` · Anulada: ${inv.cancelReason}`}
      </p>
      {editing && (
        <div className="mt-2 flex gap-2">
          <input className={cx(inputClass, "max-w-[200px] py-1")} value={ext} onChange={(e) => setExt(e.target.value)} placeholder="N.º de CFE" autoFocus />
          <Button size="sm" variant="primary" disabled={busy} onClick={() => onExternal(ext).then(() => setEditing(false))}>
            Guardar
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
            Cancelar
          </Button>
        </div>
      )}
      {!off && !editing && (
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            {inv.externalNumber ? "Cambiar N.º de CFE" : "Agregar N.º de CFE"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-rose-700"
            disabled={busy}
            onClick={() => {
              const reason = window.prompt(`¿Por qué se anula la factura ${inv.number}?`);
              if (reason && reason.trim().length >= 3) void onCancel(reason.trim());
            }}
          >
            Anular
          </Button>
        </div>
      )}
    </li>
  );
}

const KIND_DOT: Record<OrderEvent["kind"], string> = {
  sistema: "bg-slate-300",
  estado: "bg-sky-500",
  pago: "bg-emerald-500",
  entrega: "bg-violet-500",
  nota: "bg-amber-400",
  cliente: "bg-rose-400",
};

function Chatter({ events, onNote }: { events: OrderEvent[]; onNote: (m: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Card title="Historial">
      <form
        className="mb-5 grid gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim()) return;
          setBusy(true);
          await onNote(text.trim()).finally(() => setBusy(false));
          setText("");
        }}
      >
        <textarea
          className={inputClass}
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Anotá algo para el equipo: lo que habló por WhatsApp, un cambio de talle…"
        />
        <div>
          <Button type="submit" size="sm" variant="secondary" disabled={busy || !text.trim()}>
            {busy ? "Guardando…" : "Anotar"}
          </Button>
        </div>
      </form>
      <ol className="relative space-y-4 border-l border-slate-200 pl-4">
        {events.map((ev) => (
          <li key={ev.id} className="relative">
            <span className={cx("absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full ring-4 ring-white", KIND_DOT[ev.kind])} />
            <p className={cx("text-sm", ev.kind === "nota" ? "rounded-lg bg-amber-50 px-3 py-2 text-slate-800" : "text-slate-700")}>{ev.message}</p>
            <p className="mt-0.5 text-xs text-slate-400">
              {ev.author || ev.authorEmail || "Sistema"} · {fmtDateTime(ev.createdAt)}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export default function OrderDetail() {
  const { id = "" } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useLoad<Detail>(() => fetchOrder(id), [id]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [panel, setPanel] = useState<null | "entregar" | "facturar" | "ambos">(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await fn();
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No se pudo hacer");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <AdminLayout><Loading /></AdminLayout>;
  if (!data) return <AdminLayout><ErrorText>{error ?? "No se encontró la venta"}</ErrorText></AdminLayout>;

  const { order, customer, payments, deliveries, invoices, lines, stock, paidCents, balanceCents, events } = data;
  // Entregar lo cierran las entregas, no un botón: así el stock siempre baja.
  const actions = nextStatuses(order.status).filter((s) => s !== "entregada");
  const live = order.status !== "cancelada";
  const canInvoice = live && lines.some((l) => toInvoice(l) > 0);
  const canDeliver = live && lines.some((l) => toDeliver(l) > 0);
  const delivered = lines.reduce((s, l) => s + l.delivered, 0);
  const ordered = lines.reduce((s, l) => s + l.ordered, 0);
  const lowStock = lines.filter((l) => stock[l.orderItemId] && toDeliver(l) > stock[l.orderItemId]!.onHand);

  const deliverySubmit = (mode: "entregar" | "ambos") => async (d: Parameters<typeof addDelivery>[1]) => {
    const r = await withStockCheck<unknown>((allowNegative) =>
      mode === "ambos" ? invoiceAndDeliver(order.id, { ...d, allowNegative }) : addDelivery(order.id, { ...d, allowNegative }),
    );
    if (r === null) return;
    setPanel(null);
    if (mode === "ambos") {
      const inv = (r as Awaited<ReturnType<typeof invoiceAndDeliver>>).invoice;
      setNotice(`Listo: entregada${inv ? ` y facturada (${inv.number})` : ""}.`);
    }
    await reload();
  };

  return (
    <AdminLayout>
      <Link to="/admin/orders" className="text-sm text-slate-500 hover:text-ink">
        ← Ventas
      </Link>

      <div className="mt-3 mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-ink italic">
            Venta <span className="not-italic tabular-nums">{orderLabel(order)}</span>
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            {fmtDateTime(order.createdAt)} · {ORDER_SOURCE_LABELS[order.source] ?? order.source}
            {live && <PaymentBadge status={order.paymentStatus} />}
            {live && <InvoiceStatusBadge status={order.invoiceStatus} />}
            {live && ordered > 0 && (
              <Badge tone={delivered >= ordered ? "green" : delivered > 0 ? "amber" : "gray"}>
                Entregado {delivered}/{ordered}
              </Badge>
            )}
          </p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <StatusBar status={order.status} />
          <div className="flex flex-wrap justify-end gap-2">
            {canInvoice && canDeliver && (
              <Button variant="primary" disabled={busy} onClick={() => setPanel("ambos")}>
                Facturar y entregar
              </Button>
            )}
            {canInvoice && (
              <Button variant={canDeliver ? "secondary" : "primary"} disabled={busy} onClick={() => setPanel("facturar")}>
                Facturar
              </Button>
            )}
            {canDeliver && (
              <Button variant={canInvoice ? "secondary" : "primary"} disabled={busy} onClick={() => setPanel("entregar")}>
                Entregar
              </Button>
            )}
            {actions.map((s) => (
              <Button
                key={s}
                variant={s === "cancelada" ? "danger" : "secondary"}
                disabled={busy}
                onClick={() => {
                  if (s === "cancelada" && !window.confirm("¿Cancelar esta venta?")) return;
                  void run(() => updateOrderStatus(order.id, s));
                }}
              >
                {ORDER_STATUS_ACTIONS[s]}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <ErrorText>{actionError}</ErrorText>
      {notice && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}

      {panel && (
        <Card
          className="mt-2 mb-4 ring-2 ring-ink/15"
          title={panel === "ambos" ? "Facturar y entregar en el momento" : panel === "facturar" ? "Nueva factura" : "Nueva entrega"}
        >
          {panel === "facturar" && (
            <InvoiceForm
              lines={lines}
              onCancel={() => setPanel(null)}
              onSubmit={async (b) => {
                const r = await createInvoice(order.id, b);
                setPanel(null);
                setNotice(`Factura ${r.number} emitida.`);
                await reload();
              }}
            />
          )}
          {panel !== "facturar" && (
            <>
              {panel === "ambos" && (
                <p className="mb-3 text-sm text-slate-600">
                  Para la venta en el local o el retiro en mano: se factura todo lo pendiente y la entrega queda hecha, bajando el stock.
                </p>
              )}
              <DeliveryForm
                customer={customer}
                fallbackName={order.customerName}
                fallbackPhone={order.customerPhone}
                lines={lines}
                stock={stock}
                defaultMethod={panel === "ambos" ? "retiro" : "cadete"}
                forceNow={panel === "ambos"}
                submitLabel={panel === "ambos" ? "Facturar y entregar" : "Crear entrega"}
                onCancel={() => setPanel(null)}
                onSubmit={deliverySubmit(panel)}
              />
            </>
          )}
        </Card>
      )}

      <div className="mt-2 grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          <Card title="Productos" padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2 font-medium">Producto</th>
                    <th className="px-3 py-2 text-right font-medium">Pedido</th>
                    <th className="px-3 py-2 text-right font-medium">Entregado</th>
                    <th className="px-3 py-2 text-right font-medium">Facturado</th>
                    <th className="px-3 py-2 text-right font-medium">Precio</th>
                    <th className="px-5 py-2 text-right font-medium">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => {
                    const st = stock[l.orderItemId];
                    const short = live && st && toDeliver(l) > st.onHand;
                    return (
                      <tr key={l.orderItemId} className="border-b border-slate-100">
                        <td className="px-5 py-3">
                          <p className="font-medium text-slate-800">
                            {l.productId ? (
                              <Link to={`/admin/products/${l.productId}`} className="hover:underline">
                                {l.name}
                              </Link>
                            ) : (
                              l.name
                            )}
                          </p>
                          <p className="text-xs text-slate-400">
                            Talle {l.size}
                            {st && live && toDeliver(l) > 0 && (
                              <span className={short ? "font-medium text-rose-700" : undefined}> · {st.onHand} en stock</span>
                            )}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{l.ordered}</td>
                        <td className={cx("px-3 py-3 text-right tabular-nums", l.delivered >= l.ordered ? "text-emerald-700" : "text-slate-500")}>
                          {l.delivered}
                          {l.inDelivery > 0 && <span className="block text-[11px] text-sky-700">+{l.inDelivery} en curso</span>}
                        </td>
                        <td className={cx("px-3 py-3 text-right tabular-nums", l.invoiced >= l.ordered ? "text-emerald-700" : "text-slate-500")}>{l.invoiced}</td>
                        <td className="px-3 py-3 text-right text-slate-500 tabular-nums">{formatPrice(l.unitPriceCents)}</td>
                        <td className="px-5 py-3 text-right font-medium text-slate-800 tabular-nums">{formatPrice(l.unitPriceCents * l.ordered)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {lowStock.length > 0 && (
              <p className="mx-5 mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                No alcanza el stock para entregar {lowStock.map((l) => `${l.name} (${l.size})`).join(", ")}. Cargá el ingreso en el producto o entregá igual.
              </p>
            )}
            <dl className="grid gap-1 px-5 py-4 text-sm">
              <div className="flex justify-between text-base font-semibold text-slate-900">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPrice(order.totalCents)}</dd>
              </div>
              <div className="flex justify-between text-slate-500">
                <dt>Cobrado</dt>
                <dd className="tabular-nums">{formatPrice(paidCents)}</dd>
              </div>
              {live && balanceCents > 0 && (
                <div className="flex justify-between font-medium text-rose-700">
                  <dt>Falta cobrar</dt>
                  <dd className="tabular-nums">{formatPrice(balanceCents)}</dd>
                </div>
              )}
            </dl>
            {order.customerNote && (
              <p className="mx-5 mb-5 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                <span className="text-xs font-medium text-slate-400 uppercase">Nota de la clienta</span>
                <br />
                {order.customerNote}
              </p>
            )}
          </Card>

          <Card
            title="Facturas"
            actions={
              canInvoice && panel !== "facturar" ? (
                <Button size="sm" variant="secondary" onClick={() => setPanel("facturar")}>
                  Facturar
                </Button>
              ) : null
            }
          >
            {invoices.length === 0 ? (
              <p className="text-sm text-slate-400">
                {order.invoiceStatus === "facturada" ? "Facturada en otro sistema (venta importada)." : "Sin facturas todavía."}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <InvoiceItem
                    key={inv.id}
                    inv={inv}
                    busy={busy}
                    onExternal={(v) => run(() => setInvoiceExternalNumber(order.id, inv.id, v))}
                    onCancel={(reason) => run(() => cancelInvoice(order.id, inv.id, reason))}
                  />
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-slate-400">
              La numeración es interna. Para el comprobante legal (CFE) se usa un proveedor habilitado por DGI; su número se anota en cada factura.
            </p>
          </Card>

          <Card
            title="Cobros"
            actions={
              live && balanceCents > 0 && !paying ? (
                <Button size="sm" variant="primary" onClick={() => setPaying(true)}>
                  Registrar cobro
                </Button>
              ) : null
            }
          >
            {paying && (
              <div className="mb-4">
                <PaymentForm
                  balanceCents={balanceCents}
                  onCancel={() => setPaying(false)}
                  onSubmit={async (p) => {
                    await addPayment(order.id, p);
                    setPaying(false);
                    await reload();
                  }}
                />
              </div>
            )}
            {payments.length === 0 ? (
              <p className="text-sm text-slate-400">Todavía no hay cobros registrados.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <div>
                      <p className={cx("font-medium", p.status === "anulado" ? "text-slate-400 line-through" : "text-slate-800")}>
                        {formatPrice(p.amountCents)} · {paymentMethodLabel(p.method)}
                      </p>
                      <p className="text-xs text-slate-400">
                        {fmtDateTime(p.createdAt)}
                        {p.reference && ` · ref. ${p.reference}`}
                        {p.status !== "aprobado" && ` · ${PAYMENT_RECORD_LABELS[p.status]}`}
                      </p>
                    </div>
                    {p.status === "aprobado" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => window.confirm("¿Anular este cobro?") && void run(() => voidPayment(order.id, p.id))}
                      >
                        Anular
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title="Entregas"
            actions={
              canDeliver && panel !== "entregar" ? (
                <Button size="sm" variant="secondary" onClick={() => setPanel("entregar")}>
                  Nueva entrega
                </Button>
              ) : null
            }
          >
            {deliveries.length === 0 ? (
              <p className="text-sm text-slate-400">
                {live ? "Sin entrega todavía. Creala cuando sepas cómo sale." : "Sin entregas."}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {deliveries.map((d) => (
                  <DeliveryItem
                    key={d.id}
                    d={d}
                    onStatus={(did, s) => run(() => withStockCheck((allow) => setDeliveryStatus(did, s, undefined, allow)))}
                  />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card title="Clienta">
            <p className="font-medium text-slate-900">{customer?.name ?? order.customerName}</p>
            <p className="text-sm text-slate-600">{customer?.phone ?? order.customerPhone}</p>
            {customer?.address && (
              <p className="mt-2 text-sm text-slate-600">
                {customer.address}
                {customer.city && `, ${customer.city}`}
                {customer.department && ` (${customer.department})`}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={waLink(customer?.phone ?? order.customerPhone, `Hola ${(customer?.name ?? order.customerName).split(" ")[0]}! Te escribimos de Pepy por tu pedido ${shortId(order.id)}.`)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
              >
                Escribir por WhatsApp
              </a>
              {customer && (
                <Link to={`/admin/customers/${customer.id}`} className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs text-ink ring-1 ring-slate-200 hover:bg-slate-50">
                  Ver ficha
                </Link>
              )}
            </div>
          </Card>

          <Chatter events={events} onNote={(m) => run(() => addOrderNote(order.id, m))} />
        </div>
      </div>
    </AdminLayout>
  );
}
