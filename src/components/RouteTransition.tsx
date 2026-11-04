import type { ReactNode } from 'react';

export function RouteTransition({ route, children }: { route: string; children: ReactNode }) {
  return <div key={route} className={`atlas-route-enter ${route === "/" ? "atlas-route-home" : ""}`}><span className="atlas-route-sweep" aria-hidden="true" />{children}</div>;
}
