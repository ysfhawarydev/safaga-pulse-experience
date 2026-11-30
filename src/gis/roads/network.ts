import type { Coordinates } from '../geography.ts';
import { maxSnapMeters, selectedMaxSnapMeters } from './profile.ts';
import type { MetricsRequest, MetricsResponse, RoadMetrics, RoadPath } from '../routing.ts';

type XY = [number, number];
type Segment = [number, number, number, number, number]; // node indices, WGS84 mm, forward/reverse km/h
export interface RoadData {
  version: 1; nodes: XY[]; segments: Segment[]; forbidden: [number, number][];
  snapshot: string;
}
interface Arc { from: number; to: number; base: number; meters: number; seconds: number }
interface Snap { segment: number; fraction: number; xy: XY; offset: number }
const cellSize = .005;

// Binary min-heap with lazy removal of superseded distances.
class Queue {
  entries: [number, number][] = [];
  push(cost: number, arc: number) {
    const q = this.entries;
    let i = q.length;
    q.push([cost, arc]);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (q[parent][0] <= cost) break;
      q[i] = q[parent]; i = parent;
    }
    q[i] = [cost, arc];
  }
  pop() {
    const q = this.entries, first = q[0], last = q.pop()!;
    if (!q.length) return first;
    let i = 0;
    while (2*i+1 < q.length) {
      let child = 2*i+1;
      if (child+1 < q.length && q[child+1][0] < q[child][0]) child++;
      if (q[child][0] >= last[0]) break;
      q[i] = q[child]; i = child;
    }
    q[i] = last;
    return first;
  }
}

export class RoadNetwork {
  private points: XY[];
  private segments: Segment[];
  private arcs: Arc[] = [];
  private outgoing: number[][];
  private components: Int32Array;
  private grid = new Map<string, number[]>();
  private turns = new Map<number, Set<number>>();
  private cache = new Map<string, MetricsResponse>();
  readonly provider: string;

  constructor(data: RoadData) {
    if (data.version !== 1 || !data.nodes.length || !data.segments.length) throw Error('Invalid road graph');
    this.provider = 'OpenStreetMap · ' + data.snapshot;
    this.points = data.nodes.map(([x,y]) => {
      if (!Number.isInteger(x) || !Number.isInteger(y) || Math.abs(x)>180e7 || Math.abs(y)>90e7) throw Error('Invalid road coordinate');
      return [x/1e7, y/1e7];
    });
    this.outgoing = this.points.map(() => []);
    this.segments = data.segments;
    this.components = Int32Array.from(this.points, (_, index) => index);
    data.segments.forEach(([a,b,mm,f,r], segment) => {
      const p = this.points[a], q = this.points[b];
      if (!p || !q || !(mm>0) || ![mm,f,r].every(Number.isFinite) || Math.min(f,r)<0 || !(f || r)) throw Error('Invalid road segment');
      this.components[this.component(a)] = this.component(b);
      const meters = mm/1000;
      for (const [from,to,speed] of [[a,b,f],[b,a,r]]) {
        const base = this.arcs.length;
        this.arcs.push({ from,to,base,meters,seconds: speed ? meters*3.6/speed : Infinity });
        if (speed) this.outgoing[from].push(base);
      }
      for (let x=Math.floor(Math.min(p[0],q[0])/cellSize); x<=Math.floor(Math.max(p[0],q[0])/cellSize); x++) {
        for (let y=Math.floor(Math.min(p[1],q[1])/cellSize); y<=Math.floor(Math.max(p[1],q[1])/cellSize); y++) {
          const key = x+','+y;
          const bucket = this.grid.get(key);
          if (bucket) bucket.push(segment); else this.grid.set(key,[segment]);
        }
      }
    });
    for (const [from,to] of data.forbidden) {
      if (!this.arcs[from] || !this.arcs[to] || this.arcs[from].to !== this.arcs[to].from) throw Error('Invalid turn');
      if (!this.turns.has(from)) this.turns.set(from,new Set());
      this.turns.get(from)!.add(to);
    }
  }

  private component(node: number) {
    while (node !== this.components[node]) {
      this.components[node] = this.components[this.components[node]];
      node = this.components[node];
    }
    return node;
  }

