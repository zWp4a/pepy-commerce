# Seguridad del backoffice

Qué protege el panel y qué conviene hacer a mano. Para el detalle técnico, el código
está en `src/worker/routes/auth.ts`, `src/worker/routes/admin-me.ts` y
`src/worker/middleware/`.

## Lo que ya hace solo

| Riesgo | Cómo se cubre |
|---|---|
| Adivinar la contraseña | 10 intentos por minuto por IP y por cuenta. A los 5 fallidos seguidos la cuenta se bloquea 15 minutos. El mensaje de error es el mismo exista o no el email. |
| Contraseña robada | Verificación en 2 pasos (TOTP) opcional por usuario, con 10 códigos de recuperación de un solo uso. Un código ya usado no sirve de nuevo. |
| Sesión olvidada abierta | Se cierra a las 12 h sin uso y a los 7 días siempre. Cambiar la contraseña o activar 2 pasos cierra las demás sesiones. Desactivar un usuario lo saca en el próximo clic. |
| Que otro sitio actúe con tu sesión (CSRF) | Cookie `HttpOnly`, `Secure`, `SameSite=Strict`, más el encabezado `X-Pepy-Admin` en toda escritura. |
| Inyectar código en la página (XSS) | Content-Security-Policy estricta: solo scripts propios. React escapa todo lo que muestra. |
| Meter el panel en un iframe | `X-Frame-Options: DENY` y `frame-ancestors 'none'`. |
| Datos del panel en cachés | `Cache-Control: no-store` en `/admin` y en la API del panel. |
| Ver o bajar datos de clientas en volumen | Importar, exportar, usuarios, integraciones y actividad son solo para Administración. Cada exportación queda registrada. |
| Un Excel con trampa | El archivo se lee en el navegador con tope de tamaño; al servidor llegan filas, que se validan una por una. Lo exportado nunca lleva fórmulas. |
| Webhooks hacia la red interna | Solo `https://` a direcciones públicas. |
| Pedidos gigantes | Límite de tamaño en login (16 KB) e importación (3 MB). |
| Errores que muestran el código | El servidor responde un mensaje genérico; el detalle queda en los logs de Cloudflare. |

Los encabezados de seguridad están en dos lugares que tienen que coincidir:
`src/worker/middleware/security-headers.ts` (lo que pasa por el worker) y
`public/_headers` (la tienda y el panel como archivos).

## Lo que conviene hacer

1. **Activar la verificación en 2 pasos** en cada usuario de Administración: *Mi cuenta →
   Verificación en 2 pasos*. Guardar los códigos de recuperación fuera del celular.
2. **Cambiar la contraseña inicial** que les dieron al crearles el usuario.
3. **Mirar Actividad cada tanto**: intentos fallidos repetidos o ingresos desde IPs raras.
4. **Backup antes de cada migración**: `npx wrangler d1 export pepy-db --remote --output=backup.sql`.
5. Opcional, una capa más: **Cloudflare Access** (Zero Trust, gratis hasta 50 personas)
   delante de `/admin*` y `/api/admin/*`. Pide entrar con el email antes de llegar al
   login. Se configura en el dashboard de Cloudflare, sin tocar el código.
