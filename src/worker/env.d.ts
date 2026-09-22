/**
 * `wrangler types` genera `Env` a partir de wrangler.jsonc, así que sólo
 * incluye los bindings y las vars declaradas ahí. Los secretos se cargan con
 * `wrangler secret put` y no figuran en la config, por lo que hay que
 * declararlos acá para que TypeScript los conozca.
 *
 * Es opcional a propósito: docs/DEPLOY.md permite desplegar sin configurarlo
 * —el sitio funciona igual, sólo que no se manda el aviso por email— y
 * EmailNotificationChannel ya contempla que falte.
 */
interface Env {
  RESEND_API_KEY?: string;
}
