/**
 * Entregas: el equivalente al "albarán" de Odoo. Una venta puede tener más
 * de una (un envío que vuelve y se reintenta, o una parte que sale después).
 *
 * Los métodos viven acá. Los que tienen API (PedidosYa, agencias) van a
 * poder cotizar, crear el envío y actualizar el estado solos cuando estén
 * conectados: ver src/worker/integrations/shipping/. Mientras tanto se
 * cargan a mano, con el código de seguimiento si hay.
 */

export const DELIVERY_STATUSES = ["a_preparar", "preparada", "en_camino", "entregada", "fallida", "cancelada"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  a_preparar: "A preparar",
  preparada: "Lista para salir",
  en_camino: "En camino",
  entregada: "Entregada",
  fallida: "No se pudo entregar",
  cancelada: "Cancelada",
};

const ALLOWED: Record<DeliveryStatus, DeliveryStatus[]> = {
  a_preparar: ["preparada", "cancelada"],
  preparada: ["en_camino", "entregada", "a_preparar", "cancelada"],
  en_camino: ["entregada", "fallida"],
  fallida: ["en_camino", "cancelada"],
  entregada: [],
  cancelada: [],
};

export function isValidDeliveryTransition(from: DeliveryStatus, to: DeliveryStatus): boolean {
  return ALLOWED[from].includes(to);
}

export function nextDeliveryStatuses(from: DeliveryStatus): DeliveryStatus[] {
  return ALLOWED[from];
}

/** Las que siguen abiertas: entran en el tablero de entregas. */
export const OPEN_DELIVERY_STATUSES: DeliveryStatus[] = ["a_preparar", "preparada", "en_camino", "fallida"];

export type DeliveryMethodInfo = {
  id: string;
  label: string;
  description: string;
  needsAddress: boolean;
  tracking: boolean;
  /** Para los que tienen API: el secreto que hay que cargar para conectarlo. */
  secret?: string;
};

export const DELIVERY_METHODS = [
  {
    id: "cadete",
    label: "Cadete propio",
    description: "Lo lleva alguien de confianza. Se anota quién y cuándo.",
    needsAddress: true,
    tracking: false,
  },
  {
    id: "pedidosya",
    label: "Envíos PedidosYa",
    description: "Por ahora se pide desde su portal y se anota acá. Conectado, cotiza y pide el cadete solo.",
    needsAddress: true,
    tracking: true,
    secret: "PEDIDOSYA_API_KEY",
  },
  {
    id: "agencia",
    label: "Agencia (DAC, UES, Correo)",
    description: "Para el interior. Se anota la agencia y el código de seguimiento.",
    needsAddress: true,
    tracking: true,
  },
  {
    id: "retiro",
    label: "Retiro en persona",
    description: "La clienta pasa a buscarlo.",
    needsAddress: false,
    tracking: false,
  },
] as const satisfies readonly DeliveryMethodInfo[];

export type DeliveryMethod = (typeof DELIVERY_METHODS)[number]["id"];
export const DELIVERY_METHOD_IDS = DELIVERY_METHODS.map((m) => m.id) as [DeliveryMethod, ...DeliveryMethod[]];

export function deliveryMethodLabel(id: string): string {
  return DELIVERY_METHODS.find((m) => m.id === id)?.label ?? id;
}

export const DEPARTMENTS = [
  "Montevideo",
  "Canelones",
  "Maldonado",
  "Artigas",
  "Cerro Largo",
  "Colonia",
  "Durazno",
  "Flores",
  "Florida",
  "Lavalleja",
  "Paysandú",
  "Río Negro",
  "Rivera",
  "Rocha",
  "Salto",
  "San José",
  "Soriano",
  "Tacuarembó",
  "Treinta y Tres",
] as const;
