import { Hono } from "hono";
import { z } from "zod";
import { and, asc, eq, gte, lt, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { AdminVariables } from "../middleware/require-admin";
import { createDb, type Db } from "../db/client";
import { customers, deliveries, invoiceLines, invoices, orderEvents, orderItems, orders, payments, products } from "../db/schema";
import { onHand, reserved, stockKey, stockMoveStmts } from "../services/backoffice/fulfillment";
import { audit } from "../services/audit";
import { clientIp } from "../middleware/rate-limit";
import {
  IMPORT_ENTITIES,
  EXPORT_ENTITIES,
  MAX_IMPORT_ROWS,
  norm,
  parseBool,
  parseDate,
  parseIntStrict,
  parseMoneyCents,
  type ExportColumn,
  type ExportEntity,
  type ImportEntity,
  type ImportResult,
} from "../../shared/data-io";
import { PRODUCT_CATEGORIES, productInputSchema } from "../../shared/product";
import { COLLECTIONS } from "../../shared/collections";
import { DEPARTMENTS, deliveryMethodLabel, DELIVERY_STATUS_LABELS, type DeliveryStatus } from "../../shared/deliveries";
import { PAYMENT_METHODS, paymentMethodLabel, paymentStatusFor, ORDER_PAYMENT_LABELS, PAYMENT_RECORD_LABELS } from "../../shared/payments";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, ORDER_SOURCES, ORDER_SOURCE_LABELS, type OrderStatus, type OrderSource } from "../../shared/order-status";
import { phoneKey } from "../../shared/phone";

/**
 * Importar y exportar, al estilo de Odoo. El panel lee el Excel y manda las
 * filas ya pasadas a columnas conocidas; acá se valida todo. Primero se
 * prueba (dryRun) y solo si no hay errores se graba: un archivo con una fila
 * mal no deja nada a medias.
 */
type Ctx = { Bindings: Env; Variables: AdminVariables };
export const adminDataRoutes = new Hono<Ctx>();

type Row = Record<string, string>;
type Stmt = BatchItem<"sqlite">;

const CATEGORY_LABELS: Record<(typeof PRODUCT_CATEGORIES)[number], string> = {
  conjuntos: "Conjuntos",
  bodies: "Bodies",
  corpinos: "Corpiños",
  pijamas: "Pijamas",
  accesorios: "Accesorios",
  regalos: "Regalos",
};
const CATEGORY_SINGULAR: Record<string, (typeof PRODUCT_CATEGORIES)[number]> = {
  conjunto: "conjuntos",
  body: "bodies",
  corpino: "corpinos",
  pijama: "pijamas",
  accesorio: "accesorios",
  regalo: "regalos",
};

function slugify(s: string): string {
  return norm(s).replace(/ /g, "-");
}

