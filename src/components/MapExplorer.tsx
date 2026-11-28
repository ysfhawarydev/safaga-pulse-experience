import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Map, NavigationControl, GeolocateControl, FullscreenControl,
  ScaleControl, type GeoJSONSource,
} from '../lib/maplibre';
import { Layers3, LocateFixed, MapPinned, Map as MapIcon, Moon, Satellite, Flame, Ruler, X } from 'lucide-react';
import type { Place, Lang, MapStyle } from '../types';
import type { RoadPath } from '../gis/routing';
import { bufferPolygon, distanceMeters, type Coordinates } from '../gis/geography';
import { asCollection } from '../lib/places';
import { t } from '../lib/i18n';

const OPEN_STYLES: Record<Exclude<MapStyle, 'satellite'>, string> = {
  streets: 'https://tiles.openfreemap.org/styles/liberty',
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};
const MAPTILER_KEY = import.meta.env.VITE_MAPTILER_KEY?.trim() ?? '';
function styleUrl(style: MapStyle): string {
  if (style !== 'satellite') return OPEN_STYLES[style];
  return `https://api.maptiler.com/maps/satellite/style.json?key=${encodeURIComponent(MAPTILER_KEY)}`;
}

async function fetchAreaFeatures() {
  const names = ['Safaga, Red Sea Governorate, Egypt', 'Tobia Island, Egypt', 'Safaga Island, Egypt'];
  const features: any[] = [];
  for (const name of names) {
    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('q', name);
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('polygon_geojson', '1');
      url.searchParams.set('limit', '1');
      const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
      const data = await res.json() as any[];
      const first = data?.[0];
      if (!first?.geojson) continue;
      const geometry = first.geojson;
      if (!['Polygon','MultiPolygon'].includes(geometry.type)) continue;
      features.push({
        type: 'Feature',
        properties: { name: first.display_name },
        geometry,
      });
    } catch {}
  }
  return { type: 'FeatureCollection', features };
}

async function fetchRoadFeatures() {
  const query = `[out:json][timeout:25];(way["highway"~"motorway|trunk|primary|secondary|tertiary"](26.58,33.78,26.92,34.08););out geom;`;
  const form = new URLSearchParams({ data: query });
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: form.toString(),
  });
  const json = await res.json() as { elements?: any[] };
  const features = (json.elements ?? [])
    .filter((item) => item.type === 'way' && Array.isArray(item.geometry) && item.geometry.length > 1)
    .map((item) => ({
      type: 'Feature',
      properties: { id: item.id, highway: item.tags?.highway ?? 'road', name: item.tags?.name ?? '' },
      geometry: { type: 'LineString', coordinates: item.geometry.map((pt: any) => [pt.lon, pt.lat]) },
    }));
  return { type: 'FeatureCollection', features };
}

interface Props {
  lang: Lang;
  visible: Place[];
  selected: Place | null;
  onSelect: (place: Place) => void;
  onMapOrigin: ((lat: number, lng: number) => void) | null;
  origin: Coordinates | null;
  radius: number | null;
  roadPath?: RoadPath;
  directory: boolean;
  fitRequest: number;
}

