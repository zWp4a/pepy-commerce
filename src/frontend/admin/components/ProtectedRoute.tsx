import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAdminAuth } from "../lib/admin-auth-context";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { admin, loading } = useAdminAuth();

  if (loading) return <div className="flex min-h-screen items-center justify-center text-ink/50">Cargando…</div>;
  if (!admin) return <Navigate to="/admin/login" replace />;

  return <>{children}</>;
}
