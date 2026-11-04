import type { Place } from '../types';
import { straightLineKm } from './insights';

/** Only compare prices that explicitly indicate USD ($ or USD). */
export function usdActivityPrice(place: Place): {min:number; max:number} | null {
  const raw = place.properties.price?.trim() ?? '';
  if (!/\$|\bUSD\b/i.test(raw)) return null;
  const matches = [...raw.matchAll(/\d+(?:[.,]\d+)?/g)].map(m => Number(m[0].replace(',','.'))).filter(n => Number.isFinite(n) && n >= 0);
  if (!matches.length) return null;
  return { min: Math.min(...matches), max: Math.max(...matches) };
}

export function haversineFromPoint(lat:number,lng:number, place:Place) {
  const rad=Math.PI/180;
  const [x2,y2]=place.geometry.coordinates;
  const dlat=(y2-lat)*rad,dlng=(x2-lng)*rad;
  const h=Math.sin(dlat/2)**2+Math.cos(lat*rad)*Math.cos(y2*rad)*Math.sin(dlng/2)**2;
  return 6371.0088*2*Math.asin(Math.min(1,Math.sqrt(h)));
}

/** Opens the official Google Maps route planner. Road distance/time is calculated by Google Maps. */
export function hotelActivityDirectionsUrl(hotel:Place,activity:Place,mode:'driving'|'walking'='driving') {
  const point=(p:Place)=>`${p.geometry.coordinates[1]},${p.geometry.coordinates[0]}`;
  const url=new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api','1');
  url.searchParams.set('origin',point(hotel));
  url.searchParams.set('destination',point(activity));
  url.searchParams.set('travelmode',mode);
  return url.href;
}

export function localDistanceKm(hotel:Place,activity:Place){return straightLineKm(hotel,activity);}

export function plannerHref(place:Place) {
  const field=place.properties.kind==='hotel'?'hotel':'activity';
  return `#/planner?${field}=${encodeURIComponent(place.properties.uid)}`;
}

export function readHotelQuotes(): Record<string,number> {
  try {
    const data:unknown=JSON.parse(localStorage.getItem('safaga-hotel-quotes-v1')??'{}');
    if(!data||typeof data!=='object'||Array.isArray(data))return {};
    return Object.fromEntries(Object.entries(data).filter(([k,v])=>k.length<80&&typeof v==='number'&&Number.isFinite(v)&&v>0));
  }catch{return {};}
}
export function saveHotelQuotes(quotes:Record<string,number>){try{localStorage.setItem('safaga-hotel-quotes-v1',JSON.stringify(quotes));}catch{/* local storage unavailable */}}
