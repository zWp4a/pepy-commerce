import { and, desc, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { webhookEndpoints, webhookLog } from "../db/schema";
import type { WebhookEvent } from "../../shared/webhooks";

/**
 * Webhooks salientes.
 *
 * Cada evento se manda a los destinos activos que lo pidieron, como POST con
 * JSON. Firma: HMAC-SHA256 del texto `${timestamp}.${cuerpo}` con el secreto
 * del destino, en hex, en `X-Pepy-Signature: sha256=<hex>`. Quien recibe
 * recalcula la firma y descarta lo que tenga más de 5 minutos.
 *
 * Nunca frena la operación: se corre con waitUntil, con un límite de tiempo,
 * y el resultado queda en webhook_log para verlo desde el panel.
 */

const TIMEOUT_MS = 8000;

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sign(secret: string, timestamp: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${body}`));
  return `sha256=${toHex(mac)}`;
}

export function newSecret(): string {
  return `whsec_${toHex(crypto.getRandomValues(new Uint8Array(24)).buffer)}`;
}

async function deliver(
  db: Db,
  endpoint: { id: string; url: string; secret: string },
  event: WebhookEvent | "ping",
  data: unknown,
): Promise<{ ok: boolean; statusCode: number | null; error: string | null }> {
  const deliveryId = crypto.randomUUID();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const body = JSON.stringify({ id: deliveryId, event, createdAt: new Date().toISOString(), data });
  const started = Date.now();
  let statusCode: number | null = null;
  let error: string | null = null;

  try {
    const res = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Pepy-Webhooks/1",
        "X-Pepy-Event": event,
        "X-Pepy-Delivery": deliveryId,
        "X-Pepy-Timestamp": timestamp,
        "X-Pepy-Signature": await sign(endpoint.secret, timestamp, body),
      },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    statusCode = res.status;
    if (!res.ok) error = `Respondió ${res.status}`;
  } catch (err) {
    error = err instanceof Error ? err.message : "No se pudo conectar";
  }

  const ok = error === null;
  await db.insert(webhookLog).values({
    id: deliveryId,
    endpointId: endpoint.id,
    event,
    statusCode,
    ok,
    error,
    durationMs: Date.now() - started,
  });
  return { ok, statusCode, error };
}

/** Avisa un evento a todos los destinos suscritos. Pensado para waitUntil. */
export async function emit(db: Db, event: WebhookEvent, data: unknown): Promise<void> {
  const endpoints = await db.select().from(webhookEndpoints).where(eq(webhookEndpoints.active, true));
  const targets = endpoints.filter((e) => e.events.includes(event));
  await Promise.allSettled(targets.map((e) => deliver(db, e, event, data)));
}

export async function ping(db: Db, endpoint: { id: string; url: string; secret: string }) {
  return deliver(db, endpoint, "ping", { message: "Prueba desde el panel de Pepy" });
}

export async function recentLog(db: Db, endpointId: string, limit = 20) {
  return db
    .select()
    .from(webhookLog)
    .where(and(eq(webhookLog.endpointId, endpointId)))
    .orderBy(desc(webhookLog.createdAt))
    .limit(limit);
}
