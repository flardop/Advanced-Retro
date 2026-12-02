import type { Metadata } from 'next';
import RetrovilleSupportLanding from '@/components/retroville/RetrovilleSupportLanding';
import { retrovillePublicPath } from '@/lib/siteConfig';
import { resolveNoxCampaignEntry } from '@/lib/retroville/conversionExperiment';

export const metadata: Metadata = {
  title: { absolute: 'El casting de NOX | RetroVille' },
  description:
    'NOX busca trabajo en una ciudad de tecnología olvidada. Mira su casting y conoce la campaña para desarrollar el teaser narrativo de RetroVille.',
  applicationName: 'RetroVille',
  category: 'entertainment',
  alternates: { canonical: 'https://retroville.es/apoya' },
  openGraph: {
    title: 'NOX busca trabajo. La ciudad no ayuda.',
    description: 'Mira el casting de NOX y ayuda a desarrollar el teaser narrativo de RetroVille.',
    url: 'https://retroville.es/apoya',
    siteName: 'RetroVille',
    locale: 'es_ES',
    type: 'website',
    images: ['https://retroville.es/videos/retroville/nox-casting-poster.jpg'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'El casting de NOX | RetroVille',
    description: 'Una segunda oportunidad en una ciudad de tecnología olvidada.',
    images: ['https://retroville.es/videos/retroville/nox-casting-poster.jpg'],
  },
};

type SearchParams = Record<string, string | string[] | undefined>;

export default function RetrovilleSupportPage({ searchParams = {} }: { searchParams?: SearchParams }) {
  const entry = resolveNoxCampaignEntry(searchParams);

  return (
    <RetrovilleSupportLanding
      homeHref={retrovillePublicPath('/retroville')}
      {...entry}
    />
  );
}
