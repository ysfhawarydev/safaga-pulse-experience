import { BrandLockup } from './brand';
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ArrowUpLeft, ChevronDown, Compass, ExternalLink, Hotel, MapPin, Navigation, Star, Waves, X } from 'lucide-react';
import type { GroupFilter, Lang, Place } from './types';
import { filterPlaces, findCoordinateNeighbors, googleMapsDirectionsUrl, googleMapsPlaceUrl, places } from './lib/places';
import { groupLabels } from './lib/i18n';
import { straightLineKm } from './lib/insights';
import { displayName, locationCoords, urlSafe } from './lib/presentation';
import { MapExplorer } from './components/MapExplorer';
import { PlaceGallery, PlaceImage } from './components/CommonsImage';
import { markerPhoto, mediaForPlace } from './lib/media';
import { PinPhotoCredit } from './atlas/AtlasPins';
import { CategorySymbol, markerCategory, type MarkerCategory } from './atlas/categories';
import './atlas/workspace.css';
import { MapSidebar } from './components/MapSidebar';
import { CoordinateEvidence } from './components/CoordinateEvidence';
import { applyCoordinateCorrection } from './data/corrections';
import { NearbyPanel, PriceOffers } from './components/NearbyPanel';
import osmFacilities from './data/safaga-facilities.json';
import localFacilities from './data/local-facilities.json';
import { facilityPlace, type Facility } from './data/facilities';
import { normalizePlaces, publishedPrices } from './gis/catalog';
import { useRoadRouting } from './gis/roads/useRoadRouting';
import { initial, transition, type Action, type Exploration } from './gis/exploration';
import { plannerHref, readHotelQuotes } from './lib/planning';
import { MedicalNotice, isMedicalFacility } from './components/MedicalNotice';

const atlasPlaces = [...places.map(applyCoordinateCorrection), ...([...osmFacilities, ...localFacilities] as Facility[]).map(facilityPlace)];
const sourceByUid = new Map(atlasPlaces.map(place => [place.properties.uid, place]));

function open(place: Place) {
  window.location.hash = `/place/${place.properties.uid}`;
}

function SectionHead({
  kicker,
  title,
  subtitle,
  level = 2,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  level?: 1 | 2;
}) {
  const Heading = level === 1 ? 'h1' : 'h2';
  return (
    <div className="section-head">
      <div>
        <span className="eyebrow">{kicker}</span>
        <Heading>{title}</Heading>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
    </div>
  );
}

function safeText(value: string | null | undefined, fallback = '—') {
  return value && value.trim() ? value : fallback;
}

function placeSearchQuery(place: Place) {
  return `${displayName(place)} Safaga Egypt`;
}

function googleReviewSearchUrl(place: Place) {
  const [lng, lat] = place.geometry.coordinates;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${displayName(place)} ${lat},${lng}`)}`;
}

function tripAdvisorSearchUrl(place: Place) {
  return `https://www.tripadvisor.com/Search?q=${encodeURIComponent(placeSearchQuery(place))}`;
}

function bookingSearchUrl(place: Place) {
  return `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(placeSearchQuery(place))}`;
}

function ReviewPanel({ place, lang }: { place: Place; lang: Lang }) {
  const cards = [
    {
      title: 'Google Maps',
      text: lang === 'ar' ? 'استعرض Reviews واتجاهات المكان مباشرة.' : 'Open public reviews and directions.',
      href: googleReviewSearchUrl(place),
    },
    {
      title: 'Tripadvisor',
      text: lang === 'ar' ? 'شاهد آراء المسافرين وما يهمهم قبل الزيارة.' : 'Browse traveler feedback and place context.',
      href: tripAdvisorSearchUrl(place),
    },
    ...(place.properties.kind === 'hotel'
      ? [{ title: 'Booking', text: lang === 'ar' ? 'استكشف الصور والأسعار وملاحظات الضيوف.' : 'Explore rates, photos, and guest notes.', href: bookingSearchUrl(place) }]
      : []),
  ];
  return (
    <div className="review-links-grid">
      {cards.map((card) => (
        <a key={card.title} href={card.href} target="_blank" rel="noopener noreferrer" className="review-link-card">
          <div>
            <span>{card.title}</span>
            <h4>{lang === 'ar' ? 'افتح المراجعات' : 'Open reviews'}</h4>
            <p>{card.text}</p>
          </div>
          <ExternalLink size={18} />
        </a>
      ))}
    </div>
  );
}

