import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAdminAuth } from "../lib/admin-auth-context";
import { cx } from "./ui";

/**
 * El esqueleto del backoffice, al estilo de las "apps" de Odoo: una barra
 * lateral con cada área (en celular, una fila arriba que se desliza).
 */

const ICONS: Record<string, string> = {
  inicio: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  ventas: "M4 5h16v4H4zM4 9v10h16V9M9 13h6",
  entregas: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z",
  clientas: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  catalogo: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  usuarios: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a3 3 0 100-6M21 20c0-2-1-4-4-5",
  integraciones: "M8 7V3M16 7V3M6 7h12v4a6 6 0 01-12 0zM12 17v4",
  datos: "M12 3v11M8 10l4 4 4-4M4 15v4h16v-4",
  actividad: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM12 8v4l2 2",
  cuenta: "M7 11V8a5 5 0 0110 0v3M5 11h14v10H5zM12 15v2",
};

function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

type NavItem = { to: string; label: string; icon: string; adminOnly?: boolean };

const MAIN: NavItem[] = [
  { to: "/admin", label: "Inicio", icon: "inicio" },
  { to: "/admin/orders", label: "Ventas", icon: "ventas" },
  { to: "/admin/deliveries", label: "Entregas", icon: "entregas" },
  { to: "/admin/customers", label: "Clientas", icon: "clientas" },
  { to: "/admin/products", label: "Productos", icon: "catalogo" },
];

const SETTINGS: NavItem[] = [
  { to: "/admin/users", label: "Usuarios", icon: "usuarios", adminOnly: true },
  { to: "/admin/integrations", label: "Integraciones", icon: "integraciones", adminOnly: true },
  { to: "/admin/data", label: "Importar / Exportar", icon: "datos", adminOnly: true },
  { to: "/admin/activity", label: "Actividad", icon: "actividad", adminOnly: true },
  { to: "/admin/account", label: "Mi cuenta", icon: "cuenta" },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { admin, logout } = useAdminAuth();
  const { pathname } = useLocation();
  const isAdmin = admin?.role === "admin";

  const active = (to: string) => (to === "/admin" ? pathname === "/admin" : pathname.startsWith(to));
  const settings = SETTINGS.filter((i) => !i.adminOnly || isAdmin);

  const link = (item: NavItem, compact = false) => (
    <Link
      key={item.to}
      to={item.to}
      aria-current={active(item.to) ? "page" : undefined}
      className={cx(
        "flex items-center gap-3 rounded-lg text-sm transition",
        compact ? "shrink-0 px-3 py-1.5" : "px-3 py-2",
        active(item.to) ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
      )}
    >
      <Icon name={item.icon} />
      {item.label}
    </Link>
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 antialiased">
      {/* Escritorio: barra lateral */}
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r border-slate-200 bg-white px-3 py-5 lg:flex">
        <Link to="/admin" className="px-3 font-[Parisienne] text-3xl text-ink">
          Pepy
        </Link>
        <p className="px-3 text-[11px] tracking-widest text-slate-400 uppercase">Backoffice</p>
        <nav className="mt-6 grid gap-1">{MAIN.map((i) => link(i))}</nav>
        {settings.length > 0 && (
          <>
            <p className="mt-6 mb-1 px-3 text-[11px] font-medium tracking-wider text-slate-400 uppercase">Ajustes</p>
            <nav className="grid gap-1">{settings.map((i) => link(i))}</nav>
          </>
        )}
        <div className="mt-auto border-t border-slate-100 px-3 pt-4 text-sm">
          <Link to="/admin/account" className="block truncate font-medium text-slate-800 hover:text-ink">
            {admin?.name || admin?.email}
          </Link>
          <p className="truncate text-xs text-slate-400">{admin?.email}</p>
          <div className="mt-3 flex items-center gap-3 text-xs">
            <a href="/" target="_blank" rel="noreferrer" className="text-slate-500 hover:text-ink">
              Ver tienda ↗
            </a>
            <button type="button" onClick={() => void logout()} className="text-slate-500 hover:text-rose-700">
              Salir
            </button>
          </div>
        </div>
      </aside>

      {/* Celular y tablet: arriba */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white lg:hidden">
        <div className="flex items-center justify-between px-4 pt-3">
          <Link to="/admin" className="font-[Parisienne] text-2xl text-ink">
            Pepy
          </Link>
          <button type="button" onClick={() => void logout()} className="text-xs text-slate-500">
            Salir
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none]">
          {[...MAIN, ...settings].map((i) => link(i, true))}
        </nav>
      </header>

      <main className="px-4 py-6 sm:px-6 lg:ml-56 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
