import { translate } from '../locales';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Crosshair, Layers3, ListFilter, Map as MapIcon, Maximize, Mountain, Ruler, Satellite } from 'lucide-react';
import { Map, NavigationControl, GeolocateControl, ScaleControl, type GeoJSONSource } from '../lib/maplibre';
import type { LngLatBoundsLike, MapOptions, PaddingOptions, StyleSpecification } from 'maplibre-gl';
import type { Place, Lang, MapStyle } from '../types';
import type { RoadPath } from '../gis/routing';
import { bufferPolygon, distanceMeters, type Coordinates } from '../gis/geography';
import { asCollection } from '../lib/places';
import { t } from '../lib/i18n';
import { AtlasPins, pinLayer } from '../atlas/AtlasPins';
import facilityDownload from '../data/safaga-facilities.json?url&no-inline';
import { adaptStyle, arabicMapLabels, fallbackStyle, satelliteKey, setRelief, styleUrl } from '../atlas/presentation';
import { CategorySymbol, categoryLabel, markerCategories, markerCategory, type MarkerCategory } from '../atlas/categories';

const empty: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const defaultCamera = { center: [33.895, 26.805] as [number, number], zoom: 11.2, bearing: 0, pitch: 0 };
type Camera = typeof defaultCamera & { padding: PaddingOptions };

interface Props {
  lang: Lang;
  active: boolean;
  sheet: RefObject<HTMLDivElement | null>;
  sheetOpen: boolean;
  visible: Place[];
  filtered: Place[];
  all: Place[];
  hidden: ReadonlySet<MarkerCategory>;
  onToggle: (category: MarkerCategory) => void;
  selected: Place | null;
  onSelect: (place: Place) => void;
  onMapOrigin: ((lat: number, lng: number) => void) | null;
  origin: Coordinates | null;
  radius: number | null;
  roadPath?: RoadPath;
  showDirectLine: boolean;
  directory: boolean;
  fitRequest: number;
}

function bounds(points: number[][]): LngLatBoundsLike {
  const lngs = points.map(p => p[0]), lats = points.map(p => p[1]);
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
}

