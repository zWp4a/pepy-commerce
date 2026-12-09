import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORY_LABELS, type Product, type ProductCategory } from "../../lib/types";
import { useFavorites } from "../../lib/favorites";
import { ProductTile } from "./ProductTile";

export type Tab = "todo" | "favoritos" | ProductCategory;

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ProductCategory[];

const EXIT_MS = 290;

/**
 * La campaña, dentro de la grilla.
 *
 * No es una portada encima del catálogo: ocupa un lugar en él. En celular
 * entra después de la primera fila, así lo primero que se ve son prendas;
 * en escritorio toma dos columnas y dos filas al lado de las primeras.
 */
function Campaign({ entering }: { entering: boolean }) {
  return (
    <aside className={`tile tile--campaign${entering ? " is-in" : " is-out"}`} aria-label="Campaña">
      <img src="/img/hero-pepy.webp" alt="Campaña de Pepy" fetchPriority="high" />
      <div className="campaign__copy">
        <p className="display campaign__title">Sentite muy vos</p>
        <p className="label campaign__sub">Envíos a todo Uruguay · Pagás al recibir</p>
      </div>
    </aside>
  );
}

export function Catalog({
  products,
  query,
  tab,
  onTabChange,
  onOpenProduct,
  onAdded,
}: {
  products: Product[];
  query: string;
  tab: Tab;
  onTabChange: (tab: Tab) => void;
  onOpenProduct: (product: Product) => void;
  onAdded: (product: Product, size: string) => void;
}) {
  const favorites = useFavorites();

  // Solo las líneas que tienen algo: una pestaña que lleva a una grilla vacía
  // es un callejón sin salida.
  const counts = useMemo(() => {
    const map = new Map<ProductCategory, number>();
    for (const p of products) map.set(p.category, (map.get(p.category) ?? 0) + 1);
    return map;
  }, [products]);

  const favCount = useMemo(() => products.filter((p) => favorites.includes(p.id)).length, [products, favorites]);

  // Si se vacían los favoritos estando en esa pestaña, se vuelve a todo.
  useEffect(() => {
    if (tab === "favoritos" && favCount === 0) onTabChange("todo");
  }, [tab, favCount, onTabChange]);

  const tabs: Tab[] = [
    "todo",
    ...CATEGORIES.filter((c) => (counts.get(c) ?? 0) > 0),
    ...(favCount > 0 ? (["favoritos"] as const) : []),
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const okTab =
        tab === "todo" || (tab === "favoritos" ? favorites.includes(p.id) : p.category === tab);
      const haystack = `${p.name} ${p.description ?? ""} ${CATEGORY_LABELS[p.category]}`.toLowerCase();
      return okTab && (!q || haystack.includes(q));
    });
  }, [products, query, tab, favorites]);

  const withCampaign = tab === "todo" && query.trim() === "";

  // La grilla se despide antes de que entre la nueva, así que lo que se
  // muestra va un paso atrás de lo que el filtro ya calculó.
  const [shown, setShown] = useState(filtered);
  const [shownCampaign, setShownCampaign] = useState(withCampaign);
  const [entering, setEntering] = useState(true);
  const first = useRef(true);
  const key = `${tab}|${query.trim().toLowerCase()}`;
  const lastKey = useRef(key);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Cambiar un favorito estando en "Todo" no tiene que barajar la grilla:
    // solo se anima cuando cambia lo que se está mirando.
    if (key === lastKey.current) {
      setShown(filtered);
      return;
    }
    lastKey.current = key;
    setEntering(false);
    const swap = window.setTimeout(() => {
      setShown(filtered);
      setShownCampaign(withCampaign);
      setEntering(true);
    }, EXIT_MS);
    return () => window.clearTimeout(swap);
  }, [filtered, key, withCampaign]);

  return (
    <div className="pepy-wrap" id="catalogo">
      <div className="filters" role="tablist" aria-label="Filtrar por línea">
        {tabs.map((t) => {
          const n = t === "todo" ? products.length : t === "favoritos" ? favCount : (counts.get(t) ?? 0);
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === tab}
              className={`${t === tab ? "is-on" : ""}${t === "favoritos" ? " is-fav" : ""}`}
              onClick={() => onTabChange(t)}
            >
              {t === "todo" ? "Todo" : t === "favoritos" ? "Favoritos" : CATEGORY_LABELS[t]}
              <sup>{n}</sup>
            </button>
          );
        })}
      </div>

      <div className="grid">
        {shownCampaign && <Campaign entering={entering} />}
        {shown.length === 0 ? (
          <p className="empty prose">No encontramos piezas con ese criterio.</p>
        ) : (
          shown.map((product, i) => (
            <ProductTile
              key={product.id}
              product={product}
              index={i}
              entering={entering}
              onOpen={onOpenProduct}
              onAdded={onAdded}
            />
          ))
        )}
      </div>
    </div>
  );
}
