import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
import { MAX_IMPORT_FILE_BYTES } from "../../../shared/data-io";

/**
 * Leer y escribir planillas en el navegador, sin mandar el archivo a ningún
 * lado: lo que viaja al servidor son las filas ya leídas.
 *
 * Lee .xlsx (Excel, Google Sheets, LibreOffice) y .csv. Escribe .xlsx con
 * celdas de texto, número y fecha; nunca fórmulas, así que un dato que empiece
 * con "=" no se ejecuta al abrirlo.
 */

export type Sheet = { name: string; rows: string[][] };

/** Tope de lo que se descomprime: un .xlsx armado para explotar no cuelga la pestaña. */
const MAX_UNZIPPED_BYTES = 60 * 1024 * 1024;

export async function readSpreadsheet(file: File): Promise<Sheet> {
  if (file.size > MAX_IMPORT_FILE_BYTES) throw new Error("El archivo pesa más de 10 MB");
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || name.endsWith(".txt")) return { name: file.name, rows: parseCsv(await file.text()) };
  if (name.endsWith(".xls")) throw new Error("Es un .xls viejo: abrilo en Excel y guardalo como .xlsx");
  if (!name.endsWith(".xlsx")) throw new Error("El archivo tiene que ser .xlsx o .csv");
  return readXlsx(new Uint8Array(await file.arrayBuffer()));
}

/* XLSX: lectura ----------------------------------------------------------- */

function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("El archivo está dañado");
  return doc;
}

/** Por nombre local, ignorando prefijos de namespace (x:c, c). */
function byTag(node: Document | Element, tag: string): Element[] {
  return Array.from(node.getElementsByTagNameNS("*", tag));
}

function readXlsx(bytes: Uint8Array): Sheet {
  let total = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        const wanted = (f.name.startsWith("xl/") && f.name.endsWith(".xml")) || f.name.endsWith(".rels");
        if (wanted) total += f.originalSize;
        if (total > MAX_UNZIPPED_BYTES) throw new Error("El archivo es demasiado grande por dentro");
        return wanted;
      },
    });
  } catch (e) {
    throw e instanceof Error && e.message.includes("demasiado") ? e : new Error("No se pudo abrir: ¿es un .xlsx de verdad?");
  }
  const text = (path: string) => (files[path] ? strFromU8(files[path]!) : null);

  // Primera hoja, según el libro.
  const workbook = text("xl/workbook.xml");
  if (!workbook) throw new Error("No se encontró el libro dentro del archivo");
  const wb = parseXml(workbook);
  const firstSheet = byTag(wb, "sheet")[0];
  if (!firstSheet) throw new Error("El archivo no tiene hojas");
  const sheetName = firstSheet.getAttribute("name") ?? "Hoja 1";
  const relId = firstSheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ?? firstSheet.getAttribute("r:id");
  let sheetPath = "xl/worksheets/sheet1.xml";
  const rels = text("xl/_rels/workbook.xml.rels");
  if (rels && relId) {
    const rel = byTag(parseXml(rels), "Relationship").find((r) => r.getAttribute("Id") === relId);
    const target = rel?.getAttribute("Target");
    if (target) sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
  }
  const sheetXml = text(sheetPath);
  if (!sheetXml) throw new Error("No se encontró la primera hoja");

  // Textos compartidos.
  const shared: string[] = [];
  const sst = text("xl/sharedStrings.xml");
  if (sst) {
    for (const si of byTag(parseXml(sst), "si")) {
      shared.push(byTag(si, "t").filter((t) => !t.closest("rPh")).map((t) => t.textContent ?? "").join(""));
    }
  }

  // Qué estilos son fechas, para pasar el número de Excel a día/mes/año.
  const dateStyles = new Set<number>();
  const styles = text("xl/styles.xml");
  if (styles) {
    const doc = parseXml(styles);
    const custom = new Map<number, string>();
    for (const f of byTag(doc, "numFmt")) custom.set(Number(f.getAttribute("numFmtId")), f.getAttribute("formatCode") ?? "");
    const cellXfs = byTag(doc, "cellXfs")[0];
    if (cellXfs) {
      Array.from(cellXfs.children).forEach((xf, i) => {
        const id = Number(xf.getAttribute("numFmtId") ?? 0);
        const code = custom.get(id) ?? "";
        const isDate =
          (id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (id >= 27 && id <= 36) ||
          (code !== "" && /[dmy]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "")) && !/^[#0.,%\s]+$/.test(code));
        if (isDate) dateStyles.add(i);
      });
    }
  }

  const rows: string[][] = [];
  for (const row of byTag(parseXml(sheetXml), "row")) {
    const r = Number(row.getAttribute("r") ?? rows.length + 1) - 1;
    const values: string[] = [];
    let col = 0;
    for (const c of byTag(row, "c")) {
      const ref = c.getAttribute("r");
      if (ref) col = colIndex(ref.replace(/\d+/g, ""));
      const type = c.getAttribute("t");
      const v = byTag(c, "v")[0]?.textContent ?? "";
      let value: string;
      if (type === "s") value = shared[Number(v)] ?? "";
      else if (type === "inlineStr") value = byTag(c, "t").map((t) => t.textContent ?? "").join("");
      else if (type === "b") value = v === "1" ? "Sí" : "No";
      else if (type === "e") value = "";
      else if (type === "str" || type === "d") value = v;
      else if (v !== "" && dateStyles.has(Number(c.getAttribute("s") ?? -1))) value = excelSerialToDate(Number(v));
      else value = v;
      values[col] = value.trim();
      col++;
    }
    rows[r] = Array.from(values, (x) => x ?? "");
  }
  return { name: sheetName, rows: Array.from(rows, (x) => x ?? []) };
}

