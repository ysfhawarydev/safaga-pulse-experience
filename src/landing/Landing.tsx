import React from 'react';
import type { Lang, Place } from '../types';
import { filePage, landingMedia, type MediaAsset } from '../lib/media';
import { copy } from './copy';

const { coast, reef, pier } = landingMedia;
const photoLicense = 'https://creativecommons.org/licenses/by/2.0/';
const filmLandmarks = ['activity-026', 'activity-047', 'activity-046'];
const chapters = ['surface', 'reef', 'shore', 'atlas'] as const;

function FilmImage({ shot, alt }: { shot: 'pier' | 'reef' | 'coast'; alt: string }) {
  const hero = shot === 'pier';
  const srcset = [768, 1440, ...(hero ? [2000] : [])]
    .map(width => `/film/${shot}-${width}.webp ${width}w`).join(', ');
  return (
    <img className="film-image" src={`/film/${shot}-768.webp`} srcSet={srcset}
      sizes={shot === 'coast' ? '(min-width: 900px) 54vw, 100vw' : '100vw'}
      width={768} height={shot === 'pier' ? 512 : shot === 'reef' ? 576 : 491}
      alt={alt} loading={hero ? 'eager' : 'lazy'} fetchPriority={hero ? 'high' : 'auto'}
      decoding={hero ? 'auto' : 'async'} />
  );
}

function PhotoSource({ asset, children }: { asset: MediaAsset; children: React.ReactNode }) {
  return <a href={filePage(asset)}>{children}</a>;
}

function CoastalPlot({ lang, places }: { lang: Lang; places: Place[] }) {
  const t = copy[lang];
  // Fixed coastal extent, separate from the regional outlier in the full explorer.
  const west = 33.84, east = 34.14, south = 26.61, north = 26.91;
  const innerWidth = 480, innerHeight = 492;
  const x = (lng: number) => 62 + (lng - west) / (east - west) * innerWidth;
  const y = (lat: number) => 32 + (north - lat) / (north - south) * innerHeight;
  const points = new Map<string, { x: number; y: number; hotel: boolean }>();
  for (const place of places) {
    const [lng, lat] = place.geometry.coordinates;
    if (!Number.isFinite(lng) || !Number.isFinite(lat) || lng < west || lng > east || lat < south || lat > north) continue;
    const hotel = place.properties.kind === 'hotel';
    points.set(`${lng},${lat},${hotel}`, { x: x(lng), y: y(lat), hotel });
  }
  return (
    <figure className="film-plot">
      <div className="film-plot-heading"><strong>{t.plotTitle}</strong><span aria-hidden="true">{t.north} ↑</span></div>
      <svg viewBox="0 0 600 565" role="img" aria-label={t.plotLandmarks.join(", ")} direction="ltr">
        <g className="film-grid">
          {[33.85, 33.9, 33.95, 34, 34.05, 34.1].map(lng => (
            <path key={lng} d={`M${x(lng)} 32V524`} />
          ))}
          {[26.65, 26.7, 26.75, 26.8, 26.85, 26.9].map(lat => (
            <path key={lat} d={`M62 ${y(lat)}H542`} />
          ))}
        </g>
        <g className="film-grid-label">
          <text x={62} y={551}>33.84° E</text>
          <text x={542} y={551} textAnchor="end">34.14° E</text>
          <text x={52} y={44} textAnchor="end">26.91° N</text>
          <text x={52} y={524} textAnchor="end">26.61° N</text>
        </g>
        {[...points].map(([key, point]) => (
          <circle key={key} cx={point.x} cy={point.y} r={point.hotel ? 4 : 5} className={point.hotel ? 'film-pin-stay' : 'film-pin-site'} />
        ))}
        {filmLandmarks.map((uid, index) => {
          const place = places.find(item => item.properties.uid === uid);
          if (!place) return null;
          const [lng, lat] = place.geometry.coordinates;
          const px = x(lng), py = y(lat);
          return (
            <g className="film-plot-label" key={uid}>
              <circle cx={px} cy={py} r={9} />
              <path d={`M${px + 9} ${py}h22`} />
              <text x={px + 36} y={py} dominantBaseline="middle" direction={lang === 'ar' ? 'rtl' : 'ltr'}
                textAnchor={lang === 'ar' ? 'end' : 'start'}>{t.plotLandmarks[index]}</text>
            </g>
          );
        })}
      </svg>
      <figcaption>
        <div className="film-key"><span><i />{t.hotels}</span><span><i />{t.experiences}</span></div>
        <p>{t.plotCaption}</p>
      </figcaption>
    </figure>
  );
}

