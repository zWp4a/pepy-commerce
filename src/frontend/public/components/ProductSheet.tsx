import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Centered, CloseButton } from "./Overlay";
import { CATEGORY_LABELS, type Product } from "../../lib/types";
import { formatPrice } from "../../lib/format";
import { useCart } from "../../lib/cart-context";
import { toggleFavorite, useFavorites } from "../../lib/favorites";
import { buzz, flyToBag } from "../../lib/delight";
import { productWhatsappLink } from "../../lib/whatsapp";
import { imageSrcSet } from "../../../shared/image";
import { collectionVars, getCollection } from "../../../shared/collections";
import { HeartIcon } from "./ProductTile";

function ShareIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 15V4M8 8l4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 12v7h12v-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function productUrl(product: Product): string {
  return `${window.location.origin}/producto/${product.slug}`;
}

export function ProductSheet({
  product,
  related,
  onClose,
  onAdded,
  onSwap,
  onShared,
  onOpenSizes,
}: {
  product: Product | null;
  /** Piezas para "Combina con": de otras líneas, para armar el conjunto. */
  related: Product[];
  onClose: () => void;
  onAdded: (product: Product, size: string) => void;
  onSwap: (product: Product) => void;
  onShared: (message: string) => void;
  onOpenSizes: () => void;
}) {
  const { addItem } = useCart();
  const favorites = useFavorites();
  const [size, setSize] = useState("");
  const [slide, setSlide] = useState(0);
  const gallery = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);

  // Al abrir otra pieza: primer talle, primera foto y arriba de todo. Si no,
  // queda elegido un talle que esa pieza no tiene.
  useEffect(() => {
    const open = product?.sizes.filter((x) => !product.soldOut?.includes(x)) ?? [];
    setSize(open.length === 1 && product?.sizes.length === 1 ? (open[0] ?? "") : "");
    setSlide(0);
    gallery.current?.scrollTo({ left: 0 });
    body.current?.closest(".sheet__box")?.scrollTo({ top: 0 });
  }, [product]);

  // La ficha se desvanece al cerrar: mientras tanto sigue mostrando la
  // última pieza, no una caja vacía.
  const last = useRef<Product | null>(null);
  if (product) last.current = product;
  const p = product ?? last.current;
  const coll = getCollection(p?.collection);

  const favorite = p ? favorites.includes(p.id) : false;

  const handleAdd = () => {
    if (!p || !size) return;
    addItem(p, size, 1);
    flyToBag(gallery.current?.querySelectorAll("img")[slide]);
    buzz();
    onAdded(p, size);
    onClose();
  };

  const handleShare = async () => {
    if (!p) return;
    const url = productUrl(p);
    try {
      if (navigator.share) {
        await navigator.share({ title: `${p.name} · Pepy`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      onShared("Link copiado");
    } catch {
      // Cancelar el menú de compartir no es un error que haya que mostrar.
    }
  };

  const goTo = (i: number) => {
    const el = gallery.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  return (
    <Centered open={product !== null} onClose={onClose} label="Producto" variant="sheet">
      {p && (
        <>
          <div className="sheet__media">
            <div
              className="sheet__gallery"
              ref={gallery}
              onScroll={(e) => {
                const el = e.currentTarget;
                setSlide(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)));
              }}
            >
              {p.images.map((img, i) => (
                <img
                  key={img.url}
                  src={img.url}
                  srcSet={imageSrcSet(img.url)}
                  sizes="(min-width: 840px) 520px, 100vw"
                  alt={i === 0 ? (img.alt ?? p.name) : `${p.name}, foto ${i + 1}`}
                  draggable={false}
                />
              ))}
            </div>
            {p.images.length > 1 && (
              <div className="sheet__dots">
                {p.images.map((img, i) => (
                  <button
                    key={img.url}
                    type="button"
                    className={i === slide ? "is-on" : undefined}
                    aria-label={`Foto ${i + 1}`}
                    onClick={() => goTo(i)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="sheet__body" ref={body} style={collectionVars(coll) as CSSProperties}>
            <div className="sheet__top">
              <div>
                <p className="label">
                  {coll ? (
                    <>
                      <span className="sheet__coll">{coll.name}</span> ·{" "}
                    </>
                  ) : null}
                  {CATEGORY_LABELS[p.category]}
                  {p.isNew && " · Nuevo"}
                </p>
                <h2 className={`display sheet__name${coll ? " coll-name" : ""}`} style={{ marginTop: "12px" }}>
                  {p.name}
                </h2>
              </div>
              <div className="sheet__tools">
                <button
                  type="button"
                  className={`ico sheet__fav${favorite ? " is-on" : ""}`}
                  aria-pressed={favorite}
                  aria-label={favorite ? "Quitar de favoritos" : "Guardar en favoritos"}
                  onClick={() => toggleFavorite(p.id) && buzz()}
                >
                  <HeartIcon filled={favorite} />
                </button>
                <button type="button" className="ico" aria-label="Compartir" onClick={handleShare}>
                  <ShareIcon />
                </button>
                <CloseButton onClick={onClose} />
              </div>
            </div>

            <p className="sheet__price num">{formatPrice(p.priceCents)}</p>
            {p.description && (
              <p className="prose" style={{ maxWidth: "42ch" }}>
                {p.description}
              </p>
            )}

            <hr className="rule" />

            <div>
              <div className="sheet__sizehead">
                <p className="label">Talle</p>
                <button type="button" className="ulink" onClick={onOpenSizes}>
                  Encontrar mi talle
                </button>
              </div>
              <div className="sizes" role="group" aria-label="Elegir talle">
                {p.sizes.map((s) => {
                  const out = p.soldOut?.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      className={[s === size && "is-on", out && "is-out"].filter(Boolean).join(" ") || undefined}
                      aria-pressed={s === size}
                      disabled={out}
                      aria-label={out ? `${s}, agotado` : undefined}
                      onClick={() => setSize(s)}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
              {size && p.lowSizes?.includes(size) && <p className="sizes__low">Últimas unidades en {size}</p>}
            </div>

            <button type="button" className="btn btn--solid btn--block" onClick={handleAdd} disabled={!size}>
              {size ? "Agregar al pedido" : p.soldOut && p.soldOut.length === p.sizes.length ? "Agotado" : "Elegí un talle"}
            </button>

            <a className="ulink" style={{ alignSelf: "center" }} href={productWhatsappLink(p.name)} target="_blank" rel="noreferrer">
              Consultar por WhatsApp
            </a>

            {related.length > 0 && (
              <div className="pair">
                <p className="label">Combina con</p>
                <div className="pair__row">
                  {related.map((r) => (
                    <button key={r.id} type="button" className="pair__item" onClick={() => onSwap(r)}>
                      <span className="pair__img">
                        {r.images[0] && (
                          <img src={r.images[0].url} srcSet={imageSrcSet(r.images[0].url)} sizes="120px" alt="" loading="lazy" />
                        )}
                      </span>
                      <span className="pair__name">{r.name}</span>
                      <span className="pair__price num">{formatPrice(r.priceCents)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </Centered>
  );
}