function colIndex(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function colLetters(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** Excel cuenta los días desde el 30/12/1899. */
function excelSerialToDate(serial: number): string {
  if (!Number.isFinite(serial)) return "";
  const d = new Date(Math.round((serial - 25569) * 86400 * 1000));
  return d.toISOString().slice(0, 10);
}

function dateToExcelSerial(iso: string): number | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000 + 25569;
}

/* CSV --------------------------------------------------------------------- */

/** CSV con coma o punto y coma (el Excel en español usa ;), comillas y saltos de línea adentro. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : firstLine.includes("\t") && !firstLine.includes(",") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) { row.push(cell.trim()); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim()); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows;
}

/* XLSX: escritura --------------------------------------------------------- */

export type WriteColumn = { label: string; type?: "text" | "number" | "money" | "date"; width?: number };
export type WriteSheet = { name: string; columns: WriteColumn[]; rows: (string | number | null | undefined)[][] };

function esc(s: string): string {
  // Fuera también los caracteres de control que el XML no admite.
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Estilos: 0 normal, 1 encabezado en negrita, 2 fecha, 3 dinero.
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEBF5"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function sheetXml(sheet: WriteSheet): string {
  const cols = sheet.columns
    .map((c, i) => {
      const longest = Math.max(c.label.length, ...sheet.rows.slice(0, 200).map((r) => String(r[i] ?? "").length));
      const w = c.width ?? Math.min(Math.max(longest + 2, 10), 50);
      return `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`;
    })
    .join("");
  const cell = (ref: string, value: string | number | null | undefined, type: WriteColumn["type"], header = false) => {
    if (value === null || value === undefined || value === "") return "";
    if (header) return `<c r="${ref}" t="inlineStr" s="1"><is><t>${esc(String(value))}</t></is></c>`;
    if (type === "date" && typeof value === "string") {
      const serial = dateToExcelSerial(value);
      if (serial !== null) return `<c r="${ref}" s="2"><v>${serial}</v></c>`;
    }
    if ((type === "money" || type === "number") && typeof value === "number" && Number.isFinite(value)) {
      return `<c r="${ref}"${type === "money" ? ' s="3"' : ""}><v>${value}</v></c>`;
    }
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(String(value))}</t></is></c>`;
  };
  const header = `<row r="1">${sheet.columns.map((c, i) => cell(`${colLetters(i)}1`, c.label, "text", true)).join("")}</row>`;
  const body = sheet.rows
    .map((r, ri) => `<row r="${ri + 2}">${sheet.columns.map((c, ci) => cell(`${colLetters(ci)}${ri + 2}`, r[ci], c.type)).join("")}</row>`)
    .join("");
  const last = `${colLetters(Math.max(sheet.columns.length - 1, 0))}${sheet.rows.length + 1}`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${cols}</cols><sheetData>${header}${body}</sheetData>${sheet.rows.length ? `<autoFilter ref="A1:${last}"/>` : ""}</worksheet>`;
}

export function writeXlsx(sheets: WriteSheet[]): Blob {
  const safeName = (n: string, i: number) => esc(n.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || `Hoja ${i + 1}`);
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("\n")}
</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets.map((s, i) => `<sheet name="${safeName(s.name, i)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>
${sheets.some((s) => s.rows.length) ? `<definedNames>${sheets.map((s, i) => (s.rows.length ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${safeName(s.name, i).replace(/'/g, "''")}'!$A$1:$${colLetters(Math.max(s.columns.length - 1, 0))}$${s.rows.length + 1}</definedName>` : "")).join("")}</definedNames>` : ""}
</workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("\n")}
<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    "xl/styles.xml": strToU8(STYLES),
  };
  sheets.forEach((s, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheetXml(s))));
  return new Blob([zipSync(files, { level: 6 })], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