  private snaps(point: Coordinates, cap: number): Snap[] {
    const x = Math.floor(point.lng/cellSize), y = Math.floor(point.lat/cellSize);
    const near = new Set<number>();
    for (let i=x-1;i<=x+1;i++) for (let j=y-1;j<=y+1;j++)
      for (const s of this.grid.get(i+','+j) ?? []) near.add(s);
    const phi = point.lat*Math.PI/180;
    const w = 1 - 0.0066943799901413165*Math.sin(phi)**2;
    const east = 111319.490793*Math.cos(phi)/Math.sqrt(w), north = 110574.275822/w**1.5;
    const matches: Snap[] = [];
    for (const segment of near) {
      const [a,b] = this.segments[segment], p = this.points[a], q = this.points[b];
      const ax = (point.lng-p[0])*east, ay = (point.lat-p[1])*north;
      const dx = (q[0]-p[0])*east, dy = (q[1]-p[1])*north;
      // Coalesce numerically identical projections onto the same directed segment.
      const fraction = Math.round(1e12*Math.max(0, Math.min(1, (ax*dx+ay*dy)/(dx*dx+dy*dy))))/1e12;
      const offset = Math.hypot(ax-fraction*dx, ay-fraction*dy);
      if (offset <= cap) matches.push({ segment, fraction, xy: [p[0]+fraction*(q[0]-p[0]), p[1]+fraction*(q[1]-p[1])], offset });
    }
    return matches.sort((a,b) => a.offset - b.offset || a.segment - b.segment);
  }

  // Split only segments containing query endpoints. Virtual nodes permit continuation
  // on the same directed road. Original junctions retain their turn restrictions.
  private split(snaps: Snap[]) {
    const points = this.points.slice(), outgoing = this.outgoing.slice(), arcs = this.arcs.slice();
    const nodes = new Map<Snap, number>();
    const cuts = new Map<number, Map<number, number>>();
    for (const snap of snaps) {
      const [a,b] = this.segments[snap.segment];
      let node = snap.fraction === 0 ? a : snap.fraction === 1 ? b : undefined;
      if (node === undefined) {
        if (!cuts.has(snap.segment)) cuts.set(snap.segment,new Map());
        const fractions = cuts.get(snap.segment)!;
        node = fractions.get(snap.fraction);
        if (node === undefined) {
          node = points.length; points.push(snap.xy); outgoing.push([]);
          fractions.set(snap.fraction,node);
        }
      }
      nodes.set(snap,node);
    }
    for (const [segment,fractions] of cuts) {
      const [a,b] = this.segments[segment];
      const stops = [[0,a], ...[...fractions].sort(([u],[v]) => u-v), [1,b]];
      for (const reverse of [0,1]) {
        const base = segment*2+reverse, original = arcs[base];
        if (!Number.isFinite(original.seconds)) continue;
        outgoing[original.from] = outgoing[original.from].filter(id => id!==base);
        for (let i=1;i<stops.length;i++) {
          const [lo,u] = stops[i-1], [hi,v] = stops[i];
          const from = reverse ? v : u, to = reverse ? u : v;
          const id = arcs.length;
          arcs.push({ from,to,base,meters: original.meters*(hi-lo),seconds: original.seconds*(hi-lo) });
          outgoing[from].push(id);
        }
      }
    }
    return { points, outgoing, arcs, nodes };
  }

