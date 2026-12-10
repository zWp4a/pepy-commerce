import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CATEGORY_LABELS, type Product, type ProductCategory } from "../../lib/types";
import { COLLECTIONS, collectionVars, getCollection, type Collection, type CollectionSlug } from "../../../shared/collections";
import { useFavorites } from "../../lib/favorites";
import { ProductTile } from "./ProductTile";

/**
 * Las pestañas son las colecciones. Las categorías (corpiños, bodies...)
 * siguen existiendo: se eligen desde el menú y, si hay una activa, aparece
 * como una pestaña más para poder volver.
 */
export type Tab = "todo" | "favoritos" | CollectionSlug | ProductCategory;

const COLLECTION_ORDER = new Map<string, number>(COLLECTIONS.map((c, i) => [c.slug, i]));

export function isCollectionTab(tab: Tab): tab is CollectionSlug {
  return COLLECTION_ORDER.has(tab);
}

/** Primero por colección, en el orden de `collections.ts`; lo suelto, al final. */
function byCollection(a: Product, b: Product): number {
  const ia = COLLECTION_ORDER.get(a.collection ?? "") ?? COLLECTIONS.length;
  const ib = COLLECTION_ORDER.get(b.collection ?? "") ?? COLLECTIONS.length;
  return ia - ib;
}

function tabLabel(t: Tab): string {
  if (t === "todo") return "Todo";
  if (t === "favoritos") return "Favoritos";
  return getCollection(t)?.name ?? CATEGORY_LABELS[t as ProductCategory];
}

/** La cabecera de una colección, cuando se está mirando una sola. */
function CollectionHead({ collection, count, entering }: { collection: Collection; count: number; entering: boolean }) {
  return (
    <header
      className={`coll-head${entering ? " is-in" : " is-out"}`}
      style={collectionVars(collection) as CSSProperties}
    >
      <p className="label">Colección · {count === 1 ? "1 pieza" : `${count} piezas`}</p>
      <h2 className="coll-name coll-head__name">{collection.name}</h2>
      <p className="coll-head__tagline">{collection.tagline}</p>
    </header>
  );
}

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
        <p className="script campaign__title">Sentite muy vos</p>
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
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.category, (map.get(p.category) ?? 0) + 1);
      if (p.collection) map.set(p.collection, (map.get(p.collection) ?? 0) + 1);
    }
    return map;
  }, [products]);

  const favCount = useMemo(() => products.filter((p) => favorites.includes(p.id)).length, [products, favorites]);

  // Si se vacían los favoritos estando en esa pestaña, se vuelve a todo.
  useEffect(() => {
    if (tab === "favoritos" && favCount === 0) onTabChange("todo");
  }, [tab, favCount, onTabChange]);

  const tabs: Tab[] = [
    "todo",
    ...COLLECTIONS.map((c) => c.slug).filter((c) => (counts.get(c) ?? 0) > 0),
    ...(tab !== "todo" && tab !== "favoritos" && !isCollectionTab(tab) ? [tab] : []),
    ...(favCount > 0 ? (["favoritos"] as const) : []),
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const okTab =
        tab === "todo" ||
        (tab === "favoritos"
          ? favorites.includes(p.id)
          : isCollectionTab(tab)
            ? p.collection === tab
            : p.category === tab);
      const coll = getCollection(p.collection)?.name ?? "";
      const haystack = `${p.name} ${p.description ?? ""} ${CATEGORY_LABELS[p.category]} ${coll}`.toLowerCase();
      return okTab && (!q || haystack.includes(q));
    }).sort(byCollection);
  }, [products, query, tab, favorites]);

  const headCollection = isCollectionTab(tab) && query.trim() === "" ? getCollection(tab) : undefined;

  const withCampaign = tab === "todo" && query.trim() === "";

  // La grilla se despide antes de que entre la nueva, así que lo que se
  // muestra va un paso atrás de lo que el filtro ya calculó.
  const [shown, setShown] = useState(filtered);
  const [shownCampaign, setShownCampaign] = useState(withCampaign);
  const [shownHead, setShownHead] = useState(headCollection);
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
      setShownHead(headCollection);
      setEntering(true);
    }, EXIT_MS);
    return () => window.clearTimeout(swap);
  }, [filtered, key, withCampaign, headCollection]);

  return (
    <div className="pepy-wrap" id="catalogo">
      <div className="filters" role="tablist" aria-label="Filtrar por colección">
        {tabs.map((t) => {
          const n = t === "todo" ? products.length : t === "favoritos" ? favCount : (counts.get(t) ?? 0);
          const coll = isCollectionTab(t) ? getCollection(t) : undefined;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === tab}
              className={`${t === tab ? "is-on" : ""}${t === "favoritos" ? " is-fav" : ""}${coll ? " is-coll" : ""}`}
              style={collectionVars(coll) as CSSProperties}
              onClick={() => onTabChange(t)}
            >
              <span className={coll ? "coll-name" : undefined}>{tabLabel(t)}</span>
              <sup>{n}</sup>
            </button>
          );
        })}
      </div>

      {shownHead && <CollectionHead collection={shownHead} count={shown.length} entering={entering} />}

      <div className="store-grid">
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
