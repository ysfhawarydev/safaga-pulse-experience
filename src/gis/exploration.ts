import type { Category, DomainPlace } from './catalog.ts';
import { coordinates, covered, defaultRadius, presets, radiusMeters } from './geography.ts';
import { candidates, rank, type Candidate, type Origin, type Ranking, type Scope } from './search.ts';
import { acceptMetrics, type MetricsRequest, type Objective, type ValidatedMetrics } from './routing.ts';

interface Results {
  step: 'results';
  origin: Origin;
  category: Category;
  cross: boolean;
  scope: Scope;
  rows: Candidate[];
  ranking: Ranking;
  rankingMetrics: ValidatedMetrics | null;
  destination: DomainPlace | null;
  geographicWinner?: boolean;
  route: { failed?: boolean; request: MetricsRequest; metrics: ValidatedMetrics | null } | null;
}
type View = { step: 'origin'; pickOnMap: boolean } | { step: 'category'; origin: Origin } | Results;
export type Problem = 'coordinate' | 'coverage' | 'radius' | 'denied' | 'timeout' | 'gps-unavailable' | 'metrics' | 'unreachable';
export interface Exploration {
  view: View;
  history: View[];
  revision: number;
  gpsId: symbol | null;
  problem: Problem | null;
}
export const initial: Exploration = {
  view: { step: 'origin', pickOnMap: false }, history: [], revision: 0, gpsId: null, problem: null,
};
export type Action =
  | { type: 'reset' | 'back' | 'replace' | 'map-pick' | 'nearest' | 'close-details' }
  | { type: 'point'; method: 'map' | 'manual'; lat: unknown; lng: unknown }
  | { type: 'gps-start'; id: symbol }
  | { type: 'gps-fix'; id: symbol; lat: number; lng: number }
  | { type: 'gps-error'; id: symbol; problem: 'denied' | 'timeout' | 'gps-unavailable' }
  | { type: 'place-origin' | 'select'; uid: string }
  | { type: 'category'; category: Category }
  | { type: 'radius'; meters: unknown }
  | { type: 'rank'; ranking: Ranking }
  | { type: 'cross'; mode: Scope['kind'] }
  | { type: 'road'; purpose: 'direct' | 'selected'; objective: Objective }
  | { type: 'retry-road' }
  | { type: 'road-error'; id: number }
  | { type: 'response'; id: number; payload: unknown };

function newResults(places: readonly DomainPlace[], origin: Origin, category: Category, scope: Scope, cross: boolean): Results {
  return {
    step: 'results', origin, category, scope, cross, rows: candidates(places, origin, category, scope),
    ranking: { by: 'geographic' }, rankingMetrics: null, destination: null, route: null,
  };
}