function FacilityFields({ place, lang }: { place: Place; lang: Lang }) {
  const p = place.properties;
  if (!p.checkedOn) return null;
  const l = (en: string, ar: string) => lang === 'ar' ? ar : en;
  const missing = l('Unavailable', 'غير متاح');
  const website = urlSafe(p.website ?? null);
  const source = urlSafe(p.sourceUrl);
  const corroboration = urlSafe(p.corroboration ?? null);
  return <dl>
    <dt>{l('Address', 'العنوان')}</dt><dd dir="auto">{p.address ?? missing}</dd>
    <dt>{l('Contact', 'التواصل')}</dt><dd dir="auto">{p.contact ?? missing}</dd>
    <dt>{l('Opening hours', 'ساعات العمل')}</dt><dd dir="auto">{p.hours ?? missing}</dd>
    <dt>{l('Website', 'الموقع الإلكتروني')}</dt><dd>{website ? <a href={website} target="_blank" rel="noreferrer">{l('Visit website', 'زيارة الموقع')}</a> : missing}</dd>
    <dt>{l('Position and source', 'الموقع والمصدر')}</dt>
    <dd>{source ? <a href={source} target="_blank" rel="noreferrer">{p.coordinateQuality} · {p.sourceFile}</a> : p.coordinateQuality} · <bdi>{p.checkedOn}</bdi></dd>
    {corroboration && <><dt>{l('Independent source', 'مصدر مستقل')}</dt><dd><a href={corroboration} target="_blank" rel="noreferrer">{l('View source', 'عرض المصدر')}</a></dd></>}
  </dl>;
}

function SnapshotFields({ place }: { place: Place }) {
  const p = place.properties;
  const fields: Array<[string, string]> = [
    ['Place Name', p.name],
    ['Category', safeText(p.category)],
    ['Activity Type', safeText(p.activityType)],
    ['Price Range', safeText(p.price)],
    ['Duration', safeText(p.hours)],
    ['Contact', safeText(p.contact)],
    ['Coordinates', `${place.geometry.coordinates[1].toFixed(6)}, ${place.geometry.coordinates[0].toFixed(6)}`],
    ['Reference ID', safeText(p.sourceId || p.uid)],
  ];
  return (
    <div className="field-table compact-fields">
      {fields.map(([key, value]) => (
        <div key={key}>
          <span>{key}</span>
          <strong dir="auto">{value}</strong>
        </div>
      ))}
    </div>
  );
}

function PlaceCard({ place, lang, open }: { place: Place; lang: Lang; open: (p: Place) => void }) {
  const p = place.properties;
  return (
    <button className="record-card record-card-equal" type="button" onClick={() => open(place)}>
      <div className={`record-card-art art-${p.group} record-card-photo-art`}>
        <PlaceImage place={place} alt={displayName(place, lang)} className="record-card-photo" />
        <div className="record-art-overlay" />
        <span className="record-number">{p.sourceId || p.uid}</span>
        <span className="art-symbol">{p.checkedOn ? <CategorySymbol category={markerCategory(p)} size={19} /> : p.kind === 'hotel' ? <Hotel size={29} /> : <Waves size={30} />}</span>
      </div>
      <div className="record-card-inner">
        <span className="record-group">{groupLabels[lang][p.group]}</span>
        <h3 dir="auto">{displayName(place, lang)}</h3>
        <p className="record-description" dir="auto">
          {safeText(p.description || p.activityType || p.category, lang === 'ar' ? 'وجهة تستحق الاكتشاف.' : 'A destination worth exploring.')}
        </p>
        <small dir="ltr">{locationCoords(place)}</small>
        <div className="record-card-bottom">
          <span>{p.checkedOn ? groupLabels[lang][p.group] : p.kind === 'hotel' ? 'Stay' : 'Experience'}</span>
          <ArrowUpLeft size={17} />
        </div>
      </div>
    </button>
  );
}


