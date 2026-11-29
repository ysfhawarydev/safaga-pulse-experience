import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpRight, Compass, Menu, MoveUpRight } from 'lucide-react';
import type { Lang, Place } from '../types';
import { Activities, AtlasChart, MarineHotspots, Reticle, Stays } from './Discover';
import { activityIds, marineIds, selectPlaces, stayIds } from './places';
import { copy } from './copy';
import { chapterIds, shoreline } from './timeline';

const chapters = chapterIds.slice(0, -1);

function Chapter({ lang, index }: { lang: Lang; index: number }) {
  return <p className="lc-meta lc-chapter"><bdi>0{index + 1}</bdi><span />{copy[lang].chapters[index]}</p>;
}

function Picture({ name, alt, eager = false }: { name: string; alt: string; eager?: boolean }) {
  return <picture className="lc-picture">
    <source media="(max-width: 760px)" srcSet={`/expedition/${name}-mobile.webp`} />
    <img src={`/expedition/${name}.webp`} width="1440" height="900" alt={alt}
      loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} />
  </picture>;
}

function AtlasLink({ lang, className = '' }: { lang: Lang; className?: string }) {
  return <a href="#/explorer" className={`lc-atlas-link ${className}`}>{copy[lang].enter}<ArrowUpRight size={17} aria-hidden="true" /></a>;
}

