# Integraciones del backoffice

El backoffice se conecta con otros sistemas de tres formas. De la más simple a la que
requiere más código:

1. **Webhooks salientes**: Pepy avisa a otro sistema cada vez que pasa algo. Se configuran
   desde el panel, sin tocar código (Ajustes → Integraciones).
2. **Pasarelas de pago**: Mercado Pago y similares. Un adaptador por pasarela.
3. **Servicios de envío**: PedidosYa, agencias. Un adaptador por servicio.

Mientras una pasarela o un servicio no tenga su adaptador, se usa en modo manual: el cobro
o la entrega se cargan desde el panel con el número de operación o el código de seguimiento.
El resto del sistema no cambia cuando se conecta: los pagos y las entregas automáticos son
las mismas filas, con `externalId` para cruzarlas.

## 1. Webhooks salientes

Cada aviso es un `POST` con JSON:

```json
{
  "id": "6a1f…",
  "event": "order.created",
  "createdAt": "2026-12-10T14:03:00.000Z",
  "data": { "order": { … }, "items": [ … ], "customer": { … }, "payments": [ … ], "deliveries": [ … ] }
}
```

Eventos: `order.created`, `order.status_changed`, `payment.recorded`, `payment.voided`,
`delivery.created`, `delivery.status_changed`. El botón **Probar** manda un evento `ping`.

Cabeceras:

| Cabecera | Qué es |
|---|---|
| `X-Pepy-Event` | El evento |
| `X-Pepy-Delivery` | Id único del aviso (para no procesarlo dos veces) |
| `X-Pepy-Timestamp` | Segundos Unix |
| `X-Pepy-Signature` | `sha256=` + HMAC-SHA256 en hex de `${timestamp}.${cuerpo}` con la clave del webhook |

Quien recibe tiene que verificar la firma y descartar avisos con más de 5 minutos:

```js
import crypto from "node:crypto";

function verify(rawBody, headers, secret) {
  const ts = headers["x-pepy-timestamp"];
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(`${ts}.${rawBody}`).digest("hex");
  const got = headers["x-pepy-signature"] ?? "";
  return got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}
```

Los avisos no se reintentan: si el destino falla, queda en el registro del webhook (botón
**Registro**) y la venta sigue igual. Si un sistema necesita estar siempre al día, que use
el id del aviso para no duplicar y que pida el estado completo cuando le falte algo.

Solo se aceptan URLs `https://`.

## 2. Conectar una pasarela de pago

1. Crear `src/worker/integrations/payments/<pasarela>.ts` que implemente `PaymentGateway`
   (`src/worker/integrations/types.ts`):
   - `createPaymentLink`: crea el cobro y devuelve el link para la clienta.
   - `handleNotification`: recibe el aviso de la pasarela, **verifica la firma y vuelve a
     consultar el pago a su API**. Nunca dar un pago por bueno por lo que diga el cuerpo
     del aviso.
2. Agregar la ruta pública que recibe los avisos (p. ej. `POST /api/pagos/mercadopago`) y
   que, con lo que devuelve el adaptador, cree o actualice la fila en `payments` y llame a
   `recomputePaymentStatus`.
3. Cargar la clave: `npx wrangler secret put MERCADOPAGO_ACCESS_TOKEN`. La pantalla de
   Integraciones lo muestra como conectado.

Para Mercado Pago (Uruguay) la integración es Checkout Pro: se crea una "preferencia" con
los productos y la referencia de la venta, y las notificaciones llegan por webhook con la
cabecera `x-signature`, que se valida con la clave secreta de la aplicación.

## 3. Conectar un servicio de envíos

Igual que una pasarela, con `ShippingProvider`: `quote`, `createShipment` y
`handleNotification`. La entrega se crea en `deliveries` con `externalId`, y los cambios de
estado que avise el servicio pasan por la misma lógica que los botones del tablero (al
quedar entregada, la venta se marca entregada).

PedidosYa, DAC y UES no publican una API abierta: hay que pedir el acceso comercial. Con
la documentación que den, el adaptador es un archivo.
