/**
 * Importar y exportar: qué columnas tiene cada tipo de registro y cómo se
 * leen los valores que vienen de Excel. Lo usan el panel (para reconocer las
 * columnas del archivo) y el servidor (para validar). La validación que vale
 * es la del servidor.
 */

export type IoField = {
  key: string;
  label: string;
  required?: boolean;
  /** Otros nombres de columna que se reconocen solos, sin acentos ni mayúsculas. */
  aliases?: string[];
  help?: string;
  example?: string;
};

export type ImportEntity = "productos" | "clientas" | "ventas" | "inventario";
export type ExportEntity = ImportEntity | "facturas" | "cobros" | "entregas";

export const MAX_IMPORT_ROWS = 2000;
export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;

export const IMPORT_ENTITIES: Record<
  ImportEntity,
  { label: string; singular: string; intro: string; fields: IoField[] }
> = {
  productos: {
    label: "Productos",
    singular: "producto",
    intro:
      "Se reconocen por el código. Sin código, por el nombre. Si ya existe se actualiza; si no, se crea. Las celdas vacías no borran lo que ya hay. Las fotos se cargan desde el catálogo.",
    fields: [
      { key: "codigo", label: "Código", aliases: ["codigo", "slug", "sku", "referencia interna", "ref", "id producto"], help: "Si falta, se arma con el nombre", example: "conjunto-azul-noche" },
      { key: "nombre", label: "Nombre", required: true, aliases: ["nombre", "producto", "name", "articulo"], example: "Conjunto Azul Noche" },
      { key: "categoria", label: "Categoría", aliases: ["categoria", "tipo", "rubro", "familia"], help: "Conjuntos, Bodies, Corpiños, Pijamas, Accesorios o Regalos. Obligatoria para productos nuevos", example: "Conjuntos" },
      { key: "coleccion", label: "Colección", aliases: ["coleccion", "linea"], example: "Medianoche" },
      { key: "precio", label: "Precio", aliases: ["precio", "precio de venta", "pvp", "price", "importe"], help: "En pesos. Obligatorio para productos nuevos", example: "1890" },
      { key: "talles", label: "Talles", aliases: ["talles", "talle", "tallas", "sizes"], help: "Separados por coma", example: "S, M, L" },
      { key: "descripcion", label: "Descripción", aliases: ["descripcion", "detalle", "description"] },
      { key: "activo", label: "Activo", aliases: ["activo", "publicado", "visible", "active"], help: "Sí o No. Los nuevos quedan activos", example: "Sí" },
      { key: "costo", label: "Costo", aliases: ["costo", "costo unitario", "cost", "precio de costo"], help: "En pesos. Solo lo ve el equipo", example: "620" },
      { key: "controla_stock", label: "Controla stock", aliases: ["controla stock", "stock", "inventariable", "maneja stock"], help: "Sí o No. Si es Sí, las entregas descuentan unidades", example: "Sí" },
      { key: "stock_minimo", label: "Stock mínimo", aliases: ["stock minimo", "minimo", "punto de pedido"], help: "Avisar cuando el disponible llegue a este número", example: "3" },
    ],
  },
  inventario: {
    label: "Inventario (conteo)",
    singular: "talle",
    intro:
      "Una fila por producto y talle con lo que contaste. Se guarda como ajuste por conteo: lo que había se reemplaza por lo contado. Los productos que no controlaban stock pasan a controlarlo.",
    fields: [
      { key: "producto", label: "Producto", required: true, aliases: ["producto", "codigo", "articulo", "nombre", "sku"], help: "Código o nombre", example: "conjunto-azul-noche" },
      { key: "talle", label: "Talle", required: true, aliases: ["talle", "talla", "size"], example: "M" },
      { key: "cantidad", label: "Cantidad contada", required: true, aliases: ["cantidad contada", "cantidad", "contado", "stock", "en mano", "unidades", "existencia"], example: "4" },
    ],
  },
  clientas: {
    label: "Clientas",
    singular: "clienta",
    intro:
      "Se reconocen por el teléfono: 099 123 456 y +598 99 123 456 son la misma. Si ya existe se actualiza; las celdas vacías no borran lo que ya hay.",
    fields: [
      { key: "telefono", label: "Teléfono", required: true, aliases: ["telefono", "celular", "whatsapp", "movil", "tel", "phone"], example: "099 123 456" },
      { key: "nombre", label: "Nombre", required: true, aliases: ["nombre", "cliente", "clienta", "nombre completo", "razon social", "name"], example: "Lucía Pérez" },
      { key: "email", label: "Email", aliases: ["email", "correo", "mail", "e-mail"] },
      { key: "departamento", label: "Departamento", aliases: ["departamento", "depto"], example: "Montevideo" },
      { key: "ciudad", label: "Ciudad o barrio", aliases: ["ciudad", "barrio", "localidad", "ciudad o barrio"], example: "Pocitos" },
      { key: "direccion", label: "Dirección", aliases: ["direccion", "domicilio", "calle"], example: "Bvar. España 2500 apto 301" },
      { key: "indicaciones", label: "Indicaciones", aliases: ["indicaciones", "referencias", "como llegar"] },
      { key: "notas", label: "Notas", aliases: ["notas", "observaciones", "comentarios"] },
    ],
  },
  ventas: {
    label: "Ventas y facturas",
    singular: "venta",
    intro:
      "Una fila por producto vendido; las filas con el mismo número forman una venta. Sirve para pasar el histórico de otro sistema. No manda avisos ni emails. Las ventas cuyo número ya existe no se tocan.",
    fields: [
      { key: "numero", label: "Número", required: true, aliases: ["numero", "nro", "factura", "comprobante", "numero de factura", "numero de comprobante", "referencia", "venta", "id venta"], help: "De la factura o ticket", example: "A-001234" },
      { key: "fecha", label: "Fecha", required: true, aliases: ["fecha", "fecha de venta", "fecha factura", "date"], example: "15/11/2026" },
      { key: "clienta", label: "Clienta", required: true, aliases: ["clienta", "cliente", "nombre", "razon social"], example: "Lucía Pérez" },
      { key: "telefono", label: "Teléfono", required: true, aliases: ["telefono", "celular", "whatsapp", "tel"], example: "099 123 456" },
      { key: "producto", label: "Producto", required: true, aliases: ["producto", "articulo", "descripcion", "item", "codigo producto"], help: "Nombre o código. Si no está en el catálogo, queda solo el nombre", example: "Conjunto Azul Noche" },
      { key: "talle", label: "Talle", aliases: ["talle", "talla", "size"], example: "M" },
      { key: "cantidad", label: "Cantidad", aliases: ["cantidad", "cant", "unidades", "qty"], example: "1" },
      { key: "precio", label: "Precio unitario", aliases: ["precio unitario", "precio", "unitario", "p unitario"], help: "Si falta, el del catálogo", example: "1890" },
      { key: "estado", label: "Estado", aliases: ["estado", "status"], help: "Pendiente, Confirmada, Entregada o Cancelada. Si falta, Entregada", example: "Entregada" },
      { key: "cobrado", label: "Cobrado", aliases: ["cobrado", "pagado", "pago", "monto cobrado"], help: "Sí (todo), No, o el monto cobrado", example: "Sí" },
      { key: "medio_pago", label: "Medio de pago", aliases: ["medio de pago", "forma de pago", "metodo de pago", "medio"], help: "Efectivo, Transferencia, Mercado Pago u Otro", example: "Transferencia" },
      { key: "canal", label: "Canal", aliases: ["canal", "origen", "fuente"], help: "Web, WhatsApp, Instagram, Local u Otro", example: "Instagram" },
      { key: "nota", label: "Nota", aliases: ["nota", "observaciones", "comentario"] },
    ],
  },
};

