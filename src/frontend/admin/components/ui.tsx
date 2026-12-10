import { useCallback, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ORDER_STATUS_LABELS, type OrderStatus } from "../../../shared/order-status";
import { ORDER_PAYMENT_LABELS, type OrderPaymentStatus } from "../../../shared/payments";
import { DELIVERY_STATUS_LABELS, type DeliveryStatus } from "../../../shared/deliveries";
import { ORDER_INVOICE_LABELS, type OrderInvoiceStatus } from "../../../shared/inventory";

/**
 * Piezas comunes del backoffice. El panel es una herramienta de trabajo:
 * blanco, denso y legible, con el azul de Pepy como acento. Nada de la
 * estética de la tienda (cursivas, tracking ancho) salvo en los títulos.
 */

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ---------------------------------------------------------------- fechas y textos

const parse = (iso: string) => new Date(iso.includes("T") ? iso : `${iso.replace(" ", "T")}Z`);

export function fmtDateTime(iso: string): string {
  return parse(iso).toLocaleString("es-UY", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function fmtDate(iso: string): string {
  return parse(iso).toLocaleDateString("es-UY", { day: "2-digit", month: "short" });
}

/** "hace 5 min", "ayer", "12 nov". */
export function fmtAgo(iso: string): string {
  const diff = (Date.now() - parse(iso).getTime()) / 1000;
  if (diff < 60) return "recién";
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  if (diff < 172800) return "ayer";
  return fmtDate(iso);
}

export const shortId = (id: string) => `#${id.slice(0, 6).toUpperCase()}`;

/** El número de factura o ticket si lo tiene; si no, el código corto. */
export const orderLabel = (o: { id: string; reference?: string | null }) => o.reference || shortId(o.id);

export function waLink(phone: string, text?: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `598${digits.slice(1)}`;
  else if (!digits.startsWith("598")) digits = `598${digits}`;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** "1890" o "1.890,50" → centavos. */
export function parseMoney(input: string): number | null {
  const clean = input.replace(/\$|\s/g, "").replace(/\./g, "").replace(",", ".");
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

// ---------------------------------------------------------------- estados

type Tone = "amber" | "blue" | "green" | "gray" | "red" | "violet";

const TONES: Record<Tone, string> = {
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  blue: "bg-sky-50 text-sky-800 ring-sky-200",
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  gray: "bg-slate-50 text-slate-600 ring-slate-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  violet: "bg-violet-50 text-violet-800 ring-violet-200",
};

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", TONES[tone])}>
      {children}
    </span>
  );
}

const ORDER_TONE: Record<OrderStatus, Tone> = { pendiente: "amber", confirmada: "blue", entregada: "green", cancelada: "gray" };
const PAY_TONE: Record<OrderPaymentStatus, Tone> = { pendiente: "red", parcial: "amber", pagado: "green" };
const DEL_TONE: Record<DeliveryStatus, Tone> = {
  a_preparar: "amber",
  preparada: "violet",
  en_camino: "blue",
  entregada: "green",
  fallida: "red",
  cancelada: "gray",
};

const INVOICE_TONE: Record<OrderInvoiceStatus, Tone> = { sin_facturar: "gray", parcial: "amber", facturada: "green" };
export const InvoiceStatusBadge = ({ status }: { status: OrderInvoiceStatus }) => (
  <Badge tone={INVOICE_TONE[status]}>{ORDER_INVOICE_LABELS[status]}</Badge>
);
export const OrderBadge = ({ status }: { status: OrderStatus }) => <Badge tone={ORDER_TONE[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
export const PaymentBadge = ({ status }: { status: OrderPaymentStatus }) => (
  <Badge tone={PAY_TONE[status]}>{ORDER_PAYMENT_LABELS[status]}</Badge>
);
export const DeliveryBadge = ({ status }: { status: DeliveryStatus }) => (
  <Badge tone={DEL_TONE[status]}>{DELIVERY_STATUS_LABELS[status]}</Badge>
);

// ---------------------------------------------------------------- bloques

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-serif text-3xl leading-tight text-ink italic">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  actions,
  children,
  className,
  padded = true,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section className={cx("rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]", className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          {title && <h2 className="text-sm font-semibold text-slate-800">{title}</h2>}
          {actions}
        </header>
      )}
      <div className={padded ? "p-5" : undefined}>{children}</div>
    </section>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" };

export function Button({ variant = "secondary", size = "md", className, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-sm",
        variant === "primary" && "bg-ink text-white shadow-sm hover:bg-[#33336b]",
        variant === "secondary" && "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
        variant === "ghost" && "text-slate-600 hover:bg-slate-100",
        variant === "danger" && "border border-rose-200 bg-white text-rose-700 hover:bg-rose-50",
        className,
      )}
    />
  );
}

export const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-ink focus:ring-2 focus:ring-ink/10 focus:outline-none";

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{children}</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-10 text-center text-sm text-slate-400">{children}</p>;
}

export function Loading() {
  return <p className="py-10 text-center text-sm text-slate-400">Cargando…</p>;
}

/** Carga algo con estado y reintento. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fn, deps);
  const reload = useCallback(() => {
    setLoading(true);
    return load()
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "No se pudo cargar"))
      .finally(() => setLoading(false));
  }, [load]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, loading, reload };
}
