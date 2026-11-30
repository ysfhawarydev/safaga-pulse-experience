import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { normalizePlaces, nightlyUSD } from '../src/gis/catalog.ts';
import { bufferPolygon, coordinates, covered, distanceMeters, presets, radiusMeters } from '../src/gis/geography.ts';
import { candidates, rank } from '../src/gis/search.ts';
import { initial, orderedResults, transition } from '../src/gis/exploration.ts';
import { acceptMetrics } from '../src/gis/routing.ts';

const bytes = readFileSync(new URL('../src/data/locations.geojson', import.meta.url));
const records = JSON.parse(bytes).features;
const dataset = normalizePlaces(records);
const origin = { method: 'manual', point: { lat: 26.77, lng: 33.94 } };
const radius = meters => ({ kind: 'radius', meters });
const geo = { by: 'geographic' };

// Synthetic colocated IDs and local coordinates only. No provider or real journeys.
function fixture(id, kind, lat, lng = origin.point.lng) {
  const source = structuredClone(records[0]);
  source.properties = { ...source.properties, uid: id, name: id, sourceId: null,
    kind, group: kind === 'activity' ? 'water' : kind, price: null };
  source.geometry.coordinates = [lng, lat];
  return normalizePlaces([source])[0];
}
const sample = [
  fixture('h1', 'hotel', 26.775), fixture('h2', 'hotel', 26.773),
  fixture('a1', 'activity', 26.7775), fixture('a2', 'activity', 26.7765),
  fixture('outside', 'hotel', 26.80),
];
const point = { type: 'point', method: 'manual', ...origin.point };
const start = (...actions) => actions.reduce((s, a) => transition(sample, s, a), initial);
const act = (state, action) => transition(sample, state, action);
const results = category => start(point, { type: 'category', category });
const ids = rows => rows.map(row => row.place.uid);
const select = uid => ({ type: 'select', uid });
const road = (purpose, objective) => ({ type: 'road', purpose, objective });
const objectives = ['fastest-time', 'shortest-distance'];

// Deterministic routing test double. The lowest time belongs to the longer road trip.
function fixtureResponse(request) {
  const response = {
    requestId: request.id, objective: request.objective, provider: 'test-fixture',
    outcomes: request.destinations.map(({ uid }) => ({
      uid, metrics: uid === 'outside' ? null : uid.endsWith('1') ? { meters: 900, seconds: 60 } : { meters: 600, seconds: 90 },
    })),
  };
  const unit = request.objective === 'fastest-time' ? 'seconds' : 'meters';
  const winner = response.outcomes.filter(row => row.metrics).sort((a,b) => a.metrics[unit]-b.metrics[unit] || a.uid.localeCompare(b.uid))[0];
  if (request.purpose !== 'ranking' && winner) {
    const point = request.destinations.find(d => d.uid === winner.uid).point;
    response.path = {uid:winner.uid,coordinates:[[request.origin.lng,request.origin.lat],[point.lng,point.lat]],originOffset:0,destinationOffset:0};
  }
  return response;
}
function resolve(requested) {
  const request = requested.view.route.request;
  return act(requested, { type: 'response', id: request.id, payload: fixtureResponse(request) });
}

test('original export fingerprint, all fields, identity and source order survive normalization', () => {
  assert.equal(createHash('sha256').update(bytes).digest('hex'), '2ac32d07d2b62fc46a9378f3181be07e4311e4127a05113ab062582512ab9b81');
  assert.equal(dataset.length, 95);
  assert.equal(new Set(dataset.map(p => p.uid)).size, 95);
  assert.deepEqual(dataset.map(p => p.source), JSON.parse(bytes).features);
  assert.equal(dataset.filter(p => p.kind === 'hotel').length, 50);
  assert.equal(dataset.filter(p => p.kind === 'activity').length, 45);
  assert.equal(dataset.filter(p => p.kind === 'hospital').length, 0);
  assert.ok(dataset.every(p => covered(p.point)));
});

test('source prices, review scale, media and empty translations retain provenance', () => {
  assert.equal(dataset.filter(p => p.rating?.scale === 5 && p.rating.date === '2026-11-04' && p.rating.url).length, 8);
  assert.equal(dataset.filter(p => p.images.venuePhotos.length).length, 8);
  assert.equal(dataset.filter(p => p.images.workbookReference).length, 13);
  assert.equal(dataset.filter(p => p.price).length, 40);
  assert.ok(dataset.every(p => !p.price?.basis));
  const first = dataset[0];
  assert.equal(first.price.raw, '60$-70$');
  assert.equal(first.price.min, 60);
  assert.equal(first.price.currency, null);
  assert.match(first.price.source, /xlsx/);
  assert.equal(first.description.original, records[0].properties.description);
  assert.deepEqual(first.name.translations, {});
  assert.ok(dataset.some(p => p.price?.currency === 'USD'));
});

