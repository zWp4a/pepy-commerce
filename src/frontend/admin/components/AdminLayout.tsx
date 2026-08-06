import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAdminAuth } from "../lib/admin-auth-context";

export function AdminLayout({ children }: { children: ReactNode }) {
  const { admin, logout } = useAdminAuth();
  const location = useLocation();

  const navLink = (to: string, label: string) => {
    const isActive = to === "/admin" ? location.pathname === "/admin" : location.pathname.startsWith(to);
    return (
      <Link to={to} className={isActive ? "font-medium text-ink" : "text-ink/50 hover:text-ink"}>
        {label}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-6">
            <span className="font-serif text-xl text-ink">Panel Pepy</span>
            <nav className="hidden gap-4 text-sm sm:flex">
              {navLink("/admin", "Ventas")}
              {navLink("/admin/products", "Catálogo")}
            </nav>
          </div>
          <div className="flex items-center gap-4 text-sm text-ink/60">
            <span className="hidden sm:inline">{admin?.email}</span>
            <button type="button" onClick={() => void logout()} className="text-pepy hover:underline">
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
