import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { EASE_PREMIUM } from "../../lib/motion";
import { Reveal } from "./Reveal";

export function EditorialBanner() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const parallaxY = useTransform(scrollYProgress, [0, 1], ["-8%", "8%"]);

  return (
    <section ref={ref} className="relative h-[70vh] min-h-[420px] overflow-hidden">
      <motion.img
        src="/img/banner-editorial.jpg"
        alt="Campaña Pepy"
        style={{ y: parallaxY }}
        className="absolute inset-0 h-[120%] w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-ink/80 via-ink/30 to-transparent" />

      <div className="relative flex h-full items-center px-4 sm:px-10">
        <Reveal className="max-w-md">
          <p className="text-xs font-medium tracking-[0.2em] text-white/70 uppercase">Edición limitada</p>
          <h2 className="mt-3 font-serif text-3xl leading-tight text-white sm:text-5xl">
            Piezas que se sienten tan bien como se ven.
          </h2>
          <motion.a
            href="#catalogo"
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.25, ease: EASE_PREMIUM }}
            className="mt-6 inline-block rounded-full bg-white px-6 py-3 text-sm font-medium text-ink"
          >
            Ver la selección
          </motion.a>
        </Reveal>
      </div>
    </section>
  );
}
