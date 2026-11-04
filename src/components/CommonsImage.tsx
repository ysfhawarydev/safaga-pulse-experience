import { useEffect, useId, useMemo, useState } from 'react';
import { Compass, ExternalLink, MapPin } from 'lucide-react';
import type { Place } from '../types';
import { displayName, photoNames } from '../lib/presentation';
import { fileImage, filePage, mediaForPlace, parallaxMedia, type MediaAsset } from '../lib/media';

const localChecks = new Map<string, Promise<boolean>>();
function checkLocalImage(path: string): Promise<boolean> {
  if (!localChecks.has(path)) {
    localChecks.set(path, fetch(path, { method: 'HEAD' })
      .then(response => response.ok && (response.headers.get('content-type') ?? '').startsWith('image/'))
      .catch(() => false));
  }
  return localChecks.get(path)!;
}

function useLocalPhotos(place: Place) {
  const names = useMemo(() => photoNames(place), [place]);
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    setUrls([]);
    Promise.all(names.map(async name => {
      const path = `/photos/${encodeURIComponent(name)}`;
      return await checkLocalImage(path) ? path : null;
    })).then(found => { if (live) setUrls(found.filter((value): value is string => value !== null)); });
    return () => { live = false; };
  }, [names]);
  return urls;
}

function accentFor(place: Place) {
  switch (place.properties.group) {
    case 'water': return ['#0c7d85', '#143f5a', '#80d8d1'];
    case 'wind': return ['#5675a1', '#2b4d7d', '#c1d9ee'];
    case 'boat': case 'port': return ['#255f70', '#183e58', '#b9dae0'];
    case 'nature': return ['#547b66', '#264e43', '#bad5c2'];
    case 'leisure': return ['#b88255', '#6d514e', '#efd5b9'];
    case 'hotel': return ['#326c6f', '#254953', '#d0e6db'];
    default: return ['#326c6f', '#254953', '#d0e6db'];
  }
}

/** A distinct, data-connected illustration — explicitly not a venue photograph or road map. */
export function PlaceArtwork({ place, className = '' }: { place: Place; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [main, deep, light] = accentFor(place);
  const seed = [...place.properties.uid].reduce((n, c) => (n * 33 + c.charCodeAt(0)) % 9973, 137);
  const paths = Array.from({ length: 9 }, (_, i) => {
    const y = 48 + i * 37;
    const bend = (seed * (i + 3) % 80) - 40;
    return `M-30 ${y} C 110 ${y - 90 + bend}, 195 ${y + 58 - bend}, 360 ${y - 4} S 590 ${y + bend}, 750 ${y - 38}`;
  });
  const [lon, lat] = place.geometry.coordinates;
  const px = 320 + ((lon * 1000 + seed) % 160) - 80;
  const py = 200 + ((lat * 1000 + seed) % 120) - 60;
  return (
    <div className={`commons-image geo-place-art ${className}`}>
      <svg className="geo-art-lines" viewBox="0 0 720 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id={`bg-${id}`} x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stopColor={main}/><stop offset="100%" stopColor={deep}/></linearGradient></defs>
        <rect width="720" height="400" fill={`url(#bg-${id})`} />
        {paths.map((d, i) => <path key={i} d={d} fill="none" stroke={light} strokeOpacity={i % 2 ? .17 : .25} strokeWidth={i % 3 ? 1.5 : 2.5} />)}
        <circle cx={px} cy={py} r="69" fill="none" stroke={light} strokeOpacity=".24" strokeWidth="1.5" />
        <circle cx={px} cy={py} r="44" fill="none" stroke={light} strokeOpacity=".42" strokeWidth="1.5" />
        <circle cx={px} cy={py} r="19" fill="#fff" fillOpacity=".18" stroke="#fff" strokeOpacity=".8" strokeWidth="2" />
        <circle cx={px} cy={py} r="5" fill="#fff" />
      </svg>
      <div className="geo-art-content">
        <span><MapPin size={13} /> SAFAGA · PLACE PULSE</span>
        <strong dir="auto">{displayName(place)}</strong>
        <small dir="ltr">{lat.toFixed(5)}° N / {lon.toFixed(5)}° E</small>
      </div>
    </div>
  );
}

/** Never renders broad search hits as exact venue photographs. */
export function PlaceImage({ place, alt, className = '', showCaption = false }: { place: Place; alt?: string; className?: string; showCaption?: boolean }) {
  const local = useLocalPhotos(place);
  const venue = mediaForPlace(place.properties.uid)[0];
  const src = local[0] ?? (venue ? fileImage(venue, 950) : null);
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || src === failed) return <PlaceArtwork place={place} className={className} />;
  return (
    <div className={`commons-image curated-place-image ${className}`}>
      <img src={src} alt={alt ?? displayName(place)} loading="lazy" onError={() => setFailed(src)} />
      {showCaption ? <small>{venue?.title ?? displayName(place)}</small> : null}
    </div>
  );
}

/** Only checks locally available photos and a hand-verified venue media manifest. */
export function PlaceGallery({ place, className = '' }: { place: Place; limit?: number; className?: string }) {
  const local = useLocalPhotos(place);
  const assets = mediaForPlace(place.properties.uid);
  const [failed, setFailed] = useState<string[]>([]);
  const pictures = [
    ...local.map((src) => ({ src, title: displayName(place), page: '', credit: '' })),
    ...assets.map((asset) => ({ src: fileImage(asset, 1200), title: asset.title, page: filePage(asset), credit: `${asset.author} · ${asset.license}` })),
  ].filter((item) => !failed.includes(item.src));

  if (!pictures.length) {
    return <div className={`place-location-portrait ${className}`}><PlaceArtwork place={place} /><div className="place-portrait-caption"><Compass size={18} /><span>PLACE LOCATION</span></div></div>;
  }
  return (
    <div className={`verified-gallery ${className}`}>
      {pictures.map((photo, index) => (
        <figure key={`${photo.src}-${index}`} className={`verified-photo ${index === 0 ? 'is-lead' : ''}`}>
          <img src={photo.src} alt={photo.title} loading="lazy" onError={() => setFailed(current => [...current, photo.src])} />
          <figcaption><span>{photo.title}</span>{photo.page && <a href={photo.page} target="_blank" rel="noopener noreferrer" aria-label="Image source"><ExternalLink size={13} /> Credits</a>}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export function EditorialImage({ asset, alt, className = '', creditLink = false }: { asset: MediaAsset; alt?: string; className?: string; creditLink?: boolean }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={`commons-image editorial-image ${className}`}>
      {!broken ? <img src={fileImage(asset, 1400)} alt={alt ?? asset.title} loading="lazy" onError={() => setBroken(true)} /> : <div className="editorial-image-fallback"><Compass size={30} /><strong>{asset.area}</strong></div>}
      <div className="editorial-credit" title={`${asset.author} · ${asset.license}`}><span>{asset.area}</span>{creditLink ? <a href={filePage(asset)} target="_blank" rel="noopener noreferrer" aria-label="Image credits"><ExternalLink size={13}/></a> : <span aria-hidden="true">©</span>}</div>
    </div>
  );
}

/** Kept for older editorial sections; mapped to a curated Safaga image, never arbitrary search results. */
export function QueryImage({ alt, className = '' }: { query: string; fallbackQueries?: string[]; alt: string; className?: string }) {
  return <EditorialImage asset={parallaxMedia} alt={alt} className={className} />;
}
