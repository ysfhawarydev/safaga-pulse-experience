import type { Place } from '../types';
export function photoNames(p:Place):string[]{const v=p.properties.photoRef??'';return [...v.matchAll(/[^\s",]+\.(?:jpe?g|png|webp|avif)/gi)].map(x=>x[0]);}
export function urlSafe(value:string|null){if(!value)return null;try{const u=new URL(value.trim());return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}}
export function displayName(place: { properties: { name: string } }) {
  return place.properties.name.replace(/^\*\s*/, '').trim();
}
export function locationCoords(p:Place){return `${p.geometry.coordinates[1].toFixed(6)}, ${p.geometry.coordinates[0].toFixed(6)}`;}
