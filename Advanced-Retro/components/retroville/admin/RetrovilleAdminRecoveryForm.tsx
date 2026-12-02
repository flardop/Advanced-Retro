'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { retrovillePublicPath } from '@/lib/siteConfig';

export default function RetrovilleAdminRecoveryForm() {
  const token = useRef('');
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const candidate = new URLSearchParams(window.location.hash.slice(1)).get('token');
    if (candidate && /^[a-f0-9]{64}$/.test(candidate)) {
      token.current = candidate;
      // The capability stays in memory only, never analytics, storage, server URLs or referrers.
      window.history.replaceState(null, '', window.location.pathname);
      setReady(true);
    }
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !token.current) return;
    if (password !== confirmation) { setError('Las contraseñas no coinciden.'); return; }
    setSaving(true); setError('');
    try {
      const response = await fetch('/api/retroville/admin/auth/reset-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.current, password, confirmation }),
      });
      const payload = await response.json();
      if (!response.ok || !payload?.success) throw new Error(payload?.error || 'No se pudo restablecer la contraseña.');
      token.current = ''; setPassword(''); setConfirmation(''); setComplete(true);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : 'No se pudo completar la solicitud.');
    } finally { setSaving(false); }
  }
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <section className="w-full max-w-md rounded-[2rem] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-8 text-[var(--admin-text)]">
        <p className="text-sm text-[var(--admin-text-muted)]">RetroVille · Acceso privado</p>
        <h1 className="mt-3 text-3xl font-semibold">{complete ? 'Contraseña restablecida' : 'Elige una contraseña nueva'}</h1>
        {complete ? <>
          <p className="mt-5 text-sm leading-6">Ya puedes entrar con tu contraseña nueva. Las sesiones anteriores han quedado cerradas.</p>
          <Link className="mt-6 inline-block rounded-xl bg-[var(--admin-primary)] px-5 py-3 text-white" href={retrovillePublicPath('/retroville/admin')}>Entrar al panel</Link>
        </> : ready ? <>
          <p className="mt-4 text-sm leading-6 text-[var(--admin-text-muted)]">Este enlace es temporal y solo puede utilizarse una vez. No necesitas la contraseña anterior.</p>
          <form onSubmit={submit} className="mt-6 space-y-5">
            <label className="block text-sm">Contraseña nueva
              <input autoComplete="new-password" type="password" minLength={8} required value={password}
                onChange={event => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3" />
            </label>
            <label className="block text-sm">Repite la contraseña nueva
              <input autoComplete="new-password" type="password" minLength={8} required value={confirmation}
                onChange={event => setConfirmation(event.target.value)} className="mt-2 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3" />
            </label>
            <p className="text-xs text-[var(--admin-text-muted)]">Mínimo 8 caracteres.</p>
            {error ? <p role="alert" className="text-sm">{error}</p> : null}
            <button disabled={saving} className="w-full rounded-xl bg-[var(--admin-primary)] px-5 py-3 text-white disabled:opacity-60">{saving ? 'Guardando…' : 'Guardar contraseña nueva'}</button>
          </form>
        </> : <p className="mt-5 text-sm leading-6">Abre el enlace temporal de recuperación que se te ha facilitado. Si has recargado esta página, vuelve a abrir ese enlace.</p>}
      </section>
    </main>
  );
}
