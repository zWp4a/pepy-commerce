import { Hono } from "hono";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import type { AdminVariables } from "../middleware/require-admin";
import { createDb } from "../db/client";
import { webhookEndpoints, webhookLog } from "../db/schema";
import { WEBHOOK_EVENTS } from "../../shared/webhooks";
import { integrationsStatus } from "../integrations/registry";
import { newSecret, ping, recentLog } from "../integrations/webhooks";

type Ctx = { Bindings: Env; Variables: AdminVariables };
export const adminIntegrationsRoutes = new Hono<Ctx>();

adminIntegrationsRoutes.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const endpoints = await db.select().from(webhookEndpoints).orderBy(desc(webhookEndpoints.createdAt));
  const lastByEndpoint = await Promise.all(endpoints.map((e) => recentLog(db, e.id, 1)));
  return c.json({
    ...integrationsStatus(c.env),
    webhooks: endpoints.map((e, i) => ({ ...e, last: lastByEndpoint[i]?.[0] ?? null })),
  });
});

const urlSchema = z
  .string()
  .trim()
  .url("URL inválida")
  .max(500)
  .refine((u) => u.startsWith("https://"), "La URL tiene que empezar con https://");

adminIntegrationsRoutes.post("/webhooks", async (c) => {
  const parsed = z
    .object({
      url: urlSchema,
      description: z.string().trim().max(120).optional().or(z.literal("")),
      events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, "Elegí al menos un evento"),
    })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const db = createDb(c.env.DB);
  const id = crypto.randomUUID();
  await db.insert(webhookEndpoints).values({
    id,
    url: parsed.data.url,
    description: parsed.data.description || null,
    events: parsed.data.events,
    secret: newSecret(),
  });
  return c.json({ id }, 201);
});

adminIntegrationsRoutes.patch("/webhooks/:id", async (c) => {
  const parsed = z
    .object({
      url: urlSchema.optional(),
      description: z.string().trim().max(120).optional(),
      events: z.array(z.enum(WEBHOOK_EVENTS)).min(1).optional(),
      active: z.boolean().optional(),
      rotateSecret: z.boolean().optional(),
    })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos" }, 400);
  const { rotateSecret, ...rest } = parsed.data;
  const db = createDb(c.env.DB);
  const result = await db
    .update(webhookEndpoints)
    .set({ ...rest, ...(rotateSecret ? { secret: newSecret() } : {}) })
    .where(eq(webhookEndpoints.id, c.req.param("id")))
    .returning({ id: webhookEndpoints.id });
  if (result.length === 0) return c.json({ error: "Webhook no encontrado" }, 404);
  return c.json({ ok: true });
});

adminIntegrationsRoutes.delete("/webhooks/:id", async (c) => {
  const db = createDb(c.env.DB);
  await db.delete(webhookEndpoints).where(eq(webhookEndpoints.id, c.req.param("id")));
  return c.json({ ok: true });
});

adminIntegrationsRoutes.post("/webhooks/:id/test", async (c) => {
  const db = createDb(c.env.DB);
  const [endpoint] = await db.select().from(webhookEndpoints).where(eq(webhookEndpoints.id, c.req.param("id"))).limit(1);
  if (!endpoint) return c.json({ error: "Webhook no encontrado" }, 404);
  return c.json(await ping(db, endpoint));
});

adminIntegrationsRoutes.get("/webhooks/:id/log", async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db
    .select()
    .from(webhookLog)
    .where(eq(webhookLog.endpointId, c.req.param("id")))
    .orderBy(desc(webhookLog.createdAt))
    .limit(50);
  return c.json({ log: rows });
});
