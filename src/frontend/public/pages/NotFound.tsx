import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { whatsappLink } from "../../lib/whatsapp";
import { EASE_PREMIUM } from "../../lib/motion";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 text-center">
      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE_PREMIUM }}
        className="text-xs font-medium tracking-[0.2em] text-pepy uppercase"
      >
        Error 404
      </motion.p>
      <motion.h1
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE_PREMIUM, delay: 0.1 }}
        className="mt-4 font-serif text-5xl text-ink sm:text-6xl"
      >
        Esta página no está.
      </motion.h1>
      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE_PREMIUM, delay: 0.2 }}
        className="mt-4 max-w-sm text-ink/70"
      >
        Puede que el link esté roto o que la página se haya movido. Volvamos a algo que sí exista.
      </motion.p>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE_PREMIUM, delay: 0.3 }}
        className="mt-8 flex flex-wrap justify-center gap-3"
      >
        <Link
          to="/"
          className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition hover:opacity-90"
        >
          Volver al inicio
        </Link>
        <a
          href={whatsappLink("Hola, entré a la web de Pepy pero no encontré lo que buscaba.")}
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-ink/15 px-6 py-3 text-sm font-medium text-ink transition hover:bg-ink/5"
        >
          Escribir por WhatsApp
        </a>
      </motion.div>
    </div>
  );
}
