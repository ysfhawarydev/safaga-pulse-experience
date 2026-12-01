import researched from './place-details.json';
import type { BaseLang } from '../locales';

export type LocalText = Record<BaseLang, string>;
export type SourcedText = LocalText & { source: string };
export type PlaceResearch = {
  category?: SourcedText;
  activity?: SourcedText;
  price?: SourcedText;
  duration?: SourcedText;
  hours?: SourcedText;
  booking?: string;
  locationNote?: SourcedText;
};
const research: Readonly<Partial<Record<string, PlaceResearch>>> = researched;

export const researchForPlace = (uid: string) => research[uid];
