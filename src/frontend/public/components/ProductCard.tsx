import { useState } from "react";
import { motion } from "framer-motion";
import { CATEGORY_LABELS, type Product } from "../../lib/types";
import { formatPrice } from "../../lib/format";
import { productWhatsappLink } from "../../lib/whatsapp";
import { useCart } from "../../lib/cart-context";
import { EASE_PREMIUM } from "../../lib/motion";
import { Reveal } from "./Reveal";

export function ProductCard({ product, badge }: { product: Product; badge?: string }) {
  const primaryImage = product.images[0];
  const secondaryImage = product.images[1];
  const { addItem } = useCart();
  const [size, setSize] = useState(product.sizes[0] ?? "");
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    if (!size) return;
    addItem(product, size, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <Reveal className="group">
      <motion.div whileHover={{ y: -6 }} transition={{ duration: 0.35, ease: EASE_PREMIUM }}>
        <div className="relative aspect-square overflow-hidden rounded-3xl bg-white">
          {badge && (
            <span className="absolute top-3 left-3 z-10 rounded-full bg-ink px-3 py-1 text-[10px] font-medium tracking-wide text-white uppercase">
              {badge}
            </span>
          )}
          {primaryImage ? (
            <>
              <img
                src={primaryImage.url}
                alt={primaryImage.alt ?? product.name}
                loading="lazy"
                className={`h-full w-full object-cover transition duration-700 group-hover:scale-105 ${
                  secondaryImage ? "group-hover:opacity-0" : ""
                }`}
              />
              {secondaryImage && (
                <img
                  src={secondaryImage.url}
                  alt={secondaryImage.alt ?? product.name}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full scale-105 object-cover opacity-0 transition duration-700 group-hover:scale-110 group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <div className="h-full w-full bg-ink/5" />
          )}
        </div>

        <div className="mt-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-wide text-pepy uppercase">
              {CATEGORY_LABELS[product.category]}
            </p>
            <h3 className="mt-1 font-serif text-xl text-ink">{product.name}</h3>
          </div>
          <p className="shrink-0 text-base font-medium text-ink">{formatPrice(product.priceCents)}</p>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <label className="text-sm text-ink/60" htmlFor={`size-${product.id}`}>
            Talle
          </label>
          <select
            id={`size-${product.id}`}
            value={size}
            onChange={(e) => setSize(e.target.value)}
            className="rounded-full border border-ink/15 bg-white px-3 py-1 text-sm text-ink"
          >
            {product.sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex gap-2">
          <motion.button
            type="button"
            onClick={handleAdd}
            whileTap={{ scale: 0.94 }}
            transition={{ duration: 0.2, ease: EASE_PREMIUM }}
            className="flex-1 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            {added ? "Agregado ✓" : "Agregar al pedido"}
          </motion.button>
          <motion.a
            href={productWhatsappLink(product.name)}
            target="_blank"
            rel="noreferrer"
            whileTap={{ scale: 0.94 }}
            transition={{ duration: 0.2, ease: EASE_PREMIUM }}
            className="flex items-center justify-center rounded-full border border-ink/15 px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-ink/5"
          >
            WhatsApp
          </motion.a>
        </div>
      </motion.div>
    </Reveal>
  );
}