export function MapExplorer({ lang, active, sheet, sheetOpen, visible, filtered, all, hidden, onToggle, selected,
  onSelect, onMapOrigin, origin, radius, directory, roadPath, showDirectLine, fitRequest }: Props) {
  const ui = t(lang);
  const ar = lang === 'ar';
  const l = (en: string, arabic: string) => translate(lang, en, arabic);
  const container = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const camera = useRef<Camera | null>(null);
  const styleRequest = useRef<AbortController | null>(null);
  const [map, setMap] = useState<Map | null>(null);
  const [style, setStyle] = useState<MapStyle>('streets');
  const [relief, setReliefMode] = useState(false);
  const [mapError, setMapError] = useState<'style' | 'webgl' | null>(null);
  const [terrainError, setTerrainError] = useState(false);
  const [ready, setReady] = useState(false);
  const [density, setDensity] = useState(false);
  const [roads, setRoads] = useState(false);
  const [areas, setAreas] = useState(true);
  const [measuring, setMeasuring] = useState(false);
  const [measurementKm, setMeasurementKm] = useState<number | null>(null);
  const measurePoints = useRef<number[][]>([]);
  const [legend, setLegend] = useState(false);
  const [layers, setLayers] = useState(false);
  const legendButton = useRef<HTMLButtonElement>(null);
  const layersButton = useRef<HTMLButtonElement>(null);
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const lowPower = useMemo(() => {
    const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    return (deviceMemory !== undefined && deviceMemory <= 4) || navigator.hardwareConcurrency <= 4;
  }, []);
  const motion = !reducedMotion && !lowPower;
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReducedMotion(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

  const overlay = useMemo<GeoJSON.FeatureCollection>(() => {
    if (!origin) return empty;
    const point: GeoJSON.Feature = { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [origin.lng, origin.lat] } };
    return { type: 'FeatureCollection', features: radius === null ? [point] : [point, { type: 'Feature', properties: {}, geometry: bufferPolygon(origin, radius) }] };
  }, [origin, radius]);
  const routeData = useMemo<GeoJSON.FeatureCollection>(() => {
    if (!selected || !origin) return empty;
    const actual = [[origin.lng, origin.lat], selected.geometry.coordinates];
    if (!roadPath && !showDirectLine) return empty;
    const features: GeoJSON.Feature[] = [
      { type: 'Feature', properties: { role: 'destination' }, geometry: selected.geometry },
    ];
    if (showDirectLine) features.push(
      { type: 'Feature', properties: { role: 'direct' }, geometry: { type: 'LineString', coordinates: actual } },
    );
    if (roadPath) {
      const line = roadPath.coordinates;
      const ends = [line[0], line[line.length - 1]];
      features.push(
        { type: 'Feature', properties: { role: 'route' }, geometry: { type: 'LineString', coordinates: line } },
        ...ends.map((coordinates): GeoJSON.Feature => ({ type: 'Feature', properties: { role: 'snap' }, geometry: { type: 'Point', coordinates } })),
        ...actual.map((coordinates, i): GeoJSON.Feature => ({ type: 'Feature', properties: { role: 'gap' }, geometry: { type: 'LineString', coordinates: [coordinates, ends[i]] } })),
      );
    }
    return { type: 'FeatureCollection', features };
  }, [roadPath, showDirectLine, selected, origin]);
  const items = useMemo(() => asCollection(visible), [visible]);
  const applied = useRef<MapStyle>(style);
  const latest = useRef({ style, relief, density, roads, areas, items, overlay, routeData, onMapOrigin, measuring, motion });
  latest.current = { style, relief, density, roads, areas, items, overlay, routeData, onMapOrigin, measuring, motion };

  function sourceData(id: string, data: GeoJSON.FeatureCollection) {
    (mapRef.current?.getSource(id) as GeoJSONSource | undefined)?.setData(data);
  }

  function padding(map: Map, selecting = false) {
    const { clientWidth: width, clientHeight: height } = map.getContainer();
    if (width <= 900) {
      const bottom = Math.min(Math.max(0, height - 135), (sheet.current?.offsetHeight ?? 0) + 52);
      const limit = height - bottom;
      const top = Math.min(176, Math.max(0, limit - 90));
      const noticeBottom = status.current && status.current.offsetHeight
        ? status.current.offsetTop + status.current.offsetHeight : 0;
      // Markers are anchored by their tip. Leave room for the photo above it
      // when a provider notice occupies the narrow gap over the open sheet.
      const selectionTop = Math.max(top, Math.min(limit - 12, 2 * (noticeBottom + 67) - limit));
      return { top: selecting ? selectionTop : top, left: 38, right: 38, bottom };
    }
    const offset = (sheet.current?.offsetWidth ?? 392) + 34;
    return { top: 132, left: ar ? 40 : 40 + offset, right: ar ? 40 + offset : 40, bottom: 64 };
  }

  function applyLayers(map: Map) {
    const { relief, density, roads, areas } = latest.current;
    const visibility = (id: string, show: boolean) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', show ? 'visible' : 'none');
    };
    setRelief(map, relief);
    visibility('heat-density', density);
    visibility('atlas-major-roads', roads);
    for (const layer of map.getStyle()?.layers ?? []) {
      if ('source-layer' in layer && layer['source-layer'] === 'boundary') visibility(layer.id, areas);
    }
  }

  useEffect(() => {
    if (!active || !container.current) return;
    const previousCamera = camera.current;
    const landingCamera = container.current.clientWidth <= 900
      ? { ...defaultCamera, center: [33.938, 26.805] as [number, number], zoom: 10.9 }
      : defaultCamera;
    const first = !previousCamera;
    applied.current = latest.current.style;
    setReady(false);
    setMapError(null);
    setTerrainError(false);
    let instance: Map;
    try {
      const start = previousCamera ?? (latest.current.motion
        ? { ...landingCamera, zoom: landingCamera.zoom - .65, bearing: -14, pitch: 36 }
        : landingCamera);
      const options: MapOptions = {
        container: container.current, ...start, style: fallbackStyle, locale: ar ? arabicMapLabels : undefined, maxZoom: 19, maxPitch: 68,
        pixelRatio: Math.min(devicePixelRatio, lowPower ? 1 : 1.65),
        maxTileCacheSize: lowPower ? 72 : 150, renderWorldCopies: false,
        attributionControl: {},
      };
      instance = new Map(options);
      if (previousCamera) instance.setPadding(previousCamera.padding);
    } catch {
      setMapError('webgl');
      return;
    }
    mapRef.current = instance;
    setMap(instance);
    const controls = ar ? 'top-left' : 'top-right';
    instance.addControl(new NavigationControl({ visualizePitch: true }), controls);
    instance.addControl(new ScaleControl({ maxWidth: 90, unit: 'metric' }), 'bottom-left');
    const canvas = instance.getCanvas();
    canvas.setAttribute('aria-label', l('Safaga map. Use arrow keys to pan and plus or minus to zoom.', 'خريطة سفاجا. استخدم الأسهم للتحريك وعلامتي الجمع والطرح للتكبير والتصغير.'));

    const install = () => {
      if (instance.getSource('locations')) return;
      const data = latest.current;
      instance.addSource('locations', {
        type: 'geojson', data: data.items,
        attribution: 'Facility data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="' + facilityDownload + '" download>ODbL data</a>',
        cluster: true, clusterRadius: 52, clusterMaxZoom: 14,
        clusterProperties: { hotels: ['+', ['case', ['==', ['get', 'kind'], 'hotel'], 1, 0]] },
      });
      instance.addLayer({ id: pinLayer, type: 'circle', source: 'locations', paint: { 'circle-radius': 2, 'circle-opacity': 0 } });
      instance.addSource('density-points', { type: 'geojson', data: data.items });
      instance.addLayer({ id: 'heat-density', type: 'heatmap', source: 'density-points', paint: {
        'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 5, 12, 14, 35], 'heatmap-opacity': .6,
        'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'transparent', .4, '#b5d4ba', 1, '#196e78'],
      } });
      if (instance.getSource('openmaptiles')) {
        instance.addLayer({ id: 'atlas-major-roads', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation',
          filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], true, false],
          paint: { 'line-color': '#9d663a', 'line-width': 2, 'line-opacity': .85 },
        }, pinLayer);
      }
      instance.addSource('atlas-measure', { type: 'geojson', data: measureData(measurePoints.current) });
      instance.addLayer({ id: 'measure-line', type: 'line', source: 'atlas-measure', paint: { 'line-color': '#805618', 'line-width': 3, 'line-dasharray': [2, 1] } });
      instance.addLayer({ id: 'measure-dots', type: 'circle', source: 'atlas-measure', paint: { 'circle-color': '#805618', 'circle-radius': 5, 'circle-stroke-width': 2, 'circle-stroke-color': 'white' } });

      instance.addSource('search-area', { type: 'geojson', data: data.overlay });
      instance.addLayer({ id: 'search-buffer', type: 'fill', source: 'search-area', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#206d92', 'fill-opacity': .13 } });
      instance.addLayer({ id: 'search-boundary', type: 'line', source: 'search-area', filter: ['==', '$type', 'Polygon'], paint: { 'line-color': '#206d92', 'line-width': 2, 'line-dasharray': [4, 2] } });
      instance.addSource('road-route', { type: 'geojson', data: data.routeData, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' });
      instance.addLayer({ id: 'driving-route-case', type: 'line', source: 'road-route', filter: ['==', 'role', 'route'],
        paint: { 'line-color': '#fff4db', 'line-width': 9 }, layout: { 'line-join': 'round', 'line-cap': 'round' } });
      instance.addLayer({ id: 'driving-route', type: 'line', source: 'road-route', filter: ['==', 'role', 'route'],
        paint: { 'line-color': '#792f99', 'line-width': 5 }, layout: { 'line-join': 'round', 'line-cap': 'round' } });
      instance.addLayer({ id: 'road-gaps', type: 'line', source: 'road-route', filter: ['==', 'role', 'gap'],
        paint: { 'line-color': '#443346', 'line-width': 2, 'line-dasharray': [1, 2] } });
      instance.addLayer({ id: 'straight-line', type: 'line', source: 'road-route', filter: ['==', 'role', 'direct'],
        paint: { 'line-color': '#d16a16', 'line-width': 3, 'line-dasharray': [2.5, 2.5] } });
      instance.addLayer({ id: 'road-destination', type: 'circle', source: 'road-route', filter: ['==', 'role', 'destination'],
        paint: { 'circle-color': '#a63c50', 'circle-radius': 9, 'circle-stroke-color': '#fff3df', 'circle-stroke-width': 3 } });
      instance.addLayer({ id: 'search-origin', type: 'circle', source: 'search-area', filter: ['==', '$type', 'Point'],
        paint: { 'circle-color': '#174d76', 'circle-radius': 8, 'circle-stroke-width': 3, 'circle-stroke-color': '#fff4de' } });
      instance.addLayer({ id: 'road-snaps', type: 'circle', source: 'road-route', filter: ['==', 'role', 'snap'],
        paint: { 'circle-color': '#fff4de', 'circle-radius': 3.5, 'circle-stroke-color': '#792f99', 'circle-stroke-width': 2 } });
      applyLayers(instance);
    };

    // Install a local base immediately. Provider and DEM failures leave the GIS layers usable.
    const beginProvider = () => {
      install();
      setReady(true);
      performance.clearMarks('safaga-atlas-interactive');
      performance.mark('safaga-atlas-interactive');
      const reveal = first && latest.current.motion && !latest.current.overlay.features.length;
      if (reveal) {
        instance.easeTo({ ...landingCamera, duration: 960, easing: t => 1 - (1 - t) ** 3 });
      }
      loadProvider(instance, applied.current, reveal ? 480 : 0);
    };
    instance.on('style.load', install);
    instance.once('style.load', beginProvider);
    instance.on('error', event => {
      const sourceId = 'sourceId' in event ? event.sourceId : null;
      if (sourceId === 'atlas-dem' || sourceId === 'atlas-shade-dem') {
        setTerrainError(true);
        if (instance.getTerrain()) instance.setTerrain(null);
        if (instance.getLayer('atlas-hillshade')) instance.setLayoutProperty('atlas-hillshade', 'visibility', 'none');
      } else if (sourceId || !instance.getSource('locations')) {
        setMapError('style');
        if (!instance.getSource('locations')) instance.setStyle(fallbackStyle, { diff: false, transformStyle: (_previous, next) => next });
      }
    });
    instance.on('click', event => {
      const { onMapOrigin: pick, measuring } = latest.current;
      if (pick) { pick(event.lngLat.lat, event.lngLat.lng); return; }
      if (!measuring) return;
      const point = [event.lngLat.lng, event.lngLat.lat];
      const points = measurePoints.current = measurePoints.current.length === 1 ? [...measurePoints.current, point] : [point];
      sourceData('atlas-measure', measureData(points));
      setMeasurementKm(points.length === 2 ? distanceMeters({lng:points[0][0],lat:points[0][1]}, {lng:point[0],lat:point[1]}) / 1000 : null);
    });
    return () => {
      const center = instance.getCenter();
      camera.current = { center: [center.lng, center.lat], zoom: instance.getZoom(), pitch: instance.getPitch(), bearing: instance.getBearing(), padding: instance.getPadding() };
      styleRequest.current?.abort();
      mapRef.current = null;
      setMap(null);
      instance.remove();
    };
  }, [active]);

  function loadProvider(map: Map, mode: MapStyle, revealDelay = 0) {
    styleRequest.current?.abort();
    const controller = new AbortController();
    styleRequest.current = controller;
    setMapError(null);
    setTerrainError(false);
    if (mode === 'satellite') {
      map.setStyle(styleUrl(mode), { diff: false });
      return;
    }
    void (async () => {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
        const load = fetch(styleUrl(mode), { signal });
        const [response] = revealDelay
          ? await Promise.all([load, new Promise(resolve => setTimeout(resolve, revealDelay))])
          : [await load];
        if (!response.ok) throw Error('Basemap style unavailable');
        const spec = await response.json() as StyleSpecification;
        if (spec?.version !== 8 || !Array.isArray(spec.layers) || !spec.sources) throw Error('Invalid basemap style');
        if (controller.signal.aborted || mapRef.current !== map) return;
        map.setStyle(adaptStyle(spec, lang, mode), { diff: false });
      } catch {
        if (!controller.signal.aborted && mapRef.current === map) setMapError('style');
      }
    })();
  }

  useEffect(() => {
    if (!map || applied.current === style) return;
    applied.current = style;
    loadProvider(map, style);
  }, [map, style]);

  useEffect(() => {
    if (!map || !directory) return;
    const control = new GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true });
    map.addControl(control, ar ? 'top-left' : 'top-right');
    return () => { if (mapRef.current === map) map.removeControl(control); };
  }, [map, directory]);

  useEffect(() => { sourceData('locations', items); sourceData('density-points', items); }, [items]);
  useEffect(() => {
    if (mapRef.current?.getSource('locations')) applyLayers(mapRef.current);
  }, [relief, roads, areas, density]);

  useEffect(() => {
    const map = mapRef.current;
    sourceData('search-area', overlay);
    if (!map || !origin) return;
    const polygon = overlay.features[1]?.geometry;
    if (polygon?.type === 'Polygon') map.fitBounds(bounds(polygon.coordinates[0]), { padding: padding(map), absolutePadding: true, maxZoom: 16, duration: 0 });
    else map.jumpTo({ center: [origin.lng, origin.lat], zoom: 13, padding: padding(map) });
  }, [overlay, origin, sheetOpen]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected || roadPath || showDirectLine) return;
    map.easeTo({ center: selected.geometry.coordinates as [number, number], zoom: Math.max(map.getZoom(), 15.65),
      padding: padding(map, true), duration: motion ? 560 : 0 });
  }, [selected, roadPath, showDirectLine, sheetOpen]);

  useEffect(() => {
    const map = mapRef.current;
    sourceData('road-route', routeData);
    if (!map || (!roadPath && !showDirectLine) || !origin || !selected) return;
    map.fitBounds(bounds([[origin.lng, origin.lat], ...(roadPath?.coordinates ?? []), selected.geometry.coordinates]), {
      padding: padding(map), absolutePadding: true, maxZoom: 17, duration: 0,
    });
    if (motion && roadPath && map.getLayer('driving-route')) {
      const start = performance.now();
      let frame: number;
      const reveal = (now: number) => {
        if (!map.getLayer('driving-route')) return;
        const progress = Math.min((now - start) / 360, 1);
        for (const id of ['driving-route-case', 'driving-route']) map.setPaintProperty(id, 'line-opacity', .12 + .88 * progress);
        if (progress < 1) frame = requestAnimationFrame(reveal);
      };
      frame = requestAnimationFrame(reveal);
      return () => {
        cancelAnimationFrame(frame);
        if (mapRef.current === map && map.getLayer('driving-route'))
          for (const id of ['driving-route-case', 'driving-route']) map.setPaintProperty(id, 'line-opacity', 1);
      };
    }
  }, [roadPath, showDirectLine, routeData, selected, origin, sheetOpen]);

  function fitMap() {
    const map = mapRef.current;
    if (map && visible.length) map.fitBounds(bounds(visible.map(p => p.geometry.coordinates)), {
      padding: padding(map), absolutePadding: true, maxZoom: 13.65, duration: motion ? 500 : 0,
    });
  }

  useEffect(() => { if (fitRequest) fitMap(); }, [fitRequest]);
  const picking = Boolean(onMapOrigin);
  useEffect(() => {
    if (picking) { setMeasuring(false); resetMeasure(); }
  }, [picking]);
  useEffect(() => {
    if (map) map.getCanvas().style.cursor = measuring || picking ? 'crosshair' : '';
  }, [map, measuring, picking]);

  function resetMeasure() {
    measurePoints.current = [];
    setMeasurementKm(null);
    sourceData('atlas-measure', empty);
  }

  function choose(mode: MapStyle | 'relief') {
    const isRelief = mode === 'relief';
    if (isRelief && relief && map) {
      setTerrainError(false);
      loadProvider(map, style);
    }
    setReliefMode(isRelief);
    if (isRelief) setTerrainError(false);
    setStyle(isRelief ? 'streets' : mode);
    if (map && (isRelief !== relief || isRelief)) {
      map.easeTo({ pitch: isRelief ? (lowPower ? 42 : 54) : 0, bearing: isRelief ? -23 : 0, duration: motion ? 680 : 0 });
    }
  }

  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.getElementById('film-tool')?.requestFullscreen();
      setFullscreenError(false);
    } catch { setFullscreenError(true); }
  }

  const visibleCounts = tally(filtered);
  const totalCounts = tally(all);
  return <section className="atlas-canvas-region" aria-label={ui.map} data-ready={ready} data-motion={motion}>
    <div ref={container} className="atlas-canvas" aria-label={ui.map} />
    {active && <div className="atlas-scan" aria-hidden="true" />}
    <div className="atlas-map-toolbar" onKeyDown={event => {
      if (event.key !== 'Escape' || (!legend && !layers)) return;
      event.preventDefault();
      (legend ? legendButton : layersButton).current?.focus();
      setLegend(false);
      setLayers(false);
    }}>
      <div className="atlas-view-switch" role="group" aria-label={l('Map view', 'عرض الخريطة')}>
        <button aria-pressed={style === 'streets' && !relief} onClick={() => choose('streets')}><MapIcon size={17} />{l('Street', 'الشوارع')}</button>
        <button aria-pressed={relief} onClick={() => choose('relief')}><Mountain size={16} />{l('Relief', 'التضاريس')}</button>
        <button aria-pressed={style === 'satellite'} disabled={!satelliteKey} title={!satelliteKey ? ui.satelliteKey : undefined}
          onClick={() => choose('satellite')}><Satellite size={16} />{ui.satellite}</button>
      </div>
      <div className="atlas-map-actions">
        <button ref={legendButton} aria-expanded={legend} aria-controls={legend ? 'atlas-legend' : undefined} onClick={() => { setLegend(!legend); setLayers(false); }}><ListFilter size={17} />{l('Legend', 'المفتاح')}</button>
        <button ref={layersButton} aria-expanded={layers} aria-controls={layers ? 'atlas-layer-menu' : undefined} onClick={() => { setLayers(!layers); setLegend(false); }}>
          <Layers3 size={17} /><span>{l('Layers', 'الطبقات')}</span></button>
        <button aria-label={l('Fit visible places', 'إظهار الأماكن على الخريطة')} title={l('Fit visible places', 'إظهار الأماكن على الخريطة')} onClick={fitMap}><Crosshair size={18} /><span>{l('Places', 'الأماكن')}</span></button>
        {document.fullscreenEnabled && <button aria-pressed={fullscreen} aria-label={l('Native fullscreen', 'ملء الشاشة')} title={l('Native fullscreen', 'ملء الشاشة')}
          onClick={() => void toggleFullscreen()}><Maximize size={17} /></button>}
      </div>
      {legend && <section id="atlas-legend" className="atlas-popover" aria-label={l('Map legend', 'مفتاح الخريطة')}>
        <h2>{l('Map legend', 'مفتاح الخريطة')}</h2>
        <p>{l('Current search / catalog. Toggles filter the map and list. Road discovery uses all search candidates.', 'نتائج البحث / الدليل. تؤثر الخيارات على عرض الخريطة والقائمة. يستخدم بحث الطرق جميع مرشحي البحث.')}</p>
        {markerCategories.filter(c => totalCounts[c] || c === 'hospital').map(category => <button key={category}
          disabled={!visibleCounts[category]} aria-pressed={!hidden.has(category)} onClick={() => onToggle(category)}>
          <CategorySymbol category={category} /><span>{categoryLabel(category, lang)}</span><bdi>{visibleCounts[category] ?? 0} / {totalCounts[category] ?? 0}</bdi>
        </button>)}
        <p>{l('Framed photo · verified place. Symbol alone · photo unavailable.', 'إطار بصورة · صورة موثقة للمكان. رمز فقط · لا توجد صورة.')}</p>
      </section>}
      {layers && <section id="atlas-layer-menu" className="atlas-popover" aria-label={l('Map layers', 'طبقات الخريطة')}>
        <h2>{l('Cartography', 'رسم الخرائط')}</h2>
        <div className="atlas-layer-options">
          <button aria-pressed={style === 'light'} onClick={() => choose('light')}>{ui.light}</button>
          <button aria-pressed={style === 'dark'} onClick={() => choose('dark')}>{ui.dark}</button>
          <button aria-pressed={density} onClick={() => setDensity(!density)}>{l('Place density', 'كثافة الأماكن')}</button>
          <button aria-pressed={roads} onClick={() => setRoads(!roads)}>{l('Major roads', 'الطرق الرئيسية')}</button>
          <button aria-pressed={areas} onClick={() => setAreas(!areas)}>{l('Boundaries', 'الحدود')}</button>
          <button aria-pressed={measuring} disabled={picking} onClick={() => { setMeasuring(!measuring); resetMeasure(); }}><Ruler size={15} />{l('Measure', 'قياس')}</button>
        </div>
        {!satelliteKey && <p>{l('Satellite requires an authorized MapTiler browser key.', 'تتطلب صور الأقمار الصناعية مفتاح MapTiler مصرحًا به.')}</p>}
        {relief && <p>{l('Elevation · Mapzen / USGS. Buildings use OpenStreetMap footprints and available height attributes.', 'الارتفاعات · Mapzen / USGS. تعتمد المباني على مساقط OpenStreetMap وبيانات الارتفاع المتوفرة.')}</p>}
      </section>}
    </div>
    <AtlasPins map={active ? map : null} places={visible} selected={selected} lang={lang}
      motion={motion} budget={lowPower ? 12 : 24} onSelect={place => {
        if (onMapOrigin) onMapOrigin(place.geometry.coordinates[1], place.geometry.coordinates[0]);
        else if (!measuring) onSelect(place);
      }} />
    <div ref={status} className="atlas-map-status" aria-live="polite">
      {picking && <p>{l('Choose a point on the map', 'اختر نقطة على الخريطة')}</p>}
      {mapError && <p>{mapError === 'webgl' ? l('WebGL unavailable. Use the place lists and search controls.', 'WebGL غير متاح. استخدم قوائم الأماكن وأدوات البحث.')
        : <>{l('Some basemap data is unavailable.', 'بعض بيانات الخريطة غير متاحة.')} <button onClick={() => map && loadProvider(map, style)}>{l('Retry', 'إعادة المحاولة')}</button></>}</p>}
      {relief && terrainError && <p>{l('Elevation unavailable. Tilt and buildings are still available.', 'الارتفاعات غير متاحة. لا يزال عرض الميل والمباني متاحًا.')}</p>}
      {fullscreenError && <p>{l('This browser declined native fullscreen.', 'لم يسمح المتصفح بملء الشاشة.')}</p>}
      {measuring && <p>{measurementKm === null ? l('Choose two points to measure geographic distance.', 'اختر نقطتين لقياس المسافة الجغرافية.')
        : `${l('Geographic distance', 'المسافة الجغرافية')} · ${measurementKm.toFixed(2)} ${l('km', 'كم')}`}
        {' '}<button onClick={resetMeasure}>{l('Clear', 'مسح')}</button></p>}
    </div>
    {origin && <div className="atlas-map-key">
      <span>{l('Origin', 'البداية')}</span>{radius !== null && <span>{l('Geographic radius', 'النطاق الجغرافي')} · <bdi>{radius >= 1000 ? `${radius / 1000} km` : `${radius} m`}</bdi></span>}
      {roadPath && <span className="atlas-road-key">{l('Road route', 'مسار القيادة')}</span>}
      {showDirectLine && <span className="atlas-direct-key">{l('Straight line', 'خط مستقيم')}</span>}
    </div>}
  </section>;
}

function measureData(points: number[][]): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = points.map(coordinates => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates } }));
  if (points.length === 2) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: points } });
  return { type: 'FeatureCollection', features };
}

function tally(places: Place[]) {
  const counts: Partial<Record<MarkerCategory, number>> = {};
  for (const place of places) {
    const category = markerCategory(place.properties);
    counts[category] = (counts[category] ?? 0) + 1;
  }
  return counts;
}
