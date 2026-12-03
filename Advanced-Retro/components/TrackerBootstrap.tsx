'use client';

import { useAdvancedAdminTracker } from '@/lib/admin/tracker';

export default function TrackerBootstrap({ site }: { site?: 'retroville' }) {
  useAdvancedAdminTracker(site);
  return null;
}
