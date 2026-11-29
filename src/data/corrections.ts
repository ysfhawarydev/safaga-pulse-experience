import type { Place } from '../types.ts';
import corrections from './coordinate-corrections.json' with { type: 'json' };
import { covered } from '../gis/geography.ts';

const byUid = new Map(corrections.map(record => [record.uid, record]));
export const correctionFor = (uid: string) => byUid.get(uid);

export function applyCoordinateCorrection(place: Place): Place {
  const correction = correctionFor(place.properties.uid);
  if (!correction) return place;
  const [lng, lat] = correction.point;
  if (!covered({ lng, lat }) || correction.original.length !== 2
      || !correction.original.every((n, index) => place.geometry.coordinates[index] === n)) {
    throw new Error(`Invalid coordinate correction for ${place.properties.uid}`);
  }
  return { ...place, geometry: { type: 'Point', coordinates: [lng, lat] } };
}
