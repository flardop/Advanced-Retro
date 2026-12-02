import fs from 'node:fs/promises';
import { createHash, randomBytes, publicEncrypt, constants } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

// Owner-operated maintenance only. Never called by a public route or the normal build command.
if (!process.argv.includes('--issue')) throw new Error('Explicit owner recovery operation required.');
const config = JSON.parse(await fs.readFile(new URL('./owner-recovery-operation.json', import.meta.url), 'utf8'));
if (process.env.VERCEL_ENV !== 'production' || process.env.VERCEL_PROJECT_ID !== config.projectId ||
    process.env.NEXT_PUBLIC_SITE_URL !== 'https://retroville.es') {
  throw new Error('Recovery issuance refused outside the intended production project.');
}
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Recovery issuance unavailable: application database connection is missing.');
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } });
const purpose = 'retroville_owner_password_recovery_v1';
function safeFailure(result, label) { if (result.error) throw new Error(`Recovery operation failed: ${label}.`); }
const old = await db.from('retroville_admin_sessions').select('id,user_id,user_agent,expires_at')
  .eq('id', config.id).maybeSingle();
safeFailure(old, 'read operation');
if (old.data) {
  if (old.data.user_agent !== purpose) throw new Error('Recovery operation ID is already in use.');
  const saved = await db.from('retroville_admin_access_logs').select('details')
    .eq('user_id', old.data.user_id).eq('details->>operation_id', config.id)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  safeFailure(saved, 'read encrypted receipt');
  if (!saved.data?.details?.encrypted_receipt) throw new Error('Recovery receipt not available; request a fresh operation.');
  console.log(`RECOVERY_ENVELOPE ${JSON.stringify(saved.data.details.encrypted_receipt)}`);
  process.exit(0);
}
const owner = await db.from('retroville_admin_users').select('id,email,is_active')
  .eq('email', config.email).eq('is_active', true).maybeSingle();
safeFailure(owner, 'read existing owner');
if (!owner.data) throw new Error('Recovery not issued: the specified active owner account was not found.');
const token = randomBytes(32).toString('hex');
const issuedAt = new Date().toISOString();
const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
const url = `https://retroville.es/admin/restablecer#token=${token}`;
const encrypted = publicEncrypt({ key: config.publicKey, oaepHash: 'sha256', padding: constants.RSA_PKCS1_OAEP_PADDING },
  Buffer.from(JSON.stringify({ url, email: owner.data.email, expiresAt, operationId: config.id })));
const envelope = { operationId: config.id, expiresAt, ciphertext: encrypted.toString('base64') };
const inserted = await db.from('retroville_admin_sessions').insert({
  id: config.id, user_id: owner.data.id,
  token_hash: createHash('sha256').update(token).digest('hex'),
  user_agent: purpose, expires_at: expiresAt,
  // This token is NOT a login session: stock authentication rejects every revoked record.
  revoked_at: issuedAt, ip_hash: null, ip_address: null, last_seen_at: issuedAt,
});
safeFailure(inserted, 'create recovery capability');
const receipt = await db.from('retroville_admin_access_logs').insert({
  user_id: owner.data.id, email: owner.data.email, event_type: 'access',
  details: { action: 'owner_recovery_issued', operation_id: config.id, encrypted_receipt: envelope },
});
if (receipt.error) {
  await db.from('retroville_admin_sessions').update({ expires_at: new Date().toISOString() }).eq('id', config.id);
  throw new Error('Recovery receipt could not be stored; the new recovery capability was expired.');
}
// Only ciphertext is logged. The private key remains on the owner's local computer.
console.log(`RECOVERY_ENVELOPE ${JSON.stringify(envelope)}`);
