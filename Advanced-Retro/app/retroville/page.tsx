import type { Metadata } from 'next';
import { headers } from 'next/headers';
import RetrovilleStudioEntry from '@/components/retroville/RetrovilleStudioEntry';
import StructuredData from '@/components/StructuredData';
import { buildBreadcrumbJsonLd, buildFaqJsonLd, buildPageMetadata } from '@/lib/seo';
import { absoluteUrl } from '@/lib/siteConfig';
import {
  buildRetrovilleSeriesJsonLd,
  getRetrovilleState,
  RETROVILLE_PITCH_EMAIL,
  RETROVILLE_SEO_IMAGE,
} from '@/app/retroville/shared';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Serie de animación para adultos',
  description:
    'RetroVille es una comedia de animación para adultos. NOX, un mando obsoleto, busca trabajo en una ciudad de tecnología olvidada. Descubre el teaser en desarrollo.',
  path: '/retroville',
  category: 'entertainment',
  inheritBaseKeywords: false,
  keywords: [
    'retroville',
    'retroville serie',
    'retroville serie animada',
    'retroville pitch',
    'retroville press kit',
    'retroville biblia serie',
    'retroville buyer brief',
    'retroville personajes',
    'retroville worldbuilding',
    'nox retroville',
    'button crew',
    'luna retroville',
    'retroville serie',
    'universo retroville',
    'pitch retroville',
    'serie animada original',
    'coproduccion animacion',
    'press kit serie animada',
    'serie de animacion retro',
  ],
  image: RETROVILLE_SEO_IMAGE,
});

export default async function RetrovillePage() {
  const { launchIso, launchLabel, waitlistCount, audienceSummary } = await getRetrovilleState();
  const userAgent = (await headers()).get('user-agent') || '';
  const initialMobileExperience = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);

  const retrovilleSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Retroville',
    url: absoluteUrl('/retroville'),
    description:
      'Retroville es una serie animada original con cast, worldbuilding, materiales de pitch y acceso privado a la biblia de la serie.',
    image: absoluteUrl(RETROVILLE_SEO_IMAGE),
    about: [
      { '@type': 'Thing', name: 'World building retro' },
      { '@type': 'Thing', name: 'Universo narrativo gaming' },
    ],
  };
  const retrovilleSeriesSchema = {
    ...buildRetrovilleSeriesJsonLd({
      path: '/retroville',
      description:
        'Serie original en desarrollo ambientada en una ciudad donde el hardware olvidado sigue vivo entre humor oscuro, barrio, cast coral y materiales listos para pitch.',
      image: RETROVILLE_SEO_IMAGE,
    }),
    character: [
      { '@type': 'Thing', name: 'NOX' },
      { '@type': 'Thing', name: 'Button Crew' },
      { '@type': 'Thing', name: 'Luna' },
    ],
    datePublished: launchIso,
  };
  const retrovilleBreadcrumbs = buildBreadcrumbJsonLd([
    { name: 'Inicio', path: '/' },
    { name: 'Retroville', path: '/retroville' },
  ]);
  const retrovilleFaq = buildFaqJsonLd([
    {
      question: '¿Qué es Retroville?',
      answer:
        'Retroville es una serie animada original ambientada en una ciudad construida con hardware abandonado, humor negro y worldbuilding propio.',
    },
    {
      question: '¿Qué materiales se pueden consultar desde la página?',
      answer:
        'La página pública resume el universo, los protagonistas, tres episodios de entrada, tres distritos y el acceso al press kit, mientras que el material de proceso y la biblia quedan ordenados en sus secciones correspondientes.',
    },
    {
      question: '¿Cómo se solicita la biblia de la serie?',
      answer:
        `La biblia se solicita desde el botón de acceso privado, que abre el correo predeterminado del usuario con el asunto y el mensaje ya preparados para escribir a ${RETROVILLE_PITCH_EMAIL}.`,
    },
  ]);

  return (
    <>
      <StructuredData
        id="retroville-schema"
        data={[retrovilleSchema, retrovilleSeriesSchema, retrovilleBreadcrumbs, retrovilleFaq]}
      />
      <RetrovilleStudioEntry
        launchIso={launchIso}
        launchLabel={launchLabel}
        waitlistCount={waitlistCount}
        audienceSummary={audienceSummary}
        initialMobileExperience={initialMobileExperience}
      />
      <footer style={{ padding: "1.25rem", textAlign: "center", background: "#15131a", color: "#ffe1b5" }}><a href="https://retroville.es/portafolio">Portafolio de Joel Rivera · Creador de RetroVille</a></footer>
    </>
  );
}
