import type { Coordinates } from './geography.ts';

export type Objective = 'fastest-time' | 'shortest-distance';
export interface Endpoint { uid: string; point: Coordinates }
export interface MetricsRequest {
  id: number;
  origin: Coordinates;
  originUid: string | null;
  objective: Objective;
  purpose: 'direct' | 'selected' | 'ranking';
  destinations: Endpoint[];
}
export type RoadMetrics = { meters: number; seconds: number };
export interface MetricsResponse {
  requestId: number;
  objective: Objective;
  provider: string;
  // Explicit null means the provider established that the destination is unreachable.
  outcomes: { uid: string; metrics: RoadMetrics | null }[];
}
export interface RoutingMetricsProvider {
  measure(request: MetricsRequest, signal: AbortSignal): Promise<MetricsResponse>;
}

export interface ValidatedMetrics { provider: string; byUid: ReadonlyMap<string, RoadMetrics | null> }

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
  return { provider: response.provider, byUid: rows };
}