export function Explorer({ lang, active, landingPlace }: { lang: Lang; active: boolean; landingPlace?: string }) {
  const ar = lang === 'ar';
  const l = (en: string, arabic: string) => ar ? arabic : en;
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<GroupFilter>('all');
  const [verified, setVerified] = useState(false);
  const [priced, setPriced] = useState(false);
  const [hidden, setHidden] = useState<ReadonlySet<MarkerCategory>>(() => new Set());
  const [selected, setSelected] = useState<Place | null>(null);
  const [nearby, setNearby] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const catalog = useMemo(() => normalizePlaces(atlasPlaces, readHotelQuotes()), []);
  const [exploration, send] = useReducer((state: Exploration, action: Action) => transition(catalog, state, action), initial);
  useRoadRouting(active && nearby, exploration, send);
  const view = exploration.view;
  const rows = view.step === 'results' ? view.rows : null;
  const route = nearby && view.step === 'results' ? view.route : null;
  const nearbyMarkers = useMemo(() => rows ? rows.map(row => sourceByUid.get(row.place.uid)!) : atlasPlaces, [rows]);
  const [fit, setFit] = useState(0);
  const [tab, setTab] = useState<'overview' | 'snapshot' | 'reviews'>('overview');
  const items = useMemo(() => filterPlaces(atlasPlaces, { search, group, verifiedOnly: verified, pricedOnly: priced }), [search, group, verified, priced]);
  const filtered = nearby ? nearbyMarkers : items;
  const visible = useMemo(() => filtered.filter(place => !hidden.has(markerCategory(place.properties))), [filtered, hidden]);
  const visibleUids = useMemo(() => new Set(visible.map(place => place.properties.uid)), [visible]);
  const pickMode = nearby && view.step === 'origin' && view.pickOnMap;
  const modeButton = useRef<HTMLButtonElement>(null);
  const detailsHeading = useRef<HTMLHeadingElement>(null);
  const sheetContent = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = sheet.current;
    if (!panel || !active) return;
    const measure = () => panel.parentElement?.style.setProperty('--atlas-sheet-height', `${panel.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [active, sheetOpen, pickMode]);
  const select = (place: Place) => {
    if (nearby) send(view.step === 'origin' ? { type: 'place-origin', uid: place.properties.uid } : { type: 'select', uid: place.properties.uid });
    else { setSelected(place); setTab('overview'); }
    setSheetOpen(true);
  };
  useEffect(() => {
    const place = active && landingPlace ? sourceByUid.get(landingPlace) : undefined;
    if (!place) return;
    setNearby(false);
    setSearch('');
    setGroup('all');
    setVerified(false);
    setPriced(false);
    setHidden(new Set());
    setSelected(place);
    setTab('overview');
    setSheetOpen(true);
  }, [active, landingPlace]);
  const mapSelection = nearby ? (view.step === 'results' ? sourceByUid.get(view.destination?.uid ?? '') ?? null : null) : selected;
  const peers = selected ? findCoordinateNeighbors(selected, atlasPlaces) : [];
  const photo = selected && markerPhoto(selected.properties.uid);
  useEffect(() => {
    if (nearby || !selected || !active) return;
    if (sheetContent.current) sheetContent.current.scrollTop = 0;
    detailsHeading.current?.focus({ preventScroll: true });
  }, [nearby, selected, active]);
  useEffect(() => { if (pickMode) setSheetOpen(false); }, [pickMode]);

  return <main className="atlas-workspace" data-sheet={sheetOpen && !pickMode ? 'open' : 'closed'}>
    <h1 className="atlas-heading" tabIndex={-1}><Compass size={22} /><BrandLockup /><span className="lc-sr">{l('Atlas', 'الأطلس')}</span></h1>
    <MapExplorer lang={lang} active={active} sheet={sheet} sheetOpen={sheetOpen && !pickMode} directory={!nearby}
      showDirectLine={nearby && !!mapSelection}
      roadPath={route?.metrics?.path}
      visible={visible} filtered={filtered} all={atlasPlaces} hidden={hidden}
      onToggle={category => setHidden(current => {
        const next = new Set(current);
        if (next.has(category)) next.delete(category); else next.add(category);
        return next;
      })}
      selected={mapSelection} onSelect={select}
      onMapOrigin={pickMode ? (lat, lng) => { send({ type: 'point', method: 'map', lat, lng }); setSheetOpen(true); } : null}
      origin={nearby && view.step !== 'origin' ? view.origin.point : null}
      radius={nearby && view.step === 'results' && view.scope.kind === 'radius' ? view.scope.meters : null}
      fitRequest={nearby ? 0 : fit} />
    <div className="atlas-sheet" ref={sheet}>
      <div className="atlas-sheet-header">
        <div className="nearby-actions explorer-modes" role="group" aria-label={l('Explorer mode', 'وضع الاستكشاف')}>
          <button ref={modeButton} aria-pressed={!nearby} onClick={() => { setNearby(false); setSheetOpen(true); }}>{l('Place directory', 'دليل الأماكن')}</button>
          <button aria-pressed={nearby} onClick={() => { if (!nearby) setHidden(new Set()); setNearby(true); setSheetOpen(true); }}>{l('Search around an origin', 'البحث حول نقطة بداية')}</button>
        </div>
        <button type="button" className="atlas-sheet-toggle" aria-expanded={sheetOpen && !pickMode} aria-controls="atlas-sheet-content"
          aria-label={sheetOpen && !pickMode ? l('Collapse panel', 'طي اللوحة') : l('Expand panel', 'توسيع اللوحة')}
          onClick={() => {
            if (pickMode) send({ type: 'map-pick' });
            setSheetOpen(!sheetOpen || pickMode);
          }}><ChevronDown size={19} /></button>
      </div>
      <div className="atlas-sheet-content" id="atlas-sheet-content" ref={sheetContent}>
        {nearby ? <NearbyPanel lang={lang} catalog={catalog} state={exploration} send={send} visibleUids={visibleUids} /> :
          selected ? <aside className="atlas-detail" aria-label={l('Place details', 'تفاصيل المكان')}>
            <div className="atlas-detail-top">
              <span>{groupLabels[lang][selected.properties.group]} · <bdi>{selected.properties.sourceId}</bdi></span>
              <button onClick={() => { setSelected(null); modeButton.current?.focus(); }} aria-label={l('Close place details', 'إغلاق تفاصيل المكان')} type="button"><X size={19} /></button>
            </div>
            <h2 dir="auto" ref={detailsHeading} tabIndex={-1}>{displayName(selected, lang)}</h2>
            <MedicalNotice place={selected} lang={lang} />
            {photo && <figure className="atlas-detail-photo">
              <img src={`/photos/atlas/${photo.marker}-256.webp`} alt={photo.title} />
              <figcaption><PinPhotoCredit place={selected} lang={lang} /></figcaption>
            </figure>}
            {!selected.properties.checkedOn && <div className="detail-tabs">
              {([['overview', l('Overview', 'نظرة عامة')], ['snapshot', l('Source record', 'سجل المصدر')], ['reviews', l('Reviews', 'المراجعات')]] as const)
                .map(([id, label]) => <button aria-pressed={tab === id} key={id} onClick={() => setTab(id)} type="button">{label}</button>)}
            </div>}
            <div className="atlas-detail-body">
              {tab === 'overview' ? <>
                <p dir="auto">{safeText(selected.properties.description, l('A place in the Safaga study area.', 'مكان ضمن نطاق دراسة سفاجا.'))}</p>
                <dl>
                  <dt>{l('Category', 'التصنيف')}</dt><dd dir="auto">{safeText(selected.properties.category)}</dd>
                  {!selected.properties.checkedOn && <>
                    <dt>{l('Activity', 'النشاط')}</dt><dd dir="auto">{safeText(selected.properties.activityType)}</dd>
                    <dt>{l('Price', 'السعر')}</dt><dd dir="auto">{safeText(selected.properties.price)}</dd>
                    <dt>{l('Duration', 'المدة')}</dt><dd dir="auto">{safeText(selected.properties.hours)}</dd>
                  </>}
                  <dt>{l('Coordinates', 'الإحداثيات')}</dt><dd dir="ltr">{locationCoords(selected)}</dd>
                </dl>
                <FacilityFields place={selected} lang={lang} />
                <CoordinateEvidence uid={selected.properties.uid} lang={lang} />
                <PriceOffers uidPrices={publishedPrices[selected.properties.uid]} lang={lang} />
                {peers.length > 1 && <div className="shared-small">
                  <b>{l('Places at the same coordinates', 'أماكن عند الإحداثيات نفسها')} · {peers.length}</b>
                  {peers.map(place => <button key={place.properties.uid} onClick={() => select(place)} type="button">{displayName(place, lang)}</button>)}
                </div>}
              </> : tab === 'snapshot' ? <SnapshotFields place={selected} /> : <ReviewPanel place={selected} lang={lang} />}
            </div>
            <div className="atlas-detail-actions">
              <button onClick={() => {
                if (view.step !== 'origin') send({ type: 'replace' });
                send({ type: 'place-origin', uid: selected.properties.uid });
                setNearby(true);
              }}>{l('Start here', 'ابدأ من هنا')}</button>
              <button onClick={() => open(selected)} type="button">{l('Place profile', 'صفحة المكان')} <ArrowUpLeft size={16} /></button>
              {!isMedicalFacility(selected) && <a href={googleMapsDirectionsUrl(selected)} target="_blank" rel="noopener noreferrer"><Navigation size={16} />{l('Directions', 'الاتجاهات')}</a>}
              {!selected.properties.checkedOn && <a href={plannerHref(selected)}><Hotel size={16}/>{selected.properties.kind === 'hotel' ? l('Find activities', 'ابحث عن أنشطة') : l('Find hotels', 'ابحث عن فنادق')}</a>}
            </div>
          </aside> : <MapSidebar lang={lang} allPlaces={atlasPlaces} visible={visible} selected={selected}
            search={search} group={group} verified={verified} priced={priced}
            onSearch={setSearch} onGroup={setGroup} onVerified={setVerified}
            onPriced={setPriced} onSelect={select} onFit={() => setFit(value => value + 1)} />}
      </div>
    </div>
  </main>;
}

function PlaceProfile({ lang, place }: { lang: Lang; place: Place }) {
  const p = place.properties;
  const siblings = findCoordinateNeighbors(place, atlasPlaces);
  const source = urlSafe(p.sourceUrl);
  const nearby = atlasPlaces
    .filter((item) => item.properties.uid !== p.uid)
    .map((item) => ({ item, km: straightLineKm(place, item) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 6);

  return (
    <main className="container inner-page place-page">
      <nav className="breadcrumbs"><a href="#/explorer">{lang === 'ar' ? 'الخريطة' : 'Map'}</a><ArrowUpLeft size={14} />{displayName(place, lang)}</nav>
      <section className="place-heading polished-heading">
        <div>
          <span className="eyebrow">{groupLabels[lang][p.group]} / SAFAGA</span>
          <h1 dir="auto">{displayName(place, lang)}</h1>
          <p dir="auto">{safeText(p.description, lang === 'ar' ? 'مكان ضمن نطاق دراسة سفاجا.' : 'A place in the Safaga study area.')}</p>
        </div>
        <div className="place-ctas">
          {!isMedicalFacility(place) && <a href={googleMapsDirectionsUrl(place)} target="_blank" rel="noopener noreferrer" className="button primary"><Navigation size={17} />{lang === 'ar' ? 'الاتجاهات' : 'Directions'}</a>}
          <a href={googleMapsPlaceUrl(place)} target="_blank" rel="noopener noreferrer" className="button outline"><MapPin size={17} />Google Maps</a>
          {!p.checkedOn && <a href={googleReviewSearchUrl(place)} target="_blank" rel="noopener noreferrer" className="button outline"><Star size={17} />Reviews</a>}
          {!p.checkedOn && <a href={plannerHref(place)} className="button outline"><Hotel size={17}/>{p.kind === 'hotel' ? 'Plan Activities' : 'Find Nearby Hotels'}</a>}
        </div>
      </section>

      <div className="profile-layout">
        <div className="profile-main">
          <section className="profile-card">
            <SectionHead kicker="PLACE SNAPSHOT" title={lang === 'ar' ? 'معلومات سريعة' : 'Quick facts'} />
            <MedicalNotice place={place} lang={lang} />
            <div className="quick-facts">
              {[
                ['Category', safeText(p.category)],
                ['Activity Type', safeText(p.activityType)],
                ['Price Range', safeText(p.price)],
                ['Duration', safeText(p.hours)],
                ['Contact', safeText(p.contact)],
                ['Coordinates', locationCoords(place)],
              ].filter(([key]) => !p.checkedOn || key === 'Category' || key === 'Coordinates').map(([key, value]) => (
                <div key={key}><small>{key}</small><strong dir="auto">{value}</strong></div>
              ))}
            </div>
            <FacilityFields place={place} lang={lang} />
            <CoordinateEvidence uid={p.uid} lang={lang} />
            <PriceOffers uidPrices={publishedPrices[p.uid]} lang={lang} />
          </section>

          <section className="profile-card">
            <SectionHead kicker={mediaForPlace(p.uid).length ? "PLACE PHOTOS" : "LOCATION VIEW"} title={mediaForPlace(p.uid).length ? (lang === 'ar' ? 'صور مرتبطة بالمكان' : 'Place photographs') : (lang === 'ar' ? 'استكشف موقع المكان' : 'Explore this location')} />
            <PlaceGallery place={place} lang={lang} limit={6} />
          </section>

          {!p.checkedOn && <section className="profile-card">
            <SectionHead kicker="REVIEWS / TRAVEL PLATFORMS" title={lang === 'ar' ? 'روابط المراجعات والمنصات' : 'Review and travel platform links'} />
            <ReviewPanel place={place} lang={lang} />
          </section>}

          {siblings.length > 1 ? (
            <section className="profile-card">
              <SectionHead kicker="NEARBY CLUSTER" title={lang === 'ar' ? 'أماكن ضمن نفس Cluster المكاني' : 'Places in the same coordinate cluster'} />
              <div className="related-links">
                {siblings.map((item) => (
                  <button onClick={() => open(item)} key={item.properties.uid} type="button">
                    {displayName(item, lang)}
                    <small>{item.properties.sourceId}</small>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          <section className="profile-card">
            <SectionHead kicker="NEARBY PLACES" title={lang === 'ar' ? 'أماكن قريبة داخل منطقة سفاجا' : 'Nearby places within Safaga'} />
            <div className="related-grid equal-related-grid">
              {nearby.map((item) => (
                <div key={item.item.properties.uid} className="related-grid-item">
                  <PlaceCard place={item.item} lang={lang} open={open} />
                  <small>{item.km.toFixed(2)} km / Straight-line</small>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="profile-sidebar">
          {!p.checkedOn && <section className="profile-card">
            <SectionHead kicker="PLACE SNAPSHOT" title={lang === 'ar' ? 'بطاقة مختصرة' : 'Compact snapshot'} />
            <SnapshotFields place={place} />
          </section>}
          <section className="profile-card source-card">
            <Compass size={20} />
            <span>{safeText(p.sourceId || p.uid)} · {groupLabels[lang][p.group]}</span>
            {source ? <a href={source} target="_blank" rel="noopener noreferrer">Open source link <ExternalLink size={16} /></a> : <p>Explore through map, profile, and travel platforms.</p>}
          </section>
        </aside>
      </div>
    </main>
  );
}


export function PlaceRoute({ lang, uid }: { lang: Lang; uid: string }) {
  const place = sourceByUid.get(uid);
  return place ? <PlaceProfile lang={lang} place={place} />
    : <main className="container inner-page"><h1>{lang === 'ar' ? 'المكان غير موجود' : 'Place not found'}</h1></main>;
}
