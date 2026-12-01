import { translate } from '../locales';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, LocateFixed, Route } from 'lucide-react';
import { places } from '../lib/places';
import { displayName } from '../lib/presentation';
import { normalizePlaces, type Category, type DomainPlace } from '../gis/catalog';
import { bufferPolygon } from '../gis/geography';
import { candidates, rank, type Origin } from '../gis/search';
import { acceptMetrics, type Objective, type RoadPath, type RoadMetrics } from '../gis/routing';
import { initial, transition } from '../gis/exploration';
import { RoadClient } from '../gis/roads/client';
import { ChartBase, chartPath, chartPoint } from './chart';
import { atlasPlace, selectPlaces, shortDistance } from './places';
import { publishSelection } from './scene-selection';
import type { Lang } from '../types';

const origins = ['hotel-003', 'activity-035', 'hotel-010', 'activity-004'];
const objectives: Objective[] = ['shortest-distance', 'fastest-time'];
const catalog = normalizePlaces(selectPlaces(places, places.map(place => place.properties.uid)));
const originPlaces = origins.map(uid => catalog.find(place => place.uid === uid)!);

type RouteRow = { objective: Objective; path?: RoadPath; metrics: RoadMetrics | null };
type RouteResult = { rows?: RouteRow[]; key: string; status: 'loading' | 'ready' | 'error' };

function chartCoordinates(place: DomainPlace) {
  return chartPoint([place.point.lng, place.point.lat]);
}

