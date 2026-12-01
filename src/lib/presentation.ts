import type { Lang, Place } from '../types';
export function urlSafe(value:string|null){if(!value)return null;try{const u=new URL(value.trim());return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}}
export function displayName(place: { properties: { name: string; nameAr?: string; nameEn?: string } }, lang?: Lang) {
  const p = place.properties;
  const name = (lang === 'ar' ? p.nameAr : p.nameEn) ?? p.name;
  return name.replace(/^\*\s*/, '').trim();
}
export function locationCoords(p:Place){return `${p.geometry.coordinates[1].toFixed(6)}, ${p.geometry.coordinates[0].toFixed(6)}`;}

export function hasPlaceValue(value: unknown): boolean {
  return value != null && (typeof value !== 'string' ||
    !/^(?:\s*|[-–—]+|n\/?a|unavailable|not available|غير متاح(?:ة)?|لا يوجد)$/i.test(value.trim()));
}
