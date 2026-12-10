import { useState } from "react";
import { renderSVG } from "uqr";
import { AdminLayout } from "../components/AdminLayout";
import { Badge, Button, Card, ErrorText, Field, Loading, PageHeader, fmtAgo, fmtDateTime, inputClass, useLoad } from "../components/ui";
import {
  changeMyPassword,
  disable2fa,
  enable2fa,
  fetchMyAccount,
  regenerateRecoveryCodes,
  revokeOtherSessions,
  setup2fa,
} from "../lib/admin-api";
import { ADMIN_ROLE_LABELS } from "../../../shared/users";
import { downloadBlob } from "../lib/spreadsheet";

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "No se pudo");

/** Pide la contraseña en un campo (no en un prompt, que la muestra en claro). */
function PasswordGate({ label, action, danger, onConfirm, onCancel }: { label: string; action: string; danger?: boolean; onConfirm: (p: string) => Promise<void>; onCancel: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-4 flex flex-wrap items-end gap-2 rounded-lg bg-slate-50 p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await onConfirm(password);
        } catch (err) {
          setError(errMsg(err));
          setBusy(false);
        }
      }}
    >
      <Field label={label} className="min-w-56 flex-1">
        <input type="password" autoComplete="current-password" autoFocus required className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Button type="submit" variant={danger ? "danger" : "primary"} disabled={busy}>
        {busy ? "…" : action}
      </Button>
      <Button variant="ghost" onClick={onCancel}>
        Cancelar
      </Button>
      {error && <div className="w-full"><ErrorText>{error}</ErrorText></div>}
    </form>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Pepy · códigos de recuperación\nCada uno sirve una sola vez.\n\n${codes.join("\n")}\n`;
  return (
    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-medium text-amber-900">Guardá estos códigos ahora. No se vuelven a mostrar.</p>
      <p className="mt-1 text-xs text-amber-800">
        Sirven para entrar si perdés el celular. Cada uno funciona una sola vez. Guardalos en tu gestor de contraseñas o impresos, no en una foto del celular.
      </p>
      <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-sm text-slate-800 sm:grid-cols-5">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => downloadBlob(new Blob([text], { type: "text/plain" }), "pepy-codigos-de-recuperacion.txt")}>Descargar .txt</Button>
        <Button size="sm" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}>{copied ? "Copiados" : "Copiar"}</Button>
        <Button size="sm" variant="primary" onClick={onDone}>Ya los guardé</Button>
      </div>
    </div>
  );
}

function TwoFactor({ enabled, codesLeft, onChange }: { enabled: boolean; codesLeft: number; onChange: () => Promise<void> }) {
  const [mode, setMode] = useState<"idle" | "password" | "scan" | "codes" | "disable" | "regen">("idle");
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const qr = setup ? `data:image/svg+xml;utf8,${encodeURIComponent(renderSVG(setup.uri, { border: 1 }))}` : "";

  return (
    <Card title="Verificación en 2 pasos" actions={enabled ? <Badge tone="green">Activa</Badge> : <Badge tone="amber">Apagada</Badge>}>
      {!enabled && mode === "idle" && (
        <>
          <p className="text-sm text-slate-600">
            Además de la contraseña, al entrar se pide un código que cambia cada 30 segundos y sale de una app del celular (Google Authenticator, 1Password, Authy, Microsoft Authenticator). Si alguien consigue tu contraseña, igual no puede entrar.
          </p>
          <Button variant="primary" className="mt-4" onClick={() => setMode("password")}>Activar</Button>
        </>
      )}
      {mode === "password" && (
        <PasswordGate
          label="Tu contraseña, para confirmar"
          action="Seguir"
          onCancel={() => setMode("idle")}
          onConfirm={async (p) => {
            setSetup(await setup2fa(p));
            setMode("scan");
          }}
        />
      )}
      {mode === "scan" && setup && (
        <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
          <img src={qr} alt="Código QR para la app de autenticación" className="h-44 w-44 rounded-lg border border-slate-200 bg-white p-1" />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError(null);
              try {
                const r = await enable2fa(code);
                setCodes(r.recoveryCodes);
                setMode("codes");
              } catch (err) {
                setError(errMsg(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
              <li>En la app, tocá “agregar” y escaneá el QR.</li>
              <li>Si no podés escanear, cargá esta clave a mano: <code className="rounded bg-slate-100 px-1 text-xs break-all">{setup.secret.match(/.{1,4}/g)?.join(" ")}</code></li>
              <li>Escribí el código de 6 dígitos que te muestra.</li>
            </ol>
            <div className="mt-3 flex items-end gap-2">
              <Field label="Código" className="w-40">
                <input className={`${inputClass} text-center tracking-[0.25em] tabular-nums`} inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
              </Field>
              <Button type="submit" variant="primary" disabled={busy}>{busy ? "…" : "Activar"}</Button>
              <Button variant="ghost" onClick={() => setMode("idle")}>Cancelar</Button>
            </div>
            <div className="mt-2"><ErrorText>{error}</ErrorText></div>
          </form>
        </div>
      )}
      {mode === "codes" && (
        <RecoveryCodes
          codes={codes}
          onDone={() => {
            setMode("idle");
            setCodes([]);
            void onChange();
          }}
        />
      )}
      {enabled && mode !== "codes" && (
        <>
          <p className="text-sm text-slate-600">
            Al entrar se pide el código de tu app. Te quedan <strong>{codesLeft}</strong> códigos de recuperación sin usar.
            {codesLeft <= 3 && <span className="text-rose-700"> Generá nuevos.</span>}
          </p>
          {mode === "idle" && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => setMode("regen")}>Generar códigos de recuperación nuevos</Button>
              <Button variant="danger" onClick={() => setMode("disable")}>Desactivar</Button>
            </div>
          )}
          {mode === "regen" && (
            <PasswordGate
              label="Tu contraseña"
              action="Generar"
              onCancel={() => setMode("idle")}
              onConfirm={async (p) => {
                setCodes((await regenerateRecoveryCodes(p)).recoveryCodes);
                setMode("codes");
              }}
            />
          )}
          {mode === "disable" && (
            <PasswordGate
              label="Tu contraseña, para desactivarla"
              action="Desactivar"
              danger
              onCancel={() => setMode("idle")}
              onConfirm={async (p) => {
                await disable2fa(p);
                setMode("idle");
                await onChange();
              }}
            />
          )}
        </>
      )}
    </Card>
  );
}

function PasswordChange() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Card title="Contraseña">
      <form
        className="grid gap-3 sm:grid-cols-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          setOk(false);
          if (next !== repeat) return setError("Las contraseñas nuevas no coinciden");
          setBusy(true);
          try {
            await changeMyPassword(current, next);
            setOk(true);
            setCurrent("");
            setNext("");
            setRepeat("");
          } catch (err) {
            setError(errMsg(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Actual">
          <input type="password" autoComplete="current-password" required className={inputClass} value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label="Nueva" hint="Mínimo 10 caracteres. Mejor una frase.">
          <input type="password" autoComplete="new-password" required minLength={10} className={inputClass} value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        <Field label="Repetir la nueva">
          <input type="password" autoComplete="new-password" required minLength={10} className={inputClass} value={repeat} onChange={(e) => setRepeat(e.target.value)} />
        </Field>
        <div className="sm:col-span-3">
          <ErrorText>{error}</ErrorText>
          {ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Listo. Se cerraron tus otras sesiones.</p>}
          <Button type="submit" variant="primary" disabled={busy} className="mt-2">{busy ? "Guardando…" : "Cambiar contraseña"}</Button>
        </div>
      </form>
    </Card>
  );
}

function device(ua: string | null): string {
  if (!ua) return "Dispositivo desconocido";
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Otro";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  return `${browser} en ${os}`;
}

export default function Account() {
  const { data, error, loading, reload } = useLoad(fetchMyAccount, []);
  const [sessionMsg, setSessionMsg] = useState<string | null>(null);
  return (
    <AdminLayout>
      <PageHeader title="Mi cuenta" subtitle="Tu contraseña, la verificación en 2 pasos y dónde tenés la sesión abierta." />
      <ErrorText>{error}</ErrorText>
      {loading && !data ? (
        <Loading />
      ) : data ? (
        <div className="grid gap-6">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-medium text-slate-900">{data.name || data.email}</p>
                <p className="text-slate-500">{data.email} · {ADMIN_ROLE_LABELS[data.role]}</p>
              </div>
              <p className="text-xs text-slate-400">
                {data.passwordChangedAt ? `Contraseña cambiada ${fmtAgo(data.passwordChangedAt)}` : "Nunca cambiaste la contraseña inicial"}
              </p>
            </div>
          </Card>
          <TwoFactor enabled={data.totpEnabled} codesLeft={data.recoveryCodesLeft} onChange={reload} />
          <PasswordChange />
          <Card
            title="Sesiones abiertas"
            actions={
              data.sessions.length > 1 && (
                <Button
                  size="sm"
                  onClick={async () => {
                    await revokeOtherSessions();
                    setSessionMsg("Se cerraron las demás sesiones.");
                    await reload();
                  }}
                >
                  Cerrar las demás
                </Button>
              )
            }
          >
            <p className="mb-3 text-xs text-slate-500">Una sesión se cierra sola tras 12 horas sin uso, y a los 7 días siempre.</p>
            <ul className="divide-y divide-slate-100 text-sm">
              {data.sessions.map((s, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-slate-800">
                    {device(s.userAgent)} {s.current && <Badge tone="blue">Esta</Badge>}
                  </span>
                  <span className="text-xs text-slate-500">
                    {s.ip ? `IP ${s.ip} · ` : ""}usada {fmtAgo(s.lastSeenAt ?? s.createdAt)} · abierta {fmtDateTime(s.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
            {sessionMsg && <p className="mt-2 text-sm text-emerald-700">{sessionMsg}</p>}
          </Card>
        </div>
      ) : null}
    </AdminLayout>
  );
}
