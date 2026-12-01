import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { facilityPlace } from '../src/data/facilities.ts';
import { applyCoordinateCorrection } from '../src/data/corrections.ts';
import { normalizePlaces, nightlyUSD } from '../src/gis/catalog.ts';
import { covered, distanceMeters } from '../src/gis/geography.ts';
import { candidates, rank } from '../src/gis/search.ts';
import { initial, transition } from '../src/gis/exploration.ts';
import { RoadNetwork } from '../src/gis/roads/network.ts';
import { markerPhoto } from '../src/lib/media.ts';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const originals = read('src/data/locations.geojson').features;
const osm = read('src/data/safaga-facilities.json');
const local = read('src/data/local-facilities.json');
const corrections = read('src/data/coordinate-corrections.json');
const images = read('src/data/venue-images.json');
const placeDetails = read('src/data/place-details.json');
const restStops = read('src/data/rest-stops.json');
const fixtures = [...osm, ...local, ...restStops];
const catalog = normalizePlaces([...originals.map(applyCoordinateCorrection), ...fixtures.map(facilityPlace)]);
const byUid = new Map(catalog.map(place => [place.uid, place]));
const date = /^20\d\d-\d\d-\d\d$/;
const https = value => assert.equal(new URL(value).protocol, 'https:');
const nameKey = name => name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

test('workbooks, original features and graph are byte-identical to Task 5', () => {
  const hashes = {
    'src/data/locations.geojson': '2ac32d07d2b62fc46a9378f3181be07e4311e4127a05113ab062582512ab9b81',
    'source-excel/Safaga_Data(1).xlsx': '584dd306d853d51ad8e42233b80dea2bfd5aa5bccaa65676dfc6ee0a35f66a18',
    'source-excel/Safaga_hotels(1).xlsx': '9142ef935ff846e1dfecf51f14c65c682b041a26b6d0801c2766b18b6d18b007',
    'src/gis/roads/safaga.json.gz': '6594a2c3d212e2ac0f3a446616462ad67ead1e63e7453d6022177b4c95c57d09',
    'docs/references/workflow-01.png': '0811d2ad8cf66c6d6abe3ce2865eca536df23b57af498766649e243eb110d169',
    'docs/references/workflow-02.png': 'ff7297ee77a97194c3d457fe6e2e2878a146304ce8ffd8d72ef3654f0251ac05',
  };
  for (const [path, expected] of Object.entries(hashes)) {
    assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), expected, path);
  }
  assert.equal(catalog.filter(place => place.kind === 'hotel').length, 50);
  assert.equal(catalog.filter(place => place.kind === 'activity').length, 45);
  assert.equal(catalog.length, byUid.size);
  for (const original of originals) {
    assert.deepEqual(byUid.get(original.properties.uid).source.properties, original.properties);
  }
});

test('corrections preserve original coordinates and provide separate evidence', () => {
  assert.equal(corrections.length, new Set(corrections.map(item => item.uid)).size);
  for (const record of corrections) {
    const place = byUid.get(record.uid);
    assert.ok(place && covered(place.point));
    assert.deepEqual(place.source.geometry.coordinates, record.point);
    assert.notDeepEqual(record.original, record.point);
    assert.match(record.date, date);
    for (const url of [record.source, record.corroboration]) https(url);
    for (const lang of ['en', 'ar']) assert.ok(record.accuracy[lang] && record.reason[lang]);
  }
});

test('researched facts are attached to known places and retain bilingual source attribution', () => {
  const sourcedFields = new Set(['category', 'activity', 'price', 'duration', 'hours', 'locationNote']);
  for (const [uid, details] of Object.entries(placeDetails)) {
    assert.ok(byUid.has(uid), uid);
    assert.ok(Object.keys(details).length, uid);
    for (const [key, field] of Object.entries(details)) {
      if (key === 'booking') {
        https(field);
        continue;
      }
      assert.ok(sourcedFields.has(key), `${uid}: ${key}`);
      assert.ok(field.en.trim() && field.ar.trim(), `${uid}: ${key}`);
      https(field.source);
    }
  }
  assert.match(placeDetails['activity-013'].duration.en, /60 minutes/);
  assert.deepEqual(applyCoordinateCorrection(
    originals.find(place => place.properties.uid === 'activity-013'),
  ).geometry.coordinates, [33.8521691, 26.9909985]);
});

