import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { Button, Card, ErrorText, Field, Loading, OrderBadge, PaymentBadge, fmtDate, inputClass, orderLabel, useLoad, waLink } from "../components/ui";
import { fetchCustomer, updateCustomer, type Customer } from "../lib/admin-api";
import { formatPrice } from "../../lib/format";
import { DEPARTMENTS } from "../../../shared/deliveries";

type Form = Omit<Customer, "id" | "createdAt">;
const toForm = (c: Customer): Form => ({
  name: c.name,
  phone: c.phone,
  email: c.email ?? "",
  department: c.department ?? "",
  city: c.city ?? "",
  address: c.address ?? "",
  addressNotes: c.addressNotes ?? "",
  notes: c.notes ?? "",
});

export default function CustomerDetail() {
  const { id = "" } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useLoad(() => fetchCustomer(id), [id]);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (data) setForm(toForm(data.customer));
  }, [data]);

  if (loading && !data) return <AdminLayout><Loading /></AdminLayout>;
  if (!data || !form) return <AdminLayout><ErrorText>{error ?? "No se encontró"}</ErrorText></AdminLayout>;

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });
  const spent = data.orders.filter((o) => o.status !== "cancelada").reduce((s, o) => s + o.totalCents, 0);

  return (
    <AdminLayout>
      <Link to="/admin/customers" className="text-sm text-slate-500 hover:text-ink">
        ← Clientas
      </Link>
      <div className="mt-3 mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl text-ink italic">{data.customer.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Clienta desde {fmtDate(data.customer.createdAt)} · {data.orders.length} {data.orders.length === 1 ? "compra" : "compras"} · {formatPrice(spent)}
          </p>
        </div>
        <a href={waLink(data.customer.phone)} target="_blank" rel="noreferrer" className="rounded-lg bg-[#25D366] px-3 py-2 text-sm font-medium text-white hover:opacity-90">
          Escribir por WhatsApp
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Datos" className="lg:col-span-2">
          <form
            className="grid gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving("saving");
              setSaveError(null);
              try {
                await updateCustomer(id, form);
                setSaving("saved");
                await reload();
              } catch (err) {
                setSaveError(err instanceof Error ? err.message : "No se pudo guardar");
                setSaving("idle");
              }
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nombre">
                <input className={inputClass} value={form.name} onChange={set("name")} required minLength={2} />
              </Field>
              <Field label="Teléfono">
                <input className={inputClass} value={form.phone} onChange={set("phone")} required minLength={6} />
              </Field>
              <Field label="Email">
                <input type="email" className={inputClass} value={form.email ?? ""} onChange={set("email")} />
              </Field>
              <Field label="Departamento">
                <select className={inputClass} value={form.department ?? ""} onChange={set("department")}>
                  <option value="">—</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </Field>
              <Field label="Barrio o ciudad">
                <input className={inputClass} value={form.city ?? ""} onChange={set("city")} />
              </Field>
              <Field label="Dirección">
                <input className={inputClass} value={form.address ?? ""} onChange={set("address")} />
              </Field>
            </div>
            <Field label="Indicaciones de entrega">
              <input className={inputClass} value={form.addressNotes ?? ""} onChange={set("addressNotes")} />
            </Field>
            <Field label="Notas internas" hint="Talles que usa, gustos, lo que preguntó… Solo lo ve el equipo.">
              <textarea className={inputClass} rows={3} value={form.notes ?? ""} onChange={set("notes")} />
            </Field>
            <ErrorText>{saveError}</ErrorText>
            <div className="flex items-center gap-3">
              <Button type="submit" variant="primary" disabled={saving === "saving"}>
                {saving === "saving" ? "Guardando…" : "Guardar"}
              </Button>
              {saving === "saved" && <span className="text-sm text-emerald-700">Guardado</span>}
            </div>
          </form>
        </Card>

        <Card title="Compras" padded={false}>
          {data.orders.length === 0 ? (
            <p className="p-5 text-sm text-slate-400">Sin compras.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.orders.map((o) => (
                <li key={o.id}>
                  <Link to={`/admin/orders/${o.id}`} className="block px-5 py-3 hover:bg-slate-50">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-ink tabular-nums">{orderLabel(o)}</span>
                      <span className="font-medium tabular-nums">{formatPrice(o.totalCents)}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                      {fmtDate(o.createdAt)}
                      <OrderBadge status={o.status} />
                      {o.status !== "cancelada" && <PaymentBadge status={o.paymentStatus} />}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AdminLayout>
  );
}
