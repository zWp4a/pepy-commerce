import { useEffect, type ReactNode } from "react";
import Lenis from "lenis";

/**
 * La instancia activa, a nivel de módulo.
 *
 * Las capas y los anclajes necesitan hablarle a Lenis sin recibirla por
 * contexto: pasar un contexto obligaría a envolver cada panel y cada enlace,
 * y hay una sola instancia en toda la página.
 */
let active: Lenis | null = null;

/**
 * Freno del scroll suave mientras hay una capa abierta.
 *
 * `overflow: hidden` en el body no alcanza: Lenis escucha la rueda y mueve el
 * scroll por su cuenta, así que el fondo seguiría desplazándose detrás del
 * panel.
 */
export function lockSmoothScroll(locked: boolean) {
  if (!active) return;
  if (locked) active.stop();
  else active.start();
}

/** Lleva a un elemento con el easing de Lenis; sin Lenis, con el del navegador. */
export function smoothScrollTo(target: Element) {
  if (active) active.scrollTo(target as HTMLElement, { offset: -72 });
  else target.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    active = lenis;

    let frameId: number;
    function raf(time: number) {
      lenis.raf(time);
      frameId = requestAnimationFrame(raf);
    }
    frameId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(frameId);
      lenis.destroy();
      if (active === lenis) active = null;
    };
  }, []);

  return <>{children}</>;
}
