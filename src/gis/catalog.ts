import type { BaseLang } from '../locales';
import type { Group, Lang, Place, PlaceProperties } from '../types';
import { spotlightFor } from '../data/publicSpotlights.ts';
import { mediaForPlace, type MediaAsset } from '../lib/media.ts';
import { displayName } from '../lib/presentation.ts';
import prices from '../data/venue-prices.json' with { type: 'json' };
import { covered, coordinates, type Coordinates } from './geography.ts';

export type Kind = PlaceProperties['kind'];
export type Category = Kind | Group | 'all';
export interface LocalizedText {
  original: string | null;
  translations: Partial<Record<Lang, string>>;
}
export interface CostBasis {
  currency: string;
  unit: 'night' | 'person' | 'session' | 'hour' | 'day' | 'package';
  service: string;
}
export interface Price {
  raw: string;
  min: number | null;
  max: number | null;
  currency: string | null;
  basis: CostBasis | null;
  source: string;
}
export interface PublishedPrice extends CostBasis {
  min: number;
  max: number;
  source: string;
  date: string;
  terms: Record<BaseLang, string>;
}
export const publishedPrices: Readonly<Partial<Record<string, readonly PublishedPrice[]>>> = prices as Record<string, PublishedPrice[]>;
export const nightlyUSD: CostBasis = { currency: 'USD', unit: 'night', service: 'accommodation' };

export interface DomainPlace {
  uid: string;
  point: Coordinates;
  kind: Kind;
  group: Group;
  subcategory: string | null;
  name: LocalizedText;
  description: LocalizedText;
  source: Place;
  images: { workbookReference: string | null; venuePhotos: readonly MediaAsset[] };
  rating: { value: number; scale: number; provider: string; url: string; date: string; reviews: number } | null;
  price: Price | null;
  publishedPrices?: readonly PublishedPrice[];
}

function workbookPrice(place: Place): Price | null {
  const raw = place.properties.price;
  if (!raw) return null;
  const numericRange = raw.replace(/USD|\$/gi, '').trim();
  const amounts = /^\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?$/.test(numericRange)
    ? numericRange.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [] : [];
  // These source rows omit a billing unit, even when an amount and currency are given.
  return {
    raw, min: amounts.length ? Math.min(...amounts) : null, max: amounts.length ? Math.max(...amounts) : null,
    currency: /\bUSD\b/i.test(raw) ? 'USD' : null, basis: null,
    source: `${place.properties.sourceFile} · ${place.properties.sourceRow}`,
  };
}

export function normalizePlaces(records: readonly Place[], quotes: Readonly<Record<string, number>> = {}): DomainPlace[] {
  const seen = new Set<string>();
  return records.map(source => {
    const p = source.properties;
    const [lng, lat] = source.geometry.coordinates;
    const point = coordinates(lat, lng);
    if (!point || !covered(point) || typeof lat !== 'number' || typeof lng !== 'number' ||
        source.geometry.type !== 'Point' || source.geometry.coordinates.length !== 2 ||
        !p.uid || seen.has(p.uid)) throw new Error('Invalid place geometry or identity');
    seen.add(p.uid);
    const snapshot = spotlightFor(p.sourceId);
    const quote = quotes[p.uid];
    return {
      uid: p.uid, point, kind: p.kind, group: p.group, subcategory: p.category,
      name: { original: displayName(source), translations: { ...(p.nameAr && { ar: p.nameAr }), ...(p.nameEn && { en: p.nameEn }) } },
      description: { original: p.description, translations: {} }, source,
      images: { workbookReference: p.photoRef, venuePhotos: mediaForPlace(p.uid) },
      rating: snapshot?.kind === p.kind ? {
        value: snapshot.rating, scale: 5, provider: snapshot.provider, reviews: snapshot.reviews,
        date: '2026-11-04', url: snapshot.url,
      } : null,
      publishedPrices: publishedPrices[p.uid],
      price: p.kind === 'hotel' && Number.isFinite(quote) && quote > 0
        ? { raw: String(quote), min: quote, max: quote, currency: 'USD', basis: nightlyUSD, source: 'personal-quote' }
        : workbookPrice(source),
    };
  });
}
