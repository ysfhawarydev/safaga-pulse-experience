import rawGeoJSON from '../data/locations.geojson?raw';
import { researchForPlace } from '../data/place-details';
import { publishedPrices } from '../gis/catalog';
import type { Group, GroupFilter, Place, PlacesCollection } from '../types';

const parsed: unknown = JSON.parse(rawGeoJSON);
const collection = parsed as PlacesCollection;

// Dataset is generated from the two original Excel spreadsheets.
// Coordinates remain [longitude, latitude] — do not swap them.
export const places: Place[] = collection.features;

export const groups: Group[] = ['hotel', 'water', 'wind', 'boat', 'leisure', 'nature', 'port'];

export interface Filters {
  search: string;
  group: GroupFilter;
  verifiedOnly: boolean;
  pricedOnly: boolean;
}

export function filterPlaces(source: Place[], filters: Filters): Place[] {
  const q = filters.search.trim().toLocaleLowerCase();
  return source.filter(({ properties: p }) => {
    if (filters.group !== 'all' && p.group !== filters.group) return false;
    // Hotel spreadsheet does not provide verification status.
    if (filters.verifiedOnly && !(p.kind === 'activity' && p.verified === true)) return false;
    if (filters.pricedOnly && !p.price?.trim() && !publishedPrices[p.uid]?.length
      && !/(?:€|\bEUR\b|\bUSD\b|\bEGP\b)/.test(researchForPlace(p.uid)?.price?.en ?? '')) return false;
    if (!q) return true;
    return [p.name, p.nameAr, p.nameEn, p.address, p.sourceId, p.category, p.activityType, p.description]
      .some((value) => value?.toLocaleLowerCase().includes(q));
  });
}

export function asCollection(items: Place[]): PlacesCollection {
  return { type: 'FeatureCollection', features: items };
}

export function findCoordinateNeighbors(selected: Place, records = places): Place[] {
  const [lng, lat] = selected.geometry.coordinates;
  return records.filter(({ geometry }) =>
    geometry.coordinates[0] === lng && geometry.coordinates[1] === lat,
  );
}

export function googleMapsDirectionsUrl(place: Place): string {
  const [lng, lat] = place.geometry.coordinates;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function googleMapsPlaceUrl(place: Place): string {
  const [lng, lat] = place.geometry.coordinates;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
}
