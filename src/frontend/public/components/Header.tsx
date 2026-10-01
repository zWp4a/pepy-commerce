import { useEffect, useRef, useState } from "react";
import { useCart } from "../../lib/cart-context";
import { whatsappLink } from "../../lib/whatsapp";
import { goToCatalog } from "../../lib/anchors";

const CONSULTA = "Hola, vi la web de Pepy y quiero hacer una consulta.";

function BagIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 8h12l-1 12H7L6 8Z" strokeLinejoin="round" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WhatsappIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.3A9 9 0 1 0 12 3Z" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Header({
  query,
  onQueryChange,
  onMenuClick,
  onCartClick,
  onSearchSubmit,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  onMenuClick: () => void;
  onCartClick: () => void;
  onSearchSubmit: () => void;
}) {
  const { count } = useCart();
  const [solid, setSolid] = useState(false);
  const [pop, setPop] = useState(false);
  const previousCount = useRef(count);

  // El fondo del header aparece recién al dejar atrás la banda de campaña,
  // así que el umbral es su altura real, no un valor fijo.
  useEffect(() => {
    const onScroll = () => {
      const band = document.querySelector<HTMLElement>(".band");
      const trigger = band ? band.offsetHeight - 64 : 40;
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
      const timer = window.setTimeout(() => setPop(false), 450);
      previousCount.current = count;
      return () => window.clearTimeout(timer);
    }
    previousCount.current = count;
  }, [count]);

  return (
    <header className={`header${solid ? " is-solid" : ""}`}>
      <div className="pepy-wrap header__in">
        <div>
          <button type="button" className="burger" onClick={onMenuClick} aria-label="Abrir menú">
            <span className="burger__bars" aria-hidden="true">
              <i />
              <i />
            </span>
            <span className="mono">Menú</span>
          </button>
        </div>

        <a href="#catalogo" className="wordmark" aria-label="Pepy, inicio" onClick={goToCatalog}>
          Pepy
        </a>

        <div className="header__right">
          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <label className="sr" htmlFor="pepy-search">
              Buscar
            </label>
            <input
              id="pepy-search"
              type="search"
              placeholder="Buscar"
              autoComplete="off"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
            />
          </form>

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