export function MapExplorer({ lang, visible, selected, onSelect, onMapOrigin, origin, radius, directory, roadPath, fitRequest }: Props) {
  const ui = t(lang);
  const container = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const latestItems = useRef(visible);
  const selectedIdRef = useRef(selected?.properties.uid ?? '');
  const appliedStyleRef = useRef<MapStyle>('streets');
  const latestSelect = useRef(onSelect);
  const mapPick = useRef(onMapOrigin);
  mapPick.current = onMapOrigin;
  const overlay = useMemo<GeoJSON.FeatureCollection>(() => {
    const features: GeoJSON.Feature[] = [];
    if (origin) {
      features.push({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [origin.lng, origin.lat] } });
      if (radius !== null) features.push({ type: 'Feature', properties: {}, geometry: bufferPolygon(origin, radius) });
    }
    return { type: 'FeatureCollection', features };
  }, [origin, radius]);
  const routeData = useMemo<GeoJSON.FeatureCollection>(() => {
    const features: GeoJSON.Feature[] = [];
    if (roadPath && selected) {
      const line = roadPath.coordinates;
      features.push({ type:'Feature', properties:{}, geometry:{ type:'LineString', coordinates:line } });
      for (const coordinates of [line[0],line[line.length-1]]) {
        features.push({ type:'Feature', properties:{ role:'snap' }, geometry:{ type:'Point', coordinates } });
      }
      features.push({ type:'Feature', properties:{ role:'destination' }, geometry:selected.geometry });
    }
    return { type:'FeatureCollection', features };
  },[roadPath,selected]);
  const latestRoute = useRef(routeData);
  latestRoute.current = routeData;
  const latestOverlay = useRef(overlay);
  latestOverlay.current = overlay;
  const [style, setStyle] = useState<MapStyle>('streets');
  const [mapError, setMapError] = useState(false);
  const [mapLoading, setMapLoading] = useState(true);
  const roadsData = useRef<GeoJSON.FeatureCollection | null>(null);
  const areasData = useRef<GeoJSON.FeatureCollection | null>(null);
  const [density, setDensity] = useState(false);
  const densityRef = useRef(false);
  const [showRoads, setShowRoads] = useState(true);
  const [showAreas, setShowAreas] = useState(true);
  const roadsRef = useRef(true);
  const areasRef = useRef(true);
  const [measuring, setMeasuring] = useState(false);
  const measuringRef = useRef(false);
  const measureCoordinates = useRef<[number, number][]>([]);
  const [measurementKm, setMeasurementKm] = useState<number | null>(null);
  densityRef.current = density;
  roadsRef.current = showRoads;
  areasRef.current = showAreas;
  measuringRef.current = measuring;
  const geojson = useMemo(() => asCollection(visible), [visible]);
  latestItems.current = visible;
  selectedIdRef.current = selected?.properties.uid ?? '';
  latestSelect.current = onSelect;

  // Map instance is created once. Styles can be changed without losing markers.
  useEffect(() => {
    if (!container.current) return;
    const map = new Map({
      container: container.current,
      style: OPEN_STYLES.streets,
      center: [33.947, 26.776],
      zoom: 10.4,
      minZoom: 2.5,
      maxZoom: 19,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: true, visualizePitch: true }), 'top-right');
    map.addControl(new FullscreenControl(), 'top-right');
    map.addControl(new ScaleControl({ maxWidth: 130, unit: 'metric' }), 'bottom-left');

    const installLayers = () => {
      if (map.getSource('locations')) return;
      map.addSource('locations', {
        type: 'geojson', data: asCollection(latestItems.current),
        cluster: true, clusterRadius: 46, clusterMaxZoom: 15,
      });
      map.addSource('density-points', { type: 'geojson', data: asCollection(latestItems.current) });
      map.addSource('atlas-measure', {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
      map.addSource('safaga-roads', { type: 'geojson', data: roadsData.current ?? { type: 'FeatureCollection', features: [] } });
      map.addSource('safaga-areas', { type: 'geojson', data: areasData.current ?? { type: 'FeatureCollection', features: [] } });
      map.addLayer({
        id: 'safaga-area-fill', type: 'fill', source: 'safaga-areas',
        layout: { visibility: areasRef.current ? 'visible' : 'none' },
        paint: { 'fill-color': '#89d2bf', 'fill-opacity': 0.15 }
      });
      map.addLayer({
        id: 'safaga-area-line', type: 'line', source: 'safaga-areas',
        layout: { visibility: areasRef.current ? 'visible' : 'none' },
        paint: { 'line-color': '#168276', 'line-width': 2, 'line-opacity': 0.7 }
      });
      map.addLayer({
        id: 'safaga-roads-line', type: 'line', source: 'safaga-roads',
        layout: { visibility: roadsRef.current ? 'visible' : 'none' },
        paint: { 'line-color': '#ff8a3d', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.2, 13, 3.5], 'line-opacity': 0.85 }
      });
      map.addLayer({
        id: 'heat-density', type: 'heatmap', source: 'density-points',
        layout: {visibility: densityRef.current ? 'visible' : 'none'},
        paint: {
          'heatmap-weight': 1,
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 5, 12, 14, 35],
          'heatmap-intensity': 1.5,
          'heatmap-opacity': 0.55,
          'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', 0.35, '#add9ce', 0.7, '#4da8a0', 1, '#176d77']
        }
      });
      map.addSource('search-area', { type: 'geojson', data: latestOverlay.current });
      map.addLayer({ id: 'search-buffer', type: 'fill', source: 'search-area', filter: ['==', '$type', 'Polygon'],
        paint: { 'fill-color': '#206d92', 'fill-opacity': 0.12 } });
      map.addLayer({ id: 'search-boundary', type: 'line', source: 'search-area', filter: ['==', '$type', 'Polygon'],
        paint: { 'line-color': '#206d92', 'line-width': 2 } });
      map.addLayer({id:'measure-line', type:'line', source:'atlas-measure',paint:{'line-color':'#d28444','line-width':4,'line-dasharray':[2,1]}});
      map.addLayer({id:'measure-dots', type:'circle', source:'atlas-measure',paint:{'circle-color':'#d28444','circle-radius':7,'circle-stroke-color':'#fff','circle-stroke-width':2}});
      map.addLayer({
        id: 'place-clusters' , type: 'circle', source: 'locations',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#1f817f',
          'circle-radius': ['step', ['get', 'point_count'], 19, 10, 25, 30, 32],
          'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3,
        },
      });
      map.addLayer({
        id: 'cluster-count', type: 'symbol', source: 'locations',
        filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12 },
        paint: { 'text-color': '#ffffff' },
      });
      map.addLayer({
        id: 'place-point', type: 'circle', source: 'locations',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': ['match', ['get', 'kind'], 'hotel', '#ecae69', '#13bcb6'],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 5, 13, 9, 17, 12],
          'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.5,
        },
      });
      map.addLayer({
        id: 'selected-ring', type: 'circle', source: 'locations',
        filter: ['==', ['get', 'uid'], selectedIdRef.current],
        paint: {
          'circle-radius': 17, 'circle-color': 'rgba(255,255,255,0)',
          'circle-stroke-color': '#ffdf93', 'circle-stroke-width': 4,
        },
      });
      map.addSource('road-route', {type:'geojson', data:latestRoute.current,
        attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'});
      map.addLayer({id:'driving-route',type:'line',source:'road-route',filter:['==','$type','LineString'],
        paint:{'line-color':'#792f99','line-width':5},layout:{'line-join':'round','line-cap':'round'}});
      map.addLayer({id:'road-destination',type:'circle',source:'road-route',filter:['==','role','destination'],
        paint:{'circle-color':'#b03759','circle-radius':10,'circle-stroke-color':'white','circle-stroke-width':2}});
      map.addLayer({id:'road-snaps',type:'circle',source:'road-route',filter:['==','role','snap'],
        paint:{'circle-color':'#792f99','circle-radius':4,'circle-stroke-color':'white','circle-stroke-width':1}});
      map.addLayer({ id: 'search-origin', type: 'circle', source: 'search-area', filter: ['==', '$type', 'Point'],
        paint: { 'circle-color': '#174d76', 'circle-radius': 6, 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' } });
    };
    map.on('style.load', installLayers);
    map.on('idle', () => setMapLoading(false));
    map.on('click', 'place-clusters', async (event) => {
      if (measuringRef.current || mapPick.current) return;
      const feature = event.features?.[0];
      if (!feature || feature.geometry.type !== 'Point') return;
      const source = map.getSource('locations') as GeoJSONSource | undefined;
      if (!source) return;
      const id = Number(feature.properties?.cluster_id);
      const itemsAtClick = latestItems.current;
      try {
        const zoom = await source.getClusterExpansionZoom(id);
        if (mapRef.current !== map || source !== map.getSource('locations') ||
            itemsAtClick !== latestItems.current || mapPick.current) return;
        map.easeTo({ center: feature.geometry.coordinates as [number, number], zoom: Math.min(zoom + 0.3, 17) });
      } catch { /* Style may have changed during the request. */ }
    });
    map.on('click', 'place-point', (event) => {
      if (measuringRef.current || mapPick.current) return;
      const feature = event.features?.[0];
      const uid = feature?.properties?.uid as string | undefined;
      const place = latestItems.current.find((item) => item.properties.uid === uid);
      if (!place) return;
      latestSelect.current(place);
    });
    map.on('click', event => {
      if (mapPick.current) {
        mapPick.current(event.lngLat.lat, event.lngLat.lng);
        return;
      }
      if (!measuringRef.current) return;
      const next: [number, number] = [event.lngLat.lng, event.lngLat.lat];
      measureCoordinates.current = measureCoordinates.current.length >= 2 ? [next] : [...measureCoordinates.current, next];
      const pts = measureCoordinates.current;
      const features: GeoJSON.Feature[] = pts.map(coordinates => ({ type:'Feature',properties:{},geometry:{type:'Point',coordinates} }));
      if (pts.length===2) features.push({type:'Feature',properties:{},geometry:{type:'LineString', coordinates:pts}});
      (map.getSource('atlas-measure') as GeoJSONSource | undefined)?.setData({type:'FeatureCollection', features});
      if (pts.length === 2) {
        const [[lngA, latA], [lngB, latB]] = pts;
        setMeasurementKm(distanceMeters({ lat: latA, lng: lngA }, { lat: latB, lng: lngB }) / 1000);
      } else setMeasurementKm(null);
    });
    for (const layer of ['place-clusters', 'place-point']) {
      map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; });
    }
    map.on('error', (event) => {
      // Keep a visible recovery path if the basemap provider cannot be reached.
      if (/fetch|network|load/i.test(String(event.error?.message ?? ''))) {
        setMapError(true);
        setMapLoading(false);
      }
    });

    let cancelled = false;
    (async () => {
      const [areas, roads] = await Promise.allSettled([fetchAreaFeatures(), fetchRoadFeatures()]);
      if (cancelled) return;
      if (areas.status === 'fulfilled') areasData.current = areas.value as GeoJSON.FeatureCollection;
      if (roads.status === 'fulfilled') roadsData.current = roads.value as GeoJSON.FeatureCollection;
      if (map.getStyle()) {
        const areaSource = map.getSource('safaga-areas') as GeoJSONSource | undefined;
        const roadSource = map.getSource('safaga-roads') as GeoJSONSource | undefined;
        if (areasData.current) areaSource?.setData(areasData.current);
        if (roadsData.current) roadSource?.setData(roadsData.current);
      }
    })();
    return () => { cancelled = true; mapRef.current = null; map.remove(); };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !directory) return;
    const locate = new GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true });
    map.addControl(locate, 'top-right');
    return () => { if (mapRef.current === map) map.removeControl(locate); };
  }, [directory]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    (map.getSource('locations') as GeoJSONSource | undefined)?.setData(geojson);
    (map.getSource('density-points') as GeoJSONSource | undefined)?.setData(geojson);
  }, [geojson]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    (map.getSource('search-area') as GeoJSONSource | undefined)?.setData(overlay);
    if (!origin) return;
    const polygon = overlay.features[1]?.geometry;
    if (polygon?.type === 'Polygon') {
      const xs = polygon.coordinates[0].map(p => p[0]), ys = polygon.coordinates[0].map(p => p[1]);
      map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 38, maxZoom: 16, animate: false });
    } else map.jumpTo({ center: [origin.lng, origin.lat], zoom: 13 });
  }, [overlay, origin]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && appliedStyleRef.current !== style) {
      appliedStyleRef.current = style;
      setMapLoading(true);
      map.setStyle(styleUrl(style), { diff:false });
      setMapError(false);
    }
  }, [style]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.getLayer('selected-ring')) map.setFilter('selected-ring', ['==', ['get', 'uid'], selected?.properties.uid ?? '']);
    if (selected && !roadPath) map.flyTo({ center: selected.geometry.coordinates as [number, number], zoom: Math.max(map.getZoom(), 16.2), duration: 950 });
  }, [selected, roadPath]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    (map.getSource('road-route') as GeoJSONSource | undefined)?.setData(routeData);
    if (!roadPath || !origin || !selected) return;
    let west = origin.lng, east = west, south = origin.lat, north = south;
    for (const [lng,lat] of [...roadPath.coordinates, selected.geometry.coordinates]) {
      west=Math.min(west,lng); east=Math.max(east,lng); south=Math.min(south,lat); north=Math.max(north,lat);
    }
    map.fitBounds([[west,south],[east,north]],{padding:48,maxZoom:17,animate:false});
  }, [roadPath, routeData, selected, origin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitRequest === 0 || visible.length === 0) return;
    const lngs = visible.map((p) => p.geometry.coordinates[0]);
    const lats = visible.map((p) => p.geometry.coordinates[1]);
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], {
      padding: 72, maxZoom: 12.8, duration: 900,
    });
  }, [fitRequest, visible]);

  useEffect(() => {
    const map = mapRef.current;
    if (map?.getLayer('heat-density')) map.setLayoutProperty('heat-density', 'visibility', density ? 'visible' : 'none');
  }, [density, style]);
  useEffect(() => {
    const map = mapRef.current;
    if (map?.getLayer('safaga-roads-line')) map.setLayoutProperty('safaga-roads-line', 'visibility', showRoads ? 'visible' : 'none');
  }, [showRoads, style]);
  useEffect(() => {
    const map = mapRef.current;
    if (map?.getLayer('safaga-area-fill')) map.setLayoutProperty('safaga-area-fill', 'visibility', showAreas ? 'visible' : 'none');
    if (map?.getLayer('safaga-area-line')) map.setLayoutProperty('safaga-area-line', 'visibility', showAreas ? 'visible' : 'none');
  }, [showAreas, style]);
  useEffect(() => {
    const canvas = mapRef.current?.getCanvas();
    if (canvas) canvas.style.cursor = measuring || onMapOrigin ? 'crosshair' : '';
  }, [measuring, onMapOrigin]);
  const pickingOrigin = onMapOrigin !== null;
  useEffect(() => {
    if (pickingOrigin) {
      setMeasuring(false);
      resetMeasure();
    }
  }, [pickingOrigin]);
  function resetMeasure() {
    measureCoordinates.current = [];
    setMeasurementKm(null);
    (mapRef.current?.getSource('atlas-measure') as GeoJSONSource | undefined)?.setData({type:'FeatureCollection', features: []});
  }

  const styles: { id: MapStyle; icon: typeof MapIcon }[] = [
    { id: 'streets', icon: MapIcon }, { id: 'light', icon: Layers3 },
    { id: 'dark', icon: Moon }, { id: 'satellite', icon: Satellite },
  ];

  return (
    <section className="map-panel" aria-label={ui.map}>
      <div className="map-header">
        <div><span className="eyebrow">{ui.map}</span><p>{ui.mapCaption}</p></div>
        <button className="outline-btn" onClick={() => {
          if (!visible.length) return;
          const lngs = visible.map((p) => p.geometry.coordinates[0]);
          const lats = visible.map((p) => p.geometry.coordinates[1]);
          mapRef.current?.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 72, maxZoom: 12.8 });
        }}><LocateFixed size={15} /> {ui.resetMap}</button>
      </div>
      <div className="map-shell atlas-map-shell">
        <div ref={container} className="map-canvas" aria-label={ui.map} />
        {mapLoading && !mapError && <div className="atlas-map-loader" role="status" aria-live="polite"><span className="atlas-map-loader-symbol"><MapPinned size={22}/></span><strong>{lang === 'ar' ? 'جاري تجهيز Interactive Map' : 'Preparing Interactive Map'}</strong><span>{lang === 'ar' ? 'يتم تحميل الـ Basemap وLayers' : 'Loading basemap and layers'}</span><span className="atlas-map-loader-track"/></div>}
        <div className="basemap-switcher" role="group" aria-label="Basemap style">
          {styles.map(({ id, icon: Icon }) => (
            <button key={id} type="button" className={style === id ? 'active' : ''}
              disabled={id === 'satellite' && !MAPTILER_KEY}
              title={id === 'satellite' && !MAPTILER_KEY ? ui.satelliteKey : ui[id]}
              aria-pressed={style === id} onClick={() => setStyle(id)}>
              <Icon size={15} /><span>{ui[id]}</span>
            </button>
          ))}
        </div>
        <div className="map-analysis-controls">
          <button type="button" className={density ? 'active' : ''} onClick={() => setDensity(v => !v)} title="Spatial density of mapped places"><Flame size={16}/> Density</button>
          <button type="button" className={showRoads ? 'active' : ''} onClick={() => setShowRoads(v => !v)} title="Toggle OSM roads overlay"><MapIcon size={16}/> Roads</button>
          <button type="button" className={showAreas ? 'active' : ''} onClick={() => setShowAreas(v => !v)} title="Toggle area polygons"><Layers3 size={16}/> Areas</button>
          <button type="button" disabled={pickingOrigin} className={measuring ? 'active' : ''} onClick={() => {setMeasuring(v => !v);resetMeasure();}} title="Straight-line distance tool"><Ruler size={16}/> Measure</button>
        </div>
        {measuring && <div className="measure-info"><Ruler size={16}/><span>{measurementKm !== null ? `Straight-line: ${measurementKm.toFixed(2)} km` : 'Click two points to measure straight-line distance'}</span><button onClick={resetMeasure} aria-label="Reset measurement"><X size={14}/></button></div>}
        <div className="map-legend"><span><i className="dot turquoise" />{ui.legendActivity}</span><span><i className="dot gold" />{ui.legendHotel}</span></div>
        {mapError && <div className="map-warning atlas-map-retry" role="status"><span>{ui.layerError}</span><button type="button" onClick={() => { setMapError(false); setMapLoading(true); mapRef.current?.setStyle(styleUrl(style), { diff:false }); }}>{lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}</button></div>}
        <div className="map-corner-tag"><MapPinned size={13} /> SAFAGA · EGYPT</div>
      </div>
      {!MAPTILER_KEY && <p className="map-provider-note">{ui.satelliteKey}</p>}
    </section>
  );
}
