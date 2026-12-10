import type { AdminRole } from "../../../shared/users";

export type AdminSession = { id: string; email: string; name: string | null; role: AdminRole } | null;

export async function fetchMe(): Promise<AdminSession> {
  const res = await fetch("/api/auth/me");
  const data = (await res.json()) as { admin: AdminSession };
  return data.admin;
}

export async function login(email: string, password: string): Promise<void> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "No se pudo iniciar sesión");
  }
}

export async function logout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST" });
}
