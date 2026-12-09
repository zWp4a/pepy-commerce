/**
 * URL pública de una imagen a partir de su clave.
 *
 * Las claves `placeholder/` son fotos que vienen en el repo, bajo `public/img`.
 * Se publican en WebP: una clave vieja en `.png` (una base que todavía no
 * corrió la migración 0001) se resuelve igual al `.webp`, así un deploy del
 * código antes que la migración no deja la tienda con imágenes rotas.
 */
export function resolveImageUrl(r2Key: string): string {
  if (r2Key.startsWith("placeholder/")) {
    return `/img/${r2Key.slice("placeholder/".length).replace(/\.png$/, ".webp")}`;
  }
  return `/api/images/${r2Key}`;
}

/**
 * `srcset` para las fotos del repo, que tienen una copia de 480 px al lado
 * (`foto.webp` y `foto-480.webp`). Las que suben desde el panel van a R2 en
 * un solo tamaño, así que no llevan.
 */
export function imageSrcSet(url: string): string | undefined {
  if (!url.startsWith("/img/products/") || !url.endsWith(".webp")) return undefined;
  const small = url.replace(/\.webp$/, "-480.webp");
  return `${small} 480w, ${url} 768w`;
}
