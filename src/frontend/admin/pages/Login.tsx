import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAdminAuth } from "../lib/admin-auth-context";

const inputCls = "mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-[15px] text-ink outline-none focus:border-ink/40 focus:ring-2 focus:ring-ink/10";

export default function Login() {
  const { admin, loading, login } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"password" | "code">("password");
  const [useRecovery, setUseRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!loading && admin) return <Navigate to="/admin" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await login(email, password, step === "code" ? code : undefined);
      if (result === "code") setStep("code");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión");
      if (step === "code") setCode("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="w-full max-w-sm">
        <p className="font-[Parisienne] text-5xl text-ink">Pepy</p>
        <h1 className="mt-2 font-serif text-2xl text-ink italic">Backoffice</h1>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4" autoComplete="on">
          {step === "password" ? (
            <>
              <div>
                <label className="text-sm text-ink/70" htmlFor="email">Email</label>
                <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="text-sm text-ink/70" htmlFor="password">Contraseña</label>
                <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
              </div>
            </>
          ) : (
            <div>
              <label className="text-sm text-ink/70" htmlFor="code">
                {useRecovery ? "Código de recuperación" : "Código de tu app de autenticación"}
              </label>
              <input
                id="code"
                autoFocus
                required
                inputMode={useRecovery ? "text" : "numeric"}
                autoComplete="one-time-code"
                pattern={useRecovery ? undefined : "[0-9 ]{6,7}"}
                maxLength={useRecovery ? 20 : 7}
                placeholder={useRecovery ? "abcde-fghjk" : "123 456"}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className={`${inputCls} text-center tracking-[0.3em] tabular-nums`}
              />
              <p className="mt-2 text-xs text-ink/55">
                {useRecovery
                  ? "Cada código de recuperación sirve una sola vez."
                  : "Abrí Google Authenticator, 1Password o la app que uses y copiá el código de Pepy."}
              </p>
              <button
                type="button"
                onClick={() => {
                  setUseRecovery(!useRecovery);
                  setCode("");
                }}
                className="mt-1 text-xs text-ink underline underline-offset-2"
              >
                {useRecovery ? "Usar el código de la app" : "Perdí el celular: usar un código de recuperación"}
              </button>
            </div>
          )}

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {busy ? "Verificando…" : step === "code" ? "Verificar" : "Ingresar"}
          </button>
          {step === "code" && (
            <button type="button" onClick={() => { setStep("password"); setCode(""); setError(""); }} className="w-full text-center text-xs text-ink/60">
              Volver
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
