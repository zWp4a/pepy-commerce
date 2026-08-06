export function formatPrice(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString("es-UY")}`;
}
