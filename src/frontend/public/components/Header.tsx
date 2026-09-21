import { useEffect, useRef, useState } from "react";
import { useCart } from "../../lib/cart-context";
import { whatsappLink } from "../../lib/whatsapp";

const CONSULTA = "Hola, vi la web de Pepy y quiero hacer una consulta.";

function BagIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
      <path d="M6 8h12l-1 12H7L6 8Z" strokeLinejoin="round" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WhatsappIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
      <path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.3A9 9 0 1 0 12 3Z" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Header({ onMenuClick, onCartClick }: { onMenuClick: () => void; onCartClick: () => void }) {
  const { count } = useCart();
  const [solid, setSolid] = useState(false);
  const [pop, setPop] = useState(false);
  const previousCount = useRef(count);

  // El header flota en blanco sobre el hero y se vuelve crema al dejarlo
  // atrás, así que el umbral es la altura real del hero, no un valor fijo.
  useEffect(() => {
    const onScroll = () => {
      const hero = document.querySelector<HTMLElement>(".hero");
      const trigger = hero ? hero.offsetHeight - 64 : 40;
      setSolid(window.scrollY > trigger);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    if (count > previousCount.current) {
      setPop(true);
      const timer = setTimeout(() => setPop(false), 450);
      previousCount.current = count;
      return () => clearTimeout(timer);
    }
    previousCount.current = count;
  }, [count]);

  return (
    <header className={`header${solid ? " is-solid" : ""}`}>
      <div className="pepy-wrap header__in">
        <div>
          <button type="button" className="burger" onClick={onMenuClick} aria-label="Abrir menú" aria-expanded={false}>
            <span className="burger__bars" aria-hidden="true">
              <i />
              <i />
            </span>
            <span className="burger__label">Menú</span>
          </button>
        </div>

        <a href="#top" className="wordmark" aria-label="Pepy, inicio">
          Pepy
        </a>

        <div className="header__right">
          <a
            className="ico"
            href={whatsappLink(CONSULTA)}
            target="_blank"
            rel="noreferrer"
            aria-label="Escribir por WhatsApp"
          >
            <WhatsappIcon />
          </a>
          <button type="button" className="ico" onClick={onCartClick} aria-label="Ver mi pedido">
            <BagIcon />
            {count > 0 && <span className={`count${pop ? " pop" : ""}`}>{count}</span>}
          </button>
        </div>
      </div>
    </header>
  );
}
