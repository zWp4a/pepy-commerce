import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CATEGORY_LABELS, type Product } from "../../lib/types";
import { formatPrice } from "../../lib/format";
import { useCart } from "../../lib/cart-context";
import { toggleFavorite, useFavorites } from "../../lib/favorites";
import { buzz, flyToBag } from "../../lib/delight";
import { imageSrcSet } from "../../../shared/image";
import { collectionVars, getCollection } from "../../../shared/collections";

const SIZES_ATTR = "(min-width: 1200px) 23vw, (min-width: 900px) 30vw, 48vw";

export function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path
        d="M12 20s-7.2-4.4-9.2-9A4.9 4.9 0 0 1 12 6.6 4.9 4.9 0 0 1 21.2 11c-2 4.6-9.2 9-9.2 9Z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Una pieza del catálogo.
 *
 * Todo lo que importa se hace sin salir de la grilla: deslizar para ver la
 * otra foto, guardar en favoritos, y agregar al pedido eligiendo el talle
 * sobre la misma foto. La ficha completa queda a un toque para quien quiere
 * más detalle.
 */
export function ProductTile({
  product,
  index,
  entering,
  onOpen,
  onAdded,
}: {
  product: Product;
  index: number;
  entering: boolean;
  onOpen: (product: Product) => void;
  onAdded: (product: Product, size: string) => void;
}) {
  const { addItem } = useCart();
  const favorite = useFavorites().includes(product.id);
  const [picking, setPicking] = useState(false);
  const [slide, setSlide] = useState(0);
  const [beat, setBeat] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);

  const images = product.images;
  const oneSize = product.sizes.length === 1;
  const allOut = product.sizes.length > 0 && product.sizes.every((s) => product.soldOut?.includes(s));

  // El selector de talle se cierra al tocar fuera de la tarjeta.
  useEffect(() => {
    if (!picking) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setPicking(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPicking(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [picking]);

  const add = (size: string) => {
    const shown = track.current?.querySelectorAll("img")[slide];
    addItem(product, size, 1);
    flyToBag(shown);
    buzz();
    setPicking(false);
    onAdded(product, size);
  };

  const onQuickAdd = () => {
    const only = product.sizes[0];
    if (oneSize && only) add(only);
    else setPicking((p) => !p);
  };

  const onHeart = () => {
    const now = toggleFavorite(product.id);
    if (now) {
      setBeat(true);
      buzz();
    }
  };

  // En escritorio, al pasar el mouse se desliza a la segunda foto.
  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  const hoverCapable = () => window.matchMedia("(hover: hover)").matches;

  const collection = getCollection(product.collection);

  return (
    <article
      ref={root}
      className={`tile${entering ? " is-in" : " is-out"}${picking ? " is-picking" : ""}`}
      style={{ transitionDelay: `${Math.min(index, 8) * 60}ms`, ...collectionVars(collection) } as CSSProperties}
      onMouseEnter={() => images.length > 1 && hoverCapable() && goTo(1)}
      onMouseLeave={() => {
        if (images.length > 1 && hoverCapable()) goTo(0);
        if (hoverCapable()) setPicking(false);
      }}
    >
      <div className="tile__plate">
        <div
          className="tile__track"
          ref={track}
          onClick={() => onOpen(product)}
          onScroll={(e) => {
            const el = e.currentTarget;
            setSlide(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)));
          }}
        >
          {images.length === 0 ? (
            <span className="tile__blank display" aria-hidden="true">
              Pepy
            </span>
          ) : (
            images.map((img, i) => (
              <img
                key={img.url}
                src={img.url}
                srcSet={imageSrcSet(img.url)}
                sizes={SIZES_ATTR}
                alt={i === 0 ? (img.alt ?? product.name) : ""}
                loading={index < 4 && i === 0 ? "eager" : "lazy"}
                fetchPriority={index < 2 && i === 0 ? "high" : undefined}
                draggable={false}
              />
            ))
          )}
        </div>

        {allOut ? (
          <span className="tile__flag tile__flag--out">Agotado</span>
        ) : (
          product.isNew && <span className="tile__flag">Nuevo</span>
        )}

        {images.length > 1 && (
          <span className="tile__dots" aria-hidden="true">
            {images.map((img, i) => (
              <i key={img.url} className={i === slide ? "is-on" : undefined} />
            ))}
          </span>
        )}

        <button
          type="button"
          className={`tile__fav${favorite ? " is-on" : ""}${beat ? " beat" : ""}`}
          aria-pressed={favorite}
          aria-label={favorite ? `Quitar ${product.name} de favoritos` : `Guardar ${product.name} en favoritos`}
          onClick={onHeart}
          onAnimationEnd={() => setBeat(false)}
        >
          <HeartIcon filled={favorite} />
        </button>

        <button
          type="button"
          className="tile__add"
          aria-expanded={oneSize ? undefined : picking}
          aria-label={allOut ? `${product.name} agotado` : oneSize ? `Agregar ${product.name} al pedido` : `Elegir talle de ${product.name}`}
          disabled={allOut}
          onClick={onQuickAdd}
        >
          <span aria-hidden="true">+</span>
        </button>

        {!oneSize && (
          <div className="tile__pick" role="group" aria-label={`Talle de ${product.name}`} inert={!picking}>
            <p className="label">Elegí tu talle</p>
            <div className="tile__sizes">
              {product.sizes.map((s) => {
                const out = product.soldOut?.includes(s);
                return (
                  <button key={s} type="button" onClick={() => add(s)} disabled={out} className={out ? "is-out" : undefined} aria-label={out ? `${s}, agotado` : undefined}>
                    {s}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="tile__cap">
        {collection && <p className="tile__coll">{collection.name}</p>}
        <h2 className={`display tile__name${collection ? " coll-name" : ""}`}>
          <button type="button" onClick={() => onOpen(product)}>
            {product.name}
          </button>
        </h2>
        <p className="tile__price">{formatPrice(product.priceCents)}</p>
        <span className="sr">{CATEGORY_LABELS[product.category]}</span>
      </div>
    </article>
  );
}
