import type { FacilityGroup, Place } from '../types.ts';

export interface Facility {
  uid: string;
  group: FacilityGroup;
  subcategory: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  point: [number, number];
  accuracy: string;
  source: string;
  checkedOn: string;
  address?: string;
  website?: string;
  contact?: string;
  hours?: string;
  corroboration?: string;
}

export function facilityPlace(record: Facility): Place {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: record.point },
    properties: {
      uid: record.uid, sourceId: record.uid, group: record.group, kind: record.group,
      category: record.subcategory, name: record.name, nameAr: record.nameAr, nameEn: record.nameEn,
      address: record.address, website: record.website, checkedOn: record.checkedOn,
      corroboration: record.corroboration,
      contact: record.contact ?? null, hours: record.hours ?? null,
      coordinateQuality: record.accuracy, sourceUrl: record.source,
      sourceFile: record.uid.startsWith('osm-') ? 'OpenStreetMap · ODbL 1.0' : record.group === 'rest' ? 'Google Maps' : 'Wikivoyage · CC BY-SA 4.0', sourceRow: null,
      activityType: null, price: null, description: null, photoRef: null, verified: null,
      verificationStatus: null, jsonFileRef: null, sharedCoordinateCount: 1,
    },
  };
}
