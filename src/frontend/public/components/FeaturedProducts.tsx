import type { Product } from "../../lib/types";
import { ProductCard } from "./ProductCard";
import { Reveal } from "./Reveal";

// The backend doesn't track "new" or "bestseller" flags, so these badges are
// purely decorative — assigned by position in the already-fetched product list,
// not by real sales/inventory data.
const DECORATIVE_BADGES = ["Más vendido", "Nuevo"] as const;

export function FeaturedProducts({ products }: { products: Product[] }) {
  const featured = products.slice(0, 4);
  if (featured.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <Reveal>
        <p className="text-xs font-medium tracking-[0.2em] text-pepy uppercase">Seleccionados para vos</p>
        <h2 className="mt-3 font-serif text-4xl text-ink sm:text-5xl">Productos destacados</h2>
      </Reveal>

      <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
        {featured.map((product, i) => (
          <ProductCard key={product.id} product={product} badge={DECORATIVE_BADGES[i]} />
        ))}
      </div>
    </section>
  );
}
