import type { Category, CostBasis, DomainPlace } from './catalog.ts';
import { covered, distanceMeters, radiusMeters, type Coordinates } from './geography.ts';
import type { RoadMetrics } from './routing.ts';

export type Origin = { point: Coordinates } & (
  { method: 'gps' | 'manual' | 'map' } | { method: 'place'; uid: string }
);
export type Ranking = { by: 'geographic' | 'driving-distance' | 'driving-duration' | 'rating' }
  | { by: 'cost'; basis: CostBasis };
export interface Candidate { place: DomainPlace; meters: number }
export type Scope = { kind: 'radius'; meters: number } | { kind: 'nearest-road' };

export function candidates(places: readonly DomainPlace[], origin: Origin, category: Category, scope: Scope): Candidate[] {
  if (!covered(origin?.point)) throw new RangeError('Invalid search origin');
  if (scope.kind === 'radius' && (typeof scope.meters !== 'number' || radiusMeters(scope.meters) === null)) throw new RangeError('Invalid radius');
  const result: Candidate[] = [];
  for (const place of places) {
    if (origin.method === 'place' && origin.uid === place.uid) continue;
    if (category !== 'all' && category !== place.kind && category !== place.group) continue;
    const meters = distanceMeters(origin.point, place.point);
    if (scope.kind === 'nearest-road' || meters <= scope.meters + 1e-7) result.push({ place, meters });
  }
  return result;
}

export function sameCostBasis(a: CostBasis, b: CostBasis) {
  return a.currency === b.currency && a.unit === b.unit && a.service === b.service;
}

export function rank(candidates: readonly Candidate[], ranking: Ranking, metrics?: ReadonlyMap<string, RoadMetrics | null>) {
  function value({ place, meters }: Candidate): number | null {
    switch (ranking.by) {
      case 'geographic': return meters;
      case 'driving-distance': return metrics?.get(place.uid)?.meters ?? null;
      case 'driving-duration': return metrics?.get(place.uid)?.seconds ?? null;
      case 'rating': {
        const rating = place.rating;
        if (!rating || !Number.isFinite(rating.scale) || rating.scale <= 0 ||
            !Number.isFinite(rating.value) || rating.value < 0 || rating.value > rating.scale) return null;
        return rating.value / rating.scale;
      }
      case 'cost': {
        const price = place.price;
        const basis = price?.basis;
        const amounts = (place.publishedPrices ?? []).filter(offer => sameCostBasis(offer, ranking.basis)).map(offer => offer.min);
        if (basis && price.min !== null && basis.currency === price.currency && sameCostBasis(basis, ranking.basis)) amounts.push(price.min);
        const comparable = amounts.filter(amount => Number.isFinite(amount) && amount >= 0);
        return comparable.length ? Math.min(...comparable) : null;
      }
    }
  }
  return candidates.map(row => ({ ...row, value: value(row) })).sort((a, b) => {
    if (a.value === null && b.value !== null) return 1;
    if (b.value === null && a.value !== null) return -1;
    if (a.value !== null && b.value !== null && a.value !== b.value)
      return ranking.by === 'rating' ? b.value - a.value : a.value - b.value;
    // Stable across locales, source order and shared coordinates.
    if (a.place.uid === b.place.uid) return 0;
    return a.place.uid < b.place.uid ? -1 : 1;
  });
}
