import { SidePanel, CloseButton } from "./Overlay";
import { whatsappLink } from "../../lib/whatsapp";

export function MenuPanel({
  open,
  onClose,
  onOpenSizes,
  onOpenFaq,
}: {
  open: boolean;
  onClose: () => void;
  onOpenSizes: () => void;
  onOpenFaq: () => void;
}) {
  return (
    <SidePanel open={open} onClose={onClose} side="left" label="Menú">
      <div className="panel__top">
        <p className="panel__title">Menú</p>
        <CloseButton onClick={onClose} label="Cerrar menú" />
      </div>

      <nav className="nav-list">
        <a href="#seleccion" onClick={onClose}>
          La selección
        </a>
        <button type="button" onClick={onOpenSizes}>
          Guía de talles
        </button>
        <button type="button" onClick={onOpenFaq}>
          Preguntas frecuentes
        </button>
        <a href="#contacto" onClick={onClose}>
          Contacto
        </a>
      </nav>

      <a
        className="btn btn--block"
        style={{ marginTop: "auto" }}
        href={whatsappLink("Hola, vi la web de Pepy y quiero hacer una consulta.")}
        target="_blank"
        rel="noreferrer"
      >
        Comprar por WhatsApp
      </a>
    </SidePanel>
  );
}
