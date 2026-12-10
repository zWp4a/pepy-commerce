/**
 * Clave de teléfono para reconocer a la misma clienta aunque escriba
 * "099 123 456", "099-123-456" o "+598 99 123 456". Solo dígitos; el
 * prefijo de Uruguay se pasa a 0. La migración 0003 hace lo mismo en SQL
 * para los pedidos que ya estaban: si se cambia acá, cambiarlo allá.
 */
export function phoneKey(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("598") ? `0${digits.slice(3)}` : digits;
}