export function transition(places: readonly DomainPlace[], state: Exploration, action: Action): Exploration {
  const v = state.view;
  const revision = state.revision + 1;
  const fail = (problem: Problem): Exploration => ({ ...state, revision, problem, gpsId: null });
  const visit = (view: View): Exploration => ({
    view, revision, history: [...state.history.slice(-63), v], problem: null, gpsId: null,
  });
  if (action.type === 'reset') return { ...initial, revision };
  if (action.type === 'back') {
    let previous = state.history.at(-1);
    if (previous?.step === 'results' && previous.route && !previous.route.metrics && !previous.route.failed) {
      previous = { ...previous, route: { ...previous.route, request: { ...previous.route.request, id: revision } } };
    }
    return previous ? { ...initial, view: previous, revision, history: state.history.slice(0, -1) } : { ...initial, revision };
  }
  if (action.type === 'replace' && v.step !== 'origin') return visit(initial.view);
  if (v.step === 'origin') {
    switch (action.type) {
      case 'map-pick': return visit({ step: 'origin', pickOnMap: !v.pickOnMap });
      case 'gps-start': return { ...state, view: initial.view, revision, gpsId: action.id, problem: null };
      case 'gps-error': return state.gpsId === action.id ? fail(action.problem) : state;
      case 'gps-fix':
      case 'point': {
        if (action.type === 'gps-fix' && state.gpsId !== action.id) return state;
        if (action.type === 'point' && action.method === 'map' && !v.pickOnMap) return state;
        const point = coordinates(action.lat, action.lng);
        if (!point) return fail('coordinate');
        if (!covered(point)) return fail('coverage');
        const method = action.type === 'gps-fix' ? 'gps' : action.method;
        return visit({ step: 'category', origin: { method, point } });
      }
      case 'place-origin': {
        const place = places.find(item => item.uid === action.uid);
        return place && covered(place.point)
          ? visit({ step: 'category', origin: { method: 'place', uid: place.uid, point: place.point } })
          : fail('coverage');
      }
      default: return state;
    }
  }
  const presetScope: Scope = { kind: 'radius', meters: defaultRadius };
  if (action.type === 'category' && (v.step === 'category' || !v.cross)) {
    return visit(newResults(places, v.origin, action.category, presetScope, false));
  }
  if (v.step !== 'results') return state;
  function request(view: Results, purpose: MetricsRequest['purpose'], objective: Objective) {
    const targets = purpose === 'selected' ? (view.destination ? [view.destination] : []) : view.rows.map(row => row.place);
    if (!targets.length) return state;
    // Workbook island/reserve coordinates have no verified mainland road access point.
    const excluded = (place?: DomainPlace) => place?.group === 'nature' || place?.uid === 'activity-008';
    const originUid = view.origin.method === 'place' ? view.origin.uid : null;
    const request: MetricsRequest = {
      id: revision, origin: view.origin.point, originUid, purpose, objective,
      originRoadExcluded: excluded(places.find(p => p.uid === originUid)),
      destinations: targets.map(p => ({ uid: p.uid, point: p.point, roadExcluded: excluded(p) })),
    };
    return visit({ ...view, destination: purpose === 'direct' ? null : view.destination, geographicWinner: purpose !== 'direct' && view.geographicWinner, route: { request, metrics: null } });
  }

  switch (action.type) {
    case 'radius': {
      if (v.scope.kind !== 'radius') return state;
      const meters = radiusMeters(action.meters);
      if (meters === null || (!v.cross && !presets.some(preset => preset === meters))) return { ...state, problem: 'radius' };
      return visit(newResults(places, v.origin, v.category, { kind: 'radius', meters }, v.cross));
    }
    case 'select':
    case 'nearest': {
      if (v.scope.kind !== 'radius') return state;
      const place = action.type === 'select' ? v.rows.find(row => row.place.uid === action.uid)?.place
        : rank(v.rows, { by: 'geographic' })[0]?.place;
      return place ? visit({ ...v, destination: place, geographicWinner: action.type === 'nearest', route: null }) : state;
    }
    case 'close-details': return v.destination ? visit({ ...v, destination: null, geographicWinner: false, route: null }) : state;
    case 'cross': {
      const place = v.destination;
      if (!place || !covered(place.point) || (place.kind !== 'hotel' && place.kind !== 'activity')) return state;
      const origin: Origin = { method: 'place', uid: place.uid, point: place.point };
      return visit(newResults(places, origin, place.kind === 'hotel' ? 'activity' : 'hotel',
        action.mode === 'radius' ? presetScope : { kind: 'nearest-road' }, true));
    }
    case 'rank': {
      if (v.scope.kind !== 'radius') return state;
      const view = { ...v, ranking: action.ranking, rankingMetrics: null, route: null };
      if (v.rows.length && action.ranking.by === 'driving-duration') return request(view, 'ranking', 'fastest-time');
      if (v.rows.length && action.ranking.by === 'driving-distance') return request(view, 'ranking', 'shortest-distance');
      return visit(view);
    }
    case 'road': return request(v, action.purpose, action.objective);
    case 'retry-road': return v.route ? request(v, v.route.request.purpose, v.route.request.objective) : state;
    case 'road-error':
    case 'response': {
      if (!v.route || v.route.metrics || action.id !== state.revision || action.id !== v.route.request.id) return state;
      const { request } = v.route;
      const metrics = action.type === 'response' ? acceptMetrics(request, action.payload) : null;
      if (!metrics) return { ...fail('metrics'), view: { ...v, route: { request, metrics: null, failed: true } } };
      let destination = v.destination;
      if (request.purpose === 'direct') {
        const by = request.objective === 'fastest-time' ? 'driving-duration' : 'driving-distance';
        const first = rank(v.rows, { by }, metrics.byUid)[0];
        destination = first && first.value !== null ? first.place : null;
      }
      const unreachable = request.purpose !== 'ranking' && (!destination || !metrics.byUid.get(destination.uid));
      return {
        ...state, revision, problem: unreachable ? 'unreachable' : null,
        view: {
          ...v, destination, route: { request, metrics },
          rankingMetrics: request.purpose === 'ranking' ? metrics : v.rankingMetrics,
        },
      };
    }
    default: return state;
  }
}

export function orderedResults(view: Results) {
  return rank(view.rows, view.ranking, view.rankingMetrics?.byUid);
}
