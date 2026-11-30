import graphDownload from '../gis/roads/safaga.json.gz?url';
import { useEffect, useRef, useState, type Dispatch } from 'react';
import type { Lang, PlaceProperties } from '../types';
import { CoordinateEvidence } from './CoordinateEvidence';
import { groupLabels, t } from '../lib/i18n';
import { type Category, type CostBasis, type DomainPlace, nightlyUSD } from '../gis/catalog';
import { coverage, distanceMeters, maxRadius, presets } from '../gis/geography';
import { orderedResults, type Action, type Exploration, type Problem } from '../gis/exploration';
import type { Objective } from '../gis/routing';
import { sameCostBasis, type Ranking } from '../gis/search';
import { MedicalNotice } from './MedicalNotice';
import { urlSafe } from '../lib/presentation';

type Props = { lang: Lang; catalog: DomainPlace[]; state: Exploration; send: Dispatch<Action>; visibleUids: ReadonlySet<string> };

const issues: Record<Problem, [string, string]> = {
  coordinate: ['Enter valid decimal coordinates.', 'أدخل إحداثيات عشرية صحيحة.'],
  coverage: ['Choose an origin within the study area.', 'اختر نقطة بداية داخل نطاق الدراسة.'],
  radius: ['Enter a radius within the displayed limits.', 'أدخل نصف قطر ضمن الحدود المعروضة.'],
  denied: ['Location permission was denied. Enter coordinates or choose a place.', 'لم يُسمح بتحديد الموقع. أدخل الإحداثيات أو اختر مكانًا.'],
  timeout: ['Location timed out. Retry or choose another method.', 'انتهت مهلة تحديد الموقع. حاول مجددًا أو اختر طريقة أخرى.'],
  'gps-unavailable': ['Location is unavailable. Enter coordinates or choose a place.', 'تعذر تحديد الموقع. أدخل الإحداثيات أو اختر مكانًا.'],
  metrics: ['Road metrics could not be verified.', 'تعذر التحقق من بيانات الطريق.'],
  unreachable: ['No driveable connection was found.', 'لم يُعثر على اتصال عبر شبكة الطرق.'],
};

export function PriceOffers({ uidPrices, lang }: { uidPrices: DomainPlace['publishedPrices']; lang: Lang }) {
  if (!uidPrices?.length) return null;
  return <ul>{uidPrices.map(offer => <li key={offer.service + offer.source}>
    <a href={offer.source} target="_blank" rel="noreferrer">{offer.min === offer.max ? offer.min : `${offer.min}–${offer.max}`} {offer.currency} · {offer.date}</a>
    {' · '}{offer.terms[lang]}
  </li>)}</ul>;
}

