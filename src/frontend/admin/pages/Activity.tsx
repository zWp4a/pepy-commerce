import { useState } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { Badge, Button, Card, Empty, ErrorText, Loading, PageHeader, fmtDateTime, inputClass, useLoad } from "../components/ui";
import { fetchAudit, type AuditEntry } from "../lib/admin-api";

type Tone = Parameters<typeof Badge>[0]["tone"];

const ACTIONS: Record<string, { label: string; tone: Tone }> = {
  login_ok: { label: "Entró", tone: "green" },
  login_fallido: { label: "Intento fallido", tone: "amber" },
  login_bloqueado: { label: "Cuenta bloqueada", tone: "red" },
  logout: { label: "Salió", tone: "gray" },
  password_cambiada: { label: "Contraseña cambiada", tone: "blue" },
  "2fa_activado": { label: "Activó 2 pasos", tone: "green" },
  "2fa_desactivado": { label: "Desactivó 2 pasos", tone: "red" },
  "2fa_reseteado": { label: "Le sacaron 2 pasos", tone: "red" },
  codigos_recuperacion_regenerados: { label: "Códigos nuevos", tone: "blue" },
  codigo_recuperacion_usado: { label: "Usó un código de recuperación", tone: "amber" },
  sesiones_cerradas: { label: "Cerró otras sesiones", tone: "gray" },
  usuario_creado: { label: "Usuario creado", tone: "violet" },
  usuario_modificado: { label: "Usuario modificado", tone: "violet" },
  webhook_creado: { label: "Webhook creado", tone: "violet" },
  webhook_modificado: { label: "Webhook modificado", tone: "violet" },
  webhook_borrado: { label: "Webhook borrado", tone: "red" },
  importacion: { label: "Importó", tone: "blue" },
  exportacion: { label: "Exportó", tone: "blue" },
};

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "Todo" },
  { value: "login", label: "Ingresos" },
  { value: "login_fallido", label: "Intentos fallidos" },
  { value: "importacion", label: "Importaciones" },
  { value: "exportacion", label: "Exportaciones" },
  { value: "usuario_modificado", label: "Cambios de usuarios" },
];

export default function Activity() {
  const [action, setAction] = useState("");
  const [extra, setExtra] = useState<AuditEntry[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const { data, error, loading } = useLoad(async () => {
    const r = await fetchAudit({ action });
    setExtra([]);
    setNext(r.next);
    return r.entries;
  }, [action]);
  const entries = [...(data ?? []), ...extra];

  return (
    <AdminLayout>
      <PageHeader
        title="Actividad"
        subtitle="Quién entró, desde dónde y qué cambió en lo sensible: usuarios, claves, integraciones, importaciones y exportaciones."
        actions={
          <select className={`${inputClass} w-auto`} value={action} onChange={(e) => setAction(e.target.value)}>
            {FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        }
      />
      <ErrorText>{error}</ErrorText>
      <Card padded={false}>
        {loading && !data ? (
          <Loading />
        ) : entries.length === 0 ? (
          <Empty>Nada todavía.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Cuándo</th>
                  <th className="px-3 py-2.5 font-medium">Quién</th>
                  <th className="px-3 py-2.5 font-medium">Qué</th>
                  <th className="px-3 py-2.5 font-medium">Detalle</th>
                  <th className="px-5 py-2.5 font-medium">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((e) => {
                  const a = ACTIONS[e.action] ?? { label: e.action, tone: "gray" as Tone };
                  return (
                    <tr key={e.id}>
                      <td className="px-5 py-2.5 whitespace-nowrap text-slate-500 tabular-nums">{fmtDateTime(e.createdAt)}</td>
                      <td className="px-3 py-2.5 text-slate-800">{e.actorEmail ?? "—"}</td>
                      <td className="px-3 py-2.5"><Badge tone={a.tone}>{a.label}{(e.action === "importacion" || e.action === "exportacion") && e.entity ? ` ${e.entity}` : ""}</Badge></td>
                      <td className="max-w-md px-3 py-2.5 text-slate-600">{e.detail ?? ""}</td>
                      <td className="px-5 py-2.5 font-mono text-xs text-slate-400">{e.ip ?? ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {next && (
        <div className="mt-4 text-center">
          <Button
            onClick={async () => {
              const r = await fetchAudit({ action, before: next });
              setExtra((x) => [...x, ...r.entries]);
              setNext(r.next);
            }}
          >
            Ver más
          </Button>
        </div>
      )}
    </AdminLayout>
  );
}
