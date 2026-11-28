import { useMemo, useReducer, useState } from 'react';
import { ArrowUpLeft, Compass, ExternalLink, Hotel, MapPin, Navigation, Star, Waves, X } from 'lucide-react';
import type { GroupFilter, Lang, Place } from './types';
import { filterPlaces, findCoordinateNeighbors, googleMapsDirectionsUrl, googleMapsPlaceUrl, places } from './lib/places';
import { groupLabels } from './lib/i18n';
import { straightLineKm } from './lib/insights';
import { displayName, locationCoords, urlSafe } from './lib/presentation';
import { MapExplorer } from './components/MapExplorer';
import { PlaceGallery, PlaceImage } from './components/CommonsImage';
import { mediaForPlace } from './lib/media';
import { MapSidebar } from './components/MapSidebar';
import { NearbyPanel } from './components/NearbyPanel';
import { normalizePlaces } from './gis/catalog';
import { useRoadRouting } from './gis/roads/useRoadRouting';
import { initial, transition, type Action, type Exploration } from './gis/exploration';
import { plannerHref, readHotelQuotes } from './lib/planning';

const sourceByUid = new Map(places.map(place => [place.properties.uid, place]));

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
        <PlaceImage place={place} alt={displayName(place)} className="record-card-photo" />
        <div className="record-art-overlay" />
        <span className="record-number">{p.sourceId || p.uid}</span>
        <span className="art-symbol">{p.kind === 'hotel' ? <Hotel size={29} /> : <Waves size={30} />}</span>
      </div>
      <div className="record-card-inner">
        <span className="record-group">{groupLabels[lang][p.group]}</span>
        <h3 dir="auto">{displayName(place)}</h3>
        <p className="record-description" dir="auto">
          {safeText(p.description || p.activityType || p.category, lang === 'ar' ? 'وجهة تستحق الاكتشاف.' : 'A destination worth exploring.')}
        </p>
        <small dir="ltr">{locationCoords(place)}</small>
        <div className="record-card-bottom">
          <span>{p.kind === 'hotel' ? 'Stay' : 'Experience'}</span>
          <ArrowUpLeft size={17} />
        </div>
      </div>
    </button>
  );
}