function RecordDetails({ place, lang }: { place: DomainPlace; lang: Lang }) {
  const ui = t(lang);
  const ar = lang === 'ar';
  const labels: Record<keyof PlaceProperties, string> = {
    uid: ar ? 'المعرّف' : 'UID', name: ar ? 'الاسم' : 'Name', sourceId: ui.sourceRef, kind: ar ? 'النوع' : 'Kind',
    nameAr: ar ? 'الاسم العربي' : 'Arabic name', nameEn: ar ? 'الاسم الإنجليزي' : 'English name',
    address: ar ? 'العنوان' : 'Address', website: ar ? 'الموقع الإلكتروني' : 'Website',
    checkedOn: ar ? 'تاريخ المراجعة' : 'Checked on', corroboration: ar ? 'مصدر مستقل' : 'Independent source',
    group: ar ? 'المجموعة' : 'Group', category: ui.category, activityType: ui.activityTypeLabel,
    price: ui.price, hours: ui.hours, description: ui.description, contact: ui.contact, photoRef: ui.photoRefLabel,
    sourceUrl: ui.source, verified: ui.showVerified, verificationStatus: ui.verificationStatusLabel,
    jsonFileRef: ui.jsonRefLabel, sourceFile: ar ? 'المصدر' : 'Source dataset', sourceRow: ar ? 'الصف' : 'Row',
    coordinateQuality: ui.qualityLabel, sharedCoordinateCount: ar ? 'عدد السجلات في الموقع' : 'Records at coordinate',
  };
  const missing = ar ? 'غير متاح' : 'Unavailable';
  return <details><summary>{ar ? 'بيانات السجل ومصادره' : 'Full record and sources'}</summary><dl>
    <dt>{ui.coordinates}</dt><dd dir="ltr">{place.point.lat}, {place.point.lng}</dd>
    {Object.entries(place.source.properties).map(([key, value]) => {
      const link = typeof value === 'string' ? urlSafe(value) : null;
      return <div key={key}><dt>{labels[key as keyof PlaceProperties]}</dt><dd dir="auto">
        {link ? <a href={link} target="_blank" rel="noreferrer">{value}</a> : value == null ? missing : String(value)}
      </dd></div>;
    })}
    <dt>{ar ? 'تقييم المسافرين' : 'Traveller rating snapshot'}</dt>
    <dd>{place.rating ? <a href={place.rating.url} target="_blank" rel="noreferrer">{place.rating.value}/{place.rating.scale} · {place.rating.provider} · {place.rating.reviews} · {place.rating.date}</a> : missing}</dd>
    <dt>{ar ? 'الأسعار المنشورة' : 'Published prices'}</dt>
    <dd>{place.publishedPrices?.length ? <PriceOffers uidPrices={place.publishedPrices} lang={lang} /> : missing}</dd>
  </dl><CoordinateEvidence uid={place.uid} lang={lang} /></details>;
}