function FieldLab({ lang }: { lang: Lang }) {
  const l = (en: string, ar: string) => translate(lang, en, ar);
  const [origin, setOrigin] = useState(originPlaces[0]);
  const [radius, setRadius] = useState(5000);
  const [category, setCategory] = useState<Category>('activity');
  const [targetId, setTargetId] = useState('activity-004');
  const [result, setResult] = useState<RouteResult>();
  const request = useRef<{ controller: AbortController; client: RoadClient } | null>(null);
  const [showObjective, setShowObjective] = useState<Objective>('shortest-distance');
  const names = (place: DomainPlace) => displayName(place.source, lang);
  const originKey: Origin = { method: 'place', uid: origin.uid, point: origin.point };
  const rows = useMemo(() => rank(candidates(catalog, originKey, category, { kind: 'radius', meters: radius }), { by: 'geographic' }),
    [origin, radius, category]);
  const target = rows.find(row => row.place.uid === targetId)?.place ?? rows[0]?.place;
  const key = [origin.uid, category, radius, target?.uid].join('/');
  const visible = result?.key === key ? result : undefined;
  const activePath = visible?.rows?.find(row => row.objective === showObjective)?.path;
  const [x, y] = chartCoordinates(origin);
  const ring = useMemo(() => bufferPolygon(origin.point, radius).coordinates[0], [origin, radius]);
  useEffect(() => publishSelection('intelligence', {
    point: [origin.point.lng, origin.point.lat],
    related: target && [target.point.lng, target.point.lat],
    results: rows.map(({ place }) => [place.point.lng, place.point.lat]),
    ring,
    route: activePath?.coordinates,
  }), [origin, target, rows, ring, activePath]);
  const mapped = [...ring, ...(activePath?.coordinates ?? [])].map(chartPoint);
  const extent = Math.max(43, ...mapped.map(([px,py]) => Math.max(Math.abs(px - x), Math.abs(py - y)))) * 1.49;
  const viewBox = `${x - extent * 1.34} ${y - extent} ${extent * 2.68} ${extent * 2}`;
  useEffect(() => () => {
    request.current?.controller.abort();
    request.current?.client.close();
    request.current = null;
  }, [key]);

  async function compare() {
    if (!target) return;
    request.current?.controller.abort();
    request.current?.client.close();
    const controller = new AbortController();
    const client = new RoadClient();
    request.current = { controller, client };
    setResult({ status: 'loading', key });
    try {
      const results: RouteRow[] = [];
      for (const [index, objective] of objectives.entries()) {
        const state = transition(catalog, {
          ...initial, revision: index + 1,
          view: {
            step: 'results', origin: originKey, category, cross: false, scope: { kind: 'radius', meters: radius },
            rows, ranking: { by: 'geographic' }, rankingMetrics: null, destination: target, route: null,
          },
        }, { type: 'road', purpose: 'selected', objective });
        const query = state.view.step === 'results' && state.view.route?.request;
        if (!query) throw new Error('Route request unavailable');
        const payload = await client.measure(query, controller.signal);
        const accepted = acceptMetrics(query, payload);
        if (!accepted) throw new Error('Road response failed verification');
        results.push({ objective, path: accepted.path, metrics: accepted.byUid.get(target.uid) ?? null });
      }
      if (!controller.signal.aborted) setResult({ status: 'ready', key, rows: results });
    } catch {
      if (!controller.signal.aborted) setResult({ status: 'error', key });
    } finally {
      client.close();
    }
  }

  return <div className="lc-lab" data-radius={radius} data-count={rows.length} data-route-state={visible?.status ?? 'idle'}>
    <div className="lc-lab-controls">
      <div className="lc-lab-top">
        <label>{l('Origin', 'نقطة الانطلاق')}
          <select data-lab-origin value={origin.uid} onChange={event => {
            const next = originPlaces.find(place => place.uid === event.target.value)!;
            setOrigin(next);
            setCategory(next.kind === 'hotel' ? 'activity' : 'hotel');
          }}>
            {originPlaces.map(place => <option key={place.uid} value={place.uid}>{names(place)}</option>)}
          </select>
        </label>
        <label>{l('Show within radius', 'اعرض داخل النطاق')}
          <select data-lab-category value={category} onChange={event => setCategory(event.target.value as Category)}>
            <option value="activity">{l('Activities', 'الأنشطة')}</option>
            <option value="hotel">{l('Stays', 'أماكن الإقامة')}</option>
          </select>
        </label>
      </div>
      <label className="lc-radius-label">
        <span>{l('Search radius', 'نطاق البحث')}<bdi>{shortDistance(radius, lang)}</bdi></span>
        <input data-lab-radius type="range" min="100" max="10000" step="100" value={radius}
          onChange={event => setRadius(Number(event.target.value))} />
      </label>
      <p className="lc-lab-count lc-meta" role="status">{new Intl.NumberFormat(lang).format(rows.length)} {l('mapped in range', 'داخل النطاق')} · {l('straight-line radius', 'مسافة مباشرة')}</p>
      <label>{l('Route destination', 'وجهة المسار')}
        <select data-lab-target value={target?.uid ?? ''} disabled={!target} onChange={event => setTargetId(event.target.value)}>
          {!target && <option value="">{l('No places in range', 'لا توجد مواقع داخل النطاق')}</option>}
          {rows.map(({ place, meters }) => <option key={place.uid} value={place.uid}>{names(place)} · {shortDistance(meters, lang)}</option>)}
        </select>
      </label>
      <div className="lc-lab-actions">
        <button data-compare type="button" disabled={!target || visible?.status === 'loading'} onClick={compare}><Route size={17} aria-hidden="true"/>{l('Compare road routes', 'قارن مسارات القيادة')}</button>
        <a className="lc-locate" href={atlasPlace(origin.uid)}>{l('Open origin in atlas', 'افتح نقطة الانطلاق في الأطلس')}<ArrowUpRight size={15} aria-hidden="true" /></a>
      </div>
      <div aria-live="polite" className="lc-route-result">
        {visible?.status === 'loading' && <p>{l('Reading the regional road network…', 'جارٍ قراءة شبكة الطرق الإقليمية…')}</p>}
        {visible?.status === 'error' && <p>{l('The route comparison failed. Try again.', 'تعذّرت مقارنة المسارات. حاول مرة أخرى.')}</p>}
        {visible?.rows && <div role="group" aria-label={l('Show route on chart', 'اعرض المسار على الخريطة')} className="lc-route-options">
          {visible.rows.map(({objective, metrics}) => <button type="button" key={objective} data-objective={objective}
            onClick={() => setShowObjective(objective)} aria-pressed={showObjective === objective}>
            <span>{objective === 'shortest-distance' ? l('Shortest distance', 'أقصر مسافة') : l('Fastest drive', 'أسرع قيادة')}</span>
            <strong>{metrics ? <>{shortDistance(metrics.meters, lang)} · {new Intl.NumberFormat(lang, { style:'unit', unit:'minute', maximumFractionDigits:1 }).format(metrics.seconds / 60)}</>
              : l('No road route', 'لا يوجد مسار بري')}</strong>
          </button>)}
        </div>}
      </div>
    </div>
    <figure className="lc-lab-figure">
      <svg viewBox={viewBox} role="img" aria-label={l('Map of the geodesic radius, nearby places and selected road route', 'خريطة نطاق البحث والمواقع القريبة ومسار القيادة المحدد')}>
        <ChartBase lang={lang} />
        <path className="lc-lab-buffer" d={chartPath(ring,true)} />
        {rows.map(({ place }) => {
          const [px,py] = chartCoordinates(place);
          return <circle key={place.uid} className="lc-lab-place" cx={px} cy={py} r={Math.max(1,extent*.031)} />;
        })}
        {activePath && <path data-road-path={showObjective} className="lc-lab-path" d={chartPath(activePath.coordinates)} />}
        <circle className="lc-lab-origin" cx={x} cy={y} r={Math.max(2,extent*.053)} />
        {target && <circle className="lc-lab-target" cx={chartCoordinates(target)[0]} cy={chartCoordinates(target)[1]} r={Math.max(2,extent*.046)} />}
      </svg>
      <span className="lc-lab-reticle" aria-hidden="true"><LocateFixed size={24} /></span>
      <figcaption className="lc-meta"><span>{l('Regional road snapshot · modeled time', 'لقطة لشبكة الطرق · زمن تقديري')}</span><a href="/data-licenses.html">{translate(lang, "© OpenStreetMap")}</a></figcaption>
    </figure>
  </div>;
}

export function mountIntelligence(host: HTMLElement, lang: Lang) {
  createRoot(host).render(<FieldLab lang={lang} />);
}