export function Explorer({ lang }: { lang: Lang }) {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<GroupFilter>('all');
  const [verified, setVerified] = useState(false);
  const [priced, setPriced] = useState(false);
  const [selected, setSelected] = useState<Place | null>(null);
  const [nearby, setNearby] = useState(false);
  const catalog = useMemo(() => normalizePlaces(places, readHotelQuotes()), []);
  const [exploration, send] = useReducer((state: Exploration, action: Action) => transition(catalog, state, action), initial);
  useRoadRouting(nearby, exploration, send);
  const view = exploration.view;
  const rows = view.step === 'results' ? view.rows : null;
  const nearbyMarkers = useMemo(() => rows ? rows.map(row => sourceByUid.get(row.place.uid)!) : places, [rows]);
  const [fit, setFit] = useState(0);
  const [tab, setTab] = useState<'overview' | 'snapshot' | 'reviews'>('overview');
  const items = useMemo(() => filterPlaces(places, { search, group, verifiedOnly: verified, pricedOnly: priced }), [search, group, verified, priced]);
  const select = (place: Place) => {
    setSelected(place);
    setTab('overview');
  };
  const peers = selected ? findCoordinateNeighbors(selected) : [];

  return (
    <main className="container workspace-page">
      <SectionHead
        kicker={lang === 'ar' ? 'أطلس سفاجا' : 'Safaga Atlas'}
        title={lang === 'ar' ? 'خريطة سفاجا التفاعلية' : 'Interactive map of Safaga'}
        level={1}
        subtitle={lang === 'ar' ? 'صفّ الأماكن واختر موقعًا لعرض تفاصيله أو مراجعاته أو اتجاهات الوصول إليه.' : 'Filter the map, inspect places, and jump to directions or reviews in one flow.'}
      />
      <div className="nearby-actions explorer-modes">
        <button aria-pressed={!nearby} onClick={() => { setNearby(false); send({ type: 'reset' }); }}>{lang === 'ar' ? 'دليل الأماكن' : 'Place directory'}</button>
        <button aria-pressed={nearby} onClick={() => setNearby(true)}>{lang === 'ar' ? 'البحث حول نقطة بداية' : 'Search around an origin'}</button>
      </div>
      <div className="workspace">
        {nearby ? <NearbyPanel lang={lang} catalog={catalog} state={exploration} send={send} /> : <MapSidebar
          lang={lang} allPlaces={places} visible={items} selected={selected}
          search={search} group={group} verified={verified} priced={priced}
          onSearch={setSearch} onGroup={setGroup} onVerified={setVerified}
          onPriced={setPriced} onSelect={select} onFit={() => setFit((value) => value + 1)}
        />}

        <div className="workspace-map">
          <MapExplorer lang={lang} roadPath={nearby && view.step === 'results' ? view.route?.metrics?.path : undefined} directory={!nearby} visible={nearby ? nearbyMarkers : items}
            selected={nearby ? (view.step === 'results' ? sourceByUid.get(view.destination?.uid ?? '') ?? null : null) : selected}
            onSelect={nearby ? p => send({ type: 'select', uid: p.properties.uid }) : select}
            onMapOrigin={nearby && view.step === 'origin' && view.pickOnMap ? (lat, lng) => send({ type: 'point', method: 'map', lat, lng }) : null}
            origin={nearby && view.step !== 'origin' ? view.origin.point : null}
            radius={nearby && view.step === 'results' && view.scope.kind === 'radius' ? view.scope.meters : null}
            fitRequest={nearby ? 0 : fit} />
          {!nearby && selected ? (
            <div className="map-selection clean-selection">
              <div className="selection-head">
                <span>{selected.properties.sourceId} / {groupLabels[lang][selected.properties.group]}</span>
                <button onClick={() => setSelected(null)} aria-label="Close" type="button"><X size={19} /></button>
              </div>
              <h3 dir="auto">{displayName(selected)}</h3>
              <div className="detail-tabs">
                <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')} type="button">Overview</button>
                <button className={tab === 'snapshot' ? 'active' : ''} onClick={() => setTab('snapshot')} type="button">Snapshot</button>
                <button className={tab === 'reviews' ? 'active' : ''} onClick={() => setTab('reviews')} type="button">Reviews</button>
              </div>
              <div className="selection-scroll">
                {tab === 'overview' ? (
                  <>
                    <p dir="auto">{safeText(selected.properties.description, lang === 'ar' ? 'مكان مميز داخل منطقة سفاجا الساحلية.' : 'A notable place within the Safaga coastal region.')}</p>
                    <dl>
                      <dt>Category</dt><dd dir="auto">{safeText(selected.properties.category)}</dd>
                      <dt>Activity Type</dt><dd dir="auto">{safeText(selected.properties.activityType)}</dd>
                      <dt>Price</dt><dd dir="auto">{safeText(selected.properties.price)}</dd>
                      <dt>Duration</dt><dd dir="auto">{safeText(selected.properties.hours)}</dd>
                      <dt>Coordinates</dt><dd>{locationCoords(selected)}</dd>
                    </dl>
                    {peers.length > 1 ? (
                      <div className="shared-small polished-shared">
                        <b>{lang === 'ar' ? 'أماكن قريبة في نفس الموضع' : 'Places at the same coordinate cluster'} ×{peers.length}</b>
                        {peers.map((place) => <button key={place.properties.uid} onClick={() => select(place)} type="button">{displayName(place)}</button>)}
                      </div>
                    ) : null}
                  </>
                ) : tab === 'snapshot' ? (
                  <SnapshotFields place={selected} />
                ) : (
                  <ReviewPanel place={selected} lang={lang} />
                )}
              </div>
              <div className="selection-actions">
                <button className="button primary" onClick={() => open(selected)} type="button">Full Place Profile <ArrowUpLeft size={16} /></button>
                <a href={googleMapsDirectionsUrl(selected)} target="_blank" rel="noopener noreferrer" className="button outline"><Navigation size={16} />Directions</a>
                <a href={plannerHref(selected)} className="button outline"><Hotel size={16}/>{selected.properties.kind === 'hotel' ? 'Find Activities' : 'Find Hotels'}</a>
              </div>
            </div>
          ) : (
            <div className="map-empty-tip"><MapPin size={17} /> {lang === 'ar' ? 'اختر أي Marker لعرض Overview وReviews وDetails.' : 'Select any marker to open the overview, reviews, and details.'}</div>
          )}
        </div>
      </div>
    </main>
  );
}