export function NearbyPanel({ lang, catalog, state, send, visibleUids }: Props) {
  const ar = lang === 'ar';
  const l = (en: string, arabic: string) => ar ? arabic : en;
  const [lat, setLat] = useState(''), [lng, setLng] = useState('');
  const [custom, setCustom] = useState('');
  const v = state.view;
  const categories: Category[] = ['all', ...new Set(catalog.flatMap(place => [place.kind, place.group]))];
  function categoryLabel(category: Category) {
    if (category === 'all') return l('All categories', 'جميع الفئات');
    if (category === 'activity') return l('Activities', 'الأنشطة');
    return groupLabels[lang][category];
  }
  function gps() {
    const id = Symbol();
    send({ type: 'gps-start', id });
    if (!navigator.geolocation) return send({ type: 'gps-error', id, problem: 'gps-unavailable' });
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => send({ type: 'gps-fix', id, lat: coords.latitude, lng: coords.longitude }),
        e => send({ type: 'gps-error', id, problem: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'gps-unavailable' }),
        { maximumAge: 0, timeout: 12000, enableHighAccuracy: true },
      );
    } catch { send({ type: 'gps-error', id, problem: 'gps-unavailable' }); }
  }
  const ranks: Record<Ranking['by'], string> = {
    geographic: l('Geographic distance', 'المسافة الجغرافية'), cost: l('Cost', 'التكلفة'),
    rating: l('Traveller rating snapshot', 'لقطة تقييم المسافرين'), 'driving-distance': l('Driving distance', 'مسافة القيادة'),
    'driving-duration': l('Estimated driving time', 'زمن القيادة المقدّر'),
  };
  const bases: CostBasis[] = [nightlyUSD];
  if (v.step === 'results') {
    for (const { place } of v.rows) for (const offer of place.publishedPrices ?? []) {
      if (!bases.some(basis => sameCostBasis(basis, offer))) bases.push(offer);
    }
  }
  const cost = v.step === 'results' && v.ranking.by === 'cost' ? v.ranking.basis : null;
  const costLabels: Record<string, string> = {
    accommodation: l('Personal quote · USD/night', 'السعر الشخصي · دولار/ليلة'),
    'two-boat-dives': l('Two boat dives · EUR/session', 'غوصتان من القارب · يورو/جلسة'),
    'dive-equipment-rental': l('Dive equipment · EUR/day', 'معدات الغوص · يورو/يوم'),
    'seven-night-dive-stay': l('Seven-night dive stay · EUR/person', 'إقامة وغوص لسبع ليالٍ · يورو/شخص'),
  };
  const destinationHeading = useRef<HTMLHeadingElement>(null);
  const destinationUid = v.step === 'results' ? v.destination?.uid : undefined;
  useEffect(() => { if (destinationUid) destinationHeading.current?.focus(); }, [destinationUid]);
  const origin = v.step !== 'origin' ? v.origin : null;
  const previous = state.history.slice().reverse().find(view => view.step !== 'origin' && view.origin !== origin);
  const previousOrigin = previous?.step !== 'origin' ? previous?.origin : null;
  const priorUid = previousOrigin?.method === 'place' ? previousOrigin.uid : null;
  const priorPlace = catalog.find(p => p.uid === priorUid);
  const placeOrigin = origin?.method === 'place' ? catalog.find(p => p.uid === origin.uid) : null;
  const methods = { gps: 'GPS', map: l('Map point', 'نقطة على الخريطة'), manual: l('Coordinates', 'الإحداثيات'), place: '' };
  const objectiveLabel = (o: Objective) => o === 'fastest-time' ? l('Fastest time', 'أسرع وقت') : l('Shortest distance', 'أقصر مسافة');
  const unavailable = l('Unavailable', 'غير متاح');
  const route = v.step === 'results' ? v.route : null;
  const loading = route && !route.metrics && !route.failed;
  const path = route?.metrics?.path;
  const driving = path && route?.metrics?.byUid.get(path.uid);
  const number = new Intl.NumberFormat(lang, { maximumFractionDigits:1 });

  const routeFeedback = v.step === 'results' && <>
    {loading && <p role="status">{route.request.purpose === 'selected' ? l('Calculating your route…', 'جارٍ حساب المسار إلى وجهتك…') : l('Evaluating road connections…', 'جارٍ حساب مسارات الطرق…')}</p>}
    {route?.failed && <div role="status">{l('Road calculation failed.', 'تعذّر حساب المسار عبر الطرق.')}
      <button onClick={() => send({type:'retry-road'})}>{l('Retry routing', 'أعد حساب المسار')}</button></div>}
    {v.destination && <dl className="atlas-distance-comparison" role="status">
      <div className="atlas-distance-direct">
        <dt>{l('Straight-line distance', 'المسافة بخط مستقيم')}</dt>
        <dd>{number.format(distanceMeters(v.origin.point, v.destination.point))} {l('m', 'م')}</dd>
      </div>
      <div className="atlas-distance-road">
        <dt>{route?.request.objective === 'fastest-time' ? l('Fastest road route', 'مسافة أسرع طريق') : l('Shortest road distance', 'أقصر مسافة عبر الطرق')}</dt>
        <dd>{driving ? <>{number.format(driving.meters)} {l('m', 'م')}</> :
          loading ? l('Calculating…', 'جارٍ الحساب…') : l('No mapped road route', 'المسار عبر الطرق غير متاح')}</dd>
      </div>
    </dl>}
    {path && (path.originOffset >= 1 || path.destinationOffset >= 1) && <p className="atlas-road-access">
      {l('The road route uses mapped road points. Dashed gaps to the pins are outside the road distance.', 'المسار يبدأ وينتهي عند نقاط على الطريق. الفواصل المتقطعة لعلامات الأماكن خارج حساب المسافة.')}
      {' '}{l('Start / end gap', 'الفاصل عند البداية / النهاية')} · <bdi>{number.format(path.originOffset)} / {number.format(path.destinationOffset)} {l('m', 'م')}</bdi>
    </p>}
    {route?.metrics && (path || route.request.purpose !== 'selected') && <div className="road-summary">
      {!v.destination && <>
        <strong>{objectiveLabel(route.request.objective)}</strong>
        <p role="status">{l('Reachable', 'يمكن الوصول إليه')} · {[...route.metrics.byUid.values()].filter(Boolean).length} / {route.request.destinations.length}</p>
      </>}
      {path && driving && <p>{l('Road length', 'طول الطريق')} · {number.format(driving.meters)} {l('m', 'م')}<br/>
        {l('Estimated driving time', 'زمن القيادة التقديري')} · {number.format(driving.seconds/60)} {l('min', 'دقيقة')}</p>}
      <details><summary>{l('Route details and source', 'تفاصيل المسار والمصدر')}</summary>
        <small>{l('Only mapped public driving roads count toward distance. Nearby road points may differ from actual entrances.', 'المسافة تشمل طرق السيارات العامة المرسومة. قد تختلف نقاط الطريق القريبة عن المداخل الفعلية.')}</small>
        {path && <>
          <p>{l('Blue origin · red destination · outlined road snaps · dotted off-road gaps', 'البداية بالأزرق · الوجهة بالأحمر · نقاط الارتباط بإطار · الفجوات خارج الطريق بخط منقّط')}</p>
        </>}
        <small>{l('Road snapshot', 'تاريخ بيانات الطرق')} · {route.metrics.provider} · <a href="https://www.openstreetmap.org/copyright">ODbL</a> · <a href={graphDownload} download="safaga-road-network.json.gz">{l('Download graph', 'تنزيل شبكة الطرق')}</a></small>
      </details>
    </div>}
  </>;

  return <aside className="atlas-sidebar nearby-panel" aria-label={l('Nearby search', 'البحث عن الأماكن القريبة')}>
    <div className="atlas-sidebar-scroll">
      <h2>{v.step === 'results' ? l('Nearby places', 'أماكن قريبة') : l('Nearby search', 'البحث عن الأماكن القريبة')}</h2>
      <div className="nearby-actions">
        <button disabled={!state.history.length && state.gpsId === null} onClick={() => send({ type: 'back' })}>{l('Back one step', 'الخطوة السابقة')}</button>
        <button onClick={() => { setLat(''); setLng(''); setCustom(''); send({ type: 'reset' }); }}>{l('Reset search', 'بدء بحث جديد')}</button>
      </div>
      {priorPlace && <p className="atlas-previous-origin">{l('Previous origin', 'نقطة البداية السابقة')} · <bdi>{priorPlace.name.translations[lang] ?? priorPlace.name.original}</bdi></p>}
      {state.problem && !(state.problem === 'unreachable' && destinationUid) && <p role="alert">{issues[state.problem][ar ? 1 : 0]}</p>}
      {v.step === 'origin' ? <section>
        <h3>{l('Choose an origin', 'اختر نقطة البداية')}</h3>
        <p>{l('Study area', 'نطاق الدراسة')} <bdi>{coverage.south}–{coverage.north}° N · {coverage.west}–{coverage.east}° E</bdi></p>
        <div className="nearby-actions">
          <button onClick={gps}>{l('Use my location', 'استخدم موقعي')}</button>
          <button aria-pressed={v.pickOnMap} onClick={() => send({ type: 'map-pick' })}>{l('Pick on map', 'اختر من الخريطة')}</button>
        </div>
        {state.gpsId !== null && <p role="status">{l('Waiting for your location…', 'جارٍ تحديد موقعك…')}</p>}
        {v.pickOnMap && <p role="status">{l('Click a point on the map.', 'انقر على نقطة في الخريطة.')}</p>}
        <form noValidate onSubmit={e => { e.preventDefault(); send({ type: 'point', method: 'manual', lat, lng }); }}>
          <label>{l('Latitude', 'خط العرض')}<input dir="ltr" inputMode="decimal" aria-invalid={state.problem === 'coordinate' || state.problem === 'coverage' || undefined} value={lat} onChange={e => setLat(e.target.value)} /></label>
          <label>{l('Longitude', 'خط الطول')}<input dir="ltr" inputMode="decimal" aria-invalid={state.problem === 'coordinate' || state.problem === 'coverage' || undefined} value={lng} onChange={e => setLng(e.target.value)} /></label>
          <button>{l('Use coordinates', 'استخدم الإحداثيات')}</button>
        </form>
        <label>{l('Start at a place', 'ابدأ من مكان مسجل')}<select value="" onChange={e => send({ type: 'place-origin', uid: e.target.value })}>
          <option value="" disabled>{l('Choose a place', 'اختر مكانًا')}</option>
          {catalog.map(p => <option key={p.uid} value={p.uid}>{p.name.translations[lang] ?? p.name.original} · {p.uid}</option>)}
        </select></label>
      </section> : <section>
        <p>{l('Origin', 'البداية')} · <strong>{placeOrigin?.name.translations[lang] ?? placeOrigin?.name.original ?? methods[v.origin.method]}</strong><br/>
          <bdi>{v.origin.point.lat.toFixed(5)}, {v.origin.point.lng.toFixed(5)}</bdi></p>
        <button onClick={() => send({ type: 'replace' })}>{l('Replace origin', 'تغيير نقطة البداية')}</button>
        {!v.cross && <label>{t(lang).category}
          <select value={v.category} onChange={e => send({ type: 'category', category: e.target.value as Category })}>
            {categories.map(c => <option key={c} value={c}>{categoryLabel(c)}</option>)}
          </select></label>}
      </section>}
      {v.step === 'results' && <section>
        {v.cross && <h3>{categoryLabel(v.category)}</h3>}
        {v.scope.kind === 'radius' ? <>
          <label>{l('Geographic radius', 'نصف القطر الجغرافي')}<select value={v.scope.meters} onChange={e => send({ type: 'radius', meters: e.target.value })}>
            {Array.from(new Set<number>([...presets, v.scope.meters])).sort((a,b) => a-b).map(n => <option key={n} value={n}>{n} {l('m', 'م')}</option>)}
          </select></label>
          <form noValidate onSubmit={e => { e.preventDefault(); send({ type: 'radius', meters: custom }); }}>
            <label>{l('Custom radius (m)', 'نصف قطر مخصص (م)')} · 1–{maxRadius}<input inputMode="decimal" aria-invalid={state.problem === 'radius' || undefined} value={custom} onChange={e => setCustom(e.target.value)} /></label>
            <button>{l('Apply radius', 'تطبيق النطاق')}</button>
          </form>
          <label>{l('Rank by', 'ترتيب حسب')}<select value={v.ranking.by} onChange={e => {
            const by = e.target.value as Ranking['by'];
            send({ type: 'rank', ranking: by === 'cost' ? { by, basis: nightlyUSD } : { by } });
          }}>{Object.entries(ranks).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          {cost && <>
            <label>{l('Compare prices for', 'مقارنة أسعار')}<select value={bases.findIndex(basis => sameCostBasis(basis, cost))}
              onChange={e => send({ type: 'rank', ranking: { by: 'cost', basis: bases[Number(e.target.value)] } })}>
              {bases.map((basis, index) => <option value={index} key={basis.service}>{costLabels[basis.service] ?? `${basis.service} · ${basis.currency}/${basis.unit}`}</option>)}
            </select></label>
            <p>{l('Published base prices are dated. Check each offer for fees and inclusions. Workbook prices omit billing units.', 'الأسعار الأساسية المنشورة مؤرخة. راجع الرسوم وما يشمله كل عرض. أسعار ملف المصدر بلا وحدات فوترة.')}</p>
          </>}
          <button disabled={!v.rows.length} onClick={() => send({ type: 'nearest' })}>{l('Select geographically nearest', 'اختر الأقرب جغرافيًا')}</button>
        </> : <p>{l('Nearest by road across this category', 'الأقرب عبر الطرق في هذه الفئة')}</p>}
        <p role="status">{l('Choose a destination from the map or the list', 'اختر وجهة من الخريطة أو القائمة')} · {v.rows.length}{visibleUids.size !== v.rows.length && <> · {visibleUids.size} {l('visible', 'ظاهرة')}</>}</p>
        {!v.rows.length && <p>{l('No matching places.', 'لا توجد أماكن مطابقة.')}</p>}
        {!!v.rows.length && <fieldset><legend>{l('Find nearest by road', 'اكتشف الأقرب عبر الطرق')}</legend>
          {(['fastest-time','shortest-distance'] as const).map(objective => <button key={objective} onClick={() => send({ type: 'road', purpose: 'direct', objective })}>{objectiveLabel(objective)}</button>)}
        </fieldset>}
        {!v.destination && routeFeedback}
        {v.destination && <section className="nearby-destination">
          <h3 tabIndex={-1} ref={destinationHeading}>{l('Destination', 'الوجهة')} · {v.destination.name.translations[lang] ?? v.destination.name.original}</h3>
          {routeFeedback}
          <MedicalNotice place={v.destination.source} lang={lang} />
          <p className="atlas-discovery-label">{v.geographicWinner ? l('Geographic nearest', 'الأقرب جغرافيًا') : route?.request.purpose === 'direct' && path ? l('Nearest by the selected road objective', 'الأقرب وفق معيار الطريق المحدد') : null}</p>
          <button onClick={() => send({ type: 'close-details' })}>{l('Clear destination', 'إلغاء تحديد الوجهة')}</button>
          <RecordDetails lang={lang} place={v.destination} />
          <fieldset><legend>{l('Route to this place', 'المسار إلى هذا المكان')}</legend>
            {(['fastest-time','shortest-distance'] as const).map(objective => <button key={objective} onClick={() => send({ type: 'road', purpose: 'selected', objective })}>{objectiveLabel(objective)}</button>)}
          </fieldset>
          {(v.destination.kind === 'hotel' || v.destination.kind === 'activity') && <fieldset><legend>{v.destination.kind === 'hotel' ? l('Find activities from this hotel', 'ابحث عن أنشطة من هذا الفندق') : l('Find hotels from this activity', 'ابحث عن فنادق من هذا النشاط')}</legend>
            <button onClick={() => send({ type: 'cross', mode: 'radius' })}>{l('Within a radius', 'داخل نطاق جغرافي')}</button>
            <button onClick={() => send({ type: 'cross', mode: 'nearest-road' })}>{l('Nearest on the road', 'الأقرب عبر الطرق')}</button>
          </fieldset>}
        </section>}
        {v.scope.kind === 'radius' && <ul>{orderedResults(v).filter(row => visibleUids.has(row.place.uid)).map(row => {
          const unit = v.ranking.by === 'driving-duration' ? l('s', 'ث') : l('m', 'م');
          let value = unavailable;
          if (v.ranking.by === 'driving-duration' || v.ranking.by === 'driving-distance') {
            if (v.rankingMetrics?.byUid.get(row.place.uid) === null) value = l('Unreachable on this network', 'لا يمكن الوصول عبر هذه الشبكة');
            else if (route?.request.purpose === 'ranking' && loading) value = l('Calculating…', 'جارٍ الحساب…');
            else if (route?.failed && route.request.purpose === 'ranking') value = l('Evaluation failed', 'تعذر التقييم');
            else value = l('Unknown', 'غير معروف');
          }
          if (row.value !== null) {
            if (v.ranking.by === 'rating' && row.place.rating) value = `${row.place.rating.value}/${row.place.rating.scale} · ${row.place.rating.date}`;
            else if (v.ranking.by === 'cost') value = `${row.value} ${v.ranking.basis.currency}`;
            else value = `${row.value.toFixed(1)} ${unit}`;
          }
          return <li key={row.place.uid}><button aria-current={destinationUid === row.place.uid || undefined} onClick={() => send({ type: 'select', uid: row.place.uid })}>
            <strong dir="auto">{row.place.name.translations[lang] ?? row.place.name.original}</strong><small>{ranks[v.ranking.by]} · {value}</small>
          </button></li>;
        })}</ul>}
      </section>}
    </div>
  </aside>;
}
