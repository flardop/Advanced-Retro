import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import operation from '../../scripts/owner-recovery-operation.json';

export const OWNER_RECOVERY_PURPOSE = 'retroville_owner_password_recovery_v1';
export const OWNER_RECOVERY_OPERATION_ID = operation.id;
export const OWNER_RECOVERY_EMAIL = operation.email;
export const INVALID_RECOVERY = 'El enlace ha caducado o ya se ha utilizado. Solicita un nuevo enlace de recuperación.';

export class OwnerRecoveryError extends Error {
  constructor(message: string, public readonly status = 400) { super(message); }
}

export type RecoveryRecord = {
  id: string; user_id: string; token_hash: string; user_agent: string | null;
  expires_at: string; revoked_at: string | null;
};
export type RecoveryUser = { id: string; email: string; password_hash: string; is_active: boolean };
export type OwnerRecoveryStore = {
  findRecovery(hash: string): Promise<RecoveryRecord | null>;
  findUser(id: string): Promise<RecoveryUser | null>;
  claim(record: RecoveryRecord, consumedAt: string): Promise<boolean>;
  lockUser(user: RecoveryUser, changedAt: string): Promise<boolean>;
  replacePassword(user: RecoveryUser, nextHash: string, changedAt: string): Promise<boolean>;
  revokeSessions(userId: string, changedAt: string): Promise<void>;
  expireRecoveries(userId: string, changedAt: string): Promise<void>;
  recordChange(user: RecoveryUser, changedAt: string): Promise<void>;
};

export async function completeOwnerPasswordRecovery(input: {
  token: unknown; password: unknown; confirmation: unknown; store: OwnerRecoveryStore; now?: Date;
}) {
  if (typeof input.token !== 'string' || !/^[a-f0-9]{64}$/.test(input.token)) {
    throw new OwnerRecoveryError(INVALID_RECOVERY);
  }
  if (typeof input.password !== 'string' || typeof input.confirmation !== 'string') {
    throw new OwnerRecoveryError('Escribe la contraseña nueva dos veces.');
  }
  if (input.password.length < 8) throw new OwnerRecoveryError('Usa al menos 8 caracteres.');
  if (Buffer.byteLength(input.password, 'utf8') > 72) throw new OwnerRecoveryError('La contraseña es demasiado larga. Elige una frase más corta.');
  if (input.password !== input.confirmation) {
    throw new OwnerRecoveryError('Las contraseñas no coinciden.');
  }
  const now = input.now || new Date();
  const tokenHash = createHash('sha256').update(input.token).digest('hex');
  const record = await input.store.findRecovery(tokenHash);
  // Recovery records are already revoked as login sessions. They can never authenticate a normal cookie.
  if (!record || record.id !== OWNER_RECOVERY_OPERATION_ID || record.user_agent !== OWNER_RECOVERY_PURPOSE || !record.revoked_at ||
      !Number.isFinite(Date.parse(record.expires_at)) || Date.parse(record.expires_at) <= now.getTime()) {
    throw new OwnerRecoveryError(INVALID_RECOVERY);
  }
  const user = await input.store.findUser(record.user_id);
  if (!user?.is_active || user.email !== OWNER_RECOVERY_EMAIL) throw new OwnerRecoveryError(INVALID_RECOVERY);
  const nextHash = await bcrypt.hash(input.password, 12);
  // Recheck the deadline after hashing, then atomically consume exactly the record read above.
  const changedAt = input.now ? input.now.toISOString() : new Date().toISOString();
  if (Date.parse(record.expires_at) <= Date.parse(changedAt) || !await input.store.claim(record, changedAt)) {
    throw new OwnerRecoveryError(INVALID_RECOVERY);
  }
  // Lock first: failures must never leave older sessions valid after changing credentials.
  // Only reactivate once every previous session and recovery has been invalidated.
  if (!await input.store.lockUser(user, changedAt)) {
    throw new OwnerRecoveryError(INVALID_RECOVERY);
  }
  await input.store.revokeSessions(user.id, changedAt);
  await input.store.expireRecoveries(user.id, changedAt);
  if (!await input.store.replacePassword(user, nextHash, changedAt)) {
    throw new OwnerRecoveryError('No se pudo completar el restablecimiento. Pide que se compruebe el estado de la cuenta.', 503);
  }
  await input.store.recordChange(user, changedAt);
}
