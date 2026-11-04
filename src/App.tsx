import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpLeft,
  BarChart3,
  BookOpen,
  Compass,
  ExternalLink,
  Globe2,
  Hotel,
  Layers3,
  MapPin,
  Menu,
  Navigation,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Waves,
  X,
} from 'lucide-react';
import type { GroupFilter, Lang, Place } from './types';
import { filterPlaces, findCoordinateNeighbors, googleMapsDirectionsUrl, googleMapsPlaceUrl, groups, places } from './lib/places';
import { groupLabels } from './lib/i18n';
import { breakdown, report, straightLineKm } from './lib/insights';
import { stories } from './lib/editorial';
import { displayName, locationCoords, urlSafe } from './lib/presentation';
import { MapExplorer } from './components/MapExplorer';
import { InsightsPlus } from './components/InsightsPlus';
import { EditorialImage, PlaceGallery, PlaceImage } from './components/CommonsImage';
import { mediaForPlace, storyMedia } from './lib/media';
import { ScrollFramesHero } from './components/ScrollFramesHero';
import { ParallaxShowcase } from './components/ParallaxShowcase';
import { MapSidebar } from './components/MapSidebar';
import { CustomCursor } from './components/CustomCursor';
import { RouteTransition } from './components/RouteTransition';
import { TripPlanner } from './components/TripPlanner';
import { plannerHref } from './lib/planning';
import { spotlights } from './data/publicSpotlights';

function pathNow() {
  return window.location.hash.slice(1).split('?')[0] || '/';
}

