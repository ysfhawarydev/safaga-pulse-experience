import React from 'react';
import type { Lang } from '../types';
import { copy } from './copy';

const posters = {
  chart: { desktop: '/expedition/chart.webp', mobile: '/expedition/chart-mobile.webp' },
  relief: { desktop: '/expedition/relief.webp', mobile: '/expedition/relief-mobile.webp' },
};

function Vista({ shot, alt }: { shot: keyof typeof posters; alt: string }) {
  const initial = shot === 'chart';
  return (
    <picture className={`expedition-poster expedition-poster--${shot}`}>
      <source media="(max-width: 810px)" srcSet={posters[shot].mobile} />
      <img src={posters[shot].desktop} alt={alt} width="1440" height="900"
        loading={initial ? 'eager' : 'lazy'} fetchPriority={initial ? 'high' : 'auto'} />
    </picture>
  );
}

export function Landing({ lang }: { lang: Lang }) {
  const t = copy[lang];
  const other = lang === 'ar' ? 'en' : 'ar';
  const languageHref = other === 'en' ? '/en/' : '/';
  return (
    <>
      <div id="film" className="film">
        <a className="film-skip" href="#film-main">{t.skip}</a>
        <main id="film-main" tabIndex={-1}>
          <section id="surface" className="expedition" aria-labelledby="surface-title">
            <div className="expedition-stage">
              <div className="expedition-visual">
                <Vista shot="chart" alt={t.chartAlt} />
                <canvas className="expedition-canvas" aria-hidden="true" />
                <div className="expedition-labels" aria-hidden="true">
                  <span className="map-label map-label--sea" data-geo="sea">{t.redSea}</span>
                  <span className="map-label" data-geo="soma">{t.somaBay}</span>
                  <span className="map-label" data-geo="safaga">{t.safagaBay}</span>
                  <span className="map-label map-label--land" data-geo="desert">{t.desert}</span>
                </div>
                <div className="expedition-shade" aria-hidden="true" />
              </div>
              <header className="expedition-header">
                <a href="#surface" className="expedition-brand">
                  <span className="expedition-mark" aria-hidden="true"><i /></span>
                  <span>{t.brand}</span>
                </a>
                <div className="expedition-region">{t.region}</div>
                <nav className="expedition-nav" aria-label={lang === 'ar' ? 'روابط الموقع' : 'Site links'}>
                  <a className="film-language" href={languageHref} hrefLang={other} lang={other}>{t.language}</a>
                  <a className="expedition-atlas" href="#/explorer">{t.enter}<span aria-hidden="true" className="expedition-arrow" /></a>
                </nav>
              </header>
              <div className="expedition-copy expedition-opening">
                <p className="expedition-kicker"><bdi>01</bdi> <span>{t.chart}</span></p>
                <h1 id="surface-title">{t.opening}<em>{t.openingEnd}</em></h1>
                <p className="expedition-dek">{t.openingBody}</p>
              </div>
              <div className="expedition-copy expedition-relief">
                <p className="expedition-kicker"><bdi>02</bdi> <span>{t.coast}</span></p>
                <h2 id="relief-title">{t.relief}<em>{t.reliefEnd}</em></h2>
                <p className="expedition-dek">{t.reliefBody}</p>
              </div>
              <div className="expedition-coordinates" aria-label={t.hero}>
                <span aria-hidden="true" className="expedition-compass"><i /><b>{t.north}</b></span>
                <bdi dir="ltr">26°45′ N &nbsp; 33°56′ E</bdi>
              </div>
              <div className="expedition-rail">
                <a className="expedition-scroll" href="#shore"><span className="expedition-scroll-icon" aria-hidden="true" />{t.begin}</a>
                <a className="expedition-return" href="#surface"><span className="expedition-scroll-icon" aria-hidden="true" />{t.back}</a>
                <div className="expedition-progress" aria-hidden="true"><i /></div>
                <a className="expedition-credit-link" href="/data-licenses.html">{t.data}</a>
              </div>
            </div>
            <section id="shore" className="expedition-static" aria-labelledby="static-relief-title">
              <span id="reef" className="expedition-legacy" aria-hidden="true" />
              <Vista shot="relief" alt={t.reliefAlt} />
              <div className="expedition-copy">
                <p className="expedition-kicker"><bdi>02</bdi> <span>{t.coast}</span></p>
                <h2 id="static-relief-title">{t.relief}<em>{t.reliefEnd}</em></h2>
                <p className="expedition-dek">{t.reliefBody}</p>
              </div>
            </section>
          </section>
          <section id="atlas" className="expedition-footer">
            <div>
              <h2>{t.atlasTitle}</h2>
              <p>{t.atlasBody}</p>
              <noscript><p>{t.noScript}</p></noscript>
            </div>
            <a className="film-map-link expedition-atlas" href="#/explorer">{t.enter}<span aria-hidden="true" className="expedition-arrow" /></a>
          </section>
        </main>
        <footer className="expedition-sources">
          <span>{t.dataNote}</span>
          <a href="https://registry.opendata.aws/terrain-tiles/">{t.elevation}</a>
          <a href="/data-licenses.html">{t.sentinel} · © OpenStreetMap</a>
        </footer>
      </div>
      <div id="film-tool" className="film-tool" hidden>
        <header className="film-tool-header">
          <a className="film-tool-back" href="#atlas" aria-label={t.close}><span>{t.close}</span></a>
          <a className="film-language" href={languageHref} lang={other} hrefLang={other}>{t.language}</a>
        </header>
        <p id="film-tool-status" role="status" tabIndex={-1}>{t.loading}</p>
        <p id="film-tool-error" hidden>{t.error} <a href="" data-retry>{t.retry}</a></p>
        <div id="root" />
      </div>
    </>
  );
}
