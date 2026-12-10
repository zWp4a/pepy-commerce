import { createMiddleware } from "hono/factory";

/**
 * Encabezados de seguridad para todo lo que responde el worker. Los archivos
 * estáticos (la tienda y el panel) los sirve Cloudflare sin pasar por acá:
 * llevan los mismos encabezados desde public/_headers. Si se cambia uno,
 * cambiar el otro.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  // Google Fonts trae su CSS; los estilos en línea los usan las animaciones.
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const HEADERS: Record<string, string> = {
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

export const securityHeaders = createMiddleware(async (c, next) => {
  await next();
  // Las respuestas de fetch (archivos, R2) traen encabezados inmutables: se copia.
  const res = new Response(c.res.body, c.res);
  for (const [k, v] of Object.entries(HEADERS)) res.headers.set(k, v);
  // Lo del panel y la sesión no se guarda en ningún caché.
  const path = new URL(c.req.url).pathname;
  if (path.startsWith("/api/admin") || path.startsWith("/api/auth")) {
    res.headers.set("Cache-Control", "no-store");
  }
  c.res = res;
});