function initialLang(): Lang {
  try {
    return localStorage.getItem('safaga-lang') === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

function caption(text: string) {
  return <span className="eyebrow">{text}</span>;
}

function toPlace(place: Place) {
  return `#/place/${place.properties.uid}`;
}

function LinkTo({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className="text-link" href={href}>
      {children}
      <ArrowUpLeft size={17} />
    </a>
  );
}

function SectionHead({
  kicker,
  title,
  subtitle,
  action,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="section-head">
      <div>
        {caption(kicker)}
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {action}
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

function StoryArt({ variant }: { variant: string }) {
  return (
    <div className={`story-art story-${variant}`}>
      <div className="story-orbit one" />
      <div className="story-orbit two" />
      <div className="story-line" />
      <span>SAFAGA / RED SEA</span>
    </div>
  );
}

function HeroFrames({ lang }: { lang: Lang }) {
  const cards = [
    {
      kicker: 'Interactive Map',
      title: lang === 'ar' ? 'خريطة نابضة بالتفاصيل' : 'A living map experience',
      text: lang === 'ar' ? 'Layers وFilters وSelection Panel بتجربة قريبة من منتجات الخرائط الحديثة.' : 'Layers, filters, and a modern map workflow.',
      icon: <Layers3 size={18} />,
      className: 'frame-a',
    },
    {
      kicker: 'Analytics',
      title: lang === 'ar' ? 'قراءة بصرية ذكية' : 'Visual insight, naturally',
      text: lang === 'ar' ? 'Charts أوضح، أخف، وأسهل في الفهم لاتخاذ قرار أسرع.' : 'Clear charts with editorial rhythm and strong hierarchy.',
      icon: <BarChart3 size={18} />,
      className: 'frame-b',
    },
    {
      kicker: 'Coastal Storytelling',
      title: lang === 'ar' ? 'هوية إنسانية وفاخرة' : 'Premium, human-first identity',
      text: lang === 'ar' ? 'واجهة عربية أنيقة مع Terminologies بالإنجليزية في أماكنها الطبيعية.' : 'Elegant Arabic-first UI with English terminology.',
      icon: <Sparkles size={18} />,
      className: 'frame-c',
    },
  ];
  return (
    <div className="hero-frames-wrap">
      <div className="hero-frames-3d">
        {cards.map((card) => (
          <article key={card.title} className={`hero-frame ${card.className}`}>
            <div className="hero-frame-top">
              <span>{card.kicker}</span>
              {card.icon}
            </div>
            <h3>{card.title}</h3>
            <p>{card.text}</p>
            <div className="hero-frame-grid">
              <i />
              <i />
              <i />
              <i />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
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

function Home({ lang, open }: { lang: Lang; open: (p: Place) => void }) {
  const c = report(places);
  const featured = spotlights.slice(0, 4).map(s => places.find(p => p.properties.sourceId === s.sourceId)).filter((p): p is Place => Boolean(p));
  return (
    <main>
      <ScrollFramesHero lang={lang} />

      <section className="container stats-line">
        <div><span>01 / PLACES</span><strong>{c.total}</strong></div>
        <div><span>02 / ACTIVITIES</span><strong>{c.activity}</strong></div>
        <div><span>03 / HOTELS</span><strong>{c.hotels}</strong></div>
        <div><span>04 / COORDINATE POINTS</span><strong>{c.unique}</strong></div>
      </section>

      <section className="container planner-home-teaser">
        <div><span className="eyebrow">STAY + EXPERIENCE</span><h2>{lang === 'ar' ? 'من الفندق للنشاط... في رحلة واحدة.' : 'From your hotel to your next experience.'}</h2><p>{lang === 'ar' ? 'اختار Hotel، فلتر Activities حسب Distance وPrice، وافتح الطريق الحقيقي في Google Maps.' : 'Choose a hotel, filter nearby activities by distance and price, then get directions through Google Maps.'}</p><a href="#/planner" className="button primary">{lang === 'ar' ? 'ابدأ Trip Planner' : 'Open Trip Planner'} <Navigation size={17}/></a></div>
        <div className="planner-home-art"><span>HOTEL</span><div><Hotel size={31}/><span className="planner-home-dash"/><Waves size={32}/></div><span>ACTIVITY · GOOGLE MAPS</span></div>
      </section>

      <section className="container section-block">
        <SectionHead
          kicker="MAP EXPERIENCE"
          title={lang === 'ar' ? 'خريطة أقرب لتجربة المنتجات الحقيقية' : 'A map that feels like a real product'}
          subtitle={lang === 'ar' ? 'Layers وBasemaps وFilters وSelection Panel ومساحة عرض أوسع للتفاعل السريع.' : 'Layered browsing, cleaner selection, and a wider, faster map workspace.'}
          action={<LinkTo href="#/explorer">Open Map Studio</LinkTo>}
        />
        <div className="feature-grid">
          <div className="feature-graphic signature-graphic">
            <StoryArt variant="sea" />
            <span className="map-demo-chip"><MapPin size={17} /> Coastal Intelligence</span>
          </div>
          <div className="feature-description">
            <span className="eyebrow">INTERACTION FIRST</span>
            <h3>{lang === 'ar' ? 'خريطة متوازنة بصريًا وسهلة الفهم' : 'Balanced, intuitive, map-led UX'}</h3>
            <p>{lang === 'ar' ? 'التجربة الآن أكثر هدوءًا، أوضح في ترتيب المعلومات، وأقرب لأسلوب المنصات السياحية الحديثة.' : 'A calmer, more human interface with clearer spatial hierarchy and stronger browsing flow.'}</p>
            <div className="feature-list">
              <span><Layers3 size={16} /> Street / Light / Satellite</span>
              <span><Search size={16} /> Search & Filters</span>
              <span><Navigation size={16} /> Directions & Reviews</span>
              <span><Sparkles size={16} /> Premium Place Profiles</span>
            </div>
            <a href="#/explorer" className="button primary">Interactive Map <ArrowUpLeft size={17} /></a>
          </div>
        </div>
      </section>

      <section className="tinted-section">
        <div className="container section-block">
          <SectionHead
            kicker="ANALYTICS"
            title={lang === 'ar' ? 'فنادق وأنشطة معروفة في قلب Analytics' : 'Known hotels and activities, through Analytics'}
            subtitle={lang === 'ar' ? 'شاهد Review counts وتقييمات منشورة لأماكن مختارة، وافتح صفحتها مباشرة.' : 'Explore sourced review counts and ratings for selected destinations.'}
            action={<LinkTo href="#/analytics">Explore Analytics</LinkTo>}
          />
          <div className="home-analyses">
            <div className="home-bar-chart">
              <span className="eyebrow">TRAVELER REVIEWS / FEATURED HOTELS</span>
              {spotlights.filter(s => s.kind === 'hotel').map(item => (
                <div className="chart-line" key={item.sourceId}>
                  <span title={item.name}>{item.name.split(' ').slice(0, 3).join(' ')}</span>
                  <div><i style={{ width: `${item.reviews / 7195 * 100}%` }} /></div>
                  <strong>{(item.reviews / 1000).toFixed(1)}k</strong>
                </div>
              ))}
              <p className="source-disclaimer">Tripadvisor · Review count snapshot · 4 Nov 2026</p>
            </div>
            <div className="home-insight-note upgraded-note">
              <div className="huge-number">{spotlights.filter(s => s.kind === 'activity').length}<small> / {c.activity}</small></div>
              <p>{lang === 'ar' ? 'أنشطة مختارة مع Public Review signals قابلة للاستكشاف.' : 'Featured activities with public-review signals.'}</p>
              <hr />
              <div className="huge-number alt">{spotlights.filter(s => s.kind === 'hotel').length}</div>
              <p>{lang === 'ar' ? 'فنادق معروفة ضمن Charts تعتمد على أعداد Reviews المعلنة.' : 'Recognized hotels highlighted through published review totals.'}</p>
            </div>
          </div>
        </div>
      </section>

      <ParallaxShowcase lang={lang} />

      <section className="container section-block">
        <SectionHead
          kicker="FEATURED PLACES"
          title={lang === 'ar' ? 'اختيارات أولية للاستكشاف' : 'A selection worth exploring'}
          subtitle={lang === 'ar' ? 'عينة افتتاحية تمنح المستخدم بداية قوية داخل الموقع.' : 'Editorially surfaced locations for a stronger first impression.'}
          action={<LinkTo href="#/directory">See all places</LinkTo>}
        />
        <div className="cards-grid equal-grid">
          {featured.map((place) => <PlaceCard key={place.properties.uid} place={place} lang={lang} open={open} />)}
        </div>
      </section>
    </main>
  );
}

function Explorer({ lang, open }: { lang: Lang; open: (p: Place) => void }) {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<GroupFilter>('all');
  const [verified, setVerified] = useState(false);
  const [priced, setPriced] = useState(false);
  const [selected, setSelected] = useState<Place | null>(null);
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
        kicker="MAP STUDIO / INTERACTIVE GIS"
        title={lang === 'ar' ? 'استكشف سفاجا عبر واجهة خرائط أقوى' : 'Explore Safaga through a stronger map interface'}
        subtitle={lang === 'ar' ? 'اختر Category، صفّي النتائج، ثم افتح Place Profile أو Reviews أو Directions بنقرة واحدة.' : 'Filter the map, inspect places, and jump to directions or reviews in one flow.'}
      />
      <div className="workspace">
        <MapSidebar
          lang={lang} allPlaces={places} visible={items} selected={selected}
          search={search} group={group} verified={verified} priced={priced}
          onSearch={setSearch} onGroup={setGroup} onVerified={setVerified}
          onPriced={setPriced} onSelect={select} onFit={() => setFit((value) => value + 1)}
        />

        <div className="workspace-map">
          <MapExplorer lang={lang} visible={items} selected={selected} onSelect={select} onCoordinateGroup={() => {}} fitRequest={fit} />
          {selected ? (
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

function Directory({ lang, open }: { lang: Lang; open: (p: Place) => void }) {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<GroupFilter>('all');
  const items = useMemo(() => filterPlaces(places, { search, group, verifiedOnly: false, pricedOnly: false }), [search, group]);
  return (
    <main className="container inner-page">
      <SectionHead
        kicker="DIRECTORY / PLACES"
        title={lang === 'ar' ? 'دليل الأماكن' : 'Place directory'}
        subtitle={lang === 'ar' ? 'واجهة تصفح واسعة وسريعة للانتقال بين Hotels وActivities وNature spots.' : 'A broad, fast directory for hotels, activities, and nature spots.'}
      />
      <div className="directory-toolbar">
        <label className="searchfield wide">
          <Search size={17} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by place name, activity or ID" />
          {search ? <button onClick={() => setSearch('')} type="button"><X size={15} /></button> : null}
        </label>
        <div className="filter-list compact-filters">
          <button className={group === 'all' ? 'on' : ''} onClick={() => setGroup('all')} type="button">All</button>
          {groups.map((g) => <button key={g} className={group === g ? 'on' : ''} onClick={() => setGroup(g)} type="button">{groupLabels[lang][g]}</button>)}
        </div>
      </div>
      <div className="cards-grid equal-grid">
        {items.map((place) => <PlaceCard key={place.properties.uid} place={place} lang={lang} open={open} />)}
      </div>
    </main>
  );
}

function Articles({ lang }: { lang: Lang }) {
  return (
    <main className="container inner-page">
      <SectionHead
        kicker="EDITORIAL / COASTAL STORIES"
        title={lang === 'ar' ? 'مقالات وسرد بصري عن سفاجا' : 'Stories and editorial perspectives'}
        subtitle={lang === 'ar' ? 'نصوص قصيرة تمنح الموقع طابعًا إنسانيًا وتحافظ على الهوية الجغرافية والسياحية.' : 'Short reads that add narrative depth to the atlas.'}
      />
      <div className="article-grid">
        {stories.map((story) => {
          const leadPlace = places.find((place) => story.ids.some((id) => id === place.properties.sourceId));
          return (
          <a href={`#/articles/${story.slug}`} className="article-card editorial-card" key={story.slug}>
            <div className="article-card-media"><EditorialImage asset={storyMedia[story.slug]} alt={story.title} className="article-cover" /></div>
            <div>
              <span>{story.eyebrow}</span>
              <h3>{story.title}</h3>
              <p>{story.intro}</p>
              <div><small>{story.ids.length} Place References</small><ArrowUpLeft size={20} /></div>
            </div>
          </a>
          );
        })}
      </div>
    </main>
  );
}

function ArticlePage({ lang, story, open }: { lang: Lang; story: typeof stories[number]; open: (p: Place) => void }) {
  const sources = places.filter((place) => story.ids.some((id) => id === place.properties.sourceId));
  return (
    <main className="container inner-page article-page">
      <nav className="breadcrumbs"><a href="#/articles">Articles</a><ArrowUpLeft size={14} />{story.title}</nav>
      <div className="article-hero article-hero-rich">
        <div className="article-hero-copy">
          <span className="eyebrow">{story.eyebrow}</span>
          <h1>{story.title}</h1>
          <p>{story.intro}</p>
        </div>
        <div className="article-hero-media">
          <EditorialImage asset={storyMedia[story.slug]} alt={story.title} className="article-hero-image" creditLink />
        </div>
      </div>
      <div className="article-gallery-strip">
        {sources.slice(0, 4).map((place) => <PlaceImage key={place.properties.uid} place={place} alt={displayName(place)} className="article-gallery-shot" />)}
      </div>
      <div className="reading-layout">
        <article>{story.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</article>
        <aside>
          <span className="eyebrow">PLACE REFERENCES</span>
          {story.ids.map((id) => (
            <div key={id}>
              <code>{id}</code>
              <span>{places.find((place) => place.properties.sourceId === id)?.properties.name || 'Reference'}</span>
            </div>
          ))}
        </aside>
      </div>
      <section className="section-block">
        <SectionHead kicker="REFERENCED PLACES" title="Places behind this story" />
        <div className="cards-grid equal-grid">
          {sources.slice(0, 6).map((place) => <PlaceCard place={place} key={place.properties.uid} lang={lang} open={open} />)}
        </div>
      </section>
    </main>
  );
}

function Discover({ lang }: { lang: Lang }) {
  const c = report(places);
  return (
    <main className="container inner-page">
      <SectionHead
        kicker="DISCOVER / SAFAGA"
        title={lang === 'ar' ? 'لقطة سريعة عن المشهد السياحي في سفاجا' : 'A quick read on Safaga’s destination mix'}
        subtitle={lang === 'ar' ? 'صفحة تعريفية أخف للعرض على العميل أو الزائر بدل صفحة Technical أو داخلية.' : 'A cleaner public-facing summary page.'}
      />
      <div className="source-tiles discover-tiles">
        <div>
          <Compass size={27} />
          <span>COASTAL ATLAS</span>
          <h3>{lang === 'ar' ? 'منصة متعددة الصفحات' : 'Multi-page destination platform'}</h3>
          <p>{lang === 'ar' ? 'Landing Page، Directory، Articles، Analytics، وInteractive Map ضمن تجربة واحدة مترابطة.' : 'Landing page, directory, articles, analytics, and map in a single flow.'}</p>
        </div>
        <div>
          <Navigation size={27} />
          <span>SPATIAL BROWSING</span>
          <h3>{lang === 'ar' ? 'استكشاف أسرع للمواقع' : 'Faster spatial browsing'}</h3>
          <p>{lang === 'ar' ? 'انطلاقًا من الخريطة أو البطاقات أو المقالات للوصول إلى نفس Place Profile بسهولة.' : 'Jump from map, cards, or stories to the same place profile.'}</p>
        </div>
      </div>
      <div className="quality-cards discover-cards">
        {[
          ['Interactive Map', 1],
          ['Analytics Views', 8],
          ['Articles', stories.length],
          ['Place Profiles', c.total],
          ['Hotels', c.hotels],
          ['Activities', c.activity],
        ].map(([name, value]) => (
          <div key={name}><strong>{value}</strong><span>{name}</span></div>
        ))}
      </div>
    </main>
  );
}

function PlaceProfile({ lang, place, open }: { lang: Lang; place: Place; open: (p: Place) => void }) {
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
      <nav className="breadcrumbs"><a href="#/directory">Directory</a><ArrowUpLeft size={14} />{displayName(place)}</nav>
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

export default function App() {
  const [path, setPath] = useState(pathNow);
  const [lang, setLang] = useState<Lang>(initialLang);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const sync = () => {
      setPath(pathNow());
      setMenu(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('safaga-lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const root = document.querySelector('.atlas-route-enter');
    if (!root) return;
    const targets = root.querySelectorAll<HTMLElement>('.section-block, .record-card, .article-card, .report-chart, .profile-card, .home-bar-chart, .home-insight-note, .atlas-parallax-main, .atlas-parallax-floating');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('atlas-reveal-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });
    targets.forEach((target, index) => {
      target.classList.add('atlas-reveal-target');
      target.style.setProperty('--reveal-delay', `${(index % 4) * 55}ms`);
      observer.observe(target);
    });
    return () => observer.disconnect();
  }, [path]);

  const open = (place: Place) => {
    window.location.hash = toPlace(place).slice(1);
  };

  const activePlace = path.startsWith('/place/') ? places.find((place) => place.properties.uid === path.split('/')[2]) : null;
  const activeStory = path.startsWith('/articles/') ? stories.find((story) => story.slug === path.split('/')[2]) : null;
  const links: Array<[string, string, string]> = [
    ['/', 'الرئيسية', 'Home'],
    ['/explorer', 'Interactive Map', 'Interactive Map'],
    ['/planner', 'Trip Planner', 'Trip Planner'],
    ['/analytics', 'Analytics', 'Analytics'],
    ['/directory', 'دليل الأماكن', 'Directory'],
    ['/articles', 'المقالات', 'Articles'],
    ['/methodology', 'Discover', 'Discover'],
  ];

  return (
    <div className="app-v3 app-signature">
      <div className="top-line">
        <div className="container">
          <span>◉ SAFAGA / RED SEA · EGYPT</span>
          <span>COASTAL GIS EXPERIENCE</span>
          <span>26°N · 33°E</span>
        </div>
      </div>
      <header className="site-header">
        <div className="container nav-wrap">
          <a href="#/" className="logo">
            <span className="logo-mark"><Compass size={28} /></span>
            <span className="logo-type"><strong>SAFAGA <b>PULSE</b></strong><small>COAST / MAP / EXPERIENCE</small></span>
          </a>
          <nav className={menu ? 'open' : ''}>
            {links.map(([href, ar, en]) => <a key={href} href={`#${href}`} className={path === href ? 'active' : ''} onClick={() => setMenu(false)}>{lang === 'ar' ? ar : en}</a>)}
          </nav>
          <div className="header-actions">
            <button className="lang-btn" onClick={() => setLang((value) => value === 'ar' ? 'en' : 'ar')} type="button"><Globe2 size={16} />{lang === 'ar' ? 'EN' : 'AR'}</button>
            <a className="header-cta" href="#/explorer">MAP STUDIO <ArrowUpLeft size={16} /></a>
            <button className="mobile-menu" onClick={() => setMenu((value) => !value)} aria-label="Menu" type="button">{menu ? <X /> : <Menu />}</button>
          </div>
        </div>
      </header>

      <RouteTransition route={path}>
      {path === '/' ? <Home lang={lang} open={open} />
        : path === '/planner' ? <TripPlanner lang={lang} />
        : path === '/explorer' ? <Explorer lang={lang} open={open} />
          : path === '/analytics' ? <main className="container inner-page"><SectionHead kicker="INSIGHTS / ANALYTICS" title={lang === 'ar' ? 'لوحة Analytics' : 'Analytics dashboard'} subtitle={lang === 'ar' ? 'رسوم بيانية أوضح، أنظف، وأسهل في القراءة والعرض.' : 'Clearer charts and stronger analytical presentation.'} /><InsightsPlus lang={lang} /></main>
            : path === '/directory' ? <Directory lang={lang} open={open} />
              : path === '/articles' ? <Articles lang={lang} />
                : path === '/methodology' ? <Discover lang={lang} />
                  : activePlace ? <PlaceProfile lang={lang} place={activePlace} open={open} />
                    : activeStory ? <ArticlePage lang={lang} story={activeStory} open={open} />
                      : <main className="container inner-page"><h1>404 — Not found</h1><LinkTo href="#/">Home</LinkTo></main>}
      </RouteTransition>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <a href="#/" className="logo">
                <span className="logo-mark"><Compass size={26} /></span>
                <span className="logo-type"><strong>SAFAGA <b>ATLAS</b></strong><small>COAST / MAP / EXPERIENCE</small></span>
              </a>
              <p>{lang === 'ar' ? 'منصة تفاعلية لاستكشاف مشهد سفاجا السياحي عبر الخرائط، الصفحات، والتحليلات.' : 'An interactive platform for exploring Safaga through maps, profiles, and analytics.'}</p>
            </div>
            <div>
              <h4>EXPLORE</h4>
              <a href="#/explorer">Interactive Map</a>
              <a href="#/planner">Trip Planner</a>
              <a href="#/analytics">Analytics</a>
              <a href="#/directory">Directory</a>
              <a href="#/articles">Articles</a>
            </div>
            <div>
              <h4>HIGHLIGHTS</h4>
              <p>Responsive Interface</p>
              <p>Place Profiles</p>
              <p>Review Links</p>
              <small>Light mode · Arabic-first · English Terminologies</small>
            </div>
          </div>
          <div className="footer-bottom"><span>SAFAGA GEO ATLAS © 2026</span><span>Designed for a cleaner, stronger, more human destination experience.</span></div>
        </div>
      </footer>
      <CustomCursor />
    </div>
  );
}
