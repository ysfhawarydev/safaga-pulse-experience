import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BedDouble, Waves, X } from 'lucide-react';
import { Marker, type GeoJSONSource, type Map } from 'maplibre-gl';
import type { Lang, Place } from '../types';
import { displayName } from '../lib/presentation';
import { filePage, markerPhoto } from '../lib/media';
import { CategorySymbol, categoryLabel, markerCategory } from './categories';

type Point = [number, number];
type Pin = { id: string; point: Point; place?: Place; peers?: Place[]; count: number; hotels: number; photo: boolean; shift?: Point };
const sourceId = 'locations';
export const pinLayer = 'atlas-pin-index';
const mapObstacles = '.atlas-heading, .atlas-sheet, .atlas-map-toolbar, .atlas-map-key, .atlas-map-status, .maplibregl-ctrl-group';

function PositionedPin({ map, point, children, selected }: { map: Map; point: Point; children: ReactNode; selected: boolean }) {
  const [element] = useState(() => document.createElement('div'));
  const [lng, lat] = point;
  useEffect(() => {
    element.className = 'atlas-pin-host';
    const marker = new Marker({ element, anchor: 'bottom', subpixelPositioning: true }).setLngLat([lng, lat]).addTo(map);
    // Each portal already presents a named button.
    element.removeAttribute('role');
    element.removeAttribute('aria-label');
    return () => { marker.remove(); };
  }, [map, element, lng, lat]);
  useEffect(() => { element.classList.toggle('atlas-pin-host-selected', selected); }, [element, selected]);
  return createPortal(children, element);
}

function readPins(map: Map, places: Place[], selected: Place | null, budget: number): Pin[] {
  if (!map.getLayer(pinLayer)) return [];
  const lookup = new globalThis.Map(places.map(place => [place.properties.uid, place]));
  const unique = new globalThis.Map<string, Place[]>();
  const pins: Pin[] = [];
  for (const feature of map.queryRenderedFeatures({ layers: [pinLayer] })) {
    if (feature.geometry.type !== 'Point') continue;
    const point = feature.geometry.coordinates as Point;
    const p = feature.properties;
    if (typeof p.cluster_id === 'number') {
      const pos = 'cluster:' + p.cluster_id;
      if (!unique.has(pos)) {
        unique.set(pos, []);
        pins.push({ id: pos, point, count: p.point_count, hotels: p.hotels, photo: false });
      }
      continue;
    }
    const place = lookup.get(p.uid);
    if (!place) continue;
    const key = point.join(',');
    const list = unique.get(key) ?? [];
    if (!list.includes(place)) list.push(place);
    unique.set(key, list);
  }
  for (const peers of unique.values()) {
    const place = peers.find(p => p === selected) ?? peers.find(p => markerPhoto(p.properties.uid)) ?? peers[0];
    if (!place || place === selected) continue;
    pins.push({
      id: place.properties.uid, point: place.geometry.coordinates as Point, place, peers,
      count: peers.length, hotels: Number(place.properties.kind === 'hotel'), photo: Boolean(markerPhoto(place.properties.uid)),
    });
  }
  if (selected) {
    pins.unshift({ id: selected.properties.uid, point: selected.geometry.coordinates as Point, place: selected,
      peers: places.filter(place => place.geometry.coordinates.join(',') === selected.geometry.coordinates.join(',')),
      count: 1, hotels: Number(selected.properties.kind === 'hotel'), photo: Boolean(markerPhoto(selected.properties.uid)) });
  }
  const compact = map.getZoom() < 15;
  const accepted: Pin[] = [];
  const occupied: Array<[number, number, number, number]> = [];
  const container = map.getContainer();
  const { clientWidth: width, clientHeight: height } = container;
  const origin = container.getBoundingClientRect();
  const obstacles = Array.from(container.closest('.atlas-workspace')?.querySelectorAll(mapObstacles) ?? [])
    .map(element => element.getBoundingClientRect())
    .filter(rect => rect.width && rect.height);
  for (const pin of pins.sort((a, b) => Number(b.place === selected) - Number(a.place === selected) ||
    Number(b.photo) - Number(a.photo) || b.count - a.count || a.id.localeCompare(b.id))) {
    const { x, y } = map.project(pin.point);
    const half = pin.photo ? (compact ? 26 : 37) : 23;
    const tall = pin.photo ? (compact ? 49 : 64) : 43;
    if (x + half < 0 || x - half > width || y < 0 || y - tall > height) continue;
    const spread: Point[] = pin.photo && !compact
      ? [[0, 0], [76, 0], [-76, 0], [0, -66], [76, -66], [-76, -66]]
      : [[0, 0]];
    for (const [dx, dy] of spread) {
      const left = x + dx - half, top = y + dy - tall, right = x + dx + half, bottom = y + dy;
      if (left < 0 || right > width || top < 0 || bottom > height) continue;
      if (obstacles.some(rect => origin.x + right > rect.left && origin.x + left < rect.right &&
        origin.y + bottom > rect.top && origin.y + top < rect.bottom)) continue;
      if (pin.place !== selected && occupied.some(([l, t, r, b]) => right >= l && left <= r && bottom >= t && top <= b)) continue;
      occupied.push([left, top, right, bottom]);
      accepted.push({ ...pin, shift: [dx, dy] });
      break;
    }
    if (accepted.length >= budget) break;
  }
  return accepted;
}