test('geographic coordinates, GeoJSON order and invalid source geometry', () => {
  assert.deepEqual(coordinates('26.77', ' 33.94 '), origin.point);
  assert.deepEqual(dataset[0].point, { lat: 26.765404, lng: 33.944777 });
  for (const value of [null, undefined, false, '', ' ', '0x20', [], NaN, Infinity, '27N']) {
    assert.equal(coordinates(value, 34), null);
  }
  assert.equal(coordinates(91, 34), null);
  assert.equal(coordinates(0, -181), null);
  assert.ok(!covered(coordinates(33.94, 26.77)));
  assert.ok(covered(coordinates(26.50, 34.08)));
  const invalid = structuredClone(records[0]);
  invalid.geometry.coordinates = [33, '26'];
  assert.throws(() => normalizePlaces([invalid]));
  assert.throws(() => normalizePlaces([records[0], records[0]]));
});

test('WGS84 against analytic equatorial arc and independently integrated Safaga meridian', () => {
  assert.ok(Math.abs(distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }) - 6378137 * Math.PI / 180) < 1e-6);
  assert.ok(Math.abs(distanceMeters(origin.point, { lat: 26.78, lng: 33.94 }) - 1107.99990760631) < 1e-6);
  assert.equal(distanceMeters(origin.point, origin.point), 0);
});

test('buffer is closed GeoJSON with positive exterior orientation and geodesic vertices', () => {
  const [ring] = bufferPolygon(origin.point, 5000).coordinates;
  assert.equal(ring.length, 129);
  assert.deepEqual(ring.at(-1), ring[0]);
  assert.ok(ring[0][1] > origin.point.lat);
  let area = 0;
  for (let i = 0; i < 128; i++) {
    const [lng, lat] = ring[i];
    assert.ok(Math.abs(distanceMeters(origin.point, { lat, lng }) - 5000) < 1e-6);
    area += lng * ring[i + 1][1] - lat * ring[i + 1][0];
  }
  assert.ok(area > 0);
  assert.throws(() => bufferPolygon(origin.point, NaN));
});

// Independent WGS84 meridian arc: integrate a(1-e²)/(1-e²sin²φ)^(3/2) by Simpson
// quadrature, bisect latitude at each target distance north of 26.77°, fixed longitude.
const boundaryLats = [26.77090252773059, 26.774512637503157, 26.779025272131676, 26.78805053276345,
  26.797075781892694, 26.80610101951674, 26.815126245632932];
assert.deepEqual(presets, [100, 500, 1000, 2000, 3000, 4000, 5000]);
for (const [index, meters] of presets.entries()) {
  for (const kind of ['hotel', 'activity']) {
    test(`${kind}, ${meters} m includes exact boundary and excludes a point 1.1 mm outside`, () => {
      const lat = boundaryLats[index];
      const places = [fixture('in', kind, lat - 1e-8), fixture('edge', kind, lat), fixture('out', kind, lat + 1e-8),
        fixture('other', kind === 'hotel' ? 'activity' : 'hotel', lat)];
      assert.deepEqual(ids(candidates(places, origin, kind, radius(meters))), ['in', 'edge']);
    });
  }
}

test('validated custom radius and origin guards', () => {
  assert.equal(radiusMeters('733.25'), 733.25);
  for (const invalid of ['', NaN, '100 metres', 0, -1, Infinity, '0x40', 150001]) assert.equal(radiusMeters(invalid), null);
  assert.throws(() => candidates(sample, null, 'all', radius(500)));
  assert.throws(() => candidates(sample, { ...origin, point: { lat: 1, lng: 2 } }, 'all', radius(500)));
  assert.throws(() => candidates(sample, origin, 'all', radius(-1)));
  assert.equal(act(initial, road('direct', 'fastest-time')), initial);
  assert.equal(act(initial, { type: 'category', category: 'all' }), initial);
});

