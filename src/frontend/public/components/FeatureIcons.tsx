import { motion } from "framer-motion";
import { fadeUp, staggerContainer } from "../../lib/motion";

const FEATURES = [
  { icon: "◆", title: "Calidad", text: "Materiales elegidos con cuidado, pensados para durar." },
  {
    icon: "◎",
    title: "Comodidad",
    text: "Cortes que acompañan tu cuerpo, nunca lo incomodan.",
    action: "sizeGuide" as const,
    hint: "Ver guía de talles →",
  },
  { icon: "⌁", title: "Envíos", text: "A todo Uruguay, con el mismo cuidado en cada paso." },
  { icon: "♡", title: "Atención personalizada", text: "Del otro lado estamos nosotras, siempre." },
];

export function FeatureIcons({ onOpenSizeGuide }: { onOpenSizeGuide: () => void }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
        variants={staggerContainer(0.1)}
        className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6"
      >
        {FEATURES.map((f) => {
          const isInteractive = f.action === "sizeGuide";
          const Component = isInteractive ? motion.button : motion.div;
          return (
            <Component
              key={f.title}
              type={isInteractive ? "button" : undefined}
              onClick={isInteractive ? onOpenSizeGuide : undefined}
              variants={fadeUp}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.3 }}
              className={`rounded-2xl border border-ink/5 bg-white p-5 text-center shadow-[0_2px_20px_rgba(36,36,79,0.04)] sm:p-6 sm:text-left ${
                isInteractive ? "cursor-pointer" : ""
              }`}
            >
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-pepy/10 text-lg text-pepy sm:mx-0">
                {f.icon}
              </span>
              <p className="mt-4 font-medium text-ink">{f.title}</p>
              <p className="mt-1 text-sm text-ink/60">{f.text}</p>
              {isInteractive && <p className="mt-2 text-xs font-medium text-pepy">{f.hint}</p>}
            </Component>
          );
        })}
      </motion.div>
    </section>
  );
}
