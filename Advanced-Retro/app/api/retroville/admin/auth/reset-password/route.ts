import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { completeOwnerPasswordRecovery, OwnerRecoveryError } from '@/lib/retroville-admin/recoveryCore';
import { getOwnerRecoveryStore } from '@/lib/retroville-admin/passwordRecovery';
import { getRequestIpAddress, getRetrovilleAdminLockoutStatus, recordRetrovilleAdminLoginAttempt } from '@/lib/retroville-admin/auth';
import { RETROVILLE_ADMIN_COOKIE_NAME } from '@/lib/retroville-admin/constants';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const trustedOrigin = process.env.NODE_ENV === 'production'
      ? 'https://retroville.es'
      : new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3038').origin;
    if (request.headers.get('origin') !== trustedOrigin ||
        !request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      return NextResponse.json({ success: false, error: 'Solicitud no permitida.' }, { status: 403 });
    }
    const ipAddress = getRequestIpAddress(request);
    const bucket = createHash('sha256').update(`retroville-owner-recovery:${ipAddress}`).digest('hex');
    const lockout = await getRetrovilleAdminLockoutStatus(bucket);
    if (lockout.locked) {
      return NextResponse.json({ success: false, error: 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.' }, { status: 429 });
    }
    await recordRetrovilleAdminLoginAttempt({ ipHash: bucket, ipAddress, userAgent: 'owner-recovery', success: false });
    const reader = request.body?.getReader();
    if (!reader) throw new OwnerRecoveryError('Solicitud no válida.');
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 4096) { await reader.cancel(); throw new OwnerRecoveryError('Solicitud demasiado grande.', 413); }
      chunks.push(value);
    }
    let payload: Record<string, unknown>;
    try { payload = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch { throw new OwnerRecoveryError('Solicitud no válida.'); }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new OwnerRecoveryError('Solicitud no válida.');
    await completeOwnerPasswordRecovery({ token: payload.token, password: payload.password,
      confirmation: payload.confirmation, store: getOwnerRecoveryStore() });
    const response = NextResponse.json({ success: true });
    response.cookies.set(RETROVILLE_ADMIN_COOKIE_NAME, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof OwnerRecoveryError
      ? error.message : 'No se pudo completar el restablecimiento. Pide que se compruebe el estado de la cuenta.' },
    { status: error instanceof OwnerRecoveryError ? error.status : 503 });
  }
}
