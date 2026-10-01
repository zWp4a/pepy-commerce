import { smoothScrollTo } from "./SmoothScrollProvider";

/**
 * Enlaces a #catalogo.
 *
 * El `href` queda en el markup para que el enlace funcione sin JS y se pueda
 * abrir en otra pestaña; el click lo toma Lenis para que baje con el mismo
 * easing que la rueda en vez de saltar.
 */
export function goToCatalog(event: { preventDefault: () => void }) {
  const target = document.getElementById("catalogo");
  if (!target) return;
  event.preventDefault();
  smoothScrollTo(target);
}
