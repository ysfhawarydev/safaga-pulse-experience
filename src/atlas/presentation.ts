import type { Map, StyleSpecification } from 'maplibre-gl';
import type { Lang, MapStyle } from '../types';
import previewUrl from './coastal-preview.geojson?url';

export const fallbackStyle: StyleSpecification = {
  version: 8,
  sources: {
    'coastal-preview': {
      type: 'geojson', data: previewUrl,
      attribution: '<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="' + previewUrl + '" download>Preview GeoJSON / ODbL</a>',
    },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#e9dfc9' } },
    { id: 'preview-sea', type: 'fill', source: 'coastal-preview', filter: ['==', 'layer', 'water'], paint: { 'fill-color': '#44858a' } },
    { id: 'preview-roads', type: 'line', source: 'coastal-preview', filter: ['==', 'layer', 'roads'], paint: { 'line-color': '#fff3d3', 'line-width': 1.5 } },
  ],
};

export const arabicMapLabels = {
  'AttributionControl.ToggleAttribution': 'عرض مصدر الخريطة',
  'AttributionControl.MapFeedback': 'ملاحظات حول الخريطة',
  'GeolocateControl.FindMyLocation': 'حدد موقعي',
  'GeolocateControl.LocationNotAvailable': 'الموقع غير متاح',
  'NavigationControl.ResetBearing': 'اسحب لتدوير الخريطة وانقر لإعادة الشمال',
  'NavigationControl.ZoomIn': 'تكبير الخريطة',
  'NavigationControl.ZoomOut': 'تصغير الخريطة',
  'ScaleControl.Meters': 'م',
  'ScaleControl.Kilometers': 'كم',
};

export const openStyles = {
  streets: 'https://tiles.openfreemap.org/styles/liberty',
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};
export const satelliteKey = import.meta.env.VITE_MAPTILER_KEY?.trim() ?? '';
export function styleUrl(style: MapStyle) {
  return style === 'satellite'
    ? `https://api.maptiler.com/maps/satellite/style.json?key=${encodeURIComponent(satelliteKey)}`
    : openStyles[style];
}

export function adaptStyle(style: StyleSpecification, lang: Lang, mode: MapStyle): StyleSpecification {
  if (mode === 'satellite') return style;
  const palette = {
    background: '#e9dfc9', water: '#44858a', 'waterway_river': '#51868a',
    landcover_sand: '#ded0ae', landuse_residential: '#e6d9bf',
    park: '#c7cba9', building: '#bcaa8c', 'building-3d': '#cbb590',
    road_motorway: '#fbe5ad', road_trunk_primary: '#fff3d3', road_secondary_tertiary: '#fff5de',
  };
  return {
    ...style,
    layers: style.layers.map(layer => {
      if (layer.type === 'fill-extrusion') {
        return {
          ...layer,
          layout: { ...layer.layout, visibility: 'none' as const },
          paint: { ...layer.paint, 'fill-extrusion-color': palette['building-3d'] },
        };
      }
      if (layer.type === 'symbol' && layer.layout?.['text-field'] && layer['source-layer'] &&
          !layer.id.includes('shield') && layer.layout['text-font']) {
        return {
          ...layer, layout: {
            ...layer.layout,
            'text-font': ['Noto Sans Regular'],
            'text-field': lang === 'ar'
              ? ['coalesce', ['get', 'name:ar'], ['get', 'name'], ['get', 'name_en'], '']
              : ['coalesce', ['get', 'name:' + lang], ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name'], ''],
          },
        };
      }
      if (mode !== 'streets') return layer;
      const color = palette[layer.id as keyof typeof palette];
      if (!color) return layer;
      if (layer.type === 'background') return { ...layer, paint: { ...layer.paint, 'background-color': color } };
      if (layer.type === 'fill') {
        const { maxzoom: _maxzoom, ...footprints } = layer;
        return { ...(layer.id === 'building' ? footprints : layer), paint: { ...layer.paint, 'fill-color': color } };
      }
      if (layer.type === 'line') return { ...layer, paint: { ...layer.paint, 'line-color': color } };
      return layer;
    }),
  };
}

export function setRelief(map: Map, enabled: boolean) {
  if (map.getLayer('building-3d')) map.setLayoutProperty('building-3d', 'visibility', enabled ? 'visible' : 'none');
  if (enabled && !map.getSource('atlas-dem')) {
    const tiles = ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'];
    const bounds: [number, number, number, number] = [32.7, 25.7, 34.8, 27.6];
    const source = { type: 'raster-dem' as const, tiles, encoding: 'terrarium' as const, tileSize: 256, minzoom: 7, maxzoom: 13, bounds };
    map.addSource('atlas-dem', { ...source, attribution: '<a href="https://registry.opendata.aws/terrain-tiles/">Elevation · Mapzen, USGS &amp; NOAA</a>' });
    map.addSource('atlas-shade-dem', source);
    const before = map.getLayer('water') ? 'water' : map.getStyle().layers.find(layer => layer.type === 'symbol')?.id;
    map.addLayer({ id: 'atlas-hillshade', type: 'hillshade', source: 'atlas-shade-dem', paint: {
      'hillshade-exaggeration': 0.44, 'hillshade-shadow-color': '#665547',
      'hillshade-highlight-color': '#fbecd1', 'hillshade-accent-color': '#a48665',
    } }, before);
  }
  if (enabled && !map.getTerrain()) map.setTerrain({ source: 'atlas-dem', exaggeration: 1 });
  else if (!enabled && map.getTerrain()) map.setTerrain(null);
  if (map.getLayer('atlas-hillshade')) map.setLayoutProperty('atlas-hillshade', 'visibility', enabled ? 'visible' : 'none');
}
