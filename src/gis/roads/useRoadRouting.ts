import { useEffect, useRef, type Dispatch } from 'react';
import type { Action, Exploration } from '../exploration';
import { RoadClient } from './client';

export function useRoadRouting(enabled: boolean, state: Exploration, dispatch: Dispatch<Action>) {
  const client = useRef<RoadClient | null>(null);
  const route = state.view.step === 'results' ? state.view.route : null;
  const request = enabled && route && !route.metrics && !route.failed && route.request.id === state.revision ? route.request : null;
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    client.current ??= new RoadClient();
    (async () => {
      try {
        const payload = await client.current!.measure(request, controller.signal);
        if (!controller.signal.aborted) dispatch({ type:'response', id:request.id, payload });
      } catch {
        if (!controller.signal.aborted) dispatch({ type:'road-error', id:request.id });
      }
    })();
    return () => controller.abort();
  }, [request, dispatch]);
  // Drop transient coordinates/caches when leaving or resetting the search.
  const active = enabled && (state.view.step !== 'origin' || state.history.length > 0);
  useEffect(() => () => { client.current?.close(); client.current = null; }, [active]);
}
