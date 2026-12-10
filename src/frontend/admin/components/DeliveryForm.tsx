import { useState } from "react";
import { Button, ErrorText, Field, cx, inputClass, parseMoney } from "./ui";
import type { Customer, DeliveryInput } from "../lib/admin-api";
import { DELIVERY_METHODS, DEPARTMENTS } from "../../../shared/deliveries";

/** Alta de una entrega. Arranca con los datos de la clienta. */
export function DeliveryForm({
  customer,
  fallbackName,
  fallbackPhone,
  onSubmit,
  onCancel,
}: {
  customer: Customer | null;
  fallbackName: string;
  fallbackPhone: string;
  onSubmit: (d: DeliveryInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [method, setMethod] = useState<string>("cadete");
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
    try {
      await onSubmit({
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
            onClick={() => setMethod(m.id)}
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

      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? "Creando…" : "Crear entrega"}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
