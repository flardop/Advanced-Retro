import type { Metadata } from 'next';
import RetrovilleAdminRecoveryForm from '@/components/retroville/admin/RetrovilleAdminRecoveryForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: { absolute: 'Restablecer contraseña | RetroVille' },
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function RetrovilleAdminRecoveryPage() {
  return <RetrovilleAdminRecoveryForm />;
}
