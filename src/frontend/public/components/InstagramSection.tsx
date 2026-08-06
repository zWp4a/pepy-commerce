import { motion } from "framer-motion";
import { EASE_PREMIUM, fadeUp, staggerContainer } from "../../lib/motion";
import { Reveal } from "./Reveal";

const INSTAGRAM_URL = "https://www.instagram.com/pepylingerie/";

// Decorative grid — not a live Instagram feed (no API access to the real account).
const GALLERY_IMAGES = [
  "/img/hero-model.jpg",
  "/img/hero-slide-2.jpg",
  "/img/hero-slide-3.jpg",
  "/img/hero-slide-4.jpg",
  "/img/banner-editorial.jpg",
  "/img/hero-model.jpg",
];

function InstagramIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function InstagramSection() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <Reveal className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium tracking-[0.2em] text-pepy uppercase">Comunidad Pepy</p>
          <h2 className="mt-3 font-serif text-4xl text-ink sm:text-5xl">Seguinos en Instagram</h2>
        </div>
        <motion.a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noreferrer"
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          transition={{ duration: 0.25, ease: EASE_PREMIUM }}
          className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink/5"
        >
          <InstagramIcon />
          @pepylingerie
        </motion.a>
      </Reveal>

      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
        variants={staggerContainer(0.06)}
        className="mt-8 grid grid-cols-3 gap-2 sm:gap-3"
      >
        {GALLERY_IMAGES.map((image, i) => (
          <motion.a
            key={i}
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noreferrer"
            variants={fadeUp}
            className="group relative aspect-square overflow-hidden rounded-xl bg-white"
          >
            <img
              src={image}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-ink/0 text-white opacity-0 transition-all duration-300 group-hover:bg-ink/40 group-hover:opacity-100">
              <InstagramIcon />
            </div>
          </motion.a>
        ))}
      </motion.div>
    </section>
  );
}
