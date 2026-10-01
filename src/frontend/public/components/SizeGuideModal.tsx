import { Centered, CloseButton } from "./Overlay";
import { whatsappLink } from "../../lib/whatsapp";

const BRA_SIZES = [
  { talle: "85", contorno: "78 – 82 cm" },
  { talle: "90", contorno: "83 – 87 cm" },
  { talle: "95", contorno: "88 – 92 cm" },
  { talle: "100", contorno: "93 – 97 cm" },
  { talle: "105", contorno: "98 – 102 cm" },
  { talle: "110", contorno: "103 – 107 cm" },
];

const GENERAL_SIZES = [
  { talle: "S", contorno: "82 – 90 cm" },
  { talle: "M", contorno: "91 – 98 cm" },
  { talle: "L", contorno: "99 – 106 cm" },
  { talle: "XL", contorno: "107 – 114 cm" },
  { talle: "XXL", contorno: "115 – 122 cm" },
];

function SizeTable({ rows }: { rows: { talle: string; contorno: string }[] }) {
  return (
    <table style={{ marginTop: "8px" }}>
      <thead>
        <tr>
          <th>Talle</th>
          <th>Contorno</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.talle}>
            <td>{r.talle}</td>
            <td>{r.contorno}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function SizeGuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Centered open={open} onClose={onClose} label="Guía de talles" variant="modal">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px" }}>
        <p className="label">Guía de talles</p>
        <CloseButton onClick={onClose} />
      </div>

      <p className="prose" style={{ marginTop: "16px" }}>
        Medí el contorno debajo del busto, en centímetros, con la cinta bien horizontal y sin ajustar. Estas medidas
        son orientativas — si estás entre dos talles, escribinos y te ayudamos a elegir.
      </p>

      <h4 className="label" style={{ marginTop: "28px" }}>
        Corpiños, conjuntos y bodies
      </h4>
      <SizeTable rows={BRA_SIZES} />

      <h4 className="label" style={{ marginTop: "28px" }}>
        Pijamas y prendas generales
      </h4>
      <SizeTable rows={GENERAL_SIZES} />

      <a
        className="btn"
        style={{ marginTop: "28px" }}
        href={whatsappLink("Hola, tengo una duda con el talle.")}
        target="_blank"
        rel="noreferrer"
      >
        Consultar por WhatsApp <span aria-hidden="true">→</span>
      </a>
    </Centered>
  );
}
