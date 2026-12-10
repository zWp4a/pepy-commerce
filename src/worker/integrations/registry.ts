import { PAYMENT_METHODS } from "../../shared/payments";
import { DELIVERY_METHODS } from "../../shared/deliveries";

/**
 * Estado de las integraciones, para la pantalla de Integraciones.
 *
 * Un medio "pasarela" o un método de envío con API queda conectado cuando
 * su secreto está cargado en Cloudflare (`npx wrangler secret put NOMBRE`).
 * El adaptador de cada uno va en payments/ o shipping/ con la interfaz de
 * types.ts; mientras no exista, el medio funciona en modo manual.
 */

function hasSecret(env: Env, name: string | undefined): boolean {
  if (!name) return false;
  const value = (env as unknown as Record<string, unknown>)[name];
  return typeof value === "string" && value.length > 0;
}

export function integrationsStatus(env: Env) {
  return {
    payments: PAYMENT_METHODS.map((m) => ({
      ...m,
      mode: m.kind === "manual" ? "manual" : hasSecret(env, "secret" in m ? m.secret : undefined) ? "conectado" : "sin_conectar",
    })),
    deliveries: DELIVERY_METHODS.map((m) => ({
      ...m,
      mode: "secret" in m ? (hasSecret(env, m.secret) ? "conectado" : "sin_conectar") : "manual",
    })),
    notifications: {
      email: hasSecret(env, "RESEND_API_KEY"),
    },
  };
}