  measure(request: MetricsRequest): MetricsResponse {
    const { origin, originUid, objective, purpose, destinations } = request;
    const key = JSON.stringify([origin,originUid,request.originRoadExcluded,objective,purpose,destinations]);
    const cached = this.cache.get(key);
    if (cached) return { ...cached, requestId: request.id };
    const start = request.originRoadExcluded ? null : this.snaps(origin, maxSnapMeters)[0] ?? null;
    const snaps = destinations.map(d => start && !d.roadExcluded ? this.snaps(d.point, maxSnapMeters)[0] ?? null : null);
    let response = this.calculate(request, start, snaps);
    const target = destinations[0];
    if (!response.path && purpose === 'selected' && destinations.length === 1 &&
        !request.originRoadExcluded && !target.roadExcluded) {
      response = this.tryNearbyRoads(request) ?? response;
    }
    if (this.cache.size>=8) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key,response);
    return response;
  }

  private tryNearbyRoads(request: MetricsRequest): MetricsResponse | undefined {
    const origins = this.snaps(request.origin, selectedMaxSnapMeters);
    const destinations = this.snaps(request.destinations[0].point, selectedMaxSnapMeters);
    const component = (snap: Snap) => this.component(this.segments[snap.segment][0]);
    // Keep a small set of alternatives in each component for one-way approaches.
    const byComponent = (snaps: Snap[]) => {
      const groups = new Map<number, Snap[]>();
      for (const snap of snaps) {
        const id = component(snap);
        const group = groups.get(id) ?? [];
        if (group.length >= 3) continue;
        group.push(snap);
        groups.set(id, group);
      }
      return groups;
    };
    const targets = byComponent(destinations);
    const pairs = [...byComponent(origins)].flatMap(([id, starts]) =>
      starts.flatMap(start => (targets.get(id) ?? []).map(end => ({ start, end }))));
    pairs.sort((a,b) => a.start.offset + a.end.offset - b.start.offset - b.end.offset);
    // Prefer the closest reachable pair so a farther road cannot artificially shorten a route.
    for (const { start, end } of pairs.slice(0, 12)) {
      const result = this.calculate(request, start, [end]);
      if (result.path) return result;
    }
  }

  private calculate(request: MetricsRequest, start: Snap | null, snaps: (Snap | null)[]): MetricsResponse {
    const { objective, purpose, destinations } = request;
    const outcomes: MetricsResponse['outcomes'] = destinations.map(d => ({uid:d.uid,metrics:null}));
    let path: RoadPath | undefined;
    if (start && snaps.some(Boolean)) {
      const graph = this.split([start,...snaps.filter((s): s is Snap => s!==null)]);
      const root = graph.nodes.get(start)!;
      const targets = new Set(snaps.filter((s): s is Snap => s!==null).map(s => graph.nodes.get(s)!));
      // A state is the incoming directed arc. Reaching the same junction from a
      // different road may permit a different turn.
      const arrivals = new Map<number,number>([[root,-1]]);
      targets.delete(root);
      const parent = new Int32Array(graph.arcs.length).fill(-1);
      const distance = new Float64Array(graph.arcs.length).fill(Infinity);
      const duration = new Float64Array(graph.arcs.length);
      const cost = objective === 'shortest-distance' ? distance : duration;
      const queue = new Queue();
      const relax = (id: number, prev: number) => {
        const arc = graph.arcs[id];
        const m = arc.meters+(prev<0 ? 0 : distance[prev]), s = arc.seconds+(prev<0 ? 0 : duration[prev]);
        const value = objective === 'shortest-distance' ? m : s;
        if (distance[id] !== Infinity && value >= cost[id]) return;
        distance[id]=m; duration[id]=s; parent[id]=prev;
        queue.push(value,id);
      };
      for (const arc of graph.outgoing[root]) relax(arc,-1);
      while (targets.size && queue.entries.length) {
        const [value,id] = queue.pop();
        if (value !== cost[id]) continue;
        const arc = graph.arcs[id];
        if (targets.delete(arc.to)) arrivals.set(arc.to,id);
        for (const next of graph.outgoing[arc.to]) {
          const base = graph.arcs[next].base;
          if (arc.to >= this.points.length ? arc.base !== base : this.turns.get(arc.base)?.has(base)) continue;
          relax(next,id);
        }
      }
      let winner = -1, best = Infinity;
      snaps.forEach((snap,i) => {
        if (!snap) return;
        const id = arrivals.get(graph.nodes.get(snap)!);
        if (id === undefined) return;
        const metrics: RoadMetrics = id<0 ? { meters:0,seconds:0 } : { meters:distance[id],seconds:duration[id] };
        outcomes[i].metrics = metrics;
        const value = id<0 ? 0 : cost[id];
        if (value<best || (value===best && destinations[i].uid < destinations[winner].uid)) { best=value; winner=i; }
      });
      if (purpose !== 'ranking' && winner>=0) {
        const target = snaps[winner]!;
        let arc = arrivals.get(graph.nodes.get(target)!)!;
        const coordinates: XY[] = [];
        while (arc>=0) { coordinates.push(graph.points[graph.arcs[arc].to]); arc=parent[arc]; }
        coordinates.push(graph.points[root]);
        coordinates.reverse();
        if (coordinates.length===1) coordinates.push(coordinates[0]);
        path = { uid:destinations[winner].uid, coordinates, originOffset:start.offset, destinationOffset:target.offset };
      }
    }
    return { requestId:request.id, objective, provider:this.provider, outcomes, path };
  }
}
