import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE_PREMIUM } from "../../lib/motion";
import { Reveal } from "./Reveal";

const QUESTIONS = [
  {
    q: "¿Cómo pago mi pedido?",
    a: "Aceptamos transferencia bancaria o efectivo. Una vez que confirmás tu pedido, coordinamos el pago por WhatsApp junto con la entrega.",
  },
  {
    q: "¿Hacen envíos a todo el país?",
    a: "Sí, enviamos a todo Uruguay. El costo y el tiempo de entrega varían según la zona — te los confirmamos por WhatsApp al coordinar tu pedido.",
  },
  {
    q: "¿Puedo cambiar un producto si no es mi talle?",
    a: "Sí. Si el talle no es el correcto, coordinamos el cambio por WhatsApp sin costo adicional, siempre que la prenda no haya sido usada y conserve sus etiquetas.",
  },
  {
    q: "¿Cómo sé cuál es mi talle?",
    a: "Tenés una guía de talles con las medidas de cada categoría más abajo en esta página. Si igual tenés dudas, escribinos y te ayudamos a elegir.",
  },
  {
    q: "¿Cómo cuido mis prendas?",
    a: "Recomendamos lavado a mano con agua fría, sin retorcer, y secado a la sombra. Evitá la secadora y la plancha directa sobre encaje para que duren más.",
  },
];

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-ink/10">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-4 py-5 text-left"
        aria-expanded={open}
      >
        <span className="font-serif text-lg text-ink sm:text-xl">{q}</span>
        <motion.span
          animate={{ rotate: open ? 45 : 0 }}
          transition={{ duration: 0.25, ease: EASE_PREMIUM }}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-ink/15 text-ink"
        >
          +
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_PREMIUM }}
            className="overflow-hidden"
          >
            <p className="pb-5 pr-10 text-sm text-ink/70">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FAQ() {
  return (
    <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Reveal className="text-center">
        <p className="text-xs font-medium tracking-[0.2em] text-pepy uppercase">Ayuda</p>
        <h2 className="mt-3 font-serif text-4xl text-ink sm:text-5xl">Preguntas frecuentes</h2>
      </Reveal>

      <div className="mt-10">
        {QUESTIONS.map((item) => (
          <FAQItem key={item.q} q={item.q} a={item.a} />
        ))}
      </div>
    </section>
  );
}
