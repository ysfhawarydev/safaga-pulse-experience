import { translate } from '../locales';
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUpRight, Check, ChevronDown, Compass, ExternalLink, Hotel, LocateFixed, MapPinned, Navigation, Search, SlidersHorizontal, Star, Waves, X } from 'lucide-react';
import type { GroupFilter, Lang, Place } from '../types';
import { places as workbookPlaces } from '../lib/places';
import { applyCoordinateCorrection } from '../data/corrections';
import { groupLabels } from '../lib/i18n';
import { displayName } from '../lib/presentation';
import { usdActivityPrice, haversineFromPoint, hotelActivityDirectionsUrl, localDistanceKm, plannerHref, readHotelQuotes, saveHotelQuotes } from '../lib/planning';
import { spotlightFor } from '../data/publicSpotlights';
import { PlaceImage } from './CommonsImage';
import { PlannerMap } from './PlannerMap';

const places = workbookPlaces.map(applyCoordinateCorrection);
const hotelItems=places.filter(p=>p.properties.kind==='hotel');
const activityItems=places.filter(p=>p.properties.kind==='activity');
const l=(lang:Lang,ar:string,en:string)=>translate(lang,en,ar);
const fromLink=(key:'hotel'|'activity')=>{
 try{const id=new URLSearchParams(window.location.hash.split('?')[1]??'').get(key);return places.find(p=>p.properties.uid===id&&p.properties.kind===key)?.properties.uid??'';}catch{return '';}
};
const bookUrl=(p:Place)=>`https://www.booking.com/searchresults.html?ss=${encodeURIComponent(displayName(p)+' Safaga Egypt')}`;
function Tile({place,lang,selected,select,meta,children}:{place:Place;lang:Lang;selected:boolean;select:()=>void;meta:string;children?:React.ReactNode}) {
 const spotlight=spotlightFor(place.properties.sourceId);
 return <article className={`planner-tile${selected?' selected':''}`}>
   <button className="planner-tile-main" type="button" onClick={select} aria-pressed={selected}>
     <div className="planner-tile-image"><PlaceImage place={place} className="planner-photo" alt={displayName(place)}/></div>
     <div className="planner-tile-body"><span className="planner-tile-type">{groupLabels[lang][place.properties.group]} {spotlight&&<em><Star size={12} fill="currentColor"/>{spotlight.rating}</em>}</span><h4 dir="auto">{displayName(place)}</h4><small>{meta}</small></div>
     <span className="planner-select-state">{selected?<Check size={18}/>:<ArrowUpRight size={18}/>}</span>
   </button>
   {children}
 </article>;
}

