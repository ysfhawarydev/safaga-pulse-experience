import { translate } from '../locales';
import React, { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Anchor, ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, LocateFixed, MapPin } from 'lucide-react';
import { CategorySymbol, categoryLabel, markerCategory } from '../atlas/categories';
import { displayName } from '../lib/presentation';
import { filePage, markerPhoto } from '../lib/media';
import type { Lang, Place } from '../types';
import { ChartBase, chartHeight, chartPoint, chartWidth } from './chart';
import { copy } from './copy';
import { publishSelection } from './scene-selection';
import { atlasPlace, coordinatesText, nearestActivity, shortDistance } from './places';

export function Locate({ place, lang }: { place: Place; lang: Lang }) {
  return <a className="lc-locate" href={atlasPlace(place.properties.uid)}>
    {copy[lang].seePlace}<ArrowUpRight aria-hidden="true" size={17} />
  </a>;
}

function PlaceArt({ place, lang }: { place: Place; lang: Lang }) {
  const media = markerPhoto(place.properties.uid);
  const category = markerCategory(place.properties);
  return <div className={`lc-place-art lc-art-${category}`}>
    {media
      ? <img loading="lazy" draggable="false" width="640" height="480"
        src={media.marker === 'soma-jetty' ? '/film/pier-768.webp' : `/photos/atlas/${media.marker}-256.webp`}
        alt={displayName(place, lang)} />
      : <><div className="lc-art-lines" aria-hidden="true" /><CategorySymbol category={category} size={53} />
        <span className="lc-meta lc-art-note">{copy[lang].noPhoto}</span></>}
  </div>;
}

function PhotoCredit({ place }: { place: Place }) {
  const media = markerPhoto(place.properties.uid);
  if (!media) return null;
  return <a className="lc-photo-credit" href={filePage(media)} dir="auto">
    {media.author} · {media.license}
  </a>;
}

export function MarineHotspots({ entries, lang }: { entries: Place[]; lang: Lang }) {
  const [selected, setSelected] = useState(0);
  const place = entries[selected];
  useEffect(() => publishSelection('reef', { point: place.geometry.coordinates }), [place]);
  return <div className="lc-reef-console">
    <div className="lc-reef-options" role="group" aria-label={copy[lang].chapters[2]}>
      {entries.map((entry, index) => <button type="button" key={entry.properties.uid}
        onClick={() => setSelected(index)} aria-pressed={selected === index}>
        <Anchor size={15} aria-hidden="true"/><bdi>0{index + 1}</bdi>
        <span className="lc-sr">{displayName(entry, lang)}</span>
      </button>)}
    </div>
    <div className="lc-reef-result" aria-live="polite">
      <span className="lc-meta">{categoryLabel(markerCategory(place.properties), lang)}</span>
      <p dir="auto">{displayName(place, lang)}</p>
      <Locate place={place} lang={lang} />
    </div>
  </div>;
}

export function Activities({ entries, lang }: { entries: Place[]; lang: Lang }) {
  const t = copy[lang];
  const [selected, setSelected] = useState(0);
  const [offset, setOffset] = useState(0);
  const pointer = useRef<{ x: number; y: number; id: number; horizontal: boolean } | null>(null);
  const direction = lang === 'ar' ? -1 : 1;
  const current = entries[selected];
  useEffect(() => publishSelection('activities', { point: current.geometry.coordinates }), [current]);
  const move = (delta: number) => setSelected(index => (index + delta + entries.length) % entries.length);

  function track(event: PointerEvent) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (!start.horizontal && Math.abs(y) > 12 && Math.abs(y) > Math.abs(x)) {
      pointer.current = null;
      return;
    }
    if (!start.horizontal && Math.abs(x) > 9) {
      start.horizontal = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (start.horizontal) setOffset(Math.max(-150, Math.min(150, x)));
  }

  function finish(event: PointerEvent, cancelled = false) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const delta = event.clientX - start.x;
    if (!cancelled && start.horizontal && Math.abs(delta) > 36) move(-Math.sign(delta) * direction);
    pointer.current = null;
    setOffset(0);
  }

  return <div className="lc-gallery">
    <div className="lc-gallery-stage" tabIndex={0} role="group" aria-label={t.gallery}
      data-activity={current.properties.uid} data-drag={offset !== 0}
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        move((event.key === 'ArrowLeft' ? -1 : 1) * direction);
      }}
      onPointerDown={event => {
        if (event.isPrimary && event.button === 0) {
          pointer.current = { x: event.clientX, y: event.clientY, id: event.pointerId, horizontal: false };
        }
      }}
      onPointerMove={track} onPointerUp={event => finish(event)} onPointerCancel={event => finish(event, true)}
      onLostPointerCapture={event => finish(event, true)}
      onPointerLeave={() => { if (!pointer.current?.horizontal) pointer.current = null; }}>
      {entries.map((place, index) => {
        const distance = (index - selected + entries.length + 2) % entries.length - 2;
        const depth = distance + offset / 200 * direction;
        const transform = { '--slot': depth * direction, '--depth': Math.abs(depth) } as CSSProperties;
        return <figure key={place.properties.uid} className="lc-gallery-frame" style={transform}
          data-front={distance === 0} aria-hidden={distance !== 0}>
          <PlaceArt place={place} lang={lang} />
          <figcaption><bdi>{place.properties.sourceId}</bdi>
            <span>{categoryLabel(markerCategory(place.properties), lang)}</span></figcaption>
        </figure>;
      })}
    </div>
    <div className="lc-gallery-bottom">
      <div className="lc-gallery-controls">
        <button type="button" className="lc-icon-button" onClick={() => move(-1)} aria-label={t.previous}><ArrowLeft aria-hidden="true" /></button>
        <span className="lc-meta" dir="ltr">{String(selected + 1).padStart(2, '0')} / {String(entries.length).padStart(2, '0')}</span>
        <button type="button" className="lc-icon-button" onClick={() => move(1)} aria-label={t.next}><ArrowRight aria-hidden="true" /></button>
        <span className="lc-meta lc-drag-note">{t.drag}</span>
      </div>
      <div className="lc-gallery-selection" aria-live="polite">
        <h3 dir="auto">{displayName(current, lang)}</h3>
        <div className="lc-gallery-actions"><Locate place={current} lang={lang} /><PhotoCredit place={current} /></div>
      </div>
    </div>
  </div>;
}