test('all categories, subgroup, future hospital adapter, empty and same-coordinate cases', () => {
  const hc = fixture('hospital-fixture', 'hospital', 26.77);
  const places = [...sample, hc];
  assert.equal(candidates(places, origin, 'all', radius(1000)).length, 5);
  assert.deepEqual(ids(candidates(places, origin, 'hospital', radius(1000))), ['hospital-fixture']);
  assert.deepEqual(ids(candidates(places, origin, 'water', radius(1000))), ['a1', 'a2']);
  assert.deepEqual(candidates(sample, origin, 'hospital', radius(1000)), []);
  const colocated = candidates([hc, { ...hc, uid: 'peer' }], { ...origin, method: 'place', uid: hc.uid }, 'all', radius(1));
  assert.deepEqual(ids(colocated), ['peer']);
  assert.equal(colocated[0].meters, 0);
  const empty = results('hospital');
  assert.equal(act(empty, { type: 'nearest' }), empty);
  assert.equal(act(empty, road('direct', 'fastest-time')), empty);
});

test('deterministic numeric and missing ties use UID independently of input order', () => {
  const rows = sample.slice(0, 3).map(place => ({ place, meters: 100 }));
  for (const by of ['geographic', 'rating', 'driving-distance', 'driving-duration']) {
    assert.deepEqual(ids(rank(rows.toReversed(), { by })), ['a1', 'h1', 'h2']);
  }
  assert.deepEqual(ids(rank(results('hotel').view.rows, geo)), ['h2', 'h1']);
  assert.deepEqual(rank(rows, { by: 'driving-distance' }).map(r => r.value), [null, null, null]);
});

test('cost sorting requires matching currency, billing unit and service; missing sorts last', () => {
  const p = normalizePlaces([sample[0].source], { h1: 60 })[0];
  assert.equal(p.price.source, 'personal-quote');
  function price(uid, min, basis) { return { ...p, uid, price: { ...p.price, min, basis } }; }
  const places = [p, price('cheaper', 40, nightlyUSD), price('other-currency', 1, { ...nightlyUSD, currency: 'EGP' }),
    price('activity', 1, { ...nightlyUSD, service: 'diving' }), price('hourly', 1, { ...nightlyUSD, unit: 'hour' }),
    price('unit-unknown', 1, null), dataset[0]];
  const sorted = rank(places.map(place => ({ place, meters: 1 })), { by: 'cost', basis: nightlyUSD });
  assert.deepEqual(sorted.map(r => r.value), [40, 60, null, null, null, null, null]);
  assert.equal(sorted[0].place.uid, 'cheaper');
});

test('rating uses rating scale, with missing values last', () => {
  const rows = [null, { value: 4.8, scale: 5 }, { value: 9, scale: 10 }].map((rating, i) =>
    ({ place: { ...sample[i], rating }, meters: 100 }));
  assert.deepEqual(rank(rows, { by: 'rating' }).map(r => r.value), [.96, .9, null]);
});

test('manual, map and GPS origins validate coverage; denied GPS recovers through entry', () => {
  const id = Symbol();
  const waiting = act(initial, { type: 'gps-start', id });
  for (const problem of ['denied', 'timeout', 'gps-unavailable']) {
    const error = act(waiting, { type: 'gps-error', id, problem });
    assert.equal(error.problem, problem);
    assert.equal(act(error, point).view.origin.method, 'manual');
  }
  assert.equal(act(waiting, { type: 'gps-fix', id, ...origin.point }).view.origin.method, 'gps');
  assert.equal(act(waiting, { type: 'gps-fix', id, lat: 0, lng: 0 }).problem, 'coverage');
  const mapPoint = { ...point, method: 'map' };
  assert.equal(act(initial, mapPoint), initial);
  assert.equal(start({ type: 'map-pick' }, mapPoint).view.origin.method, 'map');
  assert.equal(start({ type: 'map-pick' }, { ...mapPoint, lat: 1 }).problem, 'coverage');
  assert.equal(start({ ...point, lng: '' }).problem, 'coordinate');
  assert.equal(start({ type: 'place-origin', uid: 'absent' }).view.step, 'origin');
});

test('origin replacement, direct geographic discovery, back history and reset', () => {
  let s = results('hotel');
  assert.equal(s.view.scope.meters, 1000);
  assert.equal(act(s, select('a1')), s);
  assert.equal(act(s, road('selected', 'shortest-distance')), s);
  assert.equal(act(s, { type: 'radius', meters: 0 }).problem, 'radius');
  s = act(s, { type: 'nearest' });
  assert.equal(s.view.destination.uid, 'h2');
  s = resolve(s);
  const previous = s.view;
  s = act(s, { type: 'replace' });
  assert.equal(s.view.step, 'origin');
  assert.deepEqual(act(s, { type: 'back' }).view, previous);
  s = act(s, { type: 'place-origin', uid: 'a1' });
  assert.equal(s.view.origin.uid, 'a1');
  s = act(s, { type: 'reset' });
  assert.equal(s.view.step, 'origin');
  assert.deepEqual(s.history, []);
  assert.equal(s.gpsId, null);
});

