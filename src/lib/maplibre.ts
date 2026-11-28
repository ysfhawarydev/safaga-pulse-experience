import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

// MapLibre 6 ships a separate worker. Vite serves it as a versioned asset.
setWorkerUrl(workerUrl);

export {
  Map, NavigationControl, GeolocateControl, FullscreenControl,
  ScaleControl, LngLatBounds, type GeoJSONSource,
} from 'maplibre-gl';
