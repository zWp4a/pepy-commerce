/**
 * Las respuestas chicas que hacen que agregar algo se sienta bien: la foto
 * vuela a la bolsa, la bolsa salta, el teléfono vibra apenas.
 *
 * Nada de esto informa algo que no haya pasado: acompañan una acción real.
 */

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Un toque corto en los teléfonos que lo permiten (Android; iOS lo ignora). */
export function buzz() {
  if (prefersReducedMotion()) return;
  navigator.vibrate?.(12);
}

function bumpBag(bag: Element) {
  if (prefersReducedMotion()) return;
  bag.animate([{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }], {
    duration: 420,
    easing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  });
}

/**
 * Copia la foto y la lleva en curva hasta la bolsa del header.
 * La bolsa se marca con `data-bag`.
 */
export function flyToBag(source: Element | null | undefined) {
  const bag = document.querySelector("[data-bag]");
  if (!bag) return;
  if (!source || prefersReducedMotion()) {
    bumpBag(bag);
    return;
  }

  const from = source.getBoundingClientRect();
  const to = bag.getBoundingClientRect();
  if (from.width === 0) {
    bumpBag(bag);
    return;
  }

  const ghost = document.createElement("img");
  ghost.src = source instanceof HTMLImageElement ? source.currentSrc || source.src : "";
  ghost.alt = "";
  ghost.className = "fly";
  // Un cuadrado del lado menor, centrado en la foto: vuela la prenda, no la plancha.
  const side = Math.min(from.width, from.height, 260);
  Object.assign(ghost.style, {
    left: `${from.left + from.width / 2 - side / 2}px`,
    top: `${from.top + from.height / 2 - side / 2}px`,
    width: `${side}px`,
    height: `${side}px`,
  });
  document.body.appendChild(ghost);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);

  const flight = ghost.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1, borderRadius: "2px" },
      // Primero sube y después cruza: la curva es lo que la hace leer como un tiro, no como un deslizamiento.
      { transform: `translate(${dx * 0.25}px, ${dy * 0.8}px) scale(0.5)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.08)`, opacity: 0.5, borderRadius: "50%" },
    ],
    { duration: 700, easing: "cubic-bezier(0.65, 0, 0.35, 1)" },
  );
  flight.onfinish = () => {
    ghost.remove();
    bumpBag(bag);
  };
  flight.oncancel = () => ghost.remove();
}
