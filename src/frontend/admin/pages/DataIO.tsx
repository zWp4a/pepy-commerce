import { useMemo, useRef, useState } from "react";
import { AdminLayout } from "../components/AdminLayout";
import { Badge, Button, Card, ErrorText, Field, PageHeader, cx, inputClass } from "../components/ui";
import { exportRows, importRows } from "../lib/admin-api";
import { downloadBlob, readSpreadsheet, writeXlsx } from "../lib/spreadsheet";
import {
  EXPORT_ENTITIES,
  IMPORT_ENTITIES,
  MAX_IMPORT_ROWS,
  matchField,
  type ExportEntity,
  type ImportEntity,
  type ImportResult,
} from "../../../shared/data-io";

const today = () => new Date().toISOString().slice(0, 10);
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "No se pudo");

/* Exportar ---------------------------------------------------------------- */

function ExportCard({ entity }: { entity: ExportEntity }) {
  const info = EXPORT_ENTITIES[entity];
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <Card title={info.label}>
      <p className="text-sm text-slate-500">{info.help}</p>
      {info.byDate && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Field label="Desde"><input type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="Hasta"><input type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
      )}
      <Button
        variant="primary"
        className="mt-4"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          setMsg(null);
          try {
            const data = await exportRows(entity, { from, to });
            const blob = writeXlsx([
              { name: info.label, columns: data.columns, rows: data.rows.map((r) => data.columns.map((c) => r[c.key])) },
            ]);
            const range = from || to ? `-${from || "inicio"}-a-${to || "hoy"}` : "";
            downloadBlob(blob, `pepy-${entity}${range}-${today()}.xlsx`);
            setMsg(`${data.rows.length} filas`);
          } catch (e) {
            setError(errMsg(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Preparando…" : "Descargar Excel"}
      </Button>
      {msg && <span className="ml-3 text-xs text-slate-500">{msg}</span>}
      <div className="mt-2"><ErrorText>{error}</ErrorText></div>
    </Card>
  );
}

/* Importar ---------------------------------------------------------------- */

function downloadTemplate(entity: ImportEntity) {
  const def = IMPORT_ENTITIES[entity];
  const blob = writeXlsx([
    { name: def.label, columns: def.fields.map((f) => ({ label: f.label })), rows: [def.fields.map((f) => f.example ?? "")] },
    {
      name: "Instrucciones",
      columns: [{ label: "Columna" }, { label: "¿Obligatoria?" }, { label: "Cómo se completa" }, { label: "Ejemplo" }],
      rows: [
        ...def.fields.map((f) => [f.label, f.required ? "Sí" : "No", f.help ?? "", f.example ?? ""]),
        [],
        ["", "", def.intro, ""],
        ["", "", "Borrá la fila de ejemplo antes de importar. Se lee solo la primera hoja.", ""],
      ],
    },
  ]);
  downloadBlob(blob, `pepy-plantilla-${entity}.xlsx`);
}

type Loaded = { fileName: string; headers: string[]; rows: { n: number; cells: string[] }[] };

function Importer() {
  const [entity, setEntity] = useState<ImportEntity>("productos");
  const [file, setFile] = useState<Loaded | null>(null);
  const [mapping, setMapping] = useState<(string | "")[]>([]);
  const [skipExisting, setSkipExisting] = useState(true);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"read" | "test" | "import" | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const def = IMPORT_ENTITIES[entity];
  const labelOf = (key?: string) => def.fields.find((f) => f.key === key)?.label ?? key ?? "";

  const reset = () => {
    setFile(null);
    setMapping([]);
    setResult(null);
    setDone(null);
    setError(null);
    if (input.current) input.current.value = "";
  };

  const automap = (headers: string[], ent: ImportEntity) => {
    const used = new Set<string>();
    return headers.map((h) => {
      const k = matchField(h, IMPORT_ENTITIES[ent].fields);
      if (!k || used.has(k)) return "";
      used.add(k);
      return k;
    });
  };

  const onFile = async (f: File) => {
    setBusy("read");
    setError(null);
    setResult(null);
    setDone(null);
    try {
      const sheet = await readSpreadsheet(f);
      const headerIdx = sheet.rows.findIndex((r) => r.some((c) => c.trim()));
      if (headerIdx < 0) throw new Error("El archivo está vacío");
      const headers = sheet.rows[headerIdx]!.map((h, i) => h.trim() || `Columna ${i + 1}`);
      const rows = sheet.rows
        .map((cells, i) => ({ n: i + 1, cells }))
        .slice(headerIdx + 1)
        .filter((r) => r.cells.some((c) => c.trim()));
      if (rows.length === 0) throw new Error("El archivo tiene encabezados pero ninguna fila");
      if (rows.length > MAX_IMPORT_ROWS) throw new Error(`Tiene ${rows.length} filas; el máximo es ${MAX_IMPORT_ROWS}. Partilo en varios archivos.`);
      setFile({ fileName: f.name, headers, rows });
      setMapping(automap(headers, entity));
    } catch (e) {
      setError(errMsg(e));
      setFile(null);
    } finally {
      setBusy(null);
    }
  };

  const mapped = new Set(mapping.filter(Boolean));
  const missing = def.fields.filter((f) => f.required && !mapped.has(f.key));
  const duplicated = mapping.filter((m, i) => m && mapping.indexOf(m) !== i);

  const payload = useMemo(() => {
    if (!file) return [];
    return file.rows
      .map((r) => {
        const o: Record<string, string> = { _row: String(r.n) };
        mapping.forEach((key, i) => {
          if (key) o[key] = (r.cells[i] ?? "").slice(0, 2000);
        });
        return o;
      })
      .filter((o) => Object.entries(o).some(([k, v]) => k !== "_row" && v.trim()));
  }, [file, mapping]);

  const run = async (dryRun: boolean) => {
    if (!file) return;
    setBusy(dryRun ? "test" : "import");
    setError(null);
    try {
      const r = await importRows(entity, { rows: payload, dryRun, skipExisting: entity === "ventas" ? skipExisting : undefined, fileName: file.fileName });
      if (dryRun) setResult(r);
      else if (r.ok) setDone(r);
      else setResult(r);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(null);
    }
  };

  const summary = (r: ImportResult, future: boolean) =>
    [
      r.created && `${r.created} ${future ? "se crean" : "creados"}`,
      r.updated && `${r.updated} ${future ? "se actualizan" : "actualizados"}`,
      r.skipped && `${r.skipped} ${future ? "se saltean (ya existen)" : "salteados"}`,
    ]
      .filter(Boolean)
      .join(" · ") || "Nada para importar";

  if (done) {
    return (
      <Card>
        <p className="text-lg font-medium text-emerald-800">Importación lista</p>
        <p className="mt-1 text-sm text-slate-600">{file?.fileName}: {summary(done, false)}.</p>
        <Button variant="primary" className="mt-4" onClick={reset}>Importar otro archivo</Button>
      </Card>
    );
  }

  return (
    <div className="grid gap-6">
      <Card>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(IMPORT_ENTITIES) as ImportEntity[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setEntity(k);
                setResult(null);
                if (file) setMapping(automap(file.headers, k));
              }}
              className={cx("rounded-full px-4 py-1.5 text-sm transition", entity === k ? "bg-ink text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200")}
            >
              {IMPORT_ENTITIES[k].label}
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-600">{def.intro}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={() => downloadTemplate(entity)}>Descargar plantilla</Button>
          <span className="text-xs text-slate-400">o usá tu propio Excel: las columnas se reconocen por el nombre.</span>
        </div>
      </Card>

      <Card title="1. Elegí el archivo">
        <label
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center hover:border-ink/40"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) void onFile(f);
          }}
        >
          <span className="text-sm font-medium text-slate-700">{busy === "read" ? "Leyendo…" : file ? file.fileName : "Arrastrá el archivo o tocá para elegirlo"}</span>
          <span className="mt-1 text-xs text-slate-400">
            {file ? `${file.rows.length} filas · ${file.headers.length} columnas` : `.xlsx o .csv · hasta ${MAX_IMPORT_ROWS} filas · el archivo no sale de tu computadora, solo los datos`}
          </span>
          <input
            ref={input}
            type="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
            }}
          />
        </label>
        <div className="mt-3"><ErrorText>{error}</ErrorText></div>
      </Card>

      {file && (
        <Card title="2. Revisá las columnas" padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-100 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Columna del archivo</th>
                  <th className="px-3 py-2.5 font-medium">Ejemplo</th>
                  <th className="px-5 py-2.5 font-medium">Se carga en</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {file.headers.map((h, i) => {
                  const samples = file.rows.map((r) => r.cells[i]).filter(Boolean).slice(0, 2);
                  return (
                    <tr key={i} className={mapping[i] ? "" : "text-slate-400"}>
                      <td className="px-5 py-2 font-medium">{h}</td>
                      <td className="max-w-xs truncate px-3 py-2 text-xs">{samples.join(" · ")}</td>
                      <td className="px-5 py-2">
                        <select
                          className={cx(inputClass, "w-56 py-1.5", duplicated.includes(mapping[i] ?? "") && "border-rose-400")}
                          value={mapping[i] ?? ""}
                          onChange={(e) => {
                            const next = [...mapping];
                            next[i] = e.target.value;
                            setMapping(next);
                            setResult(null);
                          }}
                        >
                          <option value="">— No importar —</option>
                          {def.fields.map((f) => (
                            <option key={f.key} value={f.key}>{f.label}{f.required ? " *" : ""}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 border-t border-slate-100 px-5 py-4">
            {missing.length > 0 && <ErrorText>Falta elegir una columna para: {missing.map((f) => f.label).join(", ")}.</ErrorText>}
            {duplicated.length > 0 && <ErrorText>Hay dos columnas cargando en {labelOf(duplicated[0])}. Dejá una sola.</ErrorText>}
            {entity === "ventas" && (
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={skipExisting} onChange={(e) => { setSkipExisting(e.target.checked); setResult(null); }} />
                Saltear las ventas cuyo número ya existe (si no, se marcan como error)
              </label>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" disabled={!!busy || missing.length > 0 || duplicated.length > 0} onClick={() => void run(true)}>
                {busy === "test" ? "Probando…" : "3. Probar"}
              </Button>
              <span className="text-xs text-slate-400">Probar no graba nada: revisa cada fila y te dice qué pasaría.</span>
            </div>
          </div>
        </Card>
      )}

      {result && (
        <Card title={result.ok ? "Todo en orden" : "Hay que corregir el archivo"} actions={result.ok ? <Badge tone="green">Sin errores</Badge> : <Badge tone="red">{result.errors.length} errores</Badge>}>
          <p className="text-sm text-slate-700">{summary(result, true)}.</p>
          {result.errors.length > 0 && (
            <>
              <p className="mt-2 text-sm text-slate-500">No se graba nada hasta que no haya errores. Corregí estas filas en el Excel y volvé a subirlo.</p>
              <ProblemTable items={result.errors} labelOf={labelOf} tone="error" />
            </>
          )}
          {result.warnings.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm text-amber-800">{result.warnings.length} avisos (no frenan la importación)</summary>
              <ProblemTable items={result.warnings} labelOf={labelOf} tone="warn" />
            </details>
          )}
          {result.ok && (
            <Button variant="primary" className="mt-4" disabled={!!busy || result.created + result.updated === 0} onClick={() => void run(false)}>
              {busy === "import" ? "Importando…" : `Importar ${result.created + result.updated} ${result.created + result.updated === 1 ? def.singular : def.label.toLowerCase()}`}
            </Button>
          )}
        </Card>
      )}
    </div>
  );
}

function ProblemTable({ items, labelOf, tone }: { items: ImportResult["errors"]; labelOf: (k?: string) => string; tone: "error" | "warn" }) {
  return (
    <div className="mt-3 max-h-80 overflow-auto rounded-lg border border-slate-200">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-500">
          <tr>
            <th className="px-3 py-2 font-medium">Fila</th>
            <th className="px-3 py-2 font-medium">Columna</th>
            <th className="px-3 py-2 font-medium">Qué pasa</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((e, i) => (
            <tr key={i}>
              <td className="px-3 py-1.5 tabular-nums text-slate-500">{e.row || ""}</td>
              <td className="px-3 py-1.5 text-slate-600">{e.field ? labelOf(e.field) : ""}</td>
              <td className={cx("px-3 py-1.5", tone === "error" ? "text-rose-700" : "text-amber-800")}>{e.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DataIO() {
  const [tab, setTab] = useState<"importar" | "exportar">("importar");
  return (
    <AdminLayout>
      <PageHeader
        title="Importar / Exportar"
        subtitle="Productos, clientas y ventas desde y hacia Excel. Todo queda registrado en Actividad."
        actions={
          <div className="flex rounded-lg border border-slate-300 bg-white p-0.5">
            {(["importar", "exportar"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={cx("rounded-md px-3 py-1.5 text-sm capitalize", tab === t ? "bg-ink text-white" : "text-slate-600")}>
                {t}
              </button>
            ))}
          </div>
        }
      />
      {tab === "importar" ? (
        <Importer />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {(Object.keys(EXPORT_ENTITIES) as ExportEntity[]).map((k) => <ExportCard key={k} entity={k} />)}
        </div>
      )}
    </AdminLayout>
  );
}
