import { applyCoordinateCorrection } from '../data/corrections';
import type { Lang, Place } from '../types';
import { distanceMeters } from '../gis/geography';

export const activityIds = ['activity-026', 'activity-019', 'activity-004', 'activity-016', 'activity-025'];
export const marineIds = ['activity-026', 'activity-004', 'activity-025'];
export const stayIds = ['hotel-018', 'hotel-019', 'hotel-010', 'hotel-006'];

export function selectPlaces(places: readonly Place[], ids: readonly string[]) {
  const byId = new Map(places.map(place => [place.properties.uid, place]));
  return ids.map(id => {
    const place = byId.get(id);
    if (!place) throw new Error('Missing expedition place ' + id);
    return applyCoordinateCorrection(place);
  });
}

export function atlasPlace(uid: string) {
  return '#/explorer?place=' + encodeURIComponent(uid);
}

export function coordinatesText(place: Place) {
  const [lng, lat] = place.geometry.coordinates;
  return `${lat.toFixed(4)}° N · ${lng.toFixed(4)}° E`;
}

export function shortDistance(meters: number, lang: Lang) {
  const km = meters >= 1000;
  return new Intl.NumberFormat(lang, {
    style: 'unit', unit: km ? 'kilometer' : 'meter', unitDisplay: 'short', maximumFractionDigits: km ? 2 : 0,
  }).format(km ? meters / 1000 : meters);
}

export function nearestActivity(stay: Place, activities: readonly Place[]) {
  const [lng, lat] = stay.geometry.coordinates;
  const nearby = activities.map(place => {
    const [east, north] = place.geometry.coordinates;
    return { place, distance: distanceMeters({ lng, lat }, { lng: east, lat: north }) };
  });
  return nearby.sort((a, b) => a.distance - b.distance)[0];
}