for (const kind of ['hotel', 'activity']) {
  const id = kind === 'hotel' ? 'h1' : 'a1';
  for (const objective of objectives) {
    test(`${kind} direct and explicit requests retain independent targets · ${objective}`, () => {
      const s = results(kind);
      const direct = act(s, road('direct', objective));
      assert.deepEqual(direct.view.route.request.destinations.map(p => p.uid), ids(s.view.rows));
      assert.equal(direct.view.destination, null);
      assert.equal(resolve(direct).view.destination.uid, objective === 'fastest-time' ? id : id.replace('1','2'));
      const explicit = act(act(s, select(id)), road('selected', objective));
      assert.deepEqual(explicit.view.route.request.destinations.map(p => p.uid), [id]);
      assert.equal(resolve(explicit).view.destination.uid, id);
    });
    for (const mode of ['radius', 'nearest-road']) {
      test(`${kind} becomes the origin · ${mode} · ${objective} · fixture only`, () => {
        const selected = act(results(kind), select(id));
        let s = act(selected, { type: 'cross', mode });
        assert.equal(s.view.origin.uid, id);
        assert.deepEqual(s.view.origin.point, selected.view.destination.point);
        assert.equal(s.view.category, kind === 'hotel' ? 'activity' : 'hotel');
        if (mode === 'radius') {
          s = act(s, { type: 'radius', meters: '550.5' });
          assert.equal(s.view.scope.meters, 550.5);
          for (const row of s.view.rows)
            assert.equal(row.meters, distanceMeters(selected.view.destination.point, row.place.point));
          // These opposing-category candidates are outside 550.5 m of the initial origin.
          assert.ok(s.view.rows.some(row => distanceMeters(origin.point, row.place.point) > 550.5));
        } else {
          assert.equal(s.view.scope.kind, 'nearest-road');
          assert.equal(act(s, { type: 'radius', meters: 200 }), s);
          if (kind === 'activity') assert.ok(ids(s.view.rows).includes('outside'));
        }
        s = act(s, road('direct', objective));
        const winner = resolve(s);
        assert.equal(s.view.route.request.originUid, id);
        assert.deepEqual(s.view.route.request.origin, selected.view.destination.point);
        assert.equal(winner.view.destination.uid, (kind === 'hotel' ? 'a' : 'h') + (objective === 'fastest-time' ? '1' : '2'));
        const next = act(winner, { type: 'cross', mode: 'radius' });
        const returning = act(next, road('direct', objective === 'fastest-time' ? 'shortest-distance' : 'fastest-time'));
        assert.equal(returning.view.route.request.originUid, winner.view.destination.uid);
        assert.notEqual(returning.view.route.request.objective, objective);
        assert.equal(resolve(returning).view.destination.kind, kind);
        assert.deepEqual(act(next, { type: 'back' }).view, winner.view);
      });
    }
  }
}

test('ranking consumes only requested validated road metrics and survives selection', () => {
  for (const [by, values] of [['driving-distance', [600, 900]], ['driving-duration', [60, 90]]]) {
    const s = act(results('hotel'), { type: 'rank', ranking: { by } });
    assert.ok(orderedResults(s.view).every(r => r.value === null));
    const measured = resolve(s);
    assert.equal(measured.view.rankingMetrics.provider, 'test-fixture');
    assert.deepEqual(orderedResults(measured.view).map(r => r.value), values);
    assert.deepEqual(orderedResults(act(measured, select('h1')).view).map(r => r.value), values);
  }
});

