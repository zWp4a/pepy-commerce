import { useState } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { Badge, Button, Card, ErrorText, Field, Loading, PageHeader, fmtAgo, inputClass, useLoad } from "../components/ui";
import { createUser, fetchUsers, resetUser2fa, setUserPassword, unlockUser, updateUser, type AdminUser } from "../lib/admin-api";
import { useAdminAuth } from "../lib/admin-auth-context";
import { ADMIN_ROLES, ADMIN_ROLE_LABELS, type AdminRole } from "../../../shared/users";

function NewUser({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole>("equipo");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await createUser({ name, email, role, password });
          onDone();
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo crear");
          setBusy(false);
        }
      }}
    >
      <Field label="Nombre">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
      </Field>
      <Field label="Email">
        <input type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} required />
      </Field>
      <Field label="Rol">
        <select className={inputClass} value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
          {ADMIN_ROLES.map((r) => (
            <option key={r} value={r}>
              {ADMIN_ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Contraseña inicial" hint="Mínimo 10 caracteres. Pasásela por un canal privado y pedile que la cambie en Mi cuenta.">
        <input type="text" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={10} autoComplete="new-password" />
      </Field>
      <div className="sm:col-span-2">
        <ErrorText>{error}</ErrorText>
        <Button type="submit" variant="primary" disabled={busy} className="mt-2">
          {busy ? "Creando…" : "Crear usuario"}
        </Button>
      </div>
    </form>
  );
}

function Row({ u, me, onChange }: { u: AdminUser; me: boolean; onChange: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const locked = !!u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now();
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-slate-900">
            {u.name || u.email} {me && <span className="text-xs font-normal text-slate-400">(vos)</span>}
          </p>
          <p className="text-sm text-slate-500">{u.email}</p>
          <p className="text-xs text-slate-400">{u.lastLoginAt ? `Último ingreso ${fmtAgo(u.lastLoginAt)}` : "Nunca ingresó"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!u.active && <Badge tone="gray">Desactivado</Badge>}
          {locked && <Badge tone="red">Bloqueado por intentos</Badge>}
          {u.totpEnabled ? <Badge tone="green">Verificación en 2 pasos</Badge> : <Badge tone="amber">Sin 2 pasos</Badge>}
          <select
            className={`${inputClass} w-auto py-1.5`}
            value={u.role}
            onChange={(e) => void run(() => updateUser(u.id, { role: e.target.value as AdminRole }))}
          >
            {ADMIN_ROLES.map((r) => (
              <option key={r} value={r}>
                {ADMIN_ROLE_LABELS[r]}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            onClick={() => {
              const p = window.prompt(`Nueva contraseña para ${u.name || u.email} (mínimo 10 caracteres):`);
              if (p) void run(() => setUserPassword(u.id, p));
            }}
          >
            Cambiar contraseña
          </Button>
          {locked && (
            <Button size="sm" onClick={() => void run(() => unlockUser(u.id))}>
              Desbloquear
            </Button>
          )}
          {!me && u.totpEnabled && (
            <Button
              size="sm"
              onClick={() => {
                if (window.confirm(`¿Sacarle la verificación en 2 pasos a ${u.name || u.email}? Usalo solo si perdió el celular y los códigos. Se le cierran las sesiones.`)) {
                  void run(() => resetUser2fa(u.id));
                }
              }}
            >
              Sacar 2 pasos
            </Button>
          )}
          {!me && (
            <Button size="sm" variant={u.active ? "danger" : "secondary"} onClick={() => void run(() => updateUser(u.id, { active: !u.active }))}>
              {u.active ? "Desactivar" : "Reactivar"}
            </Button>
          )}
        </div>
      </div>
      <div className="mt-2">
        <ErrorText>{error}</ErrorText>
      </div>
    </li>
  );
}

export default function Users() {
  const { admin } = useAdminAuth();
  const { data, error, loading, reload } = useLoad(fetchUsers, []);
  const [adding, setAdding] = useState(false);
  return (
    <AdminLayout>
      <PageHeader
        title="Usuarios"
        subtitle="Cada persona con su propio acceso. Administración ve todo; Equipo, todo menos usuarios, integraciones, actividad e importar/exportar."
        actions={!adding && <Button variant="primary" onClick={() => setAdding(true)}>+ Nuevo usuario</Button>}
      />
      {adding && (
        <Card title="Nuevo usuario" className="mb-6">
          <NewUser
            onDone={() => {
              setAdding(false);
              void reload();
            }}
          />
        </Card>
      )}
      <ErrorText>{error}</ErrorText>
      <Card>
        {loading && !data ? (
          <Loading />
        ) : (
          <ul className="-my-4 divide-y divide-slate-100">
            {data?.map((u) => <Row key={u.id} u={u} me={u.id === admin?.id} onChange={reload} />)}
          </ul>
        )}
      </Card>
    </AdminLayout>
  );
}
