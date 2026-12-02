import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { completeOwnerPasswordRecovery, OWNER_RECOVERY_PURPOSE, OWNER_RECOVERY_OPERATION_ID, OWNER_RECOVERY_EMAIL, type OwnerRecoveryStore } from '../lib/retroville-admin/recoveryCore';

const instant = new Date('2026-12-02T12:00:00Z');
const token = randomBytes(32).toString('hex');
const tokenHash = createHash('sha256').update(token).digest('hex');
const password = 'Synthetic test only, not a credential';

function fixture(options: { expired?: boolean; inactive?: boolean; wrongPurpose?: boolean; wrongOperation?: boolean; wrongOwner?: boolean; liveSession?: boolean; failRevoke?: boolean; failExpire?: boolean; failReplace?: boolean } = {}) {
  let consumed = false;
  let changed = 0;
  let revoked = 0;
  let expired = 0;
  let audited = 0;
  let locked = 0;
  let nextHash = '';
  const record = { id: options.wrongOperation ? 'ordinary-revoked-session-with-forged-user-agent' : OWNER_RECOVERY_OPERATION_ID, user_id: 'test-owner', token_hash: tokenHash,
    user_agent: options.wrongPurpose ? 'regular browser' : OWNER_RECOVERY_PURPOSE,
    revoked_at: options.liveSession ? null : instant.toISOString(),
    expires_at: new Date(instant.getTime() + (options.expired ? -1 : 60_000)).toISOString() };
  const user = { id: 'test-owner', email: options.wrongOwner ? 'test@example.invalid' : OWNER_RECOVERY_EMAIL, password_hash: 'old-test-hash', is_active: !options.inactive };
  const store: OwnerRecoveryStore = {
    async findRecovery(hash) { return hash === tokenHash ? record : null; },
    async findUser(id) { return id === user.id ? { ...user } : null; },
    async claim(candidate) { assert.equal(candidate.id, record.id); if (consumed) return false; consumed = true; return true; },
    async lockUser(candidate) { assert.equal(candidate.id, user.id); if (!user.is_active) return false; user.is_active = false; locked += 1; return true; },
    async replacePassword(candidate, hash) { assert.equal(candidate.id, user.id); assert.equal(user.is_active, false); assert.equal(revoked, 1); assert.equal(expired, 1); if (options.failReplace) return false; changed += 1; nextHash = hash; user.is_active = true; return true; },
    async revokeSessions(id) { assert.equal(id, user.id); if (options.failRevoke) throw new Error('Simulated database error'); revoked += 1; },
    async expireRecoveries(id) { assert.equal(id, user.id); if (options.failExpire) throw new Error('Simulated database error'); expired += 1; },
    async recordChange(candidate) { assert.equal(candidate.id, user.id); audited += 1; },
  };
  return { store, counts: () => ({ consumed, changed, revoked, expired, audited, nextHash, locked, active: user.is_active }) };
}

async function run() {
  for (const options of [{ expired: true }, { inactive: true }, { wrongPurpose: true }, { wrongOperation: true }, { wrongOwner: true }, { liveSession: true }]) {
    const f = fixture(options);
    await assert.rejects(completeOwnerPasswordRecovery({ token, password, confirmation: password, store: f.store, now: instant }));
    assert.equal(f.counts().changed, 0); assert.equal(f.counts().consumed, false);
  }
  for (const override of [
    { token: 'bad' }, { token: randomBytes(32).toString('hex') },
    { password: 'short', confirmation: 'short' }, { confirmation: 'different' },
    { password: '🔒'.repeat(30), confirmation: '🔒'.repeat(30) },
  ]) {
    const f = fixture();
    await assert.rejects(completeOwnerPasswordRecovery({ token, password, confirmation: password, store: f.store, now: instant, ...override }));
    assert.equal(f.counts().changed, 0); assert.equal(f.counts().consumed, false);
  }
  const f = fixture();
  await completeOwnerPasswordRecovery({ token, password, confirmation: password, store: f.store, now: instant });
  assert.equal(await bcrypt.compare(password, f.counts().nextHash), true);
  assert.equal(f.counts().changed, 1); assert.equal(f.counts().revoked, 1);
  assert.equal(f.counts().expired, 1); assert.equal(f.counts().audited, 1);
  assert.equal(f.counts().locked, 1); assert.equal(f.counts().active, true);
  await assert.rejects(completeOwnerPasswordRecovery({ token, password, confirmation: password, store: f.store, now: instant }));
  assert.equal(f.counts().changed, 1);
  const race = fixture();
  const outcomes = await Promise.allSettled([1, 2].map(() => completeOwnerPasswordRecovery({ token, password, confirmation: password, store: race.store, now: instant })));
  assert.equal(outcomes.filter(item => item.status === 'fulfilled').length, 1);
  assert.equal(race.counts().changed, 1);
  for (const options of [{ failRevoke: true }, { failExpire: true }, { failReplace: true }]) {
    const failure = fixture(options);
    await assert.rejects(completeOwnerPasswordRecovery({ token, password, confirmation: password, store: failure.store, now: instant }));
    assert.equal(failure.counts().audited, 0); assert.equal(failure.counts().changed, 0);
    assert.equal(failure.counts().active, false); assert.equal(failure.counts().locked, 1);
  }
  console.log('PASS: invalid/expired/reused links, forged User-Agent session, wrong operation/owner, concurrent uses, bcrypt, revocation ordering and fail-closed account handling.');
}
void run();
