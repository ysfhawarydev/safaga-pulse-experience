import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const data = JSON.parse(readFileSync(resolve(root, 'src/data/locations.geojson'), 'utf8'));
const features = data.features ?? [];
const ids = new Set();
let invalid = 0;
for (const feature of features) {
  const id = feature.properties?.uid;
  const coordinates = feature.geometry?.coordinates;
  if (!id || ids.has(id) || feature.geometry?.type !== 'Point' || !Array.isArray(coordinates) || coordinates.length !== 2 || coordinates.some((number) => !Number.isFinite(number))) invalid++;
  ids.add(id);
}
const activity = features.filter((feature) => feature.properties.kind === 'activity').length;
const hotels = features.filter((feature) => feature.properties.kind === 'hotel').length;
console.log(`GeoJSON: ${features.length} places (${activity} activities, ${hotels} hotels).`);
if (features.length !== 95 || activity !== 45 || hotels !== 50 || invalid > 0) {
  console.error(`Invalid dataset shape: ${invalid} invalid or duplicate entries.`);
  process.exitCode = 1;
} else {
  console.log('Dataset integrity OK: all 95 points have unique UIDs and numeric coordinates.');
}