export function AtlasPins({ map, places, selected, lang, budget, motion, onSelect }: {
  map: Map | null; places: Place[]; selected: Place | null; lang: Lang; budget: number; motion: boolean; onSelect: (place: Place) => void;
}) {
  const [pins, setPins] = useState<Pin[]>([]);
  const [compact, setCompact] = useState(true);
  const [group, setGroup] = useState<Place[]>([]);
  const groupClose = useRef<HTMLButtonElement>(null);
  const groupTrigger = useRef<HTMLElement>(null);
  const atlasItems = useRef(places);
  const activation = useRef(0);
  atlasItems.current = places;
  const ar = lang === 'ar';
  useEffect(() => {
    setGroup([]);
    if (!map) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = readPins(map, places, selected, budget);
        setPins(current => current.length === next.length && current.every((pin, i) =>
          pin.id === next[i].id && pin.count === next[i].count && pin.hotels === next[i].hotels &&
          pin.shift?.join() === next[i].shift?.join() && pin.point[0] === next[i].point[0] && pin.point[1] === next[i].point[1] &&
          (pin.peers?.map(p => p.properties.uid).join() ?? '') === (next[i].peers?.map(p => p.properties.uid).join() ?? '')
        ) ? current : next);
        setCompact(map.getZoom() < 15);
      });
    };
    const listeners = (['move', 'idle', 'sourcedata', 'resize'] as const).map(event => map.on(event, update));
    const observer = new ResizeObserver(update);
    map.getContainer().closest('.atlas-workspace')?.querySelectorAll(mapObstacles).forEach(element => observer.observe(element));
    update();
    return () => {
      activation.current++;
      cancelAnimationFrame(frame);
      observer.disconnect();
      listeners.forEach(listener => listener.unsubscribe());
    };
  }, [map, places, selected, budget]);
  useEffect(() => { if (group.length) groupClose.current?.focus({ preventScroll: true }); }, [group]);

  async function expand(pin: Pin, trigger: HTMLElement) {
    if (!map) return;
    groupTrigger.current = trigger;
    if (pin.peers) { setGroup(pin.peers); return; }
    const source = map.getSource(sourceId) as GeoJSONSource | undefined;
    const cluster = Number(pin.id.split(':')[1]);
    if (!source) return;
    const requestId = ++activation.current;
    try {
      const [zoom, leaves] = await Promise.all([source.getClusterExpansionZoom(cluster), source.getClusterLeaves(cluster, pin.count, 0)]);
      if (requestId !== activation.current || source !== map.getSource(sourceId) || atlasItems.current !== places) return;
      const members = new Set(leaves.map(feature => feature.properties?.uid));
      setGroup(places.filter(p => members.has(p.properties.uid)));
      map.easeTo({ center: pin.point, zoom: Math.min(zoom + 0.25, 17.5), duration: motion ? 420 : 0 });
    } catch { /* A superseding style or category can invalidate the cluster. */ }
  }

  if (!map) return null;
  function closeGroup() {
    setGroup([]);
    (groupTrigger.current?.isConnected ? groupTrigger.current : map?.getCanvas())?.focus();
  }
  return <>
    {pins.map(pin => {
      const place = pin.place;
      const active = Boolean(place && place === selected);
      const photo = place && markerPhoto(place.properties.uid);
      const category = place && markerCategory(place.properties);
      const name = place && displayName(place, lang);
      const [dx, dy] = pin.shift ?? [0, 0];
      const moved = dx !== 0 || dy !== 0;
      return <PositionedPin map={map} point={pin.point} key={pin.id} selected={active}>
        {place && category ? <>
          {moved && <svg width="1" height="1" className="atlas-pin-leader" aria-hidden="true">
            <line x1="0" y1="0" x2={dx} y2={dy} /><circle cx="0" cy="0" r="3" />
          </svg>}
          <div style={moved ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
            className={`atlas-pin ${photo ? 'atlas-pin-photo' : ''} ${compact ? 'atlas-pin-compact' : ''}`}>
          <button type="button" aria-pressed={active}
            aria-label={`${name}, ${categoryLabel(category, lang)}, ${photo ? (ar ? 'صورة المكان' : 'place photo') : (ar ? 'رمز الفئة' : 'category symbol')}`}
            title={name} onClick={() => { setGroup([]); onSelect(place); }}>
            {photo && <img src={`/photos/atlas/${photo.marker}-128.webp`}
              srcSet={`/photos/atlas/${photo.marker}-128.webp 128w, /photos/atlas/${photo.marker}-256.webp 256w`}
              sizes={compact ? '46px' : '64px'} decoding="async" alt="" />}
            <CategorySymbol category={category} />
          </button>
          {(pin.peers?.length ?? 0) > 1 && <button type="button" className="atlas-pin-peers"
            aria-label={ar ? `${pin.peers!.length} أماكن عند هذه الإحداثيات` : `${pin.peers!.length} places at these coordinates`}
            onClick={event => void expand(pin, event.currentTarget)}>{pin.peers!.length}</button>}
        </div></> : <button type="button" className="atlas-cluster" onClick={event => void expand(pin, event.currentTarget)}
          aria-label={ar ? `استكشف ${pin.count} أماكن، منها ${pin.hotels} فنادق` : `Explore ${pin.count} places, including ${pin.hotels} hotels`}>
          <strong>{pin.count}</strong><span>{pin.hotels > 0 && <BedDouble size={12} />}{pin.hotels < pin.count && <Waves size={12} />}</span>
        </button>}
      </PositionedPin>;
    })}
    {group.length > 0 && <section className="atlas-cluster-list" aria-label={ar ? 'أماكن المجموعة' : 'Places in this cluster'}
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        closeGroup();
      }}>
      <header><h2>{ar ? 'أماكن المجموعة' : 'Places in this cluster'} · {group.length}</h2>
        <button ref={groupClose} aria-label={ar ? 'إغلاق المجموعة' : 'Close cluster'} onClick={closeGroup}><X size={17} /></button></header>
      <ul>{group.map(place => <li key={place.properties.uid}><button onClick={() => { setGroup([]); onSelect(place); }}>
        <CategorySymbol category={markerCategory(place.properties)} /><bdi>{displayName(place, lang)}</bdi></button></li>)}</ul>
    </section>}
  </>;
}

export function PinPhotoCredit({ place, lang }: { place: Place; lang: Lang }) {
  const asset = markerPhoto(place.properties.uid);
  return asset && <p className="atlas-photo-credit"><a href={filePage(asset)} target="_blank" rel="noreferrer">
    {asset.author}
  </a> · <a href={asset.licenseUrl}>{asset.license}</a><span> · {lang === 'ar' ? 'اقتصاص وتصغير' : 'Cropped and resized'}</span></p>;
}
