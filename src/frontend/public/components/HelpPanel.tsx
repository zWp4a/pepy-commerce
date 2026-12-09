import { useCart } from "../../lib/cart-context";
import { formatPrice } from "../../lib/format";
import { useState } from "react";
import { SidePanel, CloseButton } from "./Overlay";
import { whatsappLink } from "../../lib/whatsapp";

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
    a: "Tenés una guía de talles con las medidas de cada categoría en el menú. Si igual tenés dudas, escribinos y te ayudamos a elegir.",
  },
  {
    q: "¿Cómo cuido mis prendas?",
    a: "Recomendamos lavado a mano con agua fría, sin retorcer, y secado a la sombra. Evitá la secadora y la plancha directa sobre encaje para que duren más.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`faq__item${open ? " is-open" : ""}`}>
      <button type="button" className="faq__q" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span>{q}</span>
        <span className="faq__sign" aria-hidden="true">
          +
        </span>
      </button>
      <div className="faq__a">
        <div>
          <p>{a}</p>
        </div>
      </div>
    </div>
  );
}

export function HelpPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <SidePanel open={open} onClose={onClose} label="Ayuda">
      <div className="panel__top">
        <p className="label">Ayuda</p>
        <CloseButton onClick={onClose} />
      </div>

      <p className="prose">¿Dudas con un talle, un envío o un pedido? Escribinos y te respondemos.</p>

      <a
        className="btn btn--solid btn--block"
        style={{ marginTop: "20px" }}
        href={whatsappLink("Hola, tengo una consulta.")}
        target="_blank"
        rel="noreferrer"
      >
        Escribir por WhatsApp <span aria-hidden="true">→</span>
      </a>

      <p className="label" style={{ marginTop: "38px" }}>
        Preguntas frecuentes
      </p>
      <div style={{ marginTop: "14px", borderTop: "1px solid var(--line)" }}>
        {QUESTIONS.map((item) => (
          <FaqItem key={item.q} q={item.q} a={item.a} />
        ))}
      </div>
    </SidePanel>
  );
}

/**
 * La pastilla fija de abajo. Vacía, abre la ayuda; con algo en el pedido,
 * pasa a mostrarlo: cuántas piezas, cuánto suma, y un toque para cerrarlo.
 * Es el atajo a terminar la compra que siempre está a la vista.
 */
export function FloatingBar({ onHelp, onCart }: { onHelp: () => void; onCart: () => void }) {
  const { count, totalCents } = useCart();

  if (count > 0) {
    return (
      <button type="button" className="help help--cart" onClick={onCart} key="cart">
        <span>Ver pedido</span>
        <span className="help__n num">{count}</span>
        <span className="num">{formatPrice(totalCents)}</span>
      </button>
    );
  }

  return (
    <button type="button" className="help" onClick={onHelp} key="help">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M9.6 9.3a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.8-.9 1.4v.4" strokeLinecap="round" />
        <circle cx="12" cy="17" r=".6" fill="currentColor" />
      </svg>
      Ayuda
    </button>
  );
}
