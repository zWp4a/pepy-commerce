import { useMemo } from "react";
import { CATEGORY_LABELS, type Product, type ProductCategory } from "../../lib/types";
import { ProductCard } from "./ProductCard";
import { Reveal } from "./Reveal";

const TABS: ("todo" | ProductCategory)[] = ["todo", "conjuntos", "bodies", "corpinos", "pijamas", "accesorios", "regalos"];

export function Catalog({
  products,
  activeTab,
  onTabChange,
}: {
  products: Product[];
  activeTab: "todo" | ProductCategory;
  onTabChange: (tab: "todo" | ProductCategory) => void;
}) {
  const filtered = useMemo(
    () => (activeTab === "todo" ? products : products.filter((p) => p.category === activeTab)),
    [products, activeTab],
  );

  return (
    <section id="catalogo" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <Reveal>
        <p className="text-xs font-medium tracking-[0.2em] text-pepy uppercase">Catálogo Pepy</p>
        <h2 className="mt-3 font-serif text-4xl text-ink sm:text-5xl">Elegí tu favorito</h2>
        <p className="mt-3 max-w-lg text-ink/70">
          Consultá disponibilidad, colores y talles. Armá tu pedido acá o escribinos directo por WhatsApp.
        </p>
      </Reveal>

      <div className="mt-8 flex gap-2 overflow-x-auto pb-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onTabChange(t)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-all duration-300 ${
              activeTab === t ? "bg-ink text-white" : "bg-ink/5 text-ink/70 hover:bg-ink/10"
            }`}
          >
            {t === "todo" ? "Todo" : CATEGORY_LABELS[t]}
          </button>
        ))}
      </div>

      <div key={activeTab} className="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
        {filtered.length === 0 && <p className="text-ink/60">No hay productos en esta categoría por ahora.</p>}
      </div>
    </section>
  );
}
