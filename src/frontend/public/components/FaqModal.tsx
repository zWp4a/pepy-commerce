import { useState } from "react";
import { Modal, CloseButton } from "./Overlay";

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

export function FaqModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} label="Preguntas frecuentes">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "18px" }}>
        <p className="panel__title">Preguntas frecuentes</p>
        <CloseButton onClick={onClose} />
      </div>
      <div style={{ marginTop: "22px", borderTop: "1px solid var(--line)" }}>
        {QUESTIONS.map((item) => (
          <FaqItem key={item.q} q={item.q} a={item.a} />
        ))}
      </div>
    </Modal>
  );
}
