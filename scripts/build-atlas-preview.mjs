// Input packs are the nine OpenFreeMap PBFs named coast-9-{x}-{y}.pbf.
// See docs/ARCHITECTURE.md for the snapshot, extent and ODbL attribution.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

const directory = process.argv[2];
if (!directory) throw Error('Pass a directory containing the nine regional OpenFreeMap vector tiles.');
const features = [];
// Simplify the regional preview only. Full street tiles and route geometry are separate.
function simplify(points) {
  const first = points[0], last = points.at(-1);
  if (points.length < 3) return points;
  const [dx, dy] = [last[0] - first[0], last[1] - first[1]];
  const squaredLength = dx * dx + dy * dy;
  let distance = .00055 ** 2, index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const fraction = squaredLength ? Math.max(0, Math.min(((x - first[0]) * dx + (y - first[1]) * dy) / squaredLength, 1)) : 0;
    const squared = (x - first[0] - fraction * dx) ** 2 + (y - first[1] - fraction * dy) ** 2;
    if (squared > distance) { distance = squared; index = i; }
  }
  return index ? [...simplify(points.slice(0, index + 1)).slice(0, -1), ...simplify(points.slice(index))] : [first, last];
}
function ring(points) {
  const reduced = simplify(points);
  return reduced.length >= 4 ? reduced : points;
}
function reduce({ type, coordinates }) {
  if (type === 'MultiPolygon') coordinates = coordinates.map(polygon => polygon.map(ring));
  else if (type === 'Polygon') coordinates = coordinates.map(ring);
  else if (type === 'MultiLineString') coordinates = coordinates.map(simplify);
  else if (type === 'LineString') coordinates = simplify(coordinates);
  return { type, coordinates };
}
const round = value => Number(value.toFixed(5));
const major = new Set(['motorway', 'trunk', 'primary']);
const tiles = new Map();
for (const x of [303, 304, 305]) for (const y of [215, 216, 217]) {
  const name = `coast-9-${x}-${y}.pbf`;
  const input = readFileSync(join(directory, name));
  tiles.set(name, createHash('sha256').update(input).digest('hex'));
  const { layers } = new VectorTile(new PbfReader(input));
  for (const [name, layer] of [['water', layers.water], ['roads', layers.transportation]]) {
    if (!layer) continue;
    for (let index = 0; index < layer.length; index++) {
      const feature = layer.feature(index);
      if (name === 'water' ? feature.properties.class !== 'ocean' : !major.has(feature.properties.class)) continue;
      const { geometry } = feature.toGeoJSON(x, y, 9);
      const rounded = JSON.parse(JSON.stringify(reduce(geometry), (_key, value) => typeof value === 'number' ? round(value) : value));
      features.push({ type: 'Feature', properties: { layer: name }, geometry: rounded });
    }
  }
}
writeFileSync('src/atlas/coastal-preview.geojson', JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
console.log(Object.fromEntries(tiles), features.length);
