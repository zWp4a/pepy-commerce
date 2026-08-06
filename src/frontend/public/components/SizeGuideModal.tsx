import { motion } from "framer-motion";
import { EASE_PREMIUM } from "../../lib/motion";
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

export function SizeGuideModal({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <motion.div
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-cream p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ duration: 0.3, ease: EASE_PREMIUM }}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-pepy uppercase">Guía de talles</p>
            <h2 className="mt-2 font-serif text-3xl text-ink">Encontrá tu talle</h2>
          </div>
          <button type="button" onClick={onClose} className="text-ink/50 hover:text-ink" aria-label="Cerrar">
            ✕
          </button>
        </div>

        <p className="mt-4 text-sm text-ink/70">
          Medí el contorno debajo del busto, en centímetros, con la cinta bien horizontal y sin ajustar. Estas
          medidas son orientativas — si estás entre dos talles, escribinos y te ayudamos a elegir.
        </p>

        <div className="mt-6">
          <p className="text-sm font-medium text-ink">Corpiños, conjuntos y bodies</p>
          <table className="mt-2 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-ink/10 text-xs text-ink/50 uppercase">
                <th className="py-2 font-medium">Talle</th>
                <th className="py-2 font-medium">Contorno</th>
              </tr>
            </thead>
            <tbody>
              {BRA_SIZES.map((row) => (
                <tr key={row.talle} className="border-b border-ink/5 last:border-0">
                  <td className="py-2 text-ink">{row.talle}</td>
                  <td className="py-2 text-ink/70">{row.contorno}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6">
          <p className="text-sm font-medium text-ink">Pijamas y bodys sueltos (S–XXL)</p>
          <table className="mt-2 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-ink/10 text-xs text-ink/50 uppercase">
                <th className="py-2 font-medium">Talle</th>
                <th className="py-2 font-medium">Contorno de cadera</th>
              </tr>
            </thead>
            <tbody>
              {GENERAL_SIZES.map((row) => (
                <tr key={row.talle} className="border-b border-ink/5 last:border-0">
                  <td className="py-2 text-ink">{row.talle}</td>
                  <td className="py-2 text-ink/70">{row.contorno}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 rounded-2xl bg-white p-4">
          <p className="text-sm font-medium text-ink">Cuidado de las prendas</p>
          <p className="mt-1 text-sm text-ink/70">
            Lavado a mano con agua fría, sin retorcer. Secar a la sombra, lejos de fuentes de calor. Evitá la
            secadora y la plancha directa sobre encaje.
          </p>
        </div>

        <a
          href={whatsappLink("Hola, tengo una duda sobre qué talle elegir.")}
          target="_blank"
          rel="noreferrer"
          className="mt-6 block rounded-full bg-ink px-6 py-3 text-center text-sm font-medium text-white transition hover:opacity-90"
        >
          Consultar mi talle por WhatsApp
        </a>
      </motion.div>
    </motion.div>
  );
}
