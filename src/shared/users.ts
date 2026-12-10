/**
 * Roles del panel. Pocos y claros:
 * - admin: todo, incluidos usuarios e integraciones (claves, webhooks).
 * - equipo: ventas, entregas, clientes y catálogo; no toca usuarios ni integraciones.
 */
export const ADMIN_ROLES = ["admin", "equipo"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  admin: "Administración",
  equipo: "Equipo",
};
