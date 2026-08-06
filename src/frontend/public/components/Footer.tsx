import { useState } from "react";
import { motion } from "framer-motion";
import { whatsappLink } from "../../lib/whatsapp";
import { EASE_PREMIUM } from "../../lib/motion";
import { Reveal } from "./Reveal";

function InstagramIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function WhatsappIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path
        d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.3A9 9 0 1 0 12 3Z"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M8.5 8.8c.2-.5.5-.5.8-.5h.5c.2 0 .4 0 .6.4.2.5.7 1.6.7 1.8s0 .3-.2.5c-.1.2-.3.3-.4.5-.1.1-.3.3-.1.6.2.3.8 1.2 1.7 1.9 1.2.9 2 1.2 2.3 1.3.3.1.5.1.6-.1.2-.2.7-.8.9-1 .2-.2.4-.2.6-.1l1.6.8c.2.1.4.2.4.3.1.2.1.9-.2 1.4-.3.6-1.4 1.2-2 1.2-.5.1-1.1.1-3.6-.9-3-1.2-4.9-4.2-5-4.4-.1-.2-.9-1.2-.9-2.3 0-1.1.6-1.7.8-1.9Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

export function Footer({ onOpenSizeGuide }: { onOpenSizeGuide: () => void }) {
  const [email, setEmail] = useState("");

  const newsletterHref = whatsappLink(
    email
      ? `Hola, quiero sumarme a las novedades de Pepy. Mi email es ${email}.`
      : "Hola, quiero sumarme a las novedades de Pepy.",
  );

  return (
    <footer id="contacto" className="border-t border-ink/5 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-4">
          <Reveal>
            <a href="/" className="font-serif text-2xl text-ink">
              Pepy
            </a>
            <p className="mt-3 max-w-xs text-sm text-ink/60">
              Lencería elegida para acompañarte todos los días. Una marca boutique pensada para cuerpos reales.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <a
                href="https://www.instagram.com/pepylingerie/"
                target="_blank"
                rel="noreferrer"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/10 text-ink transition hover:bg-ink/5"
                aria-label="Instagram"
              >
                <InstagramIcon />
              </a>
              <a
                href={whatsappLink("Hola, vi la web de Pepy y quiero hacer una consulta.")}
                target="_blank"
                rel="noreferrer"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/10 text-ink transition hover:bg-ink/5"
                aria-label="WhatsApp"
              >
                <WhatsappIcon />
              </a>
            </div>
          </Reveal>

          <Reveal delay={0.05}>
            <p className="text-sm font-medium text-ink">Tienda</p>
            <ul className="mt-4 space-y-3 text-sm text-ink/60">
              <li>
                <a href="#catalogo" className="hover:text-ink">
                  Catálogo
                </a>
              </li>
              <li>
                <a href="#esencia" className="hover:text-ink">
                  Nosotras
                </a>
              </li>
              <li>
                <a
                  href={whatsappLink("Hola, vi la web de Pepy y quiero hacer una consulta.")}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-ink"
                >
                  Comprar por WhatsApp
                </a>
              </li>
            </ul>
          </Reveal>

          <Reveal delay={0.1}>
            <p className="text-sm font-medium text-ink">Ayuda</p>
            <ul className="mt-4 space-y-3 text-sm text-ink/60">
              <li>Envíos a todo Uruguay</li>
              <li>
                <button type="button" onClick={onOpenSizeGuide} className="hover:text-ink">
                  Guía de talles
                </button>
              </li>
              <li>
                <a href="#faq" className="hover:text-ink">
                  Preguntas frecuentes
                </a>
              </li>
              <li>
                <a
                  href={whatsappLink("Hola, tengo una consulta sobre mi pedido.")}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-ink"
                >
                  Contacto
                </a>
              </li>
            </ul>
          </Reveal>

          <Reveal delay={0.15}>
            <p className="text-sm font-medium text-ink">Novedades</p>
            <p className="mt-4 text-sm text-ink/60">Sumate y enterate primero de nuevas colecciones.</p>
            <form
              className="mt-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                window.open(newsletterHref, "_blank", "noreferrer");
              }}
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Tu email"
                className="w-full min-w-0 rounded-full border border-ink/15 bg-cream px-4 py-2 text-sm text-ink"
              />
              <motion.button
                type="submit"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                transition={{ duration: 0.2, ease: EASE_PREMIUM }}
                className="shrink-0 rounded-full bg-ink px-4 py-2 text-sm font-medium text-white"
                aria-label="Sumarme"
              >
                →
              </motion.button>
            </form>
            <p className="mt-2 text-xs text-ink/40">Te escribimos por WhatsApp para confirmar.</p>
          </Reveal>
        </div>

        <div className="mt-14 border-t border-ink/5 pt-6 text-center text-sm text-ink/50">
          <p>© {new Date().getFullYear()} Pepy. Todos los derechos reservados.</p>
        </div>
      </div>
    </footer>
  );
}
