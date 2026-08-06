import { motion } from "framer-motion";
import { whatsappLink } from "../../lib/whatsapp";
import { EASE_PREMIUM, zoomIn } from "../../lib/motion";
import { Reveal } from "./Reveal";

export function WhatsappCta() {
  return (
    <section className="bg-ink">
      <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 sm:py-20">
        <Reveal variants={zoomIn}>
          <p className="text-xs font-medium tracking-[0.2em] text-white/50 uppercase">¿Te ayudamos?</p>
          <h2 className="mt-4 font-serif text-3xl text-white sm:text-4xl">Tu próximo favorito está a un mensaje.</h2>
          <motion.a
            href={whatsappLink("Hola, vi la web de Pepy y quiero hacer una consulta.")}
            target="_blank"
            rel="noreferrer"
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.25, ease: EASE_PREMIUM }}
            className="mt-8 inline-block rounded-full bg-white px-7 py-3 text-sm font-medium text-ink"
          >
            Escribir por WhatsApp
          </motion.a>
        </Reveal>
      </div>
    </section>
  );
}
