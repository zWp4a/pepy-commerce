import { CATEGORY_LABELS, type Product } from "../../lib/types";
import { formatPrice } from "../../lib/format";

export function ProductTile({
  product,
  index,
  entering,
  flag,
  onOpen,
}: {
  product: Product;
  index: number;
  entering: boolean;
  flag?: string;
  onOpen: (product: Product) => void;
}) {
  const image = product.images[0];

  return (
    <article className={`tile${entering ? " is-in" : " is-out"}`} style={{ transitionDelay: `${index * 70}ms` }}>
      <button type="button" className="tile__plate" onClick={() => onOpen(product)} aria-label={`Ver ${product.name}`}>
        {flag && <span className="tile__flag">{flag}</span>}
        {image ? (
          <img src={image.url} alt={image.alt ?? product.name} loading="lazy" draggable={false} />
        ) : (
          <span style={{ display: "block", width: "100%", height: "100%", background: "var(--linen)" }} />
        )}
        <span className="tile__see">Ver</span>
      </button>

      <div className="tile__cap">
        <h2 className="display tile__name">{product.name}</h2>
        <p className="tile__price">{formatPrice(product.priceCents)}</p>
        <span className="sr">{CATEGORY_LABELS[product.category]}</span>
      </div>
    </article>
  );
}