test('incomplete, duplicate, malformed or mismatched road batches cannot select a winner', () => {
  const s = act(results('hotel'), road('direct', 'fastest-time'));
  const r = s.view.route.request, valid = fixtureResponse(r), first = valid.outcomes[0];
  for (const invalid of [null, {}, { ...valid, requestId: -1 }, { ...valid, provider: '' }, { ...valid, objective: 'shortest-distance' },
    { ...valid, outcomes: [first] }, { ...valid, outcomes: [first, first] },
    ...[null, { uid: 'other', metrics: null }, { uid: 'h2', metrics: { meters: Infinity, seconds: 2 } },
      { uid: 'h2', metrics: { meters: 2, seconds: -1 } }].map(row => ({ ...valid, outcomes: [first, row] }))]) {
    assert.equal(acceptMetrics(r, invalid), null);
  }
  const bad = act(s, { type: 'response', id: r.id, payload: {} });
  assert.equal(bad.problem, 'metrics');
  assert.equal(bad.view.destination, null);
  assert.equal(resolve(act(bad, road('direct', 'fastest-time'))).view.destination.uid, 'h1');
  delete valid.path;
  for (const row of valid.outcomes) row.metrics = null;
  const disconnected = act(s, { type: 'response', id: r.id, payload: valid });
  assert.equal(disconnected.problem, 'unreachable');
  assert.equal(disconnected.view.destination, null);
});

test('stale GPS successes and errors are ignored after replacement and retry', () => {
  const id = Symbol();
  const waiting = start({ type: 'gps-start', id });
  for (const state of [act(waiting, point), act(waiting, { type: 'reset' }), act(waiting, { type: 'gps-start', id: Symbol() })]) {
    assert.equal(act(state, { type: 'gps-fix', id, ...origin.point }), state);
    assert.equal(act(state, { type: 'gps-error', id, problem: 'denied' }), state);
  }
});

test('selecting another nearby place reroutes the original origin by shortest distance', () => {
  const originAction = { type: 'place-origin', uid: 'h1' };
  const nearby = start(originAction, { type: 'radius', meters: 450 });
  assert.equal(nearby.view.category, 'all');
  assert.equal(nearby.view.scope.meters, 450);
  const first = act(nearby, select('h2'));
  const second = act(first, select('a1'));
  const request = second.view.route.request;
  assert.equal(request.objective, 'shortest-distance');
  assert.equal(request.originUid, 'h1');
  assert.deepEqual(request.destinations.map(row => row.uid), ['a1']);
  assert.equal(act(second, {
    type: 'response', id: first.view.route.request.id, payload: fixtureResponse(first.view.route.request),
  }), second);
  assert.equal(resolve(second).view.route.metrics.path.uid, 'a1');
});

test('late road responses are ignored after radius, objective, origin, back, reset and replay', () => {
  const s = act(results('hotel'), road('direct', 'fastest-time'));
  const r = s.view.route.request;
  const response = { type: 'response', id: r.id, payload: fixtureResponse(r) };
  const changed = act(s, { type: 'radius', meters: 500 });
  for (const next of [changed, act(changed, { type: 'back' }), act(s, road('direct', 'shortest-distance')),
    act(s, { type: 'replace' }), act(s, { type: 'back' }), act(s, { type: 'reset' }), act(s, response)]) {
    assert.equal(act(next, response), next);
  }
});

for (const category of ['hotel', 'activity']) {
  test(`empty ${category} search retains origin and recovers by widening radius`, () => {
    const empty = act(results(category), { type: 'radius', meters: 100 });
    assert.deepEqual(empty.view.rows, []);
    assert.equal(empty.view.destination, null);
    assert.equal(act(empty, road('direct', 'fastest-time')), empty);
    const widened = act(empty, { type: 'radius', meters: 1000 });
    assert.ok(widened.view.rows.length > 0);
    assert.deepEqual(widened.view.origin, empty.view.origin);
  });
}

test('invalid enriched costs and ratings remain unavailable', () => {
  const p = normalizePlaces([sample[0].source], { h1: 60 })[0];
  for (const price of [{ ...p.price, currency: 'EGP' }, { ...p.price, min: NaN }, { ...p.price, min: -1 }]) {
    assert.equal(rank([{ place: { ...p, price }, meters: 1 }], { by: 'cost', basis: nightlyUSD })[0].value, null);
  }
  for (const rating of [{ value: 6, scale: 5 }, { value: 0, scale: 0 }, { value: NaN, scale: 5 }]) {
    assert.equal(rank([{ place: { ...p, rating }, meters: 1 }], { by: 'rating' })[0].value, null);
  }
});

test('equal road metrics resolve by UID despite reversed provider response order', () => {
  const s = act(results('hotel'), road('direct', 'fastest-time'));
  const r = s.view.route.request;
  const payload = fixtureResponse(r);
  payload.outcomes.reverse();
  for (const row of payload.outcomes) row.metrics = { meters: 100, seconds: 10 };
  assert.equal(act(s, { type: 'response', id: r.id, payload }).view.destination.uid, 'h1');
});
