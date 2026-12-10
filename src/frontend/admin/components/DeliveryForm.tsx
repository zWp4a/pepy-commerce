import { useState } from "react";
import { Button, ErrorText, Field, cx, inputClass, parseMoney } from "./ui";
import type { Customer, NewDelivery, OrderDetail } from "../lib/admin-api";
import { DELIVERY_METHODS, DEPARTMENTS } from "../../../shared/deliveries";
import { toDeliver, type LineProgress } from "../../../shared/inventory";

/** Qué va en la entrega: por defecto, todo lo que falta entregar. */
export function LinePicker({
  lines,
  remaining,
  qty,
  setQty,
  stock,
}: {
  lines: LineProgress[];
  remaining: (l: LineProgress) => number;
  qty: Record<string, number>;
  setQty: (q: Record<string, number>) => void;
  stock?: OrderDetail["stock"];
}) {
  const open = lines.filter((l) => remaining(l) > 0);
  return (
    <table className="w-full overflow-hidden rounded-lg bg-white text-sm ring-1 ring-slate-200">
      <thead className="bg-slate-50 text-left text-xs text-slate-500">
        <tr>
          <th className="px-3 py-2 font-medium">Producto</th>
          <th className="px-3 py-2 text-right font-medium">Falta</th>
          {stock && <th className="px-3 py-2 text-right font-medium">Disponible</th>}
          <th className="w-24 px-3 py-2 text-right font-medium">Cantidad</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {open.map((l) => {
          const st = stock?.[l.orderItemId];
          const q = qty[l.orderItemId] ?? remaining(l);
          const short = st && q > st.onHand;
          return (
            <tr key={l.orderItemId}>
              <td className="px-3 py-2">
                <span className="text-slate-800">{l.name}</span> <span className="text-xs text-slate-400">· {l.size}</span>
              </td>
              <td className="px-3 py-2 text-right text-slate-500 tabular-nums">{remaining(l)}</td>
              {stock && (
                <td className={cx("px-3 py-2 text-right tabular-nums", short ? "font-medium text-rose-700" : "text-slate-500")}>
                  {st ? st.onHand : <span className="text-xs text-slate-400">sin control</span>}
                </td>
              )}
              <td className="px-3 py-1.5 text-right">
                <input
                  type="number"
                  min={0}
                  max={remaining(l)}
                  className={cx(inputClass, "w-20 py-1 text-right")}
                  value={q}
                  onChange={(e) => setQty({ ...qty, [l.orderItemId]: Math.max(0, Math.min(remaining(l), Number.parseInt(e.target.value, 10) || 0)) })}
                />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Alta de una entrega. Arranca con los datos de la clienta. */
export function DeliveryForm({
  customer,
  fallbackName,
  fallbackPhone,
  lines,
  stock,
  defaultMethod = "cadete",
  submitLabel = "Crear entrega",
  forceNow = false,
  onSubmit,
  onCancel,
}: {
  customer: Customer | null;
  fallbackName: string;
  fallbackPhone: string;
  lines: LineProgress[];
  stock?: OrderDetail["stock"];
  defaultMethod?: string;
  submitLabel?: string;
  /** Facturar y entregar: la entrega se da por hecha. */
  forceNow?: boolean;
  onSubmit: (d: NewDelivery) => Promise<void>;
  onCancel: () => void;
}) {
  const [method, setMethod] = useState<string>(defaultMethod);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [deliverNow, setDeliverNow] = useState(forceNow || defaultMethod === "retiro");
  const [recipientName, setRecipientName] = useState(customer?.name ?? fallbackName);
  const [recipientPhone, setRecipientPhone] = useState(customer?.phone ?? fallbackPhone);
  const [department, setDepartment] = useState(customer?.department ?? "Montevideo");
  const [city, setCity] = useState(customer?.city ?? "");
  const [address, setAddress] = useState(customer?.address ?? "");
  const [addressNotes, setAddressNotes] = useState(customer?.addressNotes ?? "");
  const [scheduledFor, setScheduledFor] = useState("");
  const [carrier, setCarrier] = useState("");
  const [trackingCode, setTrackingCode] = useState("");
  const [cost, setCost] = useState("");
  const [note, setNote] = useState("");
  const [saveToCustomer, setSaveToCustomer] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const info = DELIVERY_METHODS.find((m) => m.id === method)!;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const picked = lines
      .filter((l) => toDeliver(l) > 0)
      .map((l) => ({ orderItemId: l.orderItemId, quantity: qty[l.orderItemId] ?? toDeliver(l) }));
    if (!forceNow && picked.every((l) => l.quantity === 0)) {
      setBusy(false);
      return setError("Elegí al menos una prenda");
    }
    const partial = picked.some((p) => p.quantity !== toDeliver(lines.find((l) => l.orderItemId === p.orderItemId)!));
    try {
      await onSubmit({
        ...(partial ? { lines: picked } : {}),
        deliverNow: forceNow || deliverNow,
        method,
        recipientName,
        recipientPhone,
        ...(info.needsAddress ? { department, city, address, addressNotes, saveToCustomer } : {}),
        scheduledFor,
        carrier,
        trackingCode: info.tracking ? trackingCode : "",
        costCents: cost ? parseMoney(cost) : null,
        note,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la entrega");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200">
      <div className="flex flex-wrap gap-2">
        {DELIVERY_METHODS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMethod(m.id);
              if (m.id === "retiro") setDeliverNow(true);
            }}
            className={cx(
              "rounded-lg px-3 py-2 text-left text-sm ring-1 transition",
              method === m.id ? "bg-white text-ink ring-2 ring-ink" : "bg-white/60 text-slate-600 ring-slate-200 hover:ring-slate-300",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="-mt-2 text-xs text-slate-500">{info.description}</p>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Recibe">
          <input className={inputClass} value={recipientName} onChange={(e) => setRecipientName(e.target.value)} required minLength={2} />
        </Field>
        <Field label="Teléfono">
          <input className={inputClass} value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} required minLength={6} />
        </Field>
      </div>

      {info.needsAddress && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Departamento">
              <select className={inputClass} value={department} onChange={(e) => setDepartment(e.target.value)}>
                {DEPARTMENTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </Field>
            <Field label="Barrio o ciudad" className="sm:col-span-2">
              <input className={inputClass} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Pocitos, Ciudad de la Costa…" />
            </Field>
          </div>
          <Field label="Dirección">
            <input className={inputClass} value={address} onChange={(e) => setAddress(e.target.value)} required placeholder="Calle, número, apto." />
          </Field>
          <Field label="Indicaciones">
            <input className={inputClass} value={addressNotes} onChange={(e) => setAddressNotes(e.target.value)} placeholder="Portero, esquina, horario…" />
          </Field>
        </>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Fecha prevista">
          <input type="date" className={inputClass} value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />
        </Field>
        <Field label={method === "agencia" ? "Agencia" : "Quién lo lleva"}>
          <input
            className={inputClass}
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
            placeholder={method === "agencia" ? "DAC, UES…" : method === "retiro" ? "" : "Nombre del cadete"}
          />
        </Field>
        <Field label="Costo del envío">
          <input className={inputClass} inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="$" />
        </Field>
      </div>

      {info.tracking && (
        <Field label="Código de seguimiento">
          <input className={inputClass} value={trackingCode} onChange={(e) => setTrackingCode(e.target.value)} />
        </Field>
      )}

      <Field label="Nota interna">
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>

      {info.needsAddress && customer && (
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={saveToCustomer} onChange={(e) => setSaveToCustomer(e.target.checked)} />
          Guardar esta dirección en la ficha de {customer.name.split(" ")[0]}
        </label>
      )}

      {!forceNow && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-600">Qué lleva</p>
          <LinePicker lines={lines} remaining={toDeliver} qty={qty} setQty={setQty} stock={stock} />
        </div>
      )}

      {!forceNow && (
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" className="mt-0.5" checked={deliverNow} onChange={(e) => setDeliverNow(e.target.checked)} />
          <span>
            Ya se entregó
            <span className="block text-xs text-slate-500">Queda como entregada y baja el stock ahora. Si no, va al tablero de entregas y baja al marcarla entregada.</span>
          </span>
        </label>
      )}

      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? "Guardando…" : submitLabel}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
