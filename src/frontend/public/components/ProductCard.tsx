import { useState } from "react";
import { CATEGORY_LABELS, type Product } from "../../lib/types";
import { formatPrice } from "../../lib/format";
import { useCart } from "../../lib/cart-context";

export function ProductCard({
  product,
  flag,
  onAdded,
}: {
  product: Product;
  flag?: string;
  onAdded?: (message: string) => void;
}) {
  const { addItem } = useCart();
  const [size, setSize] = useState(product.sizes[0] ?? "");
  const primary = product.images[0];

  const handleAdd = () => {
    if (!size) return;
    addItem(product, size, 1);
    onAdded?.(`${product.name} · talle ${size}`);
  };

  return (
    <article className="card">
      <div className="card__plate">
        {flag && <span className="card__flag">{flag}</span>}
        {primary ? (
          <img src={primary.url} alt={primary.alt ?? product.name} loading="lazy" draggable={false} />
        ) : (
          <div style={{ width: "100%", height: "100%", background: "var(--linen)" }} />
        )}
      </div>

      <div className="card__body">
        <h3 className="card__name">{product.name}</h3>
        <p className="card__desc">{CATEGORY_LABELS[product.category]}</p>
        <p className="card__price">{formatPrice(product.priceCents)}</p>

        <div className="card__buy">
          <div className="sizes" role="group" aria-label={`Talle de ${product.name}`}>
            {product.sizes.map((s) => (
              <button
                key={s}
                type="button"
                className={s === size ? "is-on" : undefined}
                aria-pressed={s === size}
                onClick={() => setSize(s)}
              >
                {s}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--ghost card__add" onClick={handleAdd} disabled={!size}>
            Agregar al pedido
          </button>
        </div>
      </div>
    </article>
  );
}
