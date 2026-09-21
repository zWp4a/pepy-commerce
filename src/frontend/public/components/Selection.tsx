import { useCallback, useEffect, useRef, useState } from "react";
import type { Product } from "../../lib/types";
import { ProductCard } from "./ProductCard";
import { Reveal } from "./Reveal";

// Etiquetas decorativas: el backend no guarda "nuevo" ni "más vendido", así
// que se asignan por posición en la lista, no por ventas ni por stock.
const FLAGS = ["Más vendido", "Nuevo"] as const;

/** Ancho de cada ficha en %. Tiene que coincidir con `.carousel__cell` del CSS
 *  o el desplazamiento no cae justo sobre la siguiente. */
function cellPercent(width: number): number {
  if (width >= 980) return 100 / 3;
  if (width >= 620) return 50;
  return 78;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function Arrow({ dir }: { dir: "prev" | "next" }) {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true">
      <path
        d={dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Selection({
  products,
  onAdded,
  onOpenSizes,
}: {
  products: Product[];
  onAdded: (message: string) => void;
  onOpenSizes: () => void;
}) {
  const [cell, setCell] = useState(() => cellPercent(typeof window === "undefined" ? 1280 : window.innerWidth));
  const [page, setPage] = useState(0);
  const [dragging, setDragging] = useState(false);

  const total = products.length;
  const maxShift = Math.max(0, total * cell - 100);
  const pages = Math.ceil(maxShift / cell) + 1;
  const shift = Math.min(page * cell, maxShift);
  const perView = Math.max(1, Math.round(100 / cell));

  const goto = useCallback(
    (index: number) => setPage(Math.max(0, Math.min(index, pages - 1))),
    [pages],
  );

  useEffect(() => {
    const onResize = () => {
      const next = cellPercent(window.innerWidth);
      setCell((current) => (current === next ? current : next));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Un cambio de breakpoint cambia cuántas fichas entran, así que el índice
  // deja de significar lo mismo: se vuelve al principio.
  useEffect(() => {
    setPage(0);
  }, [cell]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector(".panel, .modal")) return;
      if (e.key === "ArrowRight") goto(page + 1);
      if (e.key === "ArrowLeft") goto(page - 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [goto, page]);

  // Arrastre. `axis` se fija en el primer movimiento para no robarle el
  // scroll vertical al dedo, y `dragged` evita que soltar cuente como clic.
  const start = useRef({ x: 0, y: 0 });
  const axis = useRef<"x" | "y" | null>(null);
  const down = useRef(false);
  const dragged = useRef(false);

  const onPointerDown = (e: React.PointerEvent) => {
    down.current = true;
    dragged.current = false;
    axis.current = null;
    start.current = { x: e.clientX, y: e.clientY };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!down.current) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    if (!axis.current && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      axis.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    }
    if (axis.current === "x" && Math.abs(dx) > 8) dragged.current = true;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!down.current) return;
    down.current = false;
    setDragging(false);
    if (axis.current === "x") {
      const dx = e.clientX - start.current.x;
      if (Math.abs(dx) > 45) goto(page + (dx < 0 ? 1 : -1));
    }
    window.setTimeout(() => {
      dragged.current = false;
    }, 60);
  };

  const onClickCapture = (e: React.MouseEvent) => {
    if (!dragged.current) return;
    e.preventDefault();
    e.stopPropagation();
  };

  if (total === 0) return null;

  const first = Math.min(page + 1, total);
  const last = Math.min(page + perView, total);
  const counter = `${perView > 1 ? `${pad(first)}–${pad(last)}` : pad(first)} / ${pad(total)}`;

  return (
    <section className="selection" id="seleccion">
      <div className="pepy-wrap">
        <Reveal>
          <div className="selection__head">
            <h2 className="section-title">Descubrir la selección</h2>
            <p className="kicker">
              {total === 1 ? "Una pieza" : `${total} piezas`} · Otoño 2026
            </p>
          </div>
        </Reveal>

        <div className="carousel">
          <button
            type="button"
            className="arrow arrow--prev"
            onClick={() => goto(page - 1)}
            aria-disabled={page === 0}
            aria-label="Productos anteriores"
          >
            <Arrow dir="prev" />
          </button>

          <div
            className={`carousel__view${dragging ? " is-drag" : ""}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClickCapture={onClickCapture}
            onDragStart={(e) => e.preventDefault()}
          >
            <div className="carousel__track" style={{ transform: `translate3d(-${shift}%, 0, 0)` }}>
              {products.map((product, i) => (
                <div className="carousel__cell" key={product.id}>
                  <ProductCard product={product} flag={FLAGS[i]} onAdded={onAdded} />
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="arrow arrow--next"
            onClick={() => goto(page + 1)}
            aria-disabled={page >= pages - 1}
            aria-label="Productos siguientes"
          >
            <Arrow dir="next" />
          </button>
        </div>

        <div className="carousel__foot">
          <div className="dots" role="tablist" aria-label="Grupos de productos">
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === page}
                aria-label={`Ver desde el producto ${i + 1}`}
                className={i === page ? "is-on" : undefined}
                onClick={() => goto(i)}
              >
                <i />
              </button>
            ))}
          </div>
          <span className="counter">{counter}</span>
        </div>

        <p style={{ textAlign: "center", margin: "clamp(26px, 3.5vw, 40px) 0 0" }}>
          <button type="button" className="ulink" onClick={onOpenSizes}>
            ¿No sabés tu talle?
          </button>
        </p>
      </div>
    </section>
  );
}