function nowSql(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

function fromEntries<T extends string>(values: readonly T[], labels: Record<T, string>): Map<string, T> {
  const m = new Map<string, T>();
  for (const v of values) {
    m.set(norm(v), v);
    m.set(norm(labels[v]), v);
  }
  return m;
}

const categoryMap = new Map<string, (typeof PRODUCT_CATEGORIES)[number]>([
  ...fromEntries(PRODUCT_CATEGORIES, CATEGORY_LABELS),
  ...Object.entries(CATEGORY_SINGULAR),
]);
const collectionMap = new Map<string, string>(COLLECTIONS.flatMap((c) => [[norm(c.slug), c.slug], [norm(c.name), c.slug]]));
const departmentMap = new Map<string, string>(DEPARTMENTS.map((d) => [norm(d), d]));
const statusMap = fromEntries(ORDER_STATUSES, ORDER_STATUS_LABELS);
for (const [k, v] of [["entregado", "entregada"], ["confirmado", "confirmada"], ["cancelado", "cancelada"], ["anulada", "cancelada"], ["pagada", "confirmada"], ["facturada", "entregada"]] as const) statusMap.set(k, v);
const sourceMap = fromEntries(ORDER_SOURCES, ORDER_SOURCE_LABELS);
const methodMap = new Map<string, string>(PAYMENT_METHODS.flatMap((m) => [[norm(m.id), m.id], [norm(m.label), m.id]]));
for (const [k, v] of [["mp", "mercadopago"], ["mercado pago", "mercadopago"], ["transferencia", "transferencia"], ["efectivo", "efectivo"], ["contado", "efectivo"], ["debito", "otro"], ["credito", "otro"], ["tarjeta", "otro"]]) methodMap.set(k!, v!);

const importBody = z.object({
  rows: z.array(z.record(z.string().max(40), z.string().max(2000))).min(1, "El archivo no tiene filas").max(MAX_IMPORT_ROWS, `Máximo ${MAX_IMPORT_ROWS} filas por archivo`),
  dryRun: z.boolean(),
  skipExisting: z.boolean().optional(),
  fileName: z.string().max(200).optional(),
});

type Plan = { result: ImportResult; groups: Stmt[][] };

function emptyResult(dryRun: boolean): ImportResult {
  return { ok: true, dryRun, created: 0, updated: 0, skipped: 0, errors: [], warnings: [] };
}

function val(row: Row, key: string): string {
  return (row[key] ?? "").trim();
}

function rowNum(row: Row, i: number): number {
  return Number(row._row) || i + 2;
}

/* Productos --------------------------------------------------------------- */

async function planProducts(db: Db, rows: Row[], dryRun: boolean): Promise<Plan> {
  const res = emptyResult(dryRun);
  const groups: Stmt[][] = [];
  const existing = await db.select().from(products);
  const bySlug = new Map(existing.map((p) => [p.slug, p]));
  const byName = new Map(existing.map((p) => [norm(p.name), p]));
  const usedSlugs = new Set(existing.map((p) => p.slug));
  const seen = new Map<string, number>();

  rows.forEach((row, i) => {
    const n = rowNum(row, i);
    const err = (message: string, field?: string) => res.errors.push({ row: n, field, message });
    const errorsBefore = res.errors.length;

    const name = val(row, "nombre");
    const code = slugify(val(row, "codigo"));
    if (!name) return err("Falta el nombre", "nombre");
    const target = code ? bySlug.get(code) : byName.get(norm(name));
    // Repetido si coincide el producto, el código o el nombre con una fila anterior.
    const keys = [target?.id, code && `codigo:${code}`, `nombre:${norm(name)}`].filter(Boolean) as string[];
    const dup = keys.find((k) => seen.has(k));
    if (dup) return err(`Repetido: es el mismo producto que la fila ${seen.get(dup)}`, dup.startsWith("codigo") ? "codigo" : "nombre");
    for (const k of keys) seen.set(k, n);

    let category = target?.category;
    if (val(row, "categoria")) {
      category = categoryMap.get(norm(val(row, "categoria")));
      if (!category) err(`Categoría desconocida: "${val(row, "categoria")}". Puede ser ${Object.values(CATEGORY_LABELS).join(", ")}`, "categoria");
    } else if (!target) err("Falta la categoría (es obligatoria para un producto nuevo)", "categoria");

    let collection: string | null | undefined = target?.collection ?? null;
    if (val(row, "coleccion")) {
      const c = norm(val(row, "coleccion"));
      collection = c === "ninguna" || c === "sin coleccion" || c === "-" ? null : collectionMap.get(c);
      if (collection === undefined) err(`Colección desconocida: "${val(row, "coleccion")}". Puede ser ${COLLECTIONS.map((c) => c.name).join(", ")}`, "coleccion");
    }

    let priceCents = target?.priceCents;
    if (val(row, "precio")) {
      const p = parseMoneyCents(val(row, "precio"));
      if (p === null || p < 0) err(`Precio inválido: "${val(row, "precio")}"`, "precio");
      else priceCents = p;
    } else if (!target) err("Falta el precio (es obligatorio para un producto nuevo)", "precio");

    const sizes = val(row, "talles")
      ? val(row, "talles").split(/[,;/|]/).map((s) => s.trim()).filter(Boolean)
      : (target?.sizes ?? ["Único"]);

    let active = target?.active ?? true;
    if (val(row, "activo")) {
      const b = parseBool(val(row, "activo"));
      if (b === null) err(`"${val(row, "activo")}" no es Sí ni No`, "activo");
      else active = b;
    }

    let costCents = target?.costCents ?? null;
    if (val(row, "costo")) {
      const v = parseMoneyCents(val(row, "costo"));
      if (v === null || v < 0) err(`Costo inválido: "${val(row, "costo")}"`, "costo");
      else costCents = v;
    }
    let trackStock = target?.trackStock ?? false;
    if (val(row, "controla_stock")) {
      const b = parseBool(val(row, "controla_stock"));
      if (b === null) err(`"${val(row, "controla_stock")}" no es Sí ni No`, "controla_stock");
      else trackStock = b;
    }
    let minStock = target?.minStock ?? 0;
    if (val(row, "stock_minimo")) {
      const v = parseIntStrict(val(row, "stock_minimo"));
      if (v === null || v < 0) err(`Stock mínimo inválido: "${val(row, "stock_minimo")}"`, "stock_minimo");
      else minStock = v;
    }

    const description = val(row, "descripcion") || target?.description || "";
    if (res.errors.length > errorsBefore) return;

    const check = productInputSchema.safeParse({ name, category, collection, description, priceCents, sizes, active, costCents, trackStock, minStock });
    if (!check.success) {
      const issue = check.error.issues[0]!;
      return err(`${String(issue.path[0] ?? "")}: ${issue.message}`.replace(/^: /, ""), String(issue.path[0] ?? ""));
    }
    const data = check.data;

    if (target) {
      res.updated++;
      groups.push([
        db
          .update(products)
          .set({ ...data, collection: data.collection ?? null, description: data.description || null, updatedAt: nowSql() })
          .where(eq(products.id, target.id)),
      ]);
    } else {
      let slug = code || slugify(name) || "producto";
      const base = slug;
      for (let k = 2; usedSlugs.has(slug); k++) slug = `${base}-${k}`;
      usedSlugs.add(slug);
      res.created++;
      groups.push([
        db.insert(products).values({
          id: crypto.randomUUID(),
          slug,
          name: data.name,
          category: data.category,
          collection: data.collection ?? null,
          description: data.description || null,
          priceCents: data.priceCents,
          sizes: data.sizes,
          active: data.active ?? true,
          costCents: data.costCents ?? null,
          trackStock: data.trackStock ?? false,
          minStock: data.minStock ?? 0,
        }),
      ]);
    }
  });
  return { result: res, groups };
}

/* Inventario (conteo) ---------------------------------------------------- */

async function planInventory(db: Db, rows: Row[], dryRun: boolean, by: string): Promise<Plan> {
  const res = emptyResult(dryRun);
  const groups: Stmt[][] = [];
  const list = await db.select().from(products);
  const bySlug = new Map(list.map((p) => [p.slug, p]));
  const byName = new Map(list.map((p) => [norm(p.name), p]));
  const hand = await onHand(db);
  const seen = new Map<string, number>();
  const turnOn = new Set<string>();

  rows.forEach((row, i) => {
    const n = rowNum(row, i);
    const err = (message: string, field?: string) => res.errors.push({ row: n, field, message });
    const ref = val(row, "producto");
    const size = val(row, "talle");
    const p = bySlug.get(slugify(ref)) ?? byName.get(norm(ref));
    if (!p) return err(`No está en el catálogo: "${ref}"`, "producto");
    if (!size) return err("Falta el talle", "talle");
    const realSize = p.sizes.find((s) => norm(s) === norm(size));
    if (!realSize) return err(`${p.name} no tiene talle "${size}". Tiene ${p.sizes.join(", ")}`, "talle");
    const counted = parseIntStrict(val(row, "cantidad"));
    if (counted === null || counted < 0) return err(`Cantidad inválida: "${val(row, "cantidad")}"`, "cantidad");
    const k = stockKey(p.id, realSize);
    if (seen.has(k)) return err(`Repetido: ${p.name} talle ${realSize} ya está en la fila ${seen.get(k)}`, "talle");
    seen.set(k, n);

    const delta = counted - (hand.get(k) ?? 0);
    if (!p.trackStock && !turnOn.has(p.id)) {
      turnOn.add(p.id);
      res.warnings.push({ row: n, message: `${p.name} pasa a controlar stock` });
      groups.push([db.update(products).set({ trackStock: true, updatedAt: nowSql() }).where(eq(products.id, p.id))]);
    }
    if (delta === 0) {
      res.skipped++;
      return;
    }
    res.updated++;
    groups.push(stockMoveStmts(db, { productId: p.id, size: realSize, delta, kind: "ajuste", note: "Conteo importado", by }));
  });
  return { result: res, groups };
}

/* Clientas ---------------------------------------------------------------- */

const emailSchema = z.string().email().max(200);

async function planCustomers(db: Db, rows: Row[], dryRun: boolean): Promise<Plan> {
  const res = emptyResult(dryRun);
  const groups: Stmt[][] = [];
  const existing = await db.select().from(customers);
  const byKey = new Map(existing.map((c) => [c.phoneKey, c]));
  const seen = new Map<string, number>();

  rows.forEach((row, i) => {
    const n = rowNum(row, i);
    const err = (message: string, field?: string) => res.errors.push({ row: n, field, message });
    const before = res.errors.length;

    const phone = val(row, "telefono");
    const key = phoneKey(phone);
    if (!phone) return err("Falta el teléfono", "telefono");
    if (key.length < 6 || key.length > 15) return err(`Teléfono inválido: "${phone}"`, "telefono");
    if (seen.has(key)) return err(`Repetida: mismo teléfono que la fila ${seen.get(key)}`, "telefono");
    seen.set(key, n);

    const target = byKey.get(key);
    const name = val(row, "nombre");
    if (!name && !target) err("Falta el nombre", "nombre");
    if (name.length > 80) err("El nombre es demasiado largo (máximo 80)", "nombre");

    const email = val(row, "email");
    if (email && !emailSchema.safeParse(email).success) err(`Email inválido: "${email}"`, "email");

    let department: string | undefined;
    if (val(row, "departamento")) {
      department = departmentMap.get(norm(val(row, "departamento")));
      if (!department) err(`Departamento desconocido: "${val(row, "departamento")}"`, "departamento");
    }
    for (const f of ["ciudad", "direccion", "indicaciones", "notas"]) {
      if (val(row, f).length > 500) err("Texto demasiado largo (máximo 500)", f);
    }
    if (res.errors.length > before) return;

    // Solo lo que vino con valor: una celda vacía no borra.
    const set: Partial<typeof customers.$inferInsert> = {};
    if (name) set.name = name;
    if (email) set.email = email.toLowerCase();
    if (department) set.department = department;
    if (val(row, "ciudad")) set.city = val(row, "ciudad");
    if (val(row, "direccion")) set.address = val(row, "direccion");
    if (val(row, "indicaciones")) set.addressNotes = val(row, "indicaciones");
    if (val(row, "notas")) set.notes = val(row, "notas");

    if (target) {
      res.updated++;
      groups.push([db.update(customers).set({ ...set, phone, updatedAt: nowSql() }).where(eq(customers.id, target.id))]);
    } else {
      res.created++;
      groups.push([db.insert(customers).values({ id: crypto.randomUUID(), name, phone, phoneKey: key, ...set })]);
    }
  });
  return { result: res, groups };
}

/* Ventas ------------------------------------------------------------------ */

async function planOrders(
  db: Db,
  rows: Row[],
  dryRun: boolean,
  skipExisting: boolean,
  actor: { id: string; label: string },
): Promise<Plan> {
  const res = emptyResult(dryRun);
  const groups: Stmt[][] = [];

  const existingOrders = await db.select({ id: orders.id, reference: orders.reference }).from(orders);
  const existingRefs = new Set<string>();
  for (const o of existingOrders) {
    existingRefs.add(norm(o.id));
    if (o.reference) existingRefs.add(norm(o.reference));
  }
  const catalog = await db.select({ id: products.id, slug: products.slug, name: products.name, priceCents: products.priceCents }).from(products);
  const productBySlug = new Map(catalog.map((p) => [p.slug, p]));
  const productByName = new Map(catalog.map((p) => [norm(p.name), p]));
  const customerRows = await db.select({ id: customers.id, phoneKey: customers.phoneKey }).from(customers);
  const customerByKey = new Map(customerRows.map((c) => [c.phoneKey, c.id]));

  // Agrupar por número, respetando el orden del archivo.
  const byNumber = new Map<string, { rows: Row[]; first: number; idx: number[] }>();
  rows.forEach((row, i) => {
    const number = val(row, "numero");
    if (!number) {
      res.errors.push({ row: rowNum(row, i), field: "numero", message: "Falta el número de la venta" });
      return;
    }
    if (number.length > 60) {
      res.errors.push({ row: rowNum(row, i), field: "numero", message: "El número es demasiado largo (máximo 60)" });
      return;
    }
    const g = byNumber.get(norm(number)) ?? { rows: [], first: rowNum(row, i), idx: [] };
    g.rows.push(row);
    g.idx.push(i);
    byNumber.set(norm(number), g);
  });

  for (const [, g] of byNumber) {
    const head = (key: string) => {
      for (const r of g.rows) if (val(r, key)) return val(r, key);
      return "";
    };
    const n = g.first;
    const err = (message: string, field?: string) => res.errors.push({ row: n, field, message });
    const before = res.errors.length;
    const number = val(g.rows[0]!, "numero");

    if (existingRefs.has(norm(number))) {
      if (skipExisting) {
        res.skipped++;
        continue;
      }
      err(`La venta "${number}" ya existe. Marcá "Saltear las que ya existen" para seguir sin ella.`, "numero");
      continue;
    }

    const date = parseDate(head("fecha"));
    if (!head("fecha")) err("Falta la fecha", "fecha");
    else if (!date) err(`Fecha inválida: "${head("fecha")}". Usá día/mes/año`, "fecha");

    const name = head("clienta");
    if (!name) err("Falta el nombre de la clienta", "clienta");
    else if (name.length > 80) err("El nombre es demasiado largo (máximo 80)", "clienta");
    const phone = head("telefono");
    const key = phoneKey(phone);
    if (!phone) err("Falta el teléfono", "telefono");
    else if (key.length < 6 || key.length > 15) err(`Teléfono inválido: "${phone}"`, "telefono");

    let status: OrderStatus = "entregada";
    if (head("estado")) {
      const s = statusMap.get(norm(head("estado")));
      if (!s) err(`Estado desconocido: "${head("estado")}"`, "estado");
      else status = s;
    }
    let source: OrderSource = "otro";
    if (head("canal")) {
      const s = sourceMap.get(norm(head("canal")));
      if (!s) err(`Canal desconocido: "${head("canal")}"`, "canal");
      else source = s;
    }
    let method = "otro";
    if (head("medio_pago")) {
      const m = methodMap.get(norm(head("medio_pago")));
      if (!m) err(`Medio de pago desconocido: "${head("medio_pago")}"`, "medio_pago");
      else method = m;
    }
    const note = head("nota");
    if (note.length > 500) err("La nota es demasiado larga (máximo 500)", "nota");

    // Líneas.
    const lines: { productId: string | null; name: string; size: string; qty: number; unit: number }[] = [];
    g.rows.forEach((r, j) => {
      const rn = rowNum(r, g.idx[j]!);
      const lineErr = (message: string, field?: string) => res.errors.push({ row: rn, field, message });
      const prodRaw = val(r, "producto");
      if (!prodRaw) return lineErr("Falta el producto", "producto");
      if (prodRaw.length > 100) return lineErr("El nombre del producto es demasiado largo (máximo 100)", "producto");
      const product = productBySlug.get(slugify(prodRaw)) ?? productByName.get(norm(prodRaw));
      if (!product) res.warnings.push({ row: rn, field: "producto", message: `"${prodRaw}" no está en el catálogo: queda solo el nombre` });
      const qty = val(r, "cantidad") ? parseIntStrict(val(r, "cantidad")) : 1;
      if (qty === null || qty < 1 || qty > 999) return lineErr(`Cantidad inválida: "${val(r, "cantidad")}"`, "cantidad");
      let unit = product?.priceCents ?? null;
      if (val(r, "precio")) {
        const p = parseMoneyCents(val(r, "precio"));
        if (p === null || p < 0) return lineErr(`Precio inválido: "${val(r, "precio")}"`, "precio");
        unit = p;
      }
      if (unit === null) return lineErr("Falta el precio (el producto no está en el catálogo)", "precio");
      const size = val(r, "talle") || "Único";
      if (size.length > 20) return lineErr("Talle demasiado largo (máximo 20)", "talle");
      lines.push({ productId: product?.id ?? null, name: product?.name ?? prodRaw, size, qty, unit });
    });

    const total = lines.reduce((s, l) => s + l.unit * l.qty, 0);
    let paid = 0;
    const paidRaw = head("cobrado");
    if (paidRaw) {
      const b = parseBool(paidRaw);
      if (b !== null) paid = b ? total : 0;
      else {
        const amount = parseMoneyCents(paidRaw);
        if (amount === null || amount < 0) err(`"${paidRaw}" no es Sí, No ni un monto`, "cobrado");
        else if (amount > total) err(`Lo cobrado (${amount / 100}) es más que el total de la venta (${total / 100})`, "cobrado");
        else paid = amount;
      }
    }
    if (res.errors.length > before || !date) continue;

    const at = `${date} 12:00:00`;
    const orderId = crypto.randomUUID();
    const stmts: Stmt[] = [];
    let customerId = customerByKey.get(key);
    if (!customerId) {
      customerId = crypto.randomUUID();
      customerByKey.set(key, customerId);
      stmts.push(db.insert(customers).values({ id: customerId, name, phone, phoneKey: key, createdAt: at, updatedAt: at }));
    }
    stmts.push(
      db.insert(orders).values({
        id: orderId,
        status,
        paymentStatus: paymentStatusFor(paid, total),
        source,
        customerId,
        customerName: name,
        customerPhone: phone,
        customerNote: note || null,
        totalCents: total,
        reference: number,
        // Lo importado de otro sistema ya viene facturado allá.
        invoiceStatus: number ? "facturada" : "sin_facturar",
        createdAt: at,
        updatedAt: at,
      }),
    );
    for (const l of lines) {
      stmts.push(
        db.insert(orderItems).values({
          id: crypto.randomUUID(),
          orderId,
          productId: l.productId,
          productNameSnapshot: l.name,
          unitPriceCentsSnapshot: l.unit,
          size: l.size,
          quantity: l.qty,
          subtotalCents: l.unit * l.qty,
        }),
      );
    }
    if (paid > 0) {
      stmts.push(
        db.insert(payments).values({
          id: crypto.randomUUID(),
          orderId,
          method,
          amountCents: paid,
          status: "aprobado",
          reference: number,
          note: "Importado desde Excel",
          createdBy: actor.id,
          createdAt: at,
          updatedAt: at,
        }),
      );
    }
    stmts.push(
      db.insert(orderEvents).values({
        id: crypto.randomUUID(),
        orderId,
        kind: "sistema",
        message: `Venta importada desde Excel por ${actor.label}`,
        adminUserId: actor.id,
      }),
    );
    existingRefs.add(norm(number));
    res.created++;
    groups.push(stmts);
  }
  return { result: res, groups };
}

/** Graba de a tandas, sin partir los registros de una misma venta. */
async function execute(db: Db, groups: Stmt[][]): Promise<void> {
  let batch: Stmt[] = [];
  const flush = async () => {
    if (batch.length) await db.batch(batch as [Stmt, ...Stmt[]]);
    batch = [];
  };
  for (const g of groups) {
    if (batch.length + g.length > 80) await flush();
    batch.push(...g);
  }
  await flush();
}

adminDataRoutes.post("/import/:entity", async (c) => {
  const entity = c.req.param("entity") as ImportEntity;
  if (!(entity in IMPORT_ENTITIES)) return c.json({ error: "No se puede importar eso" }, 404);
  const parsed = importBody.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const { rows, dryRun, skipExisting, fileName } = parsed.data;

  const db = createDb(c.env.DB);
  const admin = c.get("admin");
  const plan =
    entity === "productos"
      ? await planProducts(db, rows, dryRun)
      : entity === "clientas"
        ? await planCustomers(db, rows, dryRun)
        : entity === "inventario"
          ? await planInventory(db, rows, dryRun, admin.adminUserId)
          : await planOrders(db, rows, dryRun, !!skipExisting, { id: admin.adminUserId, label: admin.adminName ?? admin.adminEmail });

  const r = plan.result;
  r.errors.sort((a, b) => a.row - b.row);
  r.warnings.sort((a, b) => a.row - b.row);
  r.ok = r.errors.length === 0;
  // Los errores se cortan a 200 para no mandar respuestas enormes.
  const totalErrors = r.errors.length;
  r.errors = r.errors.slice(0, 200);
  r.warnings = r.warnings.slice(0, 200);
  if (totalErrors > 200) r.errors.push({ row: 0, message: `…y ${totalErrors - 200} errores más` });

  if (!dryRun && r.ok) {
    await execute(db, plan.groups);
    await audit(db, {
      actorId: admin.adminUserId,
      actorEmail: admin.adminEmail,
      action: "importacion",
      entity,
      detail: `${fileName ?? "archivo"}: ${r.created} nuevos, ${r.updated} actualizados, ${r.skipped} salteados`,
      ip: clientIp(c.req.raw.headers),
    });
  }
  return c.json(r satisfies ImportResult);
});

/* Exportar ---------------------------------------------------------------- */

const cents = (v: number | null | undefined) => (v === null || v === undefined ? null : v / 100);
const day = (v: string | null | undefined) => (v ? v.slice(0, 10) : null);

function dateRange(column: SQL | Parameters<typeof gte>[0], from?: string, to?: string): SQL[] {
  const out: SQL[] = [];
  const f = from ? parseDate(from) : null;
  const t = to ? parseDate(to) : null;
  if (f) out.push(gte(column as never, f));
  if (t) {
    const next = new Date(`${t}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    out.push(lt(column as never, next.toISOString().slice(0, 10)));
  }
  return out;
}

const productColumns: ExportColumn[] = IMPORT_ENTITIES.productos.fields.map((f) =>
  f.key === "precio" || f.key === "costo"
    ? { key: f.key, label: f.label, type: "money" }
    : f.key === "stock_minimo"
      ? { key: f.key, label: f.label, type: "number" }
      : { key: f.key, label: f.label },
);

adminDataRoutes.get("/export/:entity", async (c) => {
  const entity = c.req.param("entity") as ExportEntity;
  if (!(entity in EXPORT_ENTITIES)) return c.json({ error: "No se puede exportar eso" }, 404);
  const from = c.req.query("from");
  const to = c.req.query("to");
  const db = createDb(c.env.DB);
  let columns: ExportColumn[];
  let rows: Record<string, string | number | null>[];

  if (entity === "productos") {
    const list = await db.select().from(products).orderBy(asc(products.name));
    columns = productColumns;
    rows = list.map((p) => ({
      codigo: p.slug,
      nombre: p.name,
      categoria: CATEGORY_LABELS[p.category],
      coleccion: COLLECTIONS.find((x) => x.slug === p.collection)?.name ?? "",
      precio: cents(p.priceCents),
      talles: p.sizes.join(", "),
      descripcion: p.description ?? "",
      activo: p.active ? "Sí" : "No",
      costo: cents(p.costCents),
      controla_stock: p.trackStock ? "Sí" : "No",
      stock_minimo: p.minStock,
    }));
  } else if (entity === "inventario") {
    const [list, hand, res] = await Promise.all([
      db.select().from(products).where(eq(products.trackStock, true)).orderBy(asc(products.name)),
      onHand(db),
      reserved(db),
    ]);
    columns = [
      { key: "producto", label: "Producto" },
      { key: "nombre", label: "Nombre" },
      { key: "talle", label: "Talle" },
      { key: "cantidad", label: "Cantidad contada", type: "number" },
      { key: "reservado", label: "Reservado", type: "number" },
      { key: "disponible", label: "Disponible", type: "number" },
      { key: "costo", label: "Costo unitario", type: "money" },
      { key: "valor", label: "Valor a costo", type: "money" },
    ];
    rows = list.flatMap((p) =>
      p.sizes.map((size) => {
        const k = stockKey(p.id, size);
        const h = hand.get(k) ?? 0;
        const r = res.get(k) ?? 0;
        return {
          producto: p.slug,
          nombre: p.name,
          talle: size,
          cantidad: h,
          reservado: r,
          disponible: h - r,
          costo: cents(p.costCents),
          valor: p.costCents != null ? cents(Math.max(h, 0) * p.costCents) : null,
        };
      }),
    );
  } else if (entity === "facturas") {
    const list = await db
      .select({ i: invoices, l: invoiceLines, item: orderItems, o: orders })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .innerJoin(orderItems, eq(orderItems.id, invoiceLines.orderItemId))
      .innerJoin(orders, eq(orders.id, invoices.orderId))
      .where(and(...dateRange(invoices.createdAt, from, to)))
      .orderBy(asc(invoices.number));
    columns = [
      { key: "numero", label: "Factura" },
      { key: "cfe", label: "N.º CFE" },
      { key: "fecha", label: "Fecha", type: "date" },
      { key: "estado", label: "Estado" },
      { key: "venta", label: "Venta" },
      { key: "clienta", label: "Clienta" },
      { key: "telefono", label: "Teléfono" },
      { key: "producto", label: "Producto" },
      { key: "talle", label: "Talle" },
      { key: "cantidad", label: "Cantidad", type: "number" },
      { key: "precio", label: "Precio unitario", type: "money" },
      { key: "subtotal", label: "Subtotal", type: "money" },
      { key: "total", label: "Total factura", type: "money" },
      { key: "motivo", label: "Motivo de anulación" },
    ];
    rows = list.map(({ i, l, item, o }) => ({
      numero: i.number,
      cfe: i.externalNumber ?? "",
      fecha: day(i.createdAt),
      estado: i.status === "anulada" ? "Anulada" : "Emitida",
      venta: o.reference ?? o.id,
      clienta: o.customerName,
      telefono: o.customerPhone,
      producto: item.productNameSnapshot,
      talle: item.size,
      cantidad: l.quantity,
      precio: cents(l.unitPriceCents),
      subtotal: cents(l.subtotalCents),
      total: cents(i.totalCents),
      motivo: i.cancelReason ?? "",
    }));
  } else if (entity === "clientas") {
    const list = await db
      .select({
        c: customers,
        compras: sql<number>`(select count(*) from orders o where o.customer_id = ${customers.id} and o.status != 'cancelada')`,
        total: sql<number>`(select coalesce(sum(o.total_cents), 0) from orders o where o.customer_id = ${customers.id} and o.status != 'cancelada')`,
        ultima: sql<string | null>`(select max(o.created_at) from orders o where o.customer_id = ${customers.id})`,
      })
      .from(customers)
      .orderBy(asc(customers.name));
    columns = [
      ...IMPORT_ENTITIES.clientas.fields.map((f) => ({ key: f.key, label: f.label })),
      { key: "compras", label: "Compras", type: "number" },
      { key: "total", label: "Total comprado", type: "money" },
      { key: "ultima", label: "Última compra", type: "date" },
    ];
    rows = list.map(({ c: x, compras, total, ultima }) => ({
      telefono: x.phone,
      nombre: x.name,
      email: x.email ?? "",
      departamento: x.department ?? "",
      ciudad: x.city ?? "",
      direccion: x.address ?? "",
      indicaciones: x.addressNotes ?? "",
      notas: x.notes ?? "",
      compras,
      total: cents(total),
      ultima: day(ultima),
    }));
  } else if (entity === "ventas") {
    const list = await db
      .select({
        o: orders,
        i: orderItems,
        slug: products.slug,
        cobrado: sql<number>`(select coalesce(sum(p.amount_cents), 0) from payments p where p.order_id = ${orders.id} and p.status = 'aprobado')`,
        medio: sql<string | null>`(select p.method from payments p where p.order_id = ${orders.id} and p.status = 'aprobado' order by p.created_at desc limit 1)`,
        entrega: sql<string | null>`(select d.status from deliveries d where d.order_id = ${orders.id} order by d.created_at desc limit 1)`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .leftJoin(products, eq(products.id, orderItems.productId))
      .where(and(...dateRange(orders.createdAt, from, to)))
      .orderBy(asc(orders.createdAt), asc(orders.id));
    columns = [
      { key: "numero", label: "Número" },
      { key: "fecha", label: "Fecha", type: "date" },
      { key: "clienta", label: "Clienta" },
      { key: "telefono", label: "Teléfono" },
      { key: "producto", label: "Producto" },
      { key: "codigo_producto", label: "Código producto" },
      { key: "talle", label: "Talle" },
      { key: "cantidad", label: "Cantidad", type: "number" },
      { key: "precio", label: "Precio unitario", type: "money" },
      { key: "subtotal", label: "Subtotal", type: "money" },
      { key: "total", label: "Total venta", type: "money" },
      { key: "estado", label: "Estado" },
      { key: "cobrado", label: "Cobrado", type: "money" },
      { key: "estado_cobro", label: "Estado de cobro" },
      { key: "medio_pago", label: "Medio de pago" },
      { key: "canal", label: "Canal" },
      { key: "entrega", label: "Entrega" },
      { key: "nota", label: "Nota" },
    ];
    rows = list.map(({ o, i, slug, cobrado, medio, entrega }) => ({
      numero: o.reference ?? o.id,
      fecha: day(o.createdAt),
      clienta: o.customerName,
      telefono: o.customerPhone,
      producto: i.productNameSnapshot,
      codigo_producto: slug ?? "",
      talle: i.size,
      cantidad: i.quantity,
      precio: cents(i.unitPriceCentsSnapshot),
      subtotal: cents(i.subtotalCents),
      total: cents(o.totalCents),
      estado: ORDER_STATUS_LABELS[o.status as OrderStatus] ?? o.status,
      cobrado: cents(cobrado),
      estado_cobro: ORDER_PAYMENT_LABELS[o.paymentStatus],
      medio_pago: medio ? paymentMethodLabel(medio) : "",
      canal: ORDER_SOURCE_LABELS[o.source as OrderSource] ?? o.source,
      entrega: entrega ? DELIVERY_STATUS_LABELS[entrega as DeliveryStatus] : "",
      nota: o.customerNote ?? "",
    }));
  } else if (entity === "cobros") {
    const list = await db
      .select({ p: payments, o: orders })
      .from(payments)
      .innerJoin(orders, eq(orders.id, payments.orderId))
      .where(and(...dateRange(payments.createdAt, from, to)))
      .orderBy(asc(payments.createdAt));
    columns = [
      { key: "fecha", label: "Fecha", type: "date" },
      { key: "venta", label: "Venta" },
      { key: "clienta", label: "Clienta" },
      { key: "medio", label: "Medio" },
      { key: "monto", label: "Monto", type: "money" },
      { key: "estado", label: "Estado" },
      { key: "referencia", label: "Referencia" },
      { key: "nota", label: "Nota" },
    ];
    rows = list.map(({ p, o }) => ({
      fecha: day(p.createdAt),
      venta: o.reference ?? o.id,
      clienta: o.customerName,
      medio: paymentMethodLabel(p.method),
      monto: cents(p.amountCents),
      estado: PAYMENT_RECORD_LABELS[p.status],
      referencia: p.reference ?? "",
      nota: p.note ?? "",
    }));
  } else {
    const list = await db
      .select({ d: deliveries, o: orders })
      .from(deliveries)
      .innerJoin(orders, eq(orders.id, deliveries.orderId))
      .where(and(...dateRange(deliveries.createdAt, from, to)))
      .orderBy(asc(deliveries.createdAt));
    columns = [
      { key: "fecha", label: "Creada", type: "date" },
      { key: "venta", label: "Venta" },
      { key: "destinataria", label: "Destinataria" },
      { key: "telefono", label: "Teléfono" },
      { key: "metodo", label: "Método" },
      { key: "estado", label: "Estado" },
      { key: "departamento", label: "Departamento" },
      { key: "ciudad", label: "Ciudad o barrio" },
      { key: "direccion", label: "Dirección" },
      { key: "empresa", label: "Empresa" },
      { key: "seguimiento", label: "Seguimiento" },
      { key: "costo", label: "Costo", type: "money" },
      { key: "entregada", label: "Entregada el", type: "date" },
    ];
    rows = list.map(({ d, o }) => ({
      fecha: day(d.createdAt),
      venta: o.reference ?? o.id,
      destinataria: d.recipientName,
      telefono: d.recipientPhone,
      metodo: deliveryMethodLabel(d.method),
      estado: DELIVERY_STATUS_LABELS[d.status as DeliveryStatus],
      departamento: d.department ?? "",
      ciudad: d.city ?? "",
      direccion: d.address ?? "",
      empresa: d.carrier ?? "",
      seguimiento: d.trackingCode ?? "",
      costo: cents(d.costCents),
      entregada: day(d.deliveredAt),
    }));
  }

  const admin = c.get("admin");
  await audit(db, {
    actorId: admin.adminUserId,
    actorEmail: admin.adminEmail,
    action: "exportacion",
    entity,
    detail: `${rows.length} filas${from || to ? ` (${from ?? "…"} a ${to ?? "…"})` : ""}`,
    ip: clientIp(c.req.raw.headers),
  });
  return c.json({ columns, rows });
});
