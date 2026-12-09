import { FullScreen, CloseButton } from "./Overlay";
import type { CSSProperties } from "react";
import { CATEGORY_LABELS, type ProductCategory } from "../../lib/types";
import { whatsappLink } from "../../lib/whatsapp";
import { COLLECTIONS, collectionVars } from "../../../shared/collections";
import type { Tab } from "./Catalog";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ProductCategory[];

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
        <p className="label">Las colecciones</p>

        <nav className="menu__list" aria-label="Colecciones">
          {COLLECTIONS.map((c) => (
            <button
              key={c.slug}
              type="button"
              className="coll-name"
              style={collectionVars(c) as CSSProperties}
              onClick={() => onPickTab(c.slug)}
            >
              {c.name}
            </button>
          ))}
          <button type="button" onClick={() => onPickTab("todo")}>
            Todo el catálogo
          </button>
        </nav>

        <p className="label" style={{ marginTop: "28px" }}>
          Por prenda
        </p>
        <nav className="menu__kinds" aria-label="Por prenda">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" onClick={() => onPickTab(c)}>
              {CATEGORY_LABELS[c]}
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