export function Stays({ entries, activities, lang }: { entries: Place[]; activities: Place[]; lang: Lang }) {
  const t = copy[lang];
  const [selected, setSelected] = useState(0);
  const stay = entries[selected];
  const nearest = useMemo(() => nearestActivity(stay, activities), [stay, activities]);
  useEffect(() => publishSelection('stays', { point: stay.geometry.coordinates, related: nearest.place.geometry.coordinates }), [stay, nearest]);
  const [x, y] = chartPoint(stay.geometry.coordinates);
  const [toX, toY] = chartPoint(nearest.place.geometry.coordinates);
  return <div className="lc-stays-interface">
    <div className="lc-stays-directory">
      <div className="lc-stay-poles lc-meta"><span>{translate(lang, 'North', 'شمالًا')}</span><ArrowDown size={14} aria-hidden="true" /><span>{translate(lang, 'South', 'جنوبًا')}</span></div>
      {entries.map((place, index) => <button type="button" key={place.properties.uid}
        onClick={() => setSelected(index)} aria-pressed={selected === index}>
        <span className="lc-stay-dot" aria-hidden="true" />
        <span dir="auto">{displayName(place, lang)}</span>
        <MapPin aria-hidden="true" size={16} />
      </button>)}
      <div className="lc-stay-nearby" aria-live="polite">
        <p className="lc-meta">{t.nearest}</p>
        <a dir="auto" href={atlasPlace(nearest.place.properties.uid)}>{displayName(nearest.place, lang)}<ArrowUpRight size={14} aria-hidden="true" /></a>
        <bdi>{shortDistance(nearest.distance, lang)}</bdi>
      </div>
    </div>
    <figure className="lc-stay-feature" data-stay={stay.properties.uid}>
      <div className="lc-stay-photo" key={stay.properties.uid}><PlaceArt place={stay} lang={lang} /></div>
      <svg className="lc-stay-map" viewBox={`135 90 385 ${chartHeight - 165}`} role="img" aria-label={`${displayName(stay, lang)} · ${t.nearest}`}>
        <ChartBase lang={lang} />
        <path className="lc-stay-tether" d={`M${x} ${y} L${toX} ${toY}`} />
        {entries.map(place => {
          const [mx, my] = chartPoint(place.geometry.coordinates);
          return <circle key={place.properties.uid} cx={mx} cy={my} r="4" className="lc-stay-map-dot" />;
        })}
        <circle className="lc-stay-map-activity" cx={toX} cy={toY} r="5" />
        <circle className="lc-stay-map-current" cx={x} cy={y} r="8" />
      </svg>
      <figcaption className="lc-stay-caption">
        <div><bdi className="lc-meta">{coordinatesText(stay)}</bdi><h3 dir="auto">{displayName(stay, lang)}</h3></div>
        <div><Locate place={stay} lang={lang} /><PhotoCredit place={stay} /></div>
      </figcaption>
    </figure>
  </div>;
}

export function AtlasChart({ entries, lang }: { entries: Place[]; lang: Lang }) {
  return <svg className="lc-atlas-chart" viewBox={`72 66 ${chartWidth - 105} ${chartHeight - 100}`} aria-hidden="true">
    <ChartBase lang={lang} />
    <g className="lc-atlas-contacts">
      {entries.map(place => {
        const [x, y] = chartPoint(place.geometry.coordinates);
        return <circle key={place.properties.uid} cx={x} cy={y} r={place.properties.kind === 'hotel' ? '4.5' : '3'}
          data-kind={place.properties.kind} />;
      })}
    </g>
  </svg>;
}

export function Reticle() {
  return <LocateFixed size={28} strokeWidth={1} aria-hidden="true" />;
}