test('additional facilities have in-bounds distinct identities and category provenance', () => {
  const categories = {
    hospital: ['hospital'], clinic: ['clinic', 'hyperbaric clinic'], pharmacy: ['pharmacy'],
    restaurant: ['restaurant', 'cafe'], transport: ['ferry_terminal', 'bus_station', 'marina'],
    fuel: ['fuel'], service: ['police'], rest: ['roadside rest stop'],
  };
  for (const source of fixtures) {
    const place = byUid.get(source.uid);
    assert.ok(categories[place.kind]?.includes(place.subcategory), source.uid);
    assert.ok(covered(place.point));
    assert.equal(source.point.length, 2);
    assert.ok(source.accuracy && source.name && /^[\p{Script=Arabic}]/u.test(source.nameAr) && source.nameEn);
    assert.match(source.checkedOn, date);
    https(source.source);
    if (source.website) https(source.website);
    if (source.corroboration) https(source.corroboration);
    if (source.uid.startsWith('osm-')) {
      assert.equal(source.source, 'https://www.openstreetmap.org/' + source.uid.slice(4).replace('-', '/'));
    }
    for (const other of catalog) {
      if (other.uid === place.uid) continue;
      const quality = distanceMeters(place.point, other.point);
      assert.ok(quality > 1, `${other.uid} overlaps ${place.uid}`);
      const otherName = other.name.translations.en ?? other.name.original;
      assert.ok(quality > 250 || nameKey(otherName) !== nameKey(source.nameEn), `${other.uid} duplicates ${place.uid}`);
    }
  }
});

function dimensions(webp) {
  assert.equal(webp.toString('ascii', 0, 4), 'RIFF');
  assert.equal(webp.toString('ascii', 8, 12), 'WEBP');
  const format = webp.toString('ascii', 12, 16);
  if (format === 'VP8X') return [1 + webp.readUIntLE(24, 3), 1 + webp.readUIntLE(27, 3)];
  assert.equal(format, 'VP8 ');
  assert.equal(webp.readUIntBE(23, 3), 0x9d012a);
  return [webp.readUInt16LE(26) & 0x3fff, webp.readUInt16LE(28) & 0x3fff];
}

test('every thumbnail is attributed, linked to a place, sized correctly and budgeted', () => {
  const directory = 'public/photos/atlas';
  const paths = [];
  const seen = new Set();
  for (const image of images) {
    assert.ok(image.author && image.evidence && image.title && image.adaptation);
    assert.match(image.checkedOn, date);
    assert.equal(decodeURIComponent(new URL(image.sourceUrl).pathname), '/wiki/File:' + image.filename.replaceAll(' ', '_'));
    assert.match(image.licenseUrl, /^https:\/\/creativecommons.org\/licenses\/by(?:-sa)?\/[234]\.0(?:\/at)?\/$/);
    assert.match(image.license, /^CC BY(?:-SA)? [234]\.0(?: AT)?$/);
    for (const uid of image.uids) {
      assert.ok(byUid.has(uid) && !seen.has(uid));
      seen.add(uid);
      assert.equal(markerPhoto(uid).filename, image.filename);
    }
    for (const width of [128, 256]) {
      const name = `${image.marker}-${width}.webp`;
      const file = readFileSync(`${directory}/${name}`);
      assert.deepEqual(dimensions(file), [width, width * 11 / 16]);
      assert.ok(file.length < 32_000);
      paths.push(name);
    }
  }
  assert.deepEqual(readdirSync(directory).sort(), paths.sort());
  assert.equal(markerPhoto('safaga-central-hospital'), undefined);
});

