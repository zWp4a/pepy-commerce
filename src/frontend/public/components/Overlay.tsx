import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Montaje y desmontaje con transición para paneles y modales.
 *
 * El panel tiene que seguir en el DOM mientras se desliza hacia afuera, así
 * que `mounted` se apaga recién cuando termina la transición; `shown` dispara
 * la clase de entrada en el frame siguiente al montaje, porque si se aplica
 * en el mismo frame el navegador no interpola y el panel aparece de golpe.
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
    const timer = setTimeout(() => setMounted(false), exitMs);
    return () => clearTimeout(timer);
  }, [open, exitMs]);

  return { mounted, shown };
}

/** Bloquea el scroll del fondo mientras hay algo abierto encima. */
function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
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

export function SidePanel({
  open,
  onClose,
  side,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  side: "left" | "right";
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
      <aside
        className={`panel panel--${side}${shown ? " is-open" : ""}`}
        aria-label={label}
        role="dialog"
        aria-modal="true"
      >
        {children}
      </aside>
    </>
  );
}

export function Modal({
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
  const { mounted, shown } = useEnterExit(open, 420);
  useScrollLock(open);
  useDismiss(open, onClose);

  if (!mounted) return null;

  return (
    <>
      <div className={`scrim${shown ? " is-on" : ""}`} onClick={onClose} />
      <div className={`modal${shown ? " is-on" : ""}`} role="dialog" aria-modal="true" aria-label={label}>
        <div className="modal__box">{children}</div>
      </div>
    </>
  );
}

export function CloseButton({ onClick, label = "Cerrar" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="ico" onClick={onClick} aria-label={label}>
      ✕
    </button>
  );
}
