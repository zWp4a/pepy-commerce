import type { Db } from "../db/client";
import { auditLog } from "../db/schema";

/**
 * Registro de actividad del backoffice. Nunca guarda contraseñas, códigos ni
 * secretos: solo qué pasó, quién y desde qué IP.
 */
export type AuditAction =
  | "login_ok"
  | "login_fallido"
  | "login_bloqueado"
  | "logout"
  | "password_cambiada"
  | "2fa_activado"
  | "2fa_desactivado"
  | "2fa_reseteado"
  | "codigos_recuperacion_regenerados"
  | "codigo_recuperacion_usado"
  | "sesiones_cerradas"
  | "usuario_creado"
  | "usuario_modificado"
  | "webhook_creado"
  | "webhook_modificado"
  | "webhook_borrado"
  | "importacion"
  | "exportacion";

export type AuditEntry = {
  actorId?: string | null;
  actorEmail?: string | null;
  action: AuditAction;
  entity?: string | null;
  entityId?: string | null;
  detail?: string | null;
  ip?: string | null;
};

export function auditInsert(db: Db, e: AuditEntry) {
  return db.insert(auditLog).values({
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    actorId: e.actorId ?? null,
    actorEmail: e.actorEmail ?? null,
    action: e.action,
    entity: e.entity ?? null,
    entityId: e.entityId ?? null,
    detail: e.detail?.slice(0, 500) ?? null,
    ip: e.ip ?? null,
  });
}

export async function audit(db: Db, e: AuditEntry): Promise<void> {
  await auditInsert(db, e);
}
