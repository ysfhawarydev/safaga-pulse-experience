import type { Feature, FeatureCollection, Point } from 'geojson';

export type { Lang } from './locales';
export type MapStyle = 'streets' | 'light' | 'dark' | 'satellite';
export type FacilityGroup = 'hospital' | 'clinic' | 'pharmacy' | 'restaurant' | 'transport' | 'fuel' | 'service' | 'rest';
export type Group = FacilityGroup | 'hotel' | 'water' | 'wind' | 'boat' | 'leisure' | 'nature' | 'port';
export type GroupFilter = 'all' | Group;

export interface PlaceProperties {
  uid: string;
  sourceId: string | null;
  name: string;
  nameAr?: string;
  nameEn?: string;
  address?: string;
  website?: string;
  checkedOn?: string;
  corroboration?: string;
  kind: 'hotel' | 'activity' | FacilityGroup;
  group: Group;
  category: string | null;
  activityType: string | null;
  price: string | null;
  hours: string | null;
  description: string | null;
  contact: string | null;
  photoRef: string | null;
  sourceUrl: string | null;
  verified: boolean | null;
  verificationStatus: string | null;
  jsonFileRef: string | null;
  sourceFile: string;
  sourceRow: number | null;
  coordinateQuality: string | null;
  sharedCoordinateCount: number;
}

export type Place = Feature<Point, PlaceProperties>;
export type PlacesCollection = FeatureCollection<Point, PlaceProperties>;
