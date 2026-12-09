import { useState } from "react";
import { whatsappLink, PEPY_WHATSAPP_NUMBER } from "../../lib/whatsapp";
import { goToCatalog } from "../../lib/anchors";

const CONSULTA = "Hola, vi la web de Pepy y quiero hacer una consulta.";
const PEDIDO = "Hola, tengo una consulta sobre mi pedido.";

function prettyPhone(raw: string): string {
  // 59896989572 → +598 96 989 572
  const m = raw.match(/^(\d{3})(\d{2})(\d{3})(\d{3})$/);
  return m ? `+${m[1]} ${m[2]} ${m[3]} ${m[4]}` : `+${raw}`;
}

export function Footer({ onOpenSizes, onOpenHelp }: { onOpenSizes: () => void; onOpenHelp: () => void }) {
  const [email, setEmail] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = email
      ? `Hola, quiero sumarme a las novedades de Pepy. Mi email es ${email}.`
      : "Hola, quiero sumarme a las novedades de Pepy.";
    window.open(whatsappLink(text), "_blank", "noreferrer");
  };

  return (
    <footer className="footer" id="contacto">
      <div className="pepy-wrap">
        <div className="footer__cols">
          <div>
            <h4>Tienda</h4>
            <ul>
              <li>
                <a className="ulink" href="#catalogo" onClick={goToCatalog}>
                  El catálogo
                </a>
              </li>
              <li>
                <a className="ulink" href={whatsappLink(CONSULTA)} target="_blank" rel="noreferrer">
                  Comprar por WhatsApp
                </a>
              </li>
              <li>
                <a
                  className="ulink"
                  href="https://www.instagram.com/pepylingerie/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Instagram
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4>Ayuda</h4>
            <ul>
              <li>
                <button type="button" className="ulink" onClick={onOpenSizes}>
                  Guía de talles
                </button>
              </li>
              <li>
                <button type="button" className="ulink" onClick={onOpenHelp}>
                  Preguntas frecuentes
                </button>
              </li>
              <li>
                <a className="ulink" href={whatsappLink(PEDIDO)} target="_blank" rel="noreferrer">
                  Consultar un pedido
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4>Contacto</h4>
            <ul>
              <li>
                <a className="ulink" href={whatsappLink(CONSULTA)} target="_blank" rel="noreferrer">
                  <span className="num">{prettyPhone(PEPY_WHATSAPP_NUMBER)}</span>
                </a>
              </li>
              <li>
                <span
                  style={{
                    fontFamily: "var(--sans)",
                    fontSize: "10px",
                    letterSpacing: "0.2em",
                    textTransform: "uppercase",
                    color: "var(--on-navy-soft)",
                  }}
                >
                  Montevideo, Uruguay
                </span>
              </li>
            </ul>
          </div>

          <div>
            <h4>Novedades</h4>
            <p>Enterate primero de las nuevas colecciones, las ediciones limitadas y los reingresos.</p>
            <form className="nl" onSubmit={handleSubmit}>
              <label className="sr" htmlFor="nl-email">
                Tu correo electrónico
              </label>
              <input
                id="nl-email"
                type="email"
                required
                placeholder="Su correo electrónico"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button type="submit">
                OK <span aria-hidden="true">→</span>
              </button>
            </form>
          </div>
        </div>

        <div className="footer__end">
          <span>© {new Date().getFullYear()} Pepy</span>
          <span>Montevideo, Uruguay</span>
        </div>
      </div>
    </footer>
  );
}
