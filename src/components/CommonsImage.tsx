import { useId, useState } from 'react';
import { Compass, ExternalLink, MapPin } from 'lucide-react';
import type { Lang, Place } from '../types';
import { displayName } from '../lib/presentation';
import { fileImage, filePage, mediaForPlace, type MediaAsset } from '../lib/media';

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
  const venue = mediaForPlace(place.properties.uid)[0];
  const src = venue ? assetUrl(venue) : null;
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || src === failed) return <PlaceArtwork place={place} className={className} />;
  return (
    <div className={`commons-image curated-place-image ${className}`}>
      <img src={src} alt={alt ?? displayName(place)} loading="lazy" onError={() => setFailed(src)} />
      {showCaption ? <small>{venue?.title ?? displayName(place)}</small> : null}
    </div>
  );
}

function assetUrl(asset: MediaAsset) {
  return asset.marker ? `/photos/atlas/${asset.marker}-256.webp` : fileImage(asset);
}

export function PlaceGallery({ place, lang, limit, className = '' }: { place: Place; lang: Lang; limit?: number; className?: string }) {
  const assets = mediaForPlace(place.properties.uid);
  const [failed, setFailed] = useState<string[]>([]);
  const pictures = assets.map(asset => ({ asset, src: assetUrl(asset) }))
    .filter(item => !failed.includes(item.src)).slice(0, limit ?? assets.length);

  if (!pictures.length) {
    return <div className={`place-location-portrait ${className}`}><PlaceArtwork place={place} /><div className="place-portrait-caption"><Compass size={18} /><span>{lang === 'ar' ? 'موقع المكان' : 'Place location'}</span></div></div>;
  }
  return (
    <div className={`verified-gallery ${className}`}>
      {pictures.map((photo, index) => (
        <figure key={`${photo.src}-${index}`} className={`verified-photo ${index === 0 ? 'is-lead' : ''}`}>
          <img src={photo.src} alt={photo.asset.title} loading="lazy" onError={() => setFailed(current => [...current, photo.src])} />
          <figcaption><span>{photo.asset.title}</span><a href={filePage(photo.asset)} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} /> {photo.asset.author}</a> · <a href={photo.asset.licenseUrl}>{photo.asset.license}</a> · {lang === 'ar' ? 'اقتصاص وتصغير' : 'Cropped and resized'}</figcaption>
        </figure>
      ))}
    </div>
  );
}
