import { translate } from '../locales';
import { useMemo, useState } from 'react';
import { ArrowUpRight, BarChart3, Compass, ExternalLink, Hotel, MapPin, Star, Waves } from 'lucide-react';
import { ResponsiveContainer, Bar, BarChart, Cell, Tooltip, CartesianGrid, XAxis, YAxis, Pie, PieChart, Legend, ScatterChart, Scatter, ZAxis } from 'recharts';
import type { Lang, Place } from '../types';
import { places } from '../lib/places';
import { breakdown, report } from '../lib/insights';
import { groupLabels } from '../lib/i18n';
import { usdActivityPrice } from '../lib/planning';
import { spotlights, type Spotlight } from '../data/publicSpotlights';

const TEAL='#138b80', SAND='#c99567';
const label=(lang:Lang,ar:string,en:string)=>translate(lang,en,ar);
const compact=(n:number)=>new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(n);
const chartTooltip=<Tooltip contentStyle={{borderRadius:14,border:'1px solid #e1e9e3',background:'#fff',fontSize:12}} />;
function ChartPanel({eyebrow,title,note,children}:{eyebrow:string;title:string;note:string;children:React.ReactNode}){
  return <section className="report-chart spotlight-chart"><div className="report-chart-head"><span>{eyebrow}</span><h3>{title}</h3></div><div className="report-chart-body">{children}</div><p className="report-chart-note">{note}</p></section>;
}

