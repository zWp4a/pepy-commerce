/**
 * Contratos para conectar pasarelas de pago y servicios de envío.
 *
 * Cada integración nueva es un archivo que implementa una de estas
 * interfaces (p. ej. payments/mercadopago.ts, shipping/pedidosya.ts) y se
 * registra en registry.ts. El resto del backoffice no cambia: los pagos y
 * las entregas que crean son las mismas filas que se cargan a mano, con
 * `externalId` para cruzarlas con el sistema de afuera.
 */

export type OrderForIntegration = {
  id: string;
  totalCents: number;
  customerName: string;
  customerPhone: string;
  items: { name: string; quantity: number; unitPriceCents: number }[];
};

export interface PaymentGateway {
  /** Coincide con un id de PAYMENT_METHODS. */
  id: string;
  /** Crea el cobro en la pasarela y devuelve el link para mandarle a la clienta. */
  createPaymentLink(env: Env, order: OrderForIntegration, returnUrl: string): Promise<{ url: string; externalId: string }>;
  /**
   * Procesa un aviso de la pasarela. Tiene que verificar la firma y volver a
   * consultar el pago a la API: nunca confiar en el cuerpo del aviso.
   */
  handleNotification(
    env: Env,
    request: Request,
  ): Promise<{ orderId: string; externalId: string; amountCents: number; status: "aprobado" | "pendiente" | "rechazado" } | null>;
}

export type ShippingAddress = {
  recipientName: string;
  recipientPhone: string;
  department: string | null;
  city: string | null;
  address: string | null;
  addressNotes: string | null;
};

export interface ShippingProvider {
  /** Coincide con un id de DELIVERY_METHODS. */
  id: string;
  quote(env: Env, to: ShippingAddress): Promise<{ costCents: number; etaMinutes?: number }>;
  createShipment(
    env: Env,
    order: OrderForIntegration,
    to: ShippingAddress,
  ): Promise<{ externalId: string; trackingCode?: string; trackingUrl?: string; costCents?: number }>;
  /** Traduce un aviso del servicio a un estado de entrega. */
  handleNotification(
    env: Env,
    request: Request,
  ): Promise<{ externalId: string; status: "preparada" | "en_camino" | "entregada" | "fallida" | "cancelada" } | null>;
}
