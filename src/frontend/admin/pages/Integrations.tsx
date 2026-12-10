import { useState } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { Badge, Button, Card, ErrorText, Field, Loading, PageHeader, cx, fmtAgo, inputClass, useLoad } from "../components/ui";
import {
  createWebhook,
  deleteWebhook,
  fetchIntegrations,
  fetchWebhookLog,
  testWebhook,
  updateWebhook,
  type IntegrationMode,
  type WebhookEndpoint,
  type WebhookLogEntry,
} from "../lib/admin-api";
import { WEBHOOK_EVENTS, WEBHOOK_EVENT_LABELS, type WebhookEvent } from "../../../shared/webhooks";

function ModeBadge({ mode }: { mode: IntegrationMode }) {
  if (mode === "conectado") return <Badge tone="green">Conectado</Badge>;
  if (mode === "sin_conectar") return <Badge tone="amber">Manual por ahora</Badge>;
  return <Badge tone="gray">Manual</Badge>;
}

function Methods({ title, items }: { title: string; items: { id: string; label: string; description: string; secret?: string; mode: IntegrationMode }[] }) {
  return (
    <Card title={title}>
      <ul className="grid gap-4">
        {items.map((m) => (
          <li key={m.id} className="flex items-start justify-between gap-4">
            <div>
              <p className="font-medium text-slate-800">{m.label}</p>
              <p className="text-sm text-slate-500">{m.description}</p>
              {m.mode === "sin_conectar" && m.secret && (
                <p className="mt-1 text-xs text-slate-400">
                  Para conectarlo: cargar <code className="rounded bg-slate-100 px-1">{m.secret}</code> en Cloudflare y activar su adaptador.
                </p>
              )}
            </div>
            <ModeBadge mode={m.mode} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function EventPicker({ value, onChange }: { value: WebhookEvent[]; onChange: (v: WebhookEvent[]) => void }) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-2">
      {WEBHOOK_EVENTS.map((ev) => (
        <label key={ev} className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={value.includes(ev)}
            onChange={(e) => onChange(e.target.checked ? [...value, ev] : value.filter((x) => x !== ev))}
          />
          {WEBHOOK_EVENT_LABELS[ev]} <code className="text-[11px] text-slate-400">{ev}</code>
        </label>
      ))}
    </div>
  );
}

function NewWebhook({ onDone }: { onDone: () => void }) {
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [events, setEvents] = useState<WebhookEvent[]>(["order.created"]);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="grid gap-3 rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          await createWebhook({ url, description, events });
          onDone();
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo crear");
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="URL que recibe los avisos">
          <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" required />
        </Field>
        <Field label="Para qué es">
          <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="n8n, planilla de envíos…" />
        </Field>
      </div>
      <Field label="Eventos">
        <EventPicker value={events} onChange={setEvents} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <div>
        <Button type="submit" variant="primary">
          Crear webhook
        </Button>
      </div>
    </form>
  );
}

function WebhookRow({ w, onChange }: { w: WebhookEndpoint; onChange: () => Promise<void> }) {
  const [showSecret, setShowSecret] = useState(false);
  const [log, setLog] = useState<WebhookLogEntry[] | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo");
    }
  };

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-mono text-sm text-slate-800">{w.url}</p>
          {w.description && <p className="text-sm text-slate-500">{w.description}</p>}
          <p className="mt-1 text-xs text-slate-400">{w.events.map((e) => WEBHOOK_EVENT_LABELS[e] ?? e).join(" · ")}</p>
          {w.last && (
            <p className={cx("mt-1 text-xs", w.last.ok ? "text-emerald-700" : "text-rose-700")}>
              Último envío {fmtAgo(w.last.createdAt)}: {w.last.ok ? `OK (${w.last.statusCode})` : w.last.error}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!w.active && <Badge tone="gray">Pausado</Badge>}
          <Button
            size="sm"
            onClick={async () => {
              setResult("Enviando…");
              const r = await testWebhook(w.id).catch((e: Error) => ({ ok: false, statusCode: null, error: e.message }));
              setResult(r.ok ? `Prueba OK (${r.statusCode})` : `Falló: ${r.error}`);
              await onChange();
            }}
          >
            Probar
          </Button>
          <Button size="sm" onClick={() => setShowSecret((s) => !s)}>
            {showSecret ? "Ocultar clave" : "Ver clave"}
          </Button>
          <Button size="sm" onClick={async () => setLog(log ? null : await fetchWebhookLog(w.id))}>
            {log ? "Ocultar registro" : "Registro"}
          </Button>
          <Button size="sm" onClick={() => void run(() => updateWebhook(w.id, { active: !w.active }))}>
            {w.active ? "Pausar" : "Activar"}
          </Button>
          <Button size="sm" variant="danger" onClick={() => window.confirm("¿Borrar este webhook?") && void run(() => deleteWebhook(w.id))}>
            Borrar
          </Button>
        </div>
      </div>
      {result && <p className="mt-2 text-sm text-slate-600">{result}</p>}
      {showSecret && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm">
          <code className="break-all text-slate-800">{w.secret}</code>
          <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard?.writeText(w.secret)}>
            Copiar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => window.confirm("Se genera una clave nueva y la vieja deja de valer. ¿Seguir?") && void run(() => updateWebhook(w.id, { rotateSecret: true }))}
          >
            Generar otra
          </Button>
        </div>
      )}
      {log && (
        <table className="mt-3 w-full text-xs">
          <tbody>
            {log.length === 0 && (
              <tr>
                <td className="py-2 text-slate-400">Sin envíos todavía.</td>
              </tr>
            )}
            {log.map((l) => (
              <tr key={l.id} className="border-t border-slate-100">
                <td className="py-1.5 text-slate-500">{fmtAgo(l.createdAt)}</td>
                <td className="py-1.5 font-mono text-slate-700">{l.event}</td>
                <td className={cx("py-1.5", l.ok ? "text-emerald-700" : "text-rose-700")}>{l.ok ? l.statusCode : l.error}</td>
                <td className="py-1.5 text-right text-slate-400">{l.durationMs} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

export default function Integrations() {
  const { data, error, loading, reload } = useLoad(fetchIntegrations, []);
  const [adding, setAdding] = useState(false);
  return (
    <AdminLayout>
      <PageHeader title="Integraciones" subtitle="Medios de pago, envíos y avisos a otros sistemas." />
      <ErrorText>{error}</ErrorText>
      {loading && !data && <Loading />}
      {data && (
        <div className="grid gap-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Methods title="Cobros" items={data.payments} />
            <Methods title="Envíos" items={data.deliveries} />
          </div>

          <Card title="Aviso por email de cada venta">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-slate-600">Cada pedido de la web manda un email al de la tienda (Resend).</p>
              {data.notifications.email ? <Badge tone="green">Conectado</Badge> : <Badge tone="amber">Falta RESEND_API_KEY</Badge>}
            </div>
          </Card>

          <Card
            title="Webhooks"
            actions={!adding && <Button size="sm" variant="primary" onClick={() => setAdding(true)}>+ Nuevo webhook</Button>}
          >
            <p className="mb-4 text-sm text-slate-500">
              Avisan a otro sistema cada vez que pasa algo (una venta nueva, un cobro, una entrega). Sirve para conectar n8n, Make, Zapier, una
              planilla o un sistema propio sin tocar el código. Cada aviso va firmado con la clave del webhook: ver{" "}
              <code className="rounded bg-slate-100 px-1">docs/INTEGRACIONES.md</code>.
            </p>
            {adding && (
              <div className="mb-4">
                <NewWebhook
                  onDone={() => {
                    setAdding(false);
                    void reload();
                  }}
                />
              </div>
            )}
            {data.webhooks.length === 0 ? (
              <p className="text-sm text-slate-400">Todavía no hay webhooks.</p>
            ) : (
              <ul className="-my-4 divide-y divide-slate-100">
                {data.webhooks.map((w) => (
                  <WebhookRow key={w.id} w={w} onChange={reload} />
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </AdminLayout>
  );
}