test('published prices and rating snapshots keep provenance and incompatible units unavailable', () => {
  const nearby = catalog.map(place => ({ place, meters: 1 }));
  const ratings = rank(nearby, { by: 'rating' }).filter(row => row.value !== null);
  assert.equal(ratings.length, 8);
  for (const { place: { rating } } of ratings) {
    assert.match(rating.date, date);
    assert.ok(rating.value >= 0 && rating.value <= rating.scale && rating.reviews > 0);
    https(rating.url);
  }
  assert.equal(byUid.get('safaga-central-hospital').price, null);
  for (const place of catalog) for (const offer of place.publishedPrices ?? []) {
    assert.match(offer.date, date);
    https(offer.source);
    assert.ok(Number.isFinite(offer.min) && Number.isFinite(offer.max) && offer.min > 0 && offer.max >= offer.min);
    assert.ok(offer.currency && offer.unit && offer.service && offer.terms.en && offer.terms.ar);
  }
  const [boat, equipment] = byUid.get('activity-007').publishedPrices;
  const prices = basis => rank(nearby, { by: 'cost', basis }).filter(row => row.value !== null).map(row => row.value);
  assert.deepEqual(prices(boat), [58, 60, 66]);
  assert.deepEqual(prices(equipment), [25]);
  assert.deepEqual(prices(nightlyUSD), []);
});

test('facilities and both dedicated workflows use their respective candidates and normal routing', () => {
  const hospital = byUid.get('safaga-central-hospital');
  const origin = { method: 'manual', point: hospital.point };
  const scope = { kind: 'radius', meters: 5000 };
  assert.ok(candidates(catalog, origin, 'all', scope).some(row => row.place === hospital));
  for (const group of new Set(fixtures.map(place => place.group))) {
    const sample = catalog.find(place => place.kind === group);
    const rows = candidates(catalog, { ...origin, point: sample.point }, group, scope);
    assert.ok(rows.some(row => row.place === sample));
    assert.ok(rank(rows, { by: 'geographic' }).every(row => row.place.kind === group));
  }
  const next = (state, action) => transition(catalog, state, action);
  const atPlace = uid => next(initial, { type: 'place-origin', uid });
  for (const [uid, current, opposite] of [['hotel-003', 'hotel', 'activity'], ['activity-004', 'activity', 'hotel']]) {
    const explore = next(atPlace(uid), { type: 'category', category: opposite });
    const target = explore.view.rows[0].place;
    assert.ok(explore.view.rows.every(row => row.place.kind === opposite));
    const selected = next(explore, { type: 'select', uid: target.uid });
    const cross = next(selected, { type: 'cross', mode: 'nearest-road' });
    assert.equal(cross.view.origin.uid, target.uid);
    assert.ok(cross.view.rows.every(row => row.place.kind === current));
  }
  let state = next(atPlace(hospital.uid), { type: 'category', category: 'all' });
  state = next(state, { type: 'radius', meters: 5000 });
  state = next(state, { type: 'rank', ranking: { by: 'driving-duration' } });
  const graph = new RoadNetwork(JSON.parse(gunzipSync(readFileSync('src/gis/roads/safaga.json.gz'))));
  const result = graph.measure(state.view.route.request);
  assert.ok(result.outcomes.some(row => row.metrics && fixtures.some(place => place.uid === row.uid)));
  const offshore = graph.measure({
    id: 2, origin: hospital.point, objective: 'shortest-distance', purpose: 'selected',
    destinations: [{ uid: 'activity-047', point: byUid.get('activity-047').point }],
  });
  assert.equal(offshore.outcomes[0].metrics, null);
});

test('rest stops are selectable and have actual road routes from Safaga', () => {
  const graph = new RoadNetwork(JSON.parse(gunzipSync(readFileSync('src/gis/roads/safaga.json.gz'))));
  const origin = { lat: 26.7692, lng: 33.9367 };
  const scoped = candidates(catalog, { method: 'manual', point: origin }, 'rest', { kind: 'radius', meters: 60000 });
  assert.deepEqual(new Set(scoped.map(row => row.place.uid)), new Set(restStops.map(stop => stop.uid)));
  for (const { place } of scoped) {
    const result = graph.measure({
      id: 1, origin, objective: 'shortest-distance', purpose: 'selected',
      destinations: [{ uid: place.uid, point: place.point }],
    });
    assert.ok(result.outcomes[0]?.metrics?.meters > 0, place.uid);
    assert.equal(result.path?.uid, place.uid);
  }
});
