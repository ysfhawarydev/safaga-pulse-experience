import type { Lang, Place } from '../types';
export function urlSafe(value:string|null){if(!value)return null;try{const u=new URL(value.trim());return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}}
export function displayName(place: { properties: { name: string; nameAr?: string; nameEn?: string } }, lang?: Lang) {
  const p = place.properties;
  const name = (lang === 'ar' ? p.nameAr : lang === 'en' ? p.nameEn : null) ?? p.name;
  return name.replace(/^\*\s*/, '').trim();
}
export function locationCoords(p:Place){return `${p.geometry.coordinates[1].toFixed(6)}, ${p.geometry.coordinates[0].toFixed(6)}`;}
