import { motion } from "framer-motion";
import { fadeUp, staggerContainer } from "../../lib/motion";
import { Reveal } from "./Reveal";

const GALLERY_ITEMS = [
  { image: "/img/hero-model.jpg", span: "row-span-2" },
  { image: "/img/hero-slide-2.jpg", span: "row-span-3" },
  { image: "/img/hero-slide-3.jpg", span: "row-span-3" },
  { image: "/img/banner-editorial.jpg", span: "row-span-2" },
  { image: "/img/hero-slide-4.jpg", span: "row-span-3" },
];

export function EditorialGallery() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <Reveal>
        <p className="text-xs font-medium tracking-[0.2em] text-pepy uppercase">Lookbook</p>
        <h2 className="mt-3 font-serif text-4xl text-ink sm:text-5xl">Galería editorial</h2>
      </Reveal>

      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
        variants={staggerContainer(0.08)}
        className="mt-10 grid auto-rows-[60px] grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4"
      >
        {GALLERY_ITEMS.map((item) => (
          <motion.div
            key={item.image}
            variants={fadeUp}
            className={`group relative overflow-hidden rounded-2xl bg-white ${item.span}`}
          >
            <img
              src={item.image}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-ink/0 transition-colors duration-500 group-hover:bg-ink/10" />
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}
