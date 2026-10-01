import { useEffect, useRef, useState, type ReactNode } from "react";
import { lockSmoothScroll } from "../../lib/SmoothScrollProvider";

/**
 * Montaje y desmontaje con transición.
 *
 * La capa tiene que seguir en el DOM mientras se despide, así que `mounted`
 * se apaga recién cuando termina la transición; `shown` enciende la clase de
 * entrada en el frame siguiente al montaje, porque aplicada en el mismo frame
 * el navegador no interpola y la capa aparece de golpe.
 */
function useEnterExit(open: boolean, exitMs: number) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const frame = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(frame);
    }
    setShown(false);
    const timer = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(timer);
  }, [open, exitMs]);

  return { mounted, shown };
}

/**
 * Bloqueo del scroll de fondo, contado.
 *
 * Se cuentan las capas abiertas en vez de que cada una guarde y restaure el
 * valor anterior: desde el menú se abre la guía de talles, y al irse el menú
 * (560 ms después) su restauración desbloqueaba la página con la guía todavía
 * abierta, y la de la guía la volvía a bloquear para siempre.
 */
let locks = 0;
let savedOverflow = "";

function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;

    if (locks === 0) {
      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      lockSmoothScroll(true);
    }
    locks += 1;

    return () => {
      locks -= 1;
      if (locks === 0) {
        document.body.style.overflow = savedOverflow;
        lockSmoothScroll(false);
      }
    };
  }, [active]);
}

/** Cierra con Escape y devuelve el foco a quien abrió. */
function useDismiss(open: boolean, onClose: () => void) {
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      opener.current = document.activeElement as HTMLElement | null;
      return;
    }
    opener.current?.focus?.();
    opener.current = null;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
}

export function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
    </svg>
  );
}

export function CloseButton({
  onClick,
  label = "Cerrar",
  className,
}: {
  onClick: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <button type="button" className={className ? `ico ${className}` : "ico"} onClick={onClick} aria-label={label}>
      <CloseIcon />
    </button>
  );
}

/** Panel lateral derecho: pedido y ayuda. */
export function SidePanel({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const { mounted, shown } = useEnterExit(open, 560);
  useScrollLock(open);
  useDismiss(open, onClose);
  if (!mounted) return null;

  return (
    <>
      <div className={`scrim${shown ? " is-on" : ""}`} onClick={onClose} />
      <aside className={`panel${shown ? " is-open" : ""}`} role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </aside>
    </>
  );
}

/** Caja centrada: guía de talles y ficha de producto. */
export function Centered({
  open,
  onClose,
  label,
  variant,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  variant: "modal" | "sheet";
  children: ReactNode;
}) {
  const { mounted, shown } = useEnterExit(open, 460);
  useScrollLock(open);
  useDismiss(open, onClose);
  if (!mounted) return null;

  return (
    <>
      <div className={`scrim${shown ? " is-on" : ""}`} onClick={onClose} />
      <div className={`${variant}${shown ? " is-on" : ""}`} role="dialog" aria-modal="true" aria-label={label}>
        <div className={`${variant}__box`}>{children}</div>
      </div>
    </>
  );
}

/** Menú a pantalla completa. No lleva scrim: tapa todo. */
export function FullScreen({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const { mounted, shown } = useEnterExit(open, 560);
  useScrollLock(open);
  useDismiss(open, onClose);
  if (!mounted) return null;

  return (
    <div className={`menu${shown ? " is-on" : ""}`} role="dialog" aria-modal="true" aria-label={label}>
      {children}
    </div>
  );
}
