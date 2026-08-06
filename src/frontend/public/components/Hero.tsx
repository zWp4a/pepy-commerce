import { useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, EffectFade, Pagination } from "swiper/modules";
import type { Swiper as SwiperClass } from "swiper/types";
import "swiper/css";
import "swiper/css/effect-fade";
import "swiper/css/pagination";
import { whatsappLink } from "../../lib/whatsapp";
import { EASE_PREMIUM } from "../../lib/motion";

type HeroSlide = {
  image: string;
  collection: string;
  objectPosition: string;
};

const SLIDES: HeroSlide[] = [
  { image: "/img/hero-model.jpg", collection: "Colección Esencial", objectPosition: "center 20%" },
  { image: "/img/hero-slide-2.jpg", collection: "Colección Suave", objectPosition: "center 40%" },
  { image: "/img/hero-slide-3.jpg", collection: "Colección Editorial", objectPosition: "center 15%" },
  { image: "/img/hero-slide-4.jpg", collection: "Colección Confianza", objectPosition: "center 25%" },
];

function AnimatedTitle({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  return (
    <span className={className} aria-label={text}>
      {text.split("").map((char, i) => (
        <motion.span
          key={i}
          aria-hidden
          className={char === " " ? "inline-block w-[0.28em]" : "inline-block"}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_PREMIUM, delay: delay + i * 0.03 }}
        >
          {char === " " ? " " : char}
        </motion.span>
      ))}
    </span>
  );
}

function HeroArrow({ direction, onClick }: { direction: "prev" | "next"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={direction === "prev" ? "Anterior" : "Siguiente"}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/40 text-white backdrop-blur-sm transition hover:bg-white/15 active:scale-90"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        {direction === "prev" ? (
          <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
    </button>
  );
}

export function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const [swiperInstance, setSwiperInstance] = useState<SwiperClass | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] });
  const parallaxY = useTransform(scrollYProgress, [0, 1], [0, 80]);

  return (
    <section ref={sectionRef} className="relative h-[94vh] min-h-[640px] w-full overflow-hidden bg-ink">
      <motion.div style={{ y: parallaxY }} className="absolute inset-0 h-[120%] w-full">
        <Swiper
          modules={[Autoplay, EffectFade, Pagination]}
          effect="fade"
          fadeEffect={{ crossFade: true }}
          speed={900}
          autoplay={{ delay: 4500, disableOnInteraction: false, pauseOnMouseEnter: true }}
          loop
          onSwiper={setSwiperInstance}
          onSlideChange={(s) => setActiveIndex(s.realIndex)}
          className="h-full w-full"
        >
          {SLIDES.map((slide, i) => (
            <SwiperSlide key={slide.image}>
              <motion.img
                key={i === activeIndex ? "active" : "idle"}
                src={slide.image}
                alt={slide.collection}
                style={{ objectPosition: slide.objectPosition }}
                className="h-full w-full object-cover grayscale contrast-[1.05]"
                initial={{ scale: 1.08 }}
                animate={{ scale: 1 }}
                transition={{ duration: 6, ease: "linear" }}
              />
            </SwiperSlide>
          ))}
        </Swiper>
      </motion.div>

      {/* Cinematic dark treatment. On mobile the copy sits at the bottom but
          the tall/narrow crop leaves little room to dodge a face above it, so
          the wash covers most of the frame there — the person reads as a
          shadowed silhouette, never a clear face sitting under the text. On
          desktop the copy only occupies the left lane, so a lighter left-side
          wash is enough. */}
      <div
        className="pointer-events-none absolute inset-0 z-[5] lg:hidden"
        style={{
          background:
            "linear-gradient(to top, rgba(36,36,79,0.95) 0%, rgba(36,36,79,0.88) 88%, rgba(36,36,79,0.45) 96%, rgba(36,36,79,0.15) 100%)",
        }}
      />
      <div className="pointer-events-none absolute inset-0 z-[5] hidden bg-gradient-to-t from-ink/90 via-ink/25 to-ink/10 lg:block" />
      <div className="pointer-events-none absolute inset-0 z-[5] hidden bg-gradient-to-r from-ink/80 via-ink/25 to-transparent lg:block" />
      <div className="pointer-events-none absolute inset-0 z-[5] shadow-[inset_0_0_160px_70px_rgba(15,14,36,0.5)]" />

      <div className="relative z-10 flex h-full items-end pb-14 sm:pb-16 lg:items-center lg:pb-0">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-10">
          <div className="max-w-xl">
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-xs font-medium tracking-[0.2em] text-white/70 uppercase"
            >
              Nueva colección · 2026
            </motion.p>
            <h1 className="mt-4 font-serif text-6xl leading-[1.05] text-white sm:text-7xl lg:text-8xl">
              <AnimatedTitle text="Sentite" delay={0.3} />
              <br />
              <AnimatedTitle text="muy vos." delay={0.6} />
            </h1>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE_PREMIUM, delay: 1.1 }}
              className="mt-6 max-w-md text-base text-white/80 sm:text-lg"
            >
              Lencería elegida para acompañarte todos los días. Suave, cómoda y con esa dosis justa de personalidad.
            </motion.p>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 1.3 }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <motion.a
                href="#catalogo"
                whileHover={{ y: -2, scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.25, ease: EASE_PREMIUM }}
                className="rounded-full bg-white px-6 py-3 text-sm font-medium text-ink"
              >
                Explorar colección
              </motion.a>
              <motion.a
                href={whatsappLink("Hola, vi la web de Pepy y quiero hacer una consulta.")}
                target="_blank"
                rel="noreferrer"
                whileHover={{ y: -2, scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.25, ease: EASE_PREMIUM }}
                className="rounded-full border border-white/50 px-6 py-3 text-sm font-medium text-white"
              >
                Comprar por WhatsApp
              </motion.a>
            </motion.div>

            <div className="mt-8 h-5 overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.p
                  key={SLIDES[activeIndex]!.collection}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.4, ease: EASE_PREMIUM }}
                  className="text-xs font-medium tracking-[0.25em] text-white/50 uppercase"
                >
                  — {SLIDES[activeIndex]!.collection}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute right-4 bottom-6 z-10 flex items-center gap-2 sm:right-6 lg:right-10 lg:bottom-10">
        <HeroArrow direction="prev" onClick={() => swiperInstance?.slidePrev()} />
        <div className="flex items-center gap-1.5 px-1">
          {SLIDES.map((slide, i) => (
            <button
              key={slide.image}
              type="button"
              aria-label={`Ir a la diapositiva ${i + 1}`}
              onClick={() => swiperInstance?.slideToLoop(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === activeIndex ? "w-5 bg-white" : "w-1.5 bg-white/40"
              }`}
            />
          ))}
        </div>
        <HeroArrow direction="next" onClick={() => swiperInstance?.slideNext()} />
      </div>
    </section>
  );
}