export const EXPORT_ENTITIES: Record<ExportEntity, { label: string; byDate: boolean; help: string }> = {
  productos: { label: "Productos", byDate: false, help: "Mismas columnas que la importación: se puede editar y volver a subir." },
  clientas: { label: "Clientas", byDate: false, help: "Con lo que compró cada una." },
  ventas: { label: "Ventas", byDate: true, help: "Una fila por producto vendido, con cobro y entrega." },
  facturas: { label: "Facturas", byDate: true, help: "Una fila por línea facturada, con número interno y de CFE." },
  inventario: { label: "Inventario", byDate: false, help: "Stock por producto y talle: en mano, reservado y disponible. Se puede editar la cantidad y volver a subir como conteo." },
  cobros: { label: "Cobros", byDate: true, help: "Cada pago registrado, con medio y referencia." },
  entregas: { label: "Entregas", byDate: true, help: "Cada envío, con destino y seguimiento." },
};

export type ExportColumn = { key: string; label: string; type?: "text" | "number" | "money" | "date" };
export type ExportResult = { columns: ExportColumn[]; rows: Record<string, string | number | null>[] };

export type ImportRowError = { row: number; field?: string; message: string };
export type ImportResult = {
  ok: boolean;
  dryRun: boolean;
  created: number;
  updated: number;
  skipped: number;
  errors: ImportRowError[];
  /** Avisos que no frenan la importación (por ejemplo, un producto que no está en el catálogo). */
  warnings: ImportRowError[];
};