export function InsightsPlus({lang}:{lang:Lang}){
 const [kind,setKind]=useState<'all'|'hotel'|'activity'>('all');
 const [minimum,setMinimum]=useState<'all'|'4.5'|'4.8'>('all');
 const reportItems=useMemo(()=>spotlights.filter(s=>(kind==='all'||s.kind===kind)&&(minimum==='all'||s.rating>=Number(minimum))),[kind,minimum]);
 const hotelData=reportItems.filter(s=>s.kind==='hotel').sort((a,b)=>b.reviews-a.reviews).map(s=>({name:s.name.replace(' Resort','').replace(' – Soma Bay',''),reviews:s.reviews,sourceId:s.sourceId}));
 const activityData=reportItems.filter(s=>s.kind==='activity').sort((a,b)=>b.reviews-a.reviews).map(s=>({name:s.name.replace(' Safaga',''),reviews:s.reviews,sourceId:s.sourceId}));
 const ratingData=reportItems.map(s=>({name:s.name,rating:s.rating,reviews:s.reviews,kind:s.kind}));
 const categories=breakdown(places.filter(p=>p.properties.kind==='activity')).map((x,i)=>({name:groupLabels[lang][x.name as keyof typeof groupLabels.ar],value:x.value,color:['#138b80','#66b6ac','#c99567','#577d96','#c9b1a0','#a5bb8d'][i%6]}));
 const priceData=places.filter(p=>p.properties.kind==='activity').map(p=>({place:p,price:usdActivityPrice(p)})).filter((x):x is {place:Place,price:{min:number,max:number}}=>x.price!==null).sort((a,b)=>a.price.min-b.price.min).slice(0,9).map(x=>({name:x.place.properties.name.replace(/\s*\(.*/,'').slice(0,21),value:x.price.min}));
 const top=reportItems.slice().sort((a,b)=>b.reviews-a.reviews);
 const c=report(places);
 return <div className="spotlights-page">
   <div className="spotlight-intro">
     <div><span className="eyebrow">{translate(lang, "DESTINATION INTELLIGENCE")}</span><h2>{label(lang,'الأماكن التي لفتت انتباه المسافرين','Places travelers are talking about')}</h2><p>{label(lang,'استكشف فنادق وتجارب معروفة عبر Public Reviews وCharts تفاعلية، وادخل من كل بطاقة إلى Place Profile أو المصدر.','Explore recognized hotels and experiences using public review counts and interactive visualizations.')}</p></div>
     <div className="spotlight-filters"><label>{label(lang,'نوع المكان','Place type')}<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="all">{translate(lang, "All Places")}</option><option value="hotel">{translate(lang, "Hotels")}</option><option value="activity">{translate(lang, "Activities")}</option></select></label><label>{translate(lang, "Rating")}<select value={minimum} onChange={e=>setMinimum(e.target.value as typeof minimum)}><option value="all">{translate(lang, "Any rating")}</option><option value="4.5">{translate(lang, "4.5+ stars")}</option><option value="4.8">{translate(lang, "4.8+ stars")}</option></select></label></div>
   </div>
   <div className="spotlight-kpis"><div><Hotel size={22}/><strong>{c.hotels}</strong><span>{translate(lang, "Hotels")}</span></div><div><Waves size={22}/><strong>{c.activity}</strong><span>{translate(lang, "Activities")}</span></div><div><Star size={22}/><strong>{spotlights.length}</strong><span>{label(lang,'أماكن مختارة بمراجعات عامة','Public-review spotlights')}</span></div><div><Compass size={22}/><strong>{c.total}</strong><span>{translate(lang, "Mapped Places")}</span></div></div>
   <div className="spotlight-report-grid">
     {kind!=='activity'&&<ChartPanel eyebrow="01 / TRAVELER REVIEWS" title={label(lang,'أشهر الفنادق حسب عدد Reviews','Featured hotels by public review count')} note={label(lang,'Review count على Tripadvisor — لقطة بتاريخ 4 نوفمبر 2026. المقياس ليس عدد الزوار.','Tripadvisor review totals snapshot (4 Nov 2026), not visitor counts.')}><ResponsiveContainer width="100%" height="100%"><BarChart data={hotelData} layout="vertical" margin={{left:12,right:23,top:6,bottom:6}}><CartesianGrid stroke="#e9f0eb" horizontal={false}/><XAxis type="number" tickFormatter={compact} tickLine={false}/><YAxis type="category" dataKey="name" width={145} tick={{fontSize:11}} tickLine={false}/>{chartTooltip}<Bar dataKey="reviews" fill={TEAL} radius={[0,9,9,0]} maxBarSize={31}/></BarChart></ResponsiveContainer></ChartPanel>}
     {kind!=='hotel'&&<ChartPanel eyebrow="02 / TRAVELER REVIEWS" title={label(lang,'أنشطة معروفة حسب عدد Reviews','Featured activities by public review count')} note={label(lang,'من صفحات Tripadvisor العامة، ولا يمثل Ranking كامل لكل أنشطة المنطقة.','Third-party snapshot for selected venues; not a complete region-wide ranking.')}><ResponsiveContainer width="100%" height="100%"><BarChart data={activityData} layout="vertical" margin={{left:12,right:23,top:6,bottom:6}}><CartesianGrid stroke="#e9f0eb" horizontal={false}/><XAxis type="number" tickLine={false}/><YAxis type="category" dataKey="name" width={145} tick={{fontSize:11}} tickLine={false}/>{chartTooltip}<Bar dataKey="reviews" fill={SAND} radius={[0,9,9,0]} maxBarSize={31}/></BarChart></ResponsiveContainer></ChartPanel>}
     <ChartPanel eyebrow="03 / REVIEWS VS RATING" title={label(lang,'التقييم مقارنة بعدد المراجعات','Rating vs. review volume')} note={label(lang,'كل نقطة مكان من قائمة الأماكن المختارة فقط.','Each dot is one selected public listing.')}><ResponsiveContainer width="100%" height="100%"><ScatterChart margin={{left:10,right:22,top:10,bottom:6}}><CartesianGrid stroke="#edf1ec"/><XAxis type="number" dataKey="rating" name="Rating" domain={[4,5]} ticks={[4,4.25,4.5,4.75,5]}/><YAxis type="number" dataKey="reviews" name="Reviews" tickFormatter={compact}/><ZAxis range={[90,170]}/>{chartTooltip}<Scatter name="Hotels" data={ratingData.filter(s=>s.kind==='hotel')} fill={TEAL}/><Scatter name="Activities" data={ratingData.filter(s=>s.kind==='activity')} fill={SAND}/><Legend/></ScatterChart></ResponsiveContainer></ChartPanel>
     <ChartPanel eyebrow="04 / EXPERIENCE MIX" title={label(lang,'توزيع الأنشطة المتاحة للاستكشاف','Activity experiences across Safaga')} note={label(lang,'عدد المواقع في كل Category؛ لا يمثل عدد الحجوزات أو الشعبية.','Shows venue counts by category, not bookings or popularity.')}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categories} dataKey="value" nameKey="name" innerRadius={65} outerRadius={107} paddingAngle={3}>{categories.map(x=><Cell key={x.name} fill={x.color}/>)}</Pie>{chartTooltip}<Legend wrapperStyle={{fontSize:11}}/></PieChart></ResponsiveContainer></ChartPanel>
     <ChartPanel eyebrow="05 / ACTIVITIES & BUDGET" title={label(lang,'أنشطة يمكن مقارنتها حسب Starting Price','Activities with listed USD starting prices')} note={label(lang,'الأسعار كما وردت في بيانات الأنشطة وليست عروضًا حية.','Listed USD lower bounds, not live booking offers.')}><ResponsiveContainer width="100%" height="100%"><BarChart data={priceData} layout="vertical" margin={{left:10,right:20,top:0,bottom:0}}><CartesianGrid horizontal={false} stroke="#edf1ec"/><XAxis type="number" unit="$"/><YAxis type="category" dataKey="name" width={145} tick={{fontSize:10}}/>{chartTooltip}<Bar dataKey="value" name="Starting USD" fill="#648f95" radius={[0,8,8,0]}/></BarChart></ResponsiveContainer></ChartPanel>
   </div>
   <div className="spotlight-venues-heading"><span className="eyebrow">{translate(lang, "EXPLORE FEATURED PLACES")}</span><h3>{label(lang,'افتح التفاصيل وتحقق من Reviews','Open profiles and verify the reviews')}</h3></div>
   <div className="spotlight-venues">{top.map((s:Spotlight)=>{const place=places.find(p=>p.properties.sourceId===s.sourceId);if(!place)return null;return <div className="spotlight-venue" key={s.sourceId}><div className="spotlight-venue-top"><span>{s.kind==='hotel'?'HOTEL':'ACTIVITY'}</span><b><Star size={14} fill="currentColor"/>{s.rating.toFixed(1)}</b></div><h4>{s.name}</h4><p><strong>{s.reviews.toLocaleString('en')}</strong> {translate(lang, "Tripadvisor Reviews")}</p><div><a href={`#/place/${place.properties.uid}`}>{translate(lang, "Place Profile")} <ArrowUpRight size={16}/></a><a href={s.url} target="_blank" rel="noopener noreferrer">{translate(lang, "Source")} <ExternalLink size={14}/></a></div></div>;})}</div>
   <p className="spotlight-source-note">{label(lang,'الأرقام من صفحات عامة بتاريخ 4 نوفمبر 2026؛ قد تتغير مع الوقت.','Public listing figures checked 4 November 2026; counts may change.')}</p>
 </div>;
}
