import { useEffect, useState } from "react";
import { Centered, CloseButton } from "./Overlay";
import { CATEGORY_LABELS, type Product } from "../../lib/types";
import { formatPrice } from "../../lib/format";
import { useCart } from "../../lib/cart-context";

export function ProductSheet({
  product,
  onClose,
  onAdded,
  onOpenSizes,
}: {
  product: Product | null;
  onClose: () => void;
  onAdded: (message: string) => void;
  onOpenSizes: () => void;
}) {
  const { addItem } = useCart();
  const [size, setSize] = useState("");

  // Al abrir otra pieza se vuelve al primer talle; si no, queda elegido uno
  // que esa pieza no tiene.
  useEffect(() => {
    setSize(product?.sizes[0] ?? "");
  }, [product]);

  const image = product?.images[0];

  const handleAdd = () => {
    if (!product || !size) return;
    addItem(product, size, 1);
    onAdded(`${product.name} · talle ${size}`);
    onClose();
  };

  return (
    <Centered open={product !== null} onClose={onClose} label="Producto" variant="sheet">
      {product && (
        <>
          <div className="sheet__media">
            {image && <img src={image.url} alt={image.alt ?? product.name} />}
          </div>

          <div className="sheet__body">
            <div className="sheet__top">
              <div>
                <p className="label">{CATEGORY_LABELS[product.category]}</p>
                <h2 className="display sheet__name" style={{ marginTop: "12px" }}>
                  {product.name}
                </h2>
              </div>
              <CloseButton onClick={onClose} />
            </div>

            <p className="sheet__price num">{formatPrice(product.priceCents)}</p>
            {product.description && (
              <p className="prose" style={{ maxWidth: "42ch" }}>
                {product.description}
              </p>
            )}

            <hr className="rule" />

            <div>
              <p className="label" style={{ marginBottom: "11px" }}>
                Talle
              </p>
              <div className="sizes" role="group" aria-label="Elegir talle">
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
            </div>

            <button type="button" className="btn btn--solid btn--block" onClick={handleAdd} disabled={!size}>
              Agregar al pedido
            </button>

            <button type="button" className="ulink" style={{ alignSelf: "center" }} onClick={onOpenSizes}>
              Encontrar mi talle
            </button>
          </div>
        </>
      )}
    </Centered>
  );
}
