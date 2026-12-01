import { translate } from '../locales';
import {
  Anchor, BedDouble, Bus, Coffee, createLucideIcon, Cross, Droplets, Fish, Fuel, Landmark, Mountain, Pill, Sailboat,
  TreePine, Utensils, Waves, Wind,
} from 'lucide-react';
import type { Lang } from '../types';

const DiveMask = createLucideIcon('DiveMask', [
  ['path', { d: 'M3 11c0-2 1.5-3 3-3h10c2 0 3 1 3 3v3c0 2-1 3-3 3h-2l-2-2h-2l-2 2H6c-2 0-3-1-3-3z', key: 'mask' }],
  ['path', { d: 'M19 12h1a1 1 0 0 0 1-1V5', key: 'snorkel' }],
]);

const categories = {
  hotel: [BedDouble, '#a77a47', 'Hotels', 'فنادق'],
  diving: [DiveMask, '#287a85', 'Diving & snorkeling', 'غوص وغطس'],
  wind: [Wind, '#427367', 'Wind sports', 'رياضات الرياح'],
  boats: [Sailboat, '#406e8a', 'Boat trips', 'رحلات بحرية'],
  waterpark: [Droplets, '#286c99', 'Water parks', 'ألعاب مائية'],
  marine: [Fish, '#605588', 'Marine shows', 'عروض بحرية'],
  desert: [Mountain, '#976341', 'Coast & desert tours', 'جولات ساحلية وصحراوية'],
  reserve: [TreePine, '#647452', 'Nature reserves', 'المحميات الطبيعية'],
  port: [Anchor, '#5c637d', 'Ports', 'موانئ'],
  beach: [Waves, '#237a72', 'Beaches', 'شواطئ'],
  hospital: [Cross, '#a24559', 'Hospitals', 'مستشفيات'],
  clinic: [Cross, '#895368', 'Clinics', 'عيادات'],
  fuel: [Fuel, '#785c43', 'Fuel stations', 'محطات وقود'],
  pharmacy: [Pill, '#80547c', 'Pharmacies', 'صيدليات'],
  dining: [Utensils, '#8f5f48', 'Restaurants & cafes', 'مطاعم ومقاهٍ'],
  transport: [Bus, '#526e91', 'Transportation', 'مواصلات'],
  rest: [Coffee, '#93634e', 'Rest stops', 'الاستراحات'],
  service: [Landmark, '#586b70', 'Public services', 'خدمات عامة'],
} as const;

export type MarkerCategory = keyof typeof categories;
export const markerCategories = Object.keys(categories) as MarkerCategory[];

export function markerCategory(p: { kind: string; group: string; category?: string | null }): MarkerCategory {
  if (p.kind === 'hotel') return 'hotel';
  switch (p.group) {
    case 'water': return p.category?.includes('Desert') ? 'desert' : 'diving';
    case 'wind': return 'wind';
    case 'boat': return 'boats';
    case 'leisure': return p.category === 'Marine Entertainment' ? 'marine' : 'waterpark';
    case 'nature': return 'reserve';
    case 'port': return 'port';
    case 'beach': return 'beach';
    case 'hospital': case 'clinic': case 'fuel': case 'rest': return p.group;
    case 'pharmacy': return 'pharmacy';
    case 'restaurant': return 'dining';
    case 'transport': return 'transport';
    default: return p.kind === 'hospital' ? 'hospital' : 'service';
  }
}

export function categoryLabel(category: MarkerCategory, lang: Lang) {
  return translate(lang, categories[category][2], categories[category][3]);
}

export function CategorySymbol({ category, size = 16 }: { category: MarkerCategory; size?: number }) {
  const [Icon, color] = categories[category];
  return <span className="atlas-symbol" style={{ backgroundColor: color }}><Icon size={size} aria-hidden="true" /></span>;
}