export function Landing({ lang, places }: { lang: Lang; places: Place[] }) {
  const t = copy[lang];
  const other = lang === 'ar' ? 'en' : 'ar';
  const languageHref = other === 'en' ? '/en/' : '/';
  const activities = selectPlaces(places, activityIds);
  const marine = selectPlaces(places, marineIds);
  const stays = selectPlaces(places, stayIds);
  const allActivities = places.filter(place => place.properties.kind === 'activity');
  const activityCatalog = selectPlaces(places, allActivities.map(place => place.properties.uid));
  const nav = chapters.map((chapter, index) => <li key={chapter}><a href={`#${chapter}`}><bdi>0{index + 1}</bdi>{t.chapters[index]}</a></li>);
  return <>
    <div id="film" className="film living-coordinates">
      <div className="lc-world" data-expedition-stage aria-hidden="true"
        data-places={JSON.stringify([
          { chapter: 'reef', points: marine.map(place => place.geometry.coordinates) },
          { chapter: 'activities', points: activities.map(place => place.geometry.coordinates) },
          { chapter: 'stays', points: stays.map(place => place.geometry.coordinates) },
        ])}>
        <canvas />
        <div className="lc-world-frame" />
        <div className="lc-world-datum"><span>{t.safagaBay}</span><bdi>{shoreline[1]}° N · {shoreline[0]}° E</bdi></div>
      </div>
      <a className="film-skip" href="#film-main">{t.skip}</a>
      <header className="lc-masthead">
        <a href="#surface" className="lc-brand"><Compass size={23} strokeWidth={1.25} aria-hidden="true" />{t.brand}</a>
        <div className="lc-masthead-actions">
          <details className="lc-chapter-menu">
            <summary><Menu size={18} aria-hidden="true" /><span>{t.journey}</span></summary>
            <nav aria-label={t.chapterIndex}><ol>{nav}</ol></nav>
          </details>
          <a href={languageHref} className="film-language" hrefLang={other} lang={other}>{t.language}</a>
          <AtlasLink lang={lang} />
        </div>
      </header>
      <main id="film-main" tabIndex={-1}>
        <section id="surface" className="lc-arrival" aria-labelledby="surface-title">
          <div className="lc-arrival-image" aria-hidden="true">
            <Picture name="arrival" alt="" eager />
          </div>
          <div className="lc-arrival-vignette" aria-hidden="true" />
          <div className="lc-arrival-content">
            <p className="lc-meta lc-arrival-region"><span />{t.region}<span /></p>
            <h1 id="surface-title"><span>{t.opening}</span><em>{t.openingEnd}</em></h1>
            <p className="lc-arrival-dek">{t.openingBody}</p>
          </div>
          <div className="lc-arrival-rail">
            <a className="lc-follow lc-meta" href="#shore"><ArrowDown size={18} aria-hidden="true"/>{t.begin}</a>
            <span className="lc-horizon-track" aria-hidden="true"><i /></span>
            <div className="lc-arrival-coordinate"><Reticle /><bdi className="lc-meta" dir="ltr">26°45′ N &nbsp; 33°56′ E</bdi></div>
          </div>
        </section>

        <section id="shore" className="lc-geography" aria-labelledby="shore-title">
          <div className="lc-geo-stage">
            <div className="lc-geo-copy">
              <Chapter lang={lang} index={1} />
              <h2 id="shore-title">{t.relief}<em>{t.reliefEnd}</em></h2>
              <p>{t.reliefBody}</p>
              <div className="lc-geo-controls" role="group" aria-label={t.chart} hidden>
                <button data-terrain-jump="0" type="button" aria-pressed="true">{t.chartMode}</button>
                <button data-terrain-jump="1" type="button" aria-pressed="false">{t.reliefMode}</button>
              </div>
            </div>
            <figure className="lc-geo-vista">
              <div className="lc-geo-render" data-static-visual>
                <Picture name="chart" alt={t.chartAlt} />
                <Picture name="relief" alt={t.reliefAlt} />
                <div className="lc-geo-ticks" aria-hidden="true" />
                <span className="lc-geo-reticle" aria-hidden="true"><Reticle /></span>
              </div>
              <figcaption><bdi className="lc-meta">26°45′ N · 33°56′ E</bdi><a className="lc-meta" href="/data-licenses.html">{t.data}</a></figcaption>
            </figure>
          </div>
        </section>

        <section id="reef" className="lc-reef" aria-labelledby="reef-title">
          <div className="lc-reef-stage">
            <figure className="lc-reef-scene">
              <Picture name="dive" alt={t.reefAlt} />
              <div className="lc-reef-shade" aria-hidden="true" />
            </figure>
            <div className="lc-reef-layout">
              <div className="lc-reef-heading">
                <Chapter lang={lang} index={2} />
                <h2 id="reef-title">{t.dive}<em>{t.diveEnd}</em></h2>
                <p>{t.diveBody}</p>
              </div>
              <div id="reef-island"><MarineHotspots entries={marine} lang={lang} /></div>
            </div>
            <div className="lc-reef-index" aria-hidden="true" dir="ltr"><i /><i /><i /><i /><i /><i /><i /></div>
            <span className="lc-reef-credit lc-meta">{t.diveCredit}</span>
          </div>
        </section>

        <section id="desert" className="lc-desert" aria-labelledby="desert-title">
          <div className="lc-desert-stage">
            <div className="lc-desert-header">
              <div><Chapter lang={lang} index={3} /><h2 id="desert-title">{t.ridge} <em>{t.ridgeEnd}</em></h2></div>
              <p>{t.ridgeBody}</p>
            </div>
            <figure className="lc-desert-vista">
              <div className="lc-desert-render" data-static-visual>
                <Picture name="desert" alt={t.ridgeAlt} />
                  <span className="lc-desert-axis" aria-hidden="true"><bdi>W</bdi><i /><bdi>E</bdi></span>
              </div>
              <figcaption className="lc-meta"><span>{t.ridgeNote}</span><a href="/data-licenses.html">{t.study}<MoveUpRight size={13} aria-hidden="true" /></a></figcaption>
            </figure>
          </div>
        </section>

        <section id="activities" className="lc-activities lc-section" aria-labelledby="activities-title">
          <div className="lc-editorial-heading">
            <div><Chapter lang={lang} index={4} /><h2 id="activities-title">{t.activityTitle}</h2></div>
            <p>{t.activityBody}</p>
          </div>
          <div id="activities-island"><Activities entries={activities} lang={lang} /></div>
        </section>

        <section id="stays" className="lc-stays lc-section" aria-labelledby="stays-title">
          <div className="lc-editorial-heading">
            <div><Chapter lang={lang} index={5} /><h2 id="stays-title">{t.stayTitle}</h2></div>
            <p>{t.stayBody}</p>
          </div>
          <div id="stays-island"><Stays entries={stays} activities={activityCatalog} lang={lang} /></div>
        </section>

        <section id="intelligence" className="lc-intelligence lc-section" aria-labelledby="intelligence-title">
          <div className="lc-editorial-heading">
            <div><Chapter lang={lang} index={6} /><h2 id="intelligence-title">{t.labTitle}</h2></div>
            <p>{t.labBody}</p>
          </div>
          <div id="intelligence-island"><p><a href="#/explorer">{t.labFallback}</a></p></div>
        </section>

        <section id="atlas" className="lc-atlas lc-section" aria-labelledby="atlas-title">
          <div className="lc-atlas-frame" data-atlas-frame>
            <AtlasChart entries={[...activities, ...stays]} lang={lang} />
            <div className="lc-atlas-frame-detail lc-meta" aria-hidden="true"><bdi>26°45′ N · 33°56′ E</bdi><Reticle /></div>
          </div>
          <div className="lc-atlas-copy">
            <Chapter lang={lang} index={7} />
            <h2 id="atlas-title">{t.atlasTitle}</h2>
            <p>{t.atlasBody}</p>
            <div className="lc-atlas-choices">
              <AtlasLink lang={lang} className="film-map-link lc-atlas-primary" />
              <a className="lc-atlas-planner" href="#/planner">{lang === 'ar' ? 'خطّط لرحلتك' : 'Plan your trip'} <ArrowUpRight size={15} aria-hidden="true" /></a>
            </div>
            <noscript><p>{t.noScript}</p></noscript>
          </div>
          <a className="lc-atlas-credit lc-meta" href="/data-licenses.html">{t.atlasCredit}</a>
        </section>
      </main>

      <footer id="ending" className="lc-footer">
        <div className="lc-footer-chart" aria-hidden="true"><AtlasChart entries={[]} lang={lang} /><div className="lc-footer-sweep" /></div>
        <div className="lc-footer-title">
          <div><p className="lc-meta">{t.footerPlace}</p><p className="lc-signature">{t.footerTitle}</p></div>
          <a className="lc-back lc-meta" href="#surface"><ArrowUp size={20} aria-hidden="true" />{t.backTop}</a>
        </div>
        <div className="lc-footer-links">
          <nav aria-label={t.footerNav}>
            <a href="#reef">{t.chapters[2]}</a><a href="#activities">{t.chapters[4]}</a><a href="#stays">{t.chapters[5]}</a>
            <a href="#/explorer">{t.enter}</a>
          </nav>
          <details>
            <summary>{t.sources}</summary>
            <p>{t.creditsNote}</p>
            <ul>
              <li><a href="/data-licenses.html">{t.terrainCredit}</a></li>
              <li>{t.diveCredit}</li>
              <li><a href="/data-licenses.html#venue-imagery">{t.venueCredits}</a></li>
            </ul>
          </details>
        </div>
        <div className="lc-footer-end lc-meta"><span>{t.brand}</span><bdi>26°45′ N · 33°56′ E</bdi></div>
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
  </>;
}
