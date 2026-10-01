import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORY_LABELS, type Product, type ProductCategory } from "../../lib/types";
import { ProductTile } from "./ProductTile";

type Tab = "todo" | ProductCategory;

const TABS: Tab[] = ["todo", "conjuntos", "bodies", "corpinos", "pijamas", "accesorios", "regalos"];

// Etiquetas decorativas: el backend no guarda "nuevo" ni "más vendido", así
// que se asignan por posición en la lista, no por ventas ni por stock.
const FLAGS = ["Más vendido", "Nuevo"] as const;

const EXIT_MS = 290;

export function Catalog({
  products,
  query,
  tab,
  onTabChange,
  onOpenProduct,
}: {
  products: Product[];
  query: string;
  tab: Tab;
  onTabChange: (tab: Tab) => void;
  onOpenProduct: (product: Product) => void;
}) {
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const okTab = tab === "todo" || p.category === tab;
      const haystack = `${p.name} ${p.description ?? ""} ${CATEGORY_LABELS[p.category]}`.toLowerCase();
      return okTab && (!q || haystack.includes(q));
    });
  }, [products, query, tab]);

  // La grilla se despide antes de que entre la nueva, así que lo que se
  // muestra va un paso atrás de lo que el filtro ya calculó.
  const [shown, setShown] = useState(filtered);
  const [entering, setEntering] = useState(true);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setEntering(false);
    const swap = window.setTimeout(() => {
      setShown(filtered);
      setEntering(true);
    }, EXIT_MS);
    return () => window.clearTimeout(swap);
  }, [filtered]);

  // Si el catálogo llega después del primer render (fetch), se muestra ya.
  useEffect(() => {
    if (shown.length === 0 && filtered.length > 0) {
      setShown(filtered);
      setEntering(true);
    }
  }, [filtered, shown.length]);

  /* Parallax: la foto se mueve contra el scroll, apenas unos píxeles. */
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let ticking = false;

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const plates = gridRef.current?.querySelectorAll<HTMLElement>(".tile__plate");
        const h = window.innerHeight;
        // Se mide la plancha, no la foto: la foto ya está desplazada y medirla
        // realimentaría su propio cálculo.
        plates?.forEach((plate) => {
          const r = plate.getBoundingClientRect();
          if (r.bottom < -200 || r.top > h + 200) return;
          const img = plate.querySelector("img");
          if (!img) return;
          // −1 arriba de la pantalla, +1 abajo.
          const t = (r.top + r.height / 2 - h / 2) / h;
          img.style.translate = `0 ${(t * -13).toFixed(2)}px`;
        });
        ticking = false;
      });
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [shown]);

  return (
    <div className="pepy-wrap" id="catalogo">
      <div className="filters" role="tablist" aria-label="Filtrar por línea">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={t === tab}
            className={t === tab ? "is-on" : undefined}
            onClick={() => onTabChange(t)}
          >
            {t === "todo" ? "Todo" : CATEGORY_LABELS[t]}
          </button>
        ))}
      </div>

      <div className="grid" ref={gridRef}>
        {shown.length === 0 ? (
          <p className="empty prose">No encontramos piezas con ese criterio.</p>
        ) : (
          shown.map((product, i) => (
            <ProductTile
              key={product.id}
              product={product}
              index={i}
              entering={entering}
              flag={FLAGS[i]}
              onOpen={onOpenProduct}
            />
          ))
        )}
      </div>
    </div>
  );
}
