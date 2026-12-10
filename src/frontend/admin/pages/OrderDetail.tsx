import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { DeliveryForm } from "../components/DeliveryForm";
import {
  Button,
  Card,
  DeliveryBadge,
  ErrorText,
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
  addDelivery,
  addOrderNote,
  addPayment,
  fetchOrder,
  setDeliveryStatus,
  updateOrderStatus,
  voidPayment,
  type Delivery,
  type OrderDetail as Detail,
  type OrderEvent,
} from "../lib/admin-api";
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
  const [shipping, setShipping] = useState(false);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setActionError(null);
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

  const { order, items, customer, payments, deliveries, paidCents, balanceCents, events } = data;
  const actions = nextStatuses(order.status);
  const live = order.status !== "cancelada";
  const openDelivery = deliveries.some((d) => d.status !== "cancelada" && d.status !== "fallida");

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
          </p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <StatusBar status={order.status} />
          <div className="flex flex-wrap justify-end gap-2">
            {actions.map((s) => (
              <Button
                key={s}
                variant={s === "cancelada" ? "danger" : "primary"}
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

      <div className="mt-2 grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          <Card title="Productos" padded={false}>
            <table className="w-full text-sm">
              <tbody>
                {items.map((it) => (
                  <tr key={it.id} className="border-b border-slate-100">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-800">{it.productNameSnapshot}</p>
                      <p className="text-xs text-slate-400">Talle {it.size}</p>
                    </td>
                    <td className="px-3 py-3 text-right text-slate-500 tabular-nums">
                      {it.quantity} × {formatPrice(it.unitPriceCentsSnapshot)}
                    </td>
                    <td className="px-5 py-3 text-right font-medium text-slate-800 tabular-nums">{formatPrice(it.subtotalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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
              live && !shipping ? (
                <Button size="sm" variant={openDelivery ? "secondary" : "primary"} onClick={() => setShipping(true)}>
                  Nueva entrega
                </Button>
              ) : null
            }
          >
            {shipping && (
              <div className="mb-4">
                <DeliveryForm
                  customer={customer}
                  fallbackName={order.customerName}
                  fallbackPhone={order.customerPhone}
                  onCancel={() => setShipping(false)}
                  onSubmit={async (d) => {
                    await addDelivery(order.id, d);
                    setShipping(false);
                    await reload();
                  }}
                />
              </div>
            )}
            {deliveries.length === 0 ? (
              <p className="text-sm text-slate-400">
                {live ? "Sin entrega todavía. Creala cuando sepas cómo sale." : "Sin entregas."}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {deliveries.map((d) => (
                  <DeliveryItem key={d.id} d={d} onStatus={(did, s) => run(() => setDeliveryStatus(did, s))} />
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
