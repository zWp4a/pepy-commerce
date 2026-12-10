# Cómo publicar Pepy en tu cuenta de Cloudflare

Todo el desarrollo hasta acá se probó en local. Este es el único tramo que tenés que
correr vos, porque necesita tus credenciales reales de Cloudflare — el agente no tiene
acceso a tu cuenta.

**Importante:** el proyecto se llama `pepy` en `wrangler.jsonc` (`"name": "pepy"`). Si tu
cuenta de Cloudflare tiene el mismo subdominio que ya usa `pepy.gonzalez2vecesz.workers.dev`,
desplegar con ese mismo nombre **va a reemplazar el sitio que está en vivo ahora mismo**
(el catálogo estático sin panel ni pedidos). Si preferís probar primero sin tocar el sitio
actual, cambiá `"name"` por algo como `"pepy-staging"` en `wrangler.jsonc` antes del primer
deploy, revisá todo en esa URL, y recién después volvé a poner `"pepy"` y desplegá de nuevo.

## 1. Iniciar sesión en Cloudflare

```bash
npx wrangler login
```

Se abre el navegador para autorizar el acceso a tu cuenta.

## 2. Crear la base de datos D1 real

```bash
npx wrangler d1 create pepy-db
```

Esto imprime un `database_id`. Copialo y pegalo en `wrangler.jsonc`, reemplazando
`"local-dev-placeholder"`:

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "pepy-db",
    "database_id": "PEGAR_ACÁ_EL_ID_REAL",
    "migrations_dir": "migrations"
  }
]
```

## 3. Aplicar las migraciones y cargar los productos

```bash
npx wrangler d1 migrations apply pepy-db --remote
npx wrangler d1 execute pepy-db --remote --file=./seed/seed-products.sql
```

El segundo comando carga los 6 productos actuales del catálogo (con fotos de muestra).
Podés saltearlo si preferís cargar los productos reales directamente desde el panel admin
una vez publicado.

**Si la base ya existía** (el staging de agosto), el primer comando alcanza: corre solo
las migraciones nuevas. La `0001_fotos_webp` pasa las fotos de muestra a WebP y le da a
Body Alma y a Gift Card su propia foto en vez del collage. No toca productos ni fotos
subidas desde el panel. Si se publica el código antes de correrla, las fotos se siguen
viendo igual (el código resuelve la clave vieja), salvo esos dos productos.

La `0005_facturas_stock` agrega facturas (con numeración propia F-000001), el detalle de
qué se entregó en cada entrega, y el stock por producto y talle con su historial de
movimientos. Solo agrega columnas y tablas: las ventas que ya tenían número de factura quedan
como facturadas y las entregas existentes, como si hubieran llevado todo. Ningún producto
controla stock hasta que lo actives en su ficha, así que nada cambia en la tienda hasta
entonces. **Hay que correrla antes de publicar**: el panel y la tienda leen las columnas
nuevas.

La `0004_seguridad_importacion` agrega el bloqueo por intentos fallidos, la verificación
en 2 pasos, el vencimiento de sesiones por inactividad, el registro de actividad y el
número de factura en las ventas. Solo agrega columnas y tablas. **Hay que correrla antes
de publicar**: el login lee las columnas nuevas y, sin ellas, nadie puede entrar al panel.

La `0003_backoffice` crea clientas, cobros, entregas, el historial de cada venta, los
webhooks y los roles de usuario. Traduce lo que ya había: arma una clienta por teléfono
con sus pedidos, registra un cobro por el total en las ventas que estaban "pagada" o
"entregada", y pasa "pagada" a "confirmada" (ahora el cobro va aparte). Los usuarios que ya
existían quedan como administración. **También hay que correrla antes de publicar.**

La `0002_colecciones` agrega la columna `collection` y reparte las prendas de muestra
en colecciones. **Esta sí hay que correrla antes de publicar el código**: el catálogo
lee esa columna y, sin ella, `/api/products` da error y la tienda se ve vacía.

## 4. Crear el bucket de imágenes (R2)

```bash
npx wrangler r2 bucket create pepy-images
```

## 5. Crear tu usuario administrador

```bash
node scripts/create-admin.mjs tu-email@ejemplo.com "una-contraseña-larga-y-única"
```

Esto imprime un `INSERT ... ON CONFLICT`. Copialo y ejecutalo contra la base remota:

```bash
npx wrangler d1 execute pepy-db --remote --command "PEGAR_AQUÍ_EL_INSERT_QUE_IMPRIMIÓ"
```

Podés correr el mismo script de nuevo en cualquier momento para cambiar la contraseña
(usa el mismo email y actualiza el hash).

## 6. Cargar el secreto de Resend (para el email de aviso por venta)

Creá una cuenta gratis en [resend.com](https://resend.com), conseguí una API key, y:

```bash
npx wrangler secret put RESEND_API_KEY
```

Pegá la key cuando lo pida. Si todavía no tenés cuenta de Resend, podés saltear este paso:
el sitio funciona igual, sólo que no se va a enviar el email de aviso (queda registrado
como "failed" en el panel, sin romper nada).

El remitente (`RESEND_FROM_EMAIL`) y el email que recibe los avisos
(`PEPY_NOTIFICATION_EMAIL`) están en `wrangler.jsonc` → `vars`. Cambialos ahí si hace falta
(por ejemplo, `RESEND_FROM_EMAIL` necesita ser un dominio verificado en Resend).

## 7. Publicar

```bash
npm run deploy
```

Esto compila el sitio y lo sube a `https://pepy.<tu-subdominio>.workers.dev` (o al dominio
que hayas configurado en Cloudflare).

## 8. Probar en producción (checklist)

- [ ] Entrar al sitio público y ver el catálogo.
- [ ] Armar un pedido de prueba y confirmarlo — debe aparecer en `/admin` como venta pendiente.
- [ ] Si cargaste `RESEND_API_KEY`: confirmar que llegó el email a `PEPY_NOTIFICATION_EMAIL`.
- [ ] Entrar a `/admin/login` con el usuario creado en el paso 5.
- [ ] Cambiar el estado de la venta de prueba.
- [ ] Subir una foto real a un producto desde `/admin/products` y verificar que se vea en el sitio público.
- [ ] Revisar el sitio en el celular (responsive).

## Notificaciones por WhatsApp (fase futura)

Hoy el aviso de cada venta llega por email. Cuando tengas lista tu cuenta de WhatsApp
Business API (Meta Cloud API o Twilio), avisame y conectamos un segundo canal de
notificación sin tocar el resto del sistema — está pensado para eso desde el diseño
(`src/worker/services/notifications/`).