export function TripPlanner({lang}:{lang:Lang}){
 const [hotelId,setHotelId]=useState(()=>fromLink('hotel'));
 const [activityId,setActivityId]=useState(()=>fromLink('activity'));
 const [hotelSearch,setHotelSearch]=useState('');
 const [activitySearch,setActivitySearch]=useState('');
 const [hotelSort,setHotelSort]=useState<'popular'|'name'|'nearby'|'activity'|'quote'>('popular');
 const [activitySort,setActivitySort]=useState<'nearest'|'price'|'popular'|'name'>(()=>fromLink('hotel')?'nearest':'popular');
 const [category,setCategory]=useState<GroupFilter>('all');
 const [hotelLimit,setHotelLimit]=useState(8);
 const [activityLimit,setActivityLimit]=useState(8);
 const [maxDistance,setMaxDistance]=useState('all');
 const [maxActivityPrice,setMaxActivityPrice]=useState('all');
 const [maxHotelQuote,setMaxHotelQuote]=useState('all');
 const [reviewedOnly,setReviewedOnly]=useState(false);
 const [quotes,setQuotes]=useState<Record<string,number>>(readHotelQuotes);
 const [myLocation,setMyLocation]=useState<{lat:number;lng:number}|null>(null);
 const [geoMessage,setGeoMessage]=useState('');
 const [travelMode,setTravelMode]=useState<'driving'|'walking'>('driving');
 const hotel=hotelItems.find(p=>p.properties.uid===hotelId)??null;
 const activity=activityItems.find(p=>p.properties.uid===activityId)??null;
 const distance=hotel&&activity?localDistanceKm(hotel,activity):null;
 const directions=hotel&&activity?hotelActivityDirectionsUrl(hotel,activity,travelMode):null;
 function useLocation(){
  if(!navigator.geolocation){setGeoMessage(l(lang,'المتصفح لا يدعم Location.','Location is unavailable in this browser.'));return;}
  setGeoMessage(l(lang,'جاري تحديد Location…','Getting your location…'));
  navigator.geolocation.getCurrentPosition(position=>{
   setMyLocation({lat:position.coords.latitude,lng:position.coords.longitude});setHotelSort('nearby');setGeoMessage(l(lang,'Location جاهز لترتيب Hotels بالأقرب.','Location ready. Hotels are sorted by distance.'));
  },()=>setGeoMessage(l(lang,'يمكنك الاستمرار بدون Location. فعّل إذن الموقع للمقارنة بالأقرب إليك.','Continue without location, or allow location access to sort nearby hotels.')),{enableHighAccuracy:false,timeout:10000,maximumAge:60000});
 }
 const filteredHotels=useMemo(()=>hotelItems.filter(p=>{
  const query=hotelSearch.trim().toLowerCase();if(query&&!displayName(p).toLowerCase().includes(query))return false;
  if(reviewedOnly&&!spotlightFor(p.properties.sourceId))return false;
  if(maxHotelQuote!=='all'&&!(quotes[p.properties.uid]>0&&quotes[p.properties.uid]<=Number(maxHotelQuote)))return false;
  return true;
 }).sort((a,b)=>{
  if(hotelSort==='nearby'&&myLocation)return haversineFromPoint(myLocation.lat,myLocation.lng,a)-haversineFromPoint(myLocation.lat,myLocation.lng,b);
  if(hotelSort==='activity'&&activity)return localDistanceKm(a,activity)-localDistanceKm(b,activity);
  if(hotelSort==='quote')return (quotes[a.properties.uid]??Infinity)-(quotes[b.properties.uid]??Infinity);
  if(hotelSort==='popular')return (spotlightFor(b.properties.sourceId)?.reviews??-1)-(spotlightFor(a.properties.sourceId)?.reviews??-1);
  return displayName(a).localeCompare(displayName(b));
 }),[hotelSearch,maxHotelQuote,quotes,reviewedOnly,hotelSort,myLocation,activity]);
 const filteredActivities=useMemo(()=>activityItems.filter(p=>{
   const q=activitySearch.trim().toLowerCase();if(q&&!`${p.properties.name} ${p.properties.category??''} ${p.properties.activityType??''}`.toLowerCase().includes(q))return false;
   if(category!=='all'&&p.properties.group!==category)return false;
   if(maxDistance!=='all'&&hotel&&localDistanceKm(hotel,p)>Number(maxDistance))return false;
   if(maxActivityPrice!=='all'){
    const cost=usdActivityPrice(p);if(!cost||cost.min>Number(maxActivityPrice))return false;
   }
   return true;
  }).sort((a,b)=>{
    if(activitySort==='nearest'&&hotel)return localDistanceKm(hotel,a)-localDistanceKm(hotel,b);
    if(activitySort==='price')return (usdActivityPrice(a)?.min??Infinity)-(usdActivityPrice(b)?.min??Infinity);
    if(activitySort==='popular')return (spotlightFor(b.properties.sourceId)?.reviews??-1)-(spotlightFor(a.properties.sourceId)?.reviews??-1);
    return displayName(a).localeCompare(displayName(b));
  }),[activitySearch,category,maxDistance,maxActivityPrice,hotel,activitySort]);
 function setQuote(place:Place,input:string){const amount=Number(input);const next={...quotes};if(!input||!Number.isFinite(amount)||amount<=0){delete next[place.properties.uid];}else{next[place.properties.uid]=amount;}setQuotes(next);saveHotelQuotes(next);}
 const reset=()=>{setHotelSearch('');setActivitySearch('');setHotelSort('popular');setActivitySort('nearest');setCategory('all');setMaxDistance('all');setMaxActivityPrice('all');setMaxHotelQuote('all');setReviewedOnly(false);setHotelLimit(8);setActivityLimit(8);};
 return <main className="container planner-page">
  <div className="planner-hero"><div className="planner-hero-text"><span className="eyebrow">{translate(lang, "STAY + EXPERIENCE / ROUTE PLANNER")}</span><h1>{l(lang,'اختار فندقك، واكتشف أنسب Activity قريبة منك.','Choose your hotel. Find the right activity nearby.')}</h1><p>{l(lang,'فلتر Hotels حسب Location وسعر الليلة الذي تسجله، ثم قارن Activities حسب Category والمسافة وPrice. افتح Directions الفعلية في Google Maps.','Filter hotels by location and your saved nightly quotes, then explore activities by category, distance, and listed price. Open real routing in Google Maps.')}</p><div className="planner-hero-steps"><span><b>01</b> {translate(lang, "Hotels")}</span><ArrowLeftRight size={17}/><span><b>02</b> {translate(lang, "Activities")}</span><ArrowLeftRight size={17}/><span><b>03</b> {translate(lang, "Google Directions")}</span></div></div><div className="planner-hero-symbol"><MapPinned size={88} strokeWidth={1.1}/><span>{translate(lang, "COASTAL EXPERIENCE BUILDER")}</span></div></div>
  <div className="planner-summary" aria-live="polite"><div><span>{translate(lang, "YOUR HOTEL")}</span><strong dir="auto">{hotel?displayName(hotel):l(lang,'اختر فندق','Choose hotel')}</strong></div><div><span>{translate(lang, "YOUR ACTIVITY")}</span><strong dir="auto">{activity?displayName(activity):l(lang,'اختر نشاط','Choose activity')}</strong></div><div><span>{translate(lang, "DISTANCE")}</span><strong>{distance===null?'—':`${distance.toFixed(2)} km`}</strong><small>{l(lang,'Straight-line وليست مسافة الطريق','Straight-line, not road distance')}</small></div>{directions?<a href={directions} className="planner-go" target="_blank" rel="noopener noreferrer"><Navigation size={18}/> {translate(lang, "Google Maps Directions")} <ExternalLink size={15}/></a>:<span className="planner-await">{l(lang,'اختر Hotel وActivity لإظهار Directions','Select both places to open directions')}</span>}</div>
  <div className="planner-grid">
   <section className="planner-panel"><div className="planner-panel-heading"><span className="planner-step">{translate(lang, "01 / HOTEL FINDER")}</span><h2><Hotel size={23}/>{l(lang,'اختار مكان إقامتك','Choose your stay')}</h2><p>{l(lang,'Nearest Hotels، الأكثر مراجعة، وأسعار الليلة التي تحفظها بنفسك.','Browse nearest hotels, public-review highlights, and personal nightly price quotes.')}</p></div>
    <div className="planner-controls"><label className="planner-search"><Search size={16}/><input value={hotelSearch} onChange={e=>{setHotelSearch(e.target.value);setHotelLimit(8);}} placeholder={translate(lang, "Search Hotels")} aria-label={translate(lang, "Search hotels")}/><button type="button" onClick={()=>setHotelSearch('')} aria-label={translate(lang, "Clear hotel search")}><X size={14}/></button></label><div className="planner-control-row"><label>{translate(lang, "Sort by")}<select value={hotelSort} onChange={e=>setHotelSort(e.target.value as typeof hotelSort)}><option value="popular">{translate(lang, "Public Review Highlights")}</option><option value="name">{translate(lang, "Name A–Z")}</option><option value="quote">{translate(lang, "Lowest saved Quote")}</option><option value="nearby" disabled={!myLocation}>{translate(lang, "Nearest to me")}</option><option value="activity" disabled={!activity}>{translate(lang, "Nearest to selected Activity")}</option></select></label><button type="button" className="planner-geo-button" onClick={useLocation}><LocateFixed size={16}/>{l(lang,'الأقرب لي','Near me')}</button></div><div className="planner-control-row"><label>{translate(lang, "Nightly Quote (USD)")}<select value={maxHotelQuote} onChange={e=>setMaxHotelQuote(e.target.value)}><option value="all">{translate(lang, "All rates")}</option><option value="75">≤ $75</option><option value="125">≤ $125</option><option value="200">≤ $200</option><option value="300">≤ $300</option></select></label><label className="planner-checkbox"><input type="checkbox" checked={reviewedOnly} onChange={e=>setReviewedOnly(e.target.checked)}/>{translate(lang, "Public Highlights")}</label></div>{geoMessage&&<p className="planner-helper">{geoMessage}</p>}<p className="planner-helper">{l(lang,'Hotel Prices تعتمد على Quotes تضيفها بنفسك — لأسعار الحجز الحالية افتح Booking.','Hotel budget filters use personal quotes saved on this device; Booking shows current offers.')}</p></div>
    <div className="planner-results-head"><span>{filteredHotels.length} {translate(lang, "Hotels")}</span><button type="button" onClick={reset}>{translate(lang, "Reset Filters")}</button></div>
    <div className="planner-list">{filteredHotels.slice(0,hotelLimit).map(p=>{
      const away=myLocation?haversineFromPoint(myLocation.lat,myLocation.lng,p):null;
      return <Tile key={p.properties.uid} place={p} lang={lang} selected={hotelId===p.properties.uid} select={()=>{setHotelId(p.properties.uid);setActivitySort('nearest');}} meta={away!==null?`${away.toFixed(1)} km · from you`:activity?`${localDistanceKm(p,activity).toFixed(1)} km · from Activity`:'Safaga · Red Sea'}><div className="planner-tile-quote"><label>{l(lang,'My Quote / night','My Quote / night')}<span>$ <input aria-label={`Personal USD nightly quote for ${p.properties.name}`} type="number" min="0" step="1" placeholder="—" value={quotes[p.properties.uid]??''} onChange={e=>setQuote(p,e.target.value)}/></span></label><a href={bookUrl(p)} target="_blank" rel="noopener noreferrer">{translate(lang, "Booking")} <ExternalLink size={13}/></a></div></Tile>;
    })}{!filteredHotels.length&&<div className="planner-empty">{l(lang,'مفيش نتائج بالفلاتر دي. جرّب All rates أو امسح الفلاتر.','No matching hotels. Try All rates or reset filters.')}</div>}</div>{filteredHotels.length>hotelLimit&&<button type="button" className="planner-more" onClick={()=>setHotelLimit(v=>v+8)}>{translate(lang, "Show more Hotels")} <ChevronDown size={16}/></button>}
   </section>
   <section className="planner-panel"><div className="planner-panel-heading"><span className="planner-step">{translate(lang, "02 / ACTIVITY FINDER")}</span><h2><Waves size={24}/>{l(lang,'اكتشف نشاطك المفضل','Find your experience')}</h2><p>{l(lang,'بعد اختيار الفندق هتلاقي المسافة لكل Activity، وتقدر تفرز الأقرب أو الأقل Price.','Once a hotel is selected, compare each activity by proximity, price, and category.')}</p></div>
    <div className="planner-controls"><label className="planner-search"><Search size={16}/><input value={activitySearch} onChange={e=>{setActivitySearch(e.target.value);setActivityLimit(8);}} placeholder={translate(lang, "Search Activities")} aria-label={translate(lang, "Search activities")}/><button type="button" onClick={()=>setActivitySearch('')} aria-label={translate(lang, "Clear activity search")}><X size={14}/></button></label><div className="planner-control-row"><label>{translate(lang, "Category")}<select value={category} onChange={e=>setCategory(e.target.value as GroupFilter)}><option value="all">{translate(lang, "All Activities")}</option>{(['water','wind','boat','leisure','nature','port'] as const).map(g=><option key={g} value={g}>{groupLabels[lang][g]}</option>)}</select></label><label>{translate(lang, "Sort by")}<select value={activitySort} onChange={e=>setActivitySort(e.target.value as typeof activitySort)}><option value="nearest" disabled={!hotel}>{translate(lang, "Nearest to Hotel")}</option><option value="price">{translate(lang, "Lowest USD starting price")}</option><option value="popular">{translate(lang, "Public Review Highlights")}</option><option value="name">{translate(lang, "Name A–Z")}</option></select></label></div><div className="planner-control-row"><label>{translate(lang, "Max Distance")}<select value={maxDistance} onChange={e=>setMaxDistance(e.target.value)} disabled={!hotel}><option value="all">{translate(lang, "Any distance")}</option><option value="5">{translate(lang, "≤ 5 km")}</option><option value="10">{translate(lang, "≤ 10 km")}</option><option value="25">{translate(lang, "≤ 25 km")}</option><option value="50">{translate(lang, "≤ 50 km")}</option></select></label><label>{translate(lang, "Starting Price (USD)")}<select value={maxActivityPrice} onChange={e=>setMaxActivityPrice(e.target.value)}><option value="all">{translate(lang, "Any price")}</option><option value="25">≤ $25</option><option value="50">≤ $50</option><option value="75">≤ $75</option><option value="100">≤ $100</option><option value="150">≤ $150</option></select></label></div><p className="planner-helper">{l(lang,'Price Filter يحسب Starting Price فقط لو العملة مكتوبة USD أو $.','Budget filtering only compares USD-labelled starting prices.')}</p></div>
    <div className="planner-results-head"><span>{filteredActivities.length} {translate(lang, "Activities")}</span><button type="button" onClick={()=>{setCategory('all');setMaxDistance('all');setMaxActivityPrice('all');setActivitySearch('');}}>{translate(lang, "Clear")}</button></div>
    <div className="planner-list">{filteredActivities.slice(0,activityLimit).map(p=>{
      const cost=usdActivityPrice(p);
      const away=hotel?localDistanceKm(hotel,p):null;
      return <Tile key={p.properties.uid} place={p} lang={lang} selected={activityId===p.properties.uid} select={()=>setActivityId(p.properties.uid)} meta={[away!==null?`${away.toFixed(1)} km · from Hotel`:null,cost?`from $${cost.min}`:p.properties.price?`Price: ${p.properties.price}`:null].filter(Boolean).join(' · ')||groupLabels[lang][p.properties.group]}/>;
    })}{!filteredActivities.length&&<div className="planner-empty">{l(lang,'جرب Budget أكبر أو Distance أوسع.','Try a higher budget or wider distance.')}</div>}</div>{filteredActivities.length>activityLimit&&<button type="button" className="planner-more" onClick={()=>setActivityLimit(v=>v+8)}>{translate(lang, "Show more Activities")} <ChevronDown size={16}/></button>}
   </section>
  </div>
  <section className="planner-route"><div className="planner-route-heading"><div><span className="eyebrow">{translate(lang, "03 / ROUTE PREVIEW")}</span><h2>{l(lang,'شوف المشوار قبل ما تتحرك','Preview your next trip')}</h2><p>{l(lang,'الخط الواصل على الخريطة يوضح Straight-line بين المكانين فقط؛ الطريق والمدة الفعلية تظهر في Google Maps Directions.','The dashed map connection shows straight-line distance only. Google Maps calculates road routes and travel time.')}</p></div><div className="planner-mode"><button type="button" className={travelMode==='driving'?'active':''} onClick={()=>setTravelMode('driving')}>{translate(lang, "Driving")}</button><button type="button" className={travelMode==='walking'?'active':''} onClick={()=>setTravelMode('walking')}>{translate(lang, "Walking")}</button></div></div><PlannerMap hotel={hotel} activity={activity}/><div className="planner-route-foot"><div><span>{translate(lang, "HOTEL")} <ArrowDown size={14}/> {translate(lang, "ACTIVITY")}</span><strong>{distance===null?'Choose both places':`${distance.toFixed(2)} km · Straight-line`}</strong></div>{directions?<a className="planner-go" href={directions} target="_blank" rel="noopener noreferrer"><Navigation size={18}/> {translate(lang, "Google Maps Directions")} <ExternalLink size={16}/></a>:<span>{l(lang,'حدد المكانين لفتح Directions.','Select hotel and activity to unlock directions.')}</span>}</div></section>
 </main>;
}
