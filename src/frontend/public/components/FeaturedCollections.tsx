import { useMemo } from "react";
import { motion } from "framer-motion";
import { CATEGORY_LABELS, type Product, type ProductCategory } from "../../lib/types";
import { EASE_PREMIUM, fadeUp, staggerContainer } from "../../lib/motion";
import { Reveal } from "./Reveal";

export function FeaturedCollections({
  products,
  onSelectCategory,
}: {
  products: Product[];
  onSelectCategory: (category: ProductCategory) => void;
}) {
  const collections = useMemo(() => {
    const byCategory = new Map<ProductCategory, { count: number; image: string | null }>();
    for (const product of products) {
      const entry = byCategory.get(product.category) ?? { count: 0, image: null };
      entry.count += 1;
      if (!entry.image && product.images[0]) entry.image = product.images[0].url;
      byCategory.set(product.category, entry);
    }
    return Array.from(byCategory.entries()).map(([category, data]) => ({ category, ...data }));
  }, [products]);

  if (collections.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <Reveal>
        <p className="text-xs font-medium tracking-[0.2em] text-pepy uppercase">Explorá por línea</p>
        <h2 className="mt-3 font-serif text-4xl text-ink sm:text-5xl">Colecciones destacadas</h2>
      </Reveal>

      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
        variants={staggerContainer(0.1)}
        className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6"
      >
        {collections.map(({ category, count, image }) => (
          <motion.button
            key={category}
            type="button"
            variants={fadeUp}
            onClick={() => onSelectCategory(category)}
            className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-white text-left"
          >
            {image ? (
              <img
                src={image}
                alt={CATEGORY_LABELS[category]}
                loading="lazy"
                className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
              />
            ) : (
              <div className="h-full w-full bg-ink/5" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/0 to-transparent transition-opacity duration-500 group-hover:from-ink/85" />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
              <p className="font-serif text-lg text-white sm:text-xl">{CATEGORY_LABELS[category]}</p>
              <p className="text-xs text-white/70">
                {count} {count === 1 ? "modelo" : "modelos"}
              </p>
              <motion.span
                initial={{ opacity: 0, y: 8 }}
                whileHover={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: EASE_PREMIUM }}
                className="mt-2 inline-block text-xs font-medium text-white underline underline-offset-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              >
                Descubrir →
              </motion.span>
            </div>
          </motion.button>
        ))}
      </motion.div>
    </section>
  );
}
