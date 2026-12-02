import { supabaseService } from '@/lib/supabase/service';
import { OWNER_RECOVERY_PURPOSE, OWNER_RECOVERY_OPERATION_ID, OWNER_RECOVERY_EMAIL, OwnerRecoveryError, type OwnerRecoveryStore } from './recoveryCore';

export function getOwnerRecoveryStore(): OwnerRecoveryStore {
  const service = supabaseService;
  if (!service) throw new OwnerRecoveryError('La recuperación no está disponible en este momento.', 503);
  function check(error: unknown) {
    if (error) throw new OwnerRecoveryError('No se pudo completar el restablecimiento. No vuelvas a enviar el formulario; pide que se compruebe el estado de la cuenta.', 503);
  }
  return {
    async findRecovery(hash) {
      const { data, error } = await service.from('retroville_admin_sessions')
        .select('id,user_id,token_hash,user_agent,expires_at,revoked_at')
        .eq('id', OWNER_RECOVERY_OPERATION_ID).eq('token_hash', hash).eq('user_agent', OWNER_RECOVERY_PURPOSE)
        .not('revoked_at', 'is', null).maybeSingle();
      check(error); return data;
    },
    async findUser(id) {
      const { data, error } = await service.from('retroville_admin_users')
        .select('id,email,password_hash,is_active').eq('id', id).eq('email', OWNER_RECOVERY_EMAIL).maybeSingle();
      check(error); return data;
    },
    async claim(record, consumedAt) {
      const { data, error } = await service.from('retroville_admin_sessions')
        .update({ expires_at: consumedAt, last_seen_at: consumedAt })
        .eq('id', OWNER_RECOVERY_OPERATION_ID).eq('user_id', record.user_id).eq('token_hash', record.token_hash)
        .eq('user_agent', OWNER_RECOVERY_PURPOSE).eq('expires_at', record.expires_at)
        .gt('expires_at', consumedAt).not('revoked_at', 'is', null).select('id');
      check(error); return data?.length === 1;
    },
    async lockUser(user, changedAt) {
      const { data, error } = await service.from('retroville_admin_users')
        .update({ is_active: false, updated_at: changedAt })
        .eq('id', user.id).eq('email', OWNER_RECOVERY_EMAIL)
        .eq('password_hash', user.password_hash).eq('is_active', true).select('id');
      check(error); return data?.length === 1;
    },
    async replacePassword(user, nextHash, changedAt) {
      const { data, error } = await service.from('retroville_admin_users')
        .update({ password_hash: nextHash, is_active: true, updated_at: changedAt })
        .eq('id', user.id).eq('email', OWNER_RECOVERY_EMAIL)
        .eq('password_hash', user.password_hash).eq('is_active', false).select('id');
      check(error); return data?.length === 1;
    },
    async revokeSessions(userId, changedAt) {
      const { error } = await service.from('retroville_admin_sessions').update({ revoked_at: changedAt })
        .eq('user_id', userId).is('revoked_at', null);
      check(error);
    },
    async expireRecoveries(userId, changedAt) {
      const { error } = await service.from('retroville_admin_sessions').update({ expires_at: changedAt })
        .eq('user_id', userId).eq('user_agent', OWNER_RECOVERY_PURPOSE).gt('expires_at', changedAt);
      check(error);
    },
    async recordChange(user) {
      const { error } = await service.from('retroville_admin_access_logs').insert({
        user_id: user.id, email: user.email, event_type: 'password_change',
        details: { method: 'owner_recovery', sessions_revoked: true },
      });
      check(error);
    },
  };
}