/* Lectura de valores ------------------------------------------------------ */

/** Para comparar nombres: sin acentos, minúsculas, espacios simples. */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Reconoce la columna de un archivo según el nombre o los alias del campo. */
export function matchField(header: string, fields: IoField[]): string | null {
  const h = norm(header);
  if (!h) return null;
  for (const f of fields) if (norm(f.label) === h || f.key === h.replace(/ /g, "_")) return f.key;
  for (const f of fields) if (f.aliases?.some((a) => norm(a) === h)) return f.key;
  // Si no, el alias más largo cuyas palabras estén todas en el encabezado:
  // "Nro. factura" → número, "Teléfono celular" → teléfono.
  const words = new Set(h.split(" "));
  let best: { key: string; len: number } | null = null;
  for (const f of fields) {
    for (const a of [f.label, ...(f.aliases ?? [])]) {
      const aw = norm(a).split(" ");
      if (aw.every((w) => words.has(w)) && (!best || aw.length > best.len)) best = { key: f.key, len: aw.length };
    }
  }
  return best?.key ?? null;
}

/** "1.290", "1290,50", "$ 1.290", "1290.5" → centésimos. null si no es un monto. */
export function parseMoneyCents(raw: string): number | null {
  let s = raw.replace(/[$\s]|UYU|U\$S/gi, "");
  if (!s) return null;
  const neg = s.startsWith("-");
  s = s.replace(/^-/, "");
  if (s.includes(".") && s.includes(",")) {
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (s.includes(",")) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  if (!Number.isFinite(cents) || cents > 100_000_000_00) return null;
  return neg ? -cents : cents;
}

export function parseIntStrict(raw: string): number | null {
  const s = raw.trim().replace(/\.0+$/, "");
  return /^\d+$/.test(s) ? Number(s) : null;
}

const TRUE_WORDS = new Set(["si", "s", "x", "1", "true", "verdadero", "yes", "activo", "pagado", "cobrado", "ok"]);
const FALSE_WORDS = new Set(["no", "n", "0", "false", "falso", "inactivo", "pendiente", ""]);

export function parseBool(raw: string): boolean | null {
  const s = norm(raw);
  if (TRUE_WORDS.has(s)) return true;
  if (FALSE_WORDS.has(s)) return false;
  return null;
}

/** "2026-11-15", "15/11/2026", "15-11-26" → "2026-11-15". El panel ya pasa las fechas de Excel a este formato. */
export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/);
  if (match) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?:\s.*)?$/))) {
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
    if (y < 100) y += 2000;
  } else {
    return null;
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  if (y < 2000 || y > 2100) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