export function Landing({ lang, places }: { lang: Lang; places: Place[] }) {
  const t = copy[lang];
  const other = lang === 'ar' ? 'en' : 'ar';
  return (
    <>
      <div id="film" className="film">
        <a className="film-skip" href="#film-main">{t.skip}</a>
        <header className="film-header">
          <a href="#surface" className="film-brand">{t.brand}</a>
          <nav aria-label={t.chapters} className="film-nav">
            {chapters.map(id => <a key={id} href={`#${id}`}>{t[id]}</a>)}
          </nav>
          <a className="film-language" href={other === 'en' ? '/en/' : '/'} lang={other} hrefLang={other}>{t.language}</a>
        </header>
        <main id="film-main" tabIndex={-1}>
          <section id="surface" className="film-scene film-hero" aria-labelledby="surface-title">
            <div className="film-hero-frame"><FilmImage shot="pier" alt={t.pierAlt} /></div>
            <div className="film-hero-copy">
              <p className="film-label">{t.location}</p>
              <h1 id="surface-title">{t.hero}</h1>
              <p className="film-tagline">{t.tagline}</p>
            </div>
            <div className="film-hero-footer">
              <a className="film-begin" href="#reef">{t.begin} <span aria-hidden="true" /></a>
              <div className="film-shot-label"><PhotoSource asset={pier}>{t.pierCaption}</PhotoSource></div>
            </div>
          </section>
          <section id="reef" className="film-scene film-reef" aria-labelledby="reef-title">
            <figure className="film-reef-frame">
              <div className="film-reef-photo"><FilmImage shot="reef" alt={t.reefAlt} /></div>
              <figcaption className="film-shot-label"><PhotoSource asset={reef}>{t.reefCaption}</PhotoSource></figcaption>
            </figure>
            <div className="film-reef-copy" data-reveal>
              <h2 id="reef-title">{t.reefTitle}</h2>
              <p>{t.reefBody}</p>
            </div>
          </section>
          <section id="shore" className="film-scene film-shore" aria-labelledby="shore-title">
            <div className="film-shore-copy" data-reveal>
              <h2 id="shore-title">{t.shoreTitle}</h2>
              <p>{t.shoreBody}</p>
            </div>
            <figure className="film-shore-frame">
              <div className="film-shore-photo"><FilmImage shot="coast" alt={t.shoreAlt} /></div>
              <figcaption className="film-shot-label"><PhotoSource asset={coast}>{t.shoreCaption}</PhotoSource></figcaption>
            </figure>
          </section>
          <section id="atlas" className="film-scene film-atlas" aria-labelledby="atlas-title">
            <div className="film-atlas-copy" data-reveal>
              <h2 id="atlas-title">{t.atlasTitle}</h2>
              <p>{t.atlasBody}</p>
              <a className="film-map-link" href="#/explorer">{t.mapOpen}<span aria-hidden="true" /></a>
              <noscript><p>{t.noScript}</p></noscript>
            </div>
            <CoastalPlot lang={lang} places={places} />
          </section>
        </main>
        <footer className="film-footer">
          <details>
            <summary>{t.credits}</summary>
            <ul>
              {([[pier, t.pierCaption], [reef, t.reefCaption], [coast, t.shoreCaption]] as const).map(([photo, label]) => (
                <li key={photo.filename}><PhotoSource asset={photo}>{label}</PhotoSource> · <bdi>{photo.author}</bdi> · <a href={photoLicense} lang="en">{photo.license}</a></li>
              ))}
            </ul>
            <p>{t.creditEdits}</p>
          </details>
          <a href="/data-licenses.html">{lang === 'ar' ? 'البيانات والتراخيص' : 'Data and licenses'}</a>
          <a href="#surface">{t.back}</a>
        </footer>
      </div>
      <div id="film-tool" className="film-tool" hidden>
        <header className="film-tool-header">
          <a className="film-tool-back" href="#atlas" aria-label={t.close}><span>{t.close}</span></a>
          <a className="film-language" href={other === 'en' ? '/en/' : '/'} lang={other} hrefLang={other}>{t.language}</a>
        </header>
        <p id="film-tool-status" role="status" tabIndex={-1}>{t.loading}</p>
        <p id="film-tool-error" hidden>{t.error} <a href="" data-retry>{t.retry}</a></p>
        <div id="root" />
      </div>
    </>
  );
}
