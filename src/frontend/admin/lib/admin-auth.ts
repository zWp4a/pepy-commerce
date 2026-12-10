import type { AdminRole } from "../../../shared/users";

export type AdminSession = { id: string; email: string; name: string | null; role: AdminRole } | null;

export async function fetchMe(): Promise<AdminSession> {
  const res = await fetch("/api/auth/me");
  const data = (await res.json()) as { admin: AdminSession };
  return data.admin;
}

/** "code" si la contraseña está bien pero falta el código del segundo factor. */
export async function login(email: string, password: string, code?: string): Promise<"ok" | "code"> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, ...(code ? { code } : {}) }),
  });
  const body = (await res.json().catch(() => null)) as { error?: string; needsCode?: boolean } | null;
  if (!res.ok) throw new Error(body?.error ?? "No se pudo iniciar sesión");
  return body?.needsCode ? "code" : "ok";
}

export async function logout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST", headers: { "X-Pepy-Admin": "1" } });
}
