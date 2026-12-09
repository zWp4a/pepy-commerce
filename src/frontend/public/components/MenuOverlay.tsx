import { FullScreen, CloseButton } from "./Overlay";
import { CATEGORY_LABELS, type ProductCategory } from "../../lib/types";
import { whatsappLink } from "../../lib/whatsapp";

type Tab = "todo" | ProductCategory;

const TABS: Tab[] = ["todo", "conjuntos", "bodies", "corpinos", "pijamas", "accesorios", "regalos"];

export function MenuOverlay({
  open,
  onClose,
  onPickTab,
  onOpenSizes,
  onOpenHelp,
}: {
  open: boolean;
  onClose: () => void;
  onPickTab: (tab: Tab) => void;
  onOpenSizes: () => void;
  onOpenHelp: () => void;
}) {
  return (
    <FullScreen open={open} onClose={onClose} label="Menú">
      <CloseButton onClick={onClose} label="Cerrar menú" className="menu__close" />

      <div className="menu__side">
        <p className="label">Las líneas</p>

        <nav className="menu__list">
          {TABS.map((t) => (
            <button key={t} type="button" onClick={() => onPickTab(t)}>
              {t === "todo" ? "Todo el catálogo" : CATEGORY_LABELS[t]}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: "auto", paddingTop: "34px", display: "grid", gap: "14px", justifyItems: "start" }}>
          <button type="button" className="ulink" onClick={onOpenSizes}>
            Guía de talles
          </button>
          <button type="button" className="ulink" onClick={onOpenHelp}>
            Preguntas frecuentes
          </button>
          <a
            className="btn"
            style={{ marginTop: "12px" }}
            href={whatsappLink("Hola, vi la web de Pepy y quiero hacer una consulta.")}
            target="_blank"
            rel="noreferrer"
          >
            Comprar por WhatsApp <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>

      <div className="menu__media">
        <img src="/img/hero-slide-2.webp" alt="" />
      </div>
    </FullScreen>
  );
}