function PlaceProfile({ lang, place }: { lang: Lang; place: Place }) {
  const p = place.properties;
  const siblings = findCoordinateNeighbors(place);
  const source = urlSafe(p.sourceUrl);
  const nearby = places
    .filter((item) => item.properties.uid !== p.uid)
    .map((item) => ({ item, km: straightLineKm(place, item) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 6);

  return (
    <main className="container inner-page place-page">
      <nav className="breadcrumbs"><a href="#/explorer">{lang === 'ar' ? 'الخريطة' : 'Map'}</a><ArrowUpLeft size={14} />{displayName(place)}</nav>
      <section className="place-heading polished-heading">
        <div>
          <span className="eyebrow">{groupLabels[lang][p.group]} / SAFAGA</span>
          <h1 dir="auto">{displayName(place)}</h1>
          <p dir="auto">{safeText(p.description, lang === 'ar' ? 'وجهة ساحلية مميزة ضمن مشهد سفاجا السياحي.' : 'A notable coastal destination within Safaga.')}</p>
        </div>
        <div className="place-ctas">
          <a href={googleMapsDirectionsUrl(place)} target="_blank" rel="noopener noreferrer" className="button primary"><Navigation size={17} />Directions</a>
          <a href={googleMapsPlaceUrl(place)} target="_blank" rel="noopener noreferrer" className="button outline"><MapPin size={17} />Google Maps</a>
          <a href={googleReviewSearchUrl(place)} target="_blank" rel="noopener noreferrer" className="button outline"><Star size={17} />Reviews</a>
          <a href={plannerHref(place)} className="button outline"><Hotel size={17}/>{p.kind === 'hotel' ? 'Plan Activities' : 'Find Nearby Hotels'}</a>
        </div>
      </section>

      <div className="profile-layout">
        <div className="profile-main">
          <section className="profile-card">
            <SectionHead kicker="PLACE SNAPSHOT" title={lang === 'ar' ? 'معلومات سريعة' : 'Quick facts'} />
            <div className="quick-facts">
              {[
                ['Category', safeText(p.category)],
                ['Activity Type', safeText(p.activityType)],
                ['Price Range', safeText(p.price)],
                ['Duration', safeText(p.hours)],
                ['Contact', safeText(p.contact)],
                ['Coordinates', locationCoords(place)],
              ].map(([key, value]) => (
                <div key={key}><small>{key}</small><strong dir="auto">{value}</strong></div>
              ))}
            </div>
          </section>

          <section className="profile-card">
            <SectionHead kicker={mediaForPlace(p.uid).length ? "PLACE PHOTOS" : "LOCATION VIEW"} title={mediaForPlace(p.uid).length ? (lang === 'ar' ? 'صور مرتبطة بالمكان' : 'Place photographs') : (lang === 'ar' ? 'استكشف موقع المكان' : 'Explore this location')} />
            <PlaceGallery place={place} limit={6} />
          </section>

          <section className="profile-card">
            <SectionHead kicker="REVIEWS / TRAVEL PLATFORMS" title={lang === 'ar' ? 'روابط المراجعات والمنصات' : 'Review and travel platform links'} />
            <ReviewPanel place={place} lang={lang} />
          </section>

          {siblings.length > 1 ? (
            <section className="profile-card">
              <SectionHead kicker="NEARBY CLUSTER" title={lang === 'ar' ? 'أماكن ضمن نفس Cluster المكاني' : 'Places in the same coordinate cluster'} />
              <div className="related-links">
                {siblings.map((item) => (
                  <button onClick={() => open(item)} key={item.properties.uid} type="button">
                    {displayName(item)}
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
          <section className="profile-card">
            <SectionHead kicker="PLACE SNAPSHOT" title={lang === 'ar' ? 'بطاقة مختصرة' : 'Compact snapshot'} />
            <SnapshotFields place={place} />
          </section>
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
  const place = places.find(item => item.properties.uid === uid);
  return place ? <PlaceProfile lang={lang} place={place} />
    : <main className="container inner-page"><h1>{lang === 'ar' ? 'المكان غير موجود' : 'Place not found'}</h1></main>;
}
