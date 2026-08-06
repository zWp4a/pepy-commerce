export const PEPY_WHATSAPP_NUMBER = "59896989572";

export function whatsappLink(message: string): string {
  return `https://wa.me/${PEPY_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function productWhatsappLink(productName: string): string {
  return whatsappLink(`Hola, vi la colección de ${productName} en la web de Pepy. ¿Me muestran los modelos disponibles?`);
}
