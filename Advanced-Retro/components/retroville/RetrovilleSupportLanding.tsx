'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { NOX_CONVERSION_EXPERIMENT } from '@/lib/retroville/conversionExperiment';
import {
  retrovilleBodyFont as bodyFont,
  retrovilleDisplayFont as displayFont,
} from '@/lib/retroville/fonts';
import styles from './retroville-support.module.css';

type RetrovilleSupportLandingProps = {
  campaignUrl: string;
  homeHref: string;
  source: string;
  contentId?: string;
  isTest: boolean;
};

export default function RetrovilleSupportLanding({
  campaignUrl,
  homeHref,
  source,
  contentId,
  isTest,
}: RetrovilleSupportLandingProps) {
  const landingViewed = useRef(false);
  const videoStarted = useRef(false);

  useEffect(() => {
    if (isTest || landingViewed.current) return;
    const frame = window.requestAnimationFrame(() => {
      if (!window.retrovilleTrack || landingViewed.current) return;
      landingViewed.current = true;
      window.retrovilleTrack('retroville_viewer_landing_view', {
        experiment: NOX_CONVERSION_EXPERIMENT,
        location: 'viewer_landing',
        video_id: 'nox-casting',
        utm_source: source,
        ...(contentId ? { content_id: contentId } : {}),
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [contentId, isTest, source]);

  function trackingContext() {
    return {
      experiment: NOX_CONVERSION_EXPERIMENT,
      location: 'viewer_landing',
      video_id: 'nox-casting',
      utm_source: source,
      ...(contentId ? { content_id: contentId } : {}),
    };
  }

  function handleVideoPlaying() {
    if (isTest || videoStarted.current || !window.retrovilleTrack) return;
    videoStarted.current = true;
    window.retrovilleTrack('retroville_video_started', trackingContext());
  }

  function handleSupportClick() {
    if (isTest) return;
    window.retrovilleTrack?.('retroville_buyer_cta_click', {
      ...trackingContext(),
      action: 'open_kickstarter',
    });
  }

  return (
    <main className={`${displayFont.variable} ${bodyFont.variable} ${styles.page}`}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link href={homeHref} aria-label="RetroVille, inicio" className={styles.brand}>
            <Image
              src="/images/retroville/retroville-logo-lcp.webp"
              alt="RetroVille"
              width={640}
              height={427}
              sizes="150px"
              priority
            />
          </Link>
          <p>Comedia de animación para adultos</p>
        </header>

        <section className={styles.hero} aria-labelledby="nox-casting-title">
          <div className={styles.intro}>
            <h1 id="nox-casting-title">NOX busca trabajo.<br />La ciudad no ayuda.</h1>
            <p>
              En RetroVille vive la tecnología que el mundo dejó atrás.
              NOX solo quiere una segunda oportunidad. Empieza por conocerlo en su casting.
            </p>
          </div>

          <figure className={styles.casting}>
            <div className={styles.screen}>
              <video
                controls
                playsInline
                preload="metadata"
                poster="/videos/retroville/nox-casting-poster.jpg?v=c5ddfe5b"
                aria-label="Casting de NOX, personaje de RetroVille"
                aria-describedby="casting-caption"
                onPlaying={handleVideoPlaying}
              >
                <source src="/videos/retroville/nox-casting.mp4?v=c5ddfe5b" type="video/mp4" />
                <track
                  kind="captions"
                  src="/videos/retroville/nox-casting.vtt?v=c5ddfe5b"
                  srcLang="es"
                  label="Español"
                  default
                />
                Tu navegador no puede reproducir este vídeo.
              </video>
            </div>
            <figcaption id="casting-caption">
              El casting de NOX. Un primer vistazo al personaje y a su humor.
            </figcaption>
          </figure>

          <div className={styles.support}>
            <h2>Ayuda a contar su historia.</h2>
            <p>
              La campaña busca desarrollar un teaser narrativo de RetroVille,
              con NOX como protagonista. Un siguiente paso para llevar este universo a la pantalla.
            </p>
            <a
              className={styles.supportButton}
              href={campaignUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleSupportClick}
            >
              Apoyar el teaser en Kickstarter
            </a>
            <p className={styles.supportNote}>
              Allí puedes consultar la propuesta y elegir cómo participar.
            </p>
          </div>
        </section>

        <section className={styles.details} aria-label="Sobre el proyecto">
          <div>
            <h2>¿Qué estoy viendo?</h2>
            <p>
              Una muestra del personaje en animación. RetroVille es una serie original en desarrollo:
              humor negro y vida de barrio en una ciudad de hardware olvidado.
            </p>
          </div>
          <div>
            <h2>¿Qué financia mi apoyo?</h2>
            <p>
              El desarrollo del teaser narrativo y las recompensas descritas en la campaña.
              El casting muestra el punto de partida del proyecto.
            </p>
          </div>
        </section>

        <footer className={styles.footer}>
          <span>RetroVille</span>
          <Link href={homeHref}>Explorar el universo</Link>
        </footer>
      </div>
    </main>
  );
}
