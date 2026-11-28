import geodesic from 'geographiclib-geodesic';
import type { Polygon } from 'geojson';

export interface Coordinates { readonly lat: number; readonly lng: number }
export const presets = [100, 500, 1000, 2000, 3000, 4000, 5000] as const;
export const defaultRadius = 1000;
export const maxRadius = 150000;
// Rounded envelope of the original study points, including the northern outlier.
export const coverage = { west: 33.65, east: 34.08, south: 26.50, north: 27.45 } as const;

export function decimal(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) return NaN;
  return Number(value.trim());
}

export function coordinates(lat: unknown, lng: unknown): Coordinates | null {
  const y = decimal(lat), x = decimal(lng);
  return Math.abs(y) <= 90 && Math.abs(x) <= 180 ? { lat: y, lng: x } : null;
}

export function covered(point: Coordinates | null): point is Coordinates {
  return !!point && typeof point.lat === 'number' && typeof point.lng === 'number' &&
    point.lat >= coverage.south && point.lat <= coverage.north &&
    point.lng >= coverage.west && point.lng <= coverage.east;
}

export function radiusMeters(value: unknown): number | null {
  const meters = decimal(value);
  return meters >= 1 && meters <= maxRadius ? meters : null;
}

const earth = geodesic.Geodesic.WGS84;

export function distanceMeters(a: Coordinates, b: Coordinates): number {
  return earth.Inverse(a.lat, a.lng, b.lat, b.lng).s12!;
}

// Map rendering only. Inclusion always uses the inverse geodesic, even between vertices.
export function bufferPolygon(origin: Coordinates, meters: number): Polygon {
  if (!covered(origin) || radiusMeters(meters) === null) throw new RangeError('Invalid geographic buffer');
  const ring: number[][] = [];
  for (let i = 0; i < 128; i++) {
    const point = earth.Direct(origin.lat, origin.lng, -360 * i / 128, meters);
    ring.push([point.lon2!, point.lat2!]);
  }
  return { type: 'Polygon', coordinates: [[...ring, ring[0]]] };
}
