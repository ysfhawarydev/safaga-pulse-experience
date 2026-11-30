import { distanceMeters, type Coordinates } from './geography.ts';

import { maxSnapMeters, selectedMaxSnapMeters } from './roads/profile.ts';

export type Objective = 'fastest-time' | 'shortest-distance';

export interface Endpoint { uid: string; point: Coordinates; roadExcluded?: boolean }
export interface RoadPath {
  uid: string;
  coordinates: [number, number][];
  originOffset: number;
  destinationOffset: number;
}
export interface MetricsRequest {
  id: number;
  origin: Coordinates;
  originUid: string | null;
  originRoadExcluded?: boolean;
  objective: Objective;
  purpose: 'direct' | 'selected' | 'ranking';
  destinations: Endpoint[];
}
export type RoadMetrics = { meters: number; seconds: number };
export interface MetricsResponse {
  requestId: number;
  objective: Objective;
  provider: string;
  path?: RoadPath;
  // Explicit null means the provider established that the destination is unreachable.
  outcomes: { uid: string; metrics: RoadMetrics | null }[];
}
export interface RoutingMetricsProvider {
  measure(request: MetricsRequest, signal: AbortSignal): Promise<MetricsResponse>;
}

export interface ValidatedMetrics { provider: string; path?: RoadPath; byUid: ReadonlyMap<string, RoadMetrics | null> }

// A direct winner requires an outcome for every requested destination.
export function acceptMetrics(request: MetricsRequest, payload: unknown): ValidatedMetrics | null {
  if (!payload || typeof payload !== 'object') return null;
  const response = payload as Partial<MetricsResponse>;
  if (response.requestId !== request.id || response.objective !== request.objective ||
      typeof response.provider !== 'string' || !response.provider.trim() || !Array.isArray(response.outcomes) ||
      response.outcomes.length !== request.destinations.length) return null;
  const expected = new Set(request.destinations.map(place => place.uid));
  const rows = new Map<string, RoadMetrics | null>();
  for (const row of response.outcomes) {
    if (!row || !expected.delete(row.uid)) return null;
    const m = row.metrics;
    if (m !== null && (!m || !Number.isFinite(m.meters) || m.meters < 0 ||
        !Number.isFinite(m.seconds) || m.seconds < 0)) return null;
    rows.set(row.uid, m);
  }
  let winner: Endpoint | undefined;
  let best = Infinity;
  for (const target of request.destinations) {
    const metrics = rows.get(target.uid);
    if (!metrics) continue;
    const cost = request.objective === 'shortest-distance' ? metrics.meters : metrics.seconds;
    if (cost < best || (cost === best && winner && target.uid < winner.uid)) {
      best = cost;
      winner = target;
    }
  }
  const path = response.path;
  if (winner && request.purpose !== 'ranking') {
    if (!path || path.uid !== winner.uid || !Array.isArray(path.coordinates) || path.coordinates.length < 2 ||
        !path.coordinates.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
          Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90)) return null;
    const endpoints = [[path.coordinates[0], request.origin, path.originOffset],
      [path.coordinates.at(-1)!, winner.point, path.destinationOffset]] as const;
    const cap = request.purpose === 'selected' ? selectedMaxSnapMeters : maxSnapMeters;
    for (const [[lng,lat],point,offset] of endpoints) {
      if (!Number.isFinite(offset) || offset < 0 || offset > cap ||
          Math.abs(distanceMeters(point,{ lat,lng }) - offset) > .1) return null;
    }
  } else if (path !== undefined) return null;
  return { provider: response.provider, byUid: rows, path };
}
