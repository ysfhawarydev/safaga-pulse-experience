import type { Feature, FeatureCollection, Point } from 'geojson';

export type Lang = 'en' | 'ar';
export type MapStyle = 'streets' | 'light' | 'dark' | 'satellite';
export type Group = 'hotel' | 'water' | 'wind' | 'boat' | 'leisure' | 'nature' | 'port';
export type GroupFilter = 'all' | Group;

export interface PlaceProperties {
  uid: string;
  sourceId: string | null;
  name: string;
  kind: 'hotel' | 'activity';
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
  sourceRow: number;
  coordinateQuality: string | null;
  sharedCoordinateCount: number;
}

export type Place = Feature<Point, PlaceProperties>;
export type PlacesCollection = FeatureCollection<Point, PlaceProperties>;
