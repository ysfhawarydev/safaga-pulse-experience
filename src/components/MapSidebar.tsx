import { Compass, Hotel, MapPin, Search, Ship, SlidersHorizontal, Sparkles, TreePine, Waves, Wind, X } from 'lucide-react';
import type { Group, GroupFilter, Lang, Place } from '../types';
import { groupLabels } from '../lib/i18n';
import { groups } from '../lib/places';
import { displayName } from '../lib/presentation';

interface Props {
  lang: Lang;
  allPlaces: Place[];
  visible: Place[];
  selected: Place | null;
  search: string;
  group: GroupFilter;
  verified: boolean;
  priced: boolean;
  onSearch: (value: string) => void;
  onGroup: (value: GroupFilter) => void;
  onVerified: (value: boolean) => void;
  onPriced: (value: boolean) => void;
  onSelect: (place: Place) => void;
  onFit: () => void;
}

const groupIcon: Record<Group, typeof MapPin> = {
  hotel: Hotel, water: Waves, wind: Wind, boat: Ship,
  leisure: Sparkles, nature: TreePine, port: Compass,
};

export function MapSidebar({ lang, allPlaces, visible, selected, search, group, verified, priced, onSearch, onGroup, onVerified, onPriced, onSelect, onFit }: Props) {
  const ar = lang === 'ar';
  const countFor = (value: GroupFilter) => value === 'all' ? allPlaces.length : allPlaces.filter((item) => item.properties.group === value).length;
  const reset = () => { onSearch(''); onGroup('all'); onVerified(false); onPriced(false); };
  const hasFilters = Boolean(search || group !== 'all' || verified || priced);

  return (
    <aside className="atlas-sidebar" aria-label={ar ? 'لوحة استكشاف الأماكن' : 'Map place explorer'}>
      <div className="atlas-sidebar-intro">
        <div className="atlas-sidebar-title-row"><span className="atlas-sidebar-icon"><Compass size={22}/></span><span className="atlas-sidebar-eyebrow">SAFAGA · PLACE EXPLORER</span></div>
        <h3>{ar ? 'اكتشف الأماكن بطريقتك' : 'Explore at your own pace'}</h3>
        <p>{ar ? 'اختر Category ثم اضغط على أي Place لعرضه على Interactive Map.' : 'Pick a category, then select any place to focus the map.'}</p>
      </div>
      <div className="atlas-sidebar-scroll">
        <div className="atlas-sidebar-search">
          <Search size={18} aria-hidden="true" />
          <input aria-label={ar ? 'بحث عن مكان' : 'Search places'} value={search} onChange={(event) => onSearch(event.target.value)} placeholder={ar ? 'ابحث باسم مكان أو Activity...' : 'Place, activity or ID...'} />
          {search && <button type="button" aria-label="Clear search" onClick={() => onSearch('')}><X size={15}/></button>}
        </div>
        <div className="atlas-sidebar-subhead"><span><SlidersHorizontal size={15}/> Category</span><span>{groups.length + 1} {ar ? 'فئات' : 'groups'}</span></div>
        <div className="atlas-category-grid" role="group" aria-label="Category filters">
          <button type="button" className={group === 'all' ? 'active' : ''} aria-pressed={group === 'all'} onClick={() => onGroup('all')}><Compass size={17}/><span>{ar ? 'الكل' : 'All'}</span><b>{countFor('all')}</b></button>
          {groups.map((item) => {
            const Icon = groupIcon[item];
            return <button type="button" key={item} className={group === item ? 'active' : ''} aria-pressed={group === item} onClick={() => onGroup(item)}><Icon size={17}/><span>{groupLabels[lang][item]}</span><b>{countFor(item)}</b></button>;
          })}
        </div>
        <div className="atlas-sidebar-switches">
          <label><input type="checkbox" checked={verified} onChange={(event) => onVerified(event.target.checked)}/><span>{ar ? 'أماكن Verified' : 'Verified only'}</span></label>
          <label><input type="checkbox" checked={priced} onChange={(event) => onPriced(event.target.checked)}/><span>{ar ? 'بها Price Info' : 'Has price info'}</span></label>
        </div>
        <div className="atlas-sidebar-result-head"><div><span>VISIBLE PLACES</span><strong>{visible.length} <small>/ {allPlaces.length}</small></strong></div><div className="atlas-sidebar-action-row"><button type="button" onClick={onFit}>{ar ? 'إظهار الكل' : 'Fit map'}</button>{hasFilters && <button type="button" onClick={reset}>{ar ? 'إعادة ضبط' : 'Reset'}</button>}</div></div>
        <div className="atlas-place-list">
          {visible.length ? visible.map((place) => {
            const Icon = groupIcon[place.properties.group];
            const active = selected?.properties.uid === place.properties.uid;
            return <button key={place.properties.uid} type="button" className={`atlas-place-item${active ? ' active' : ''}`} aria-pressed={active} onClick={() => onSelect(place)}>
              <span className={`atlas-place-glyph glyph-${place.properties.group}`}><Icon size={19}/></span>
              <span className="atlas-place-name"><strong dir="auto">{displayName(place)}</strong><small>{groupLabels[lang][place.properties.group]} · {place.properties.sourceId || 'Safaga'}</small></span>
              <MapPin size={16} className="atlas-place-pin"/>
            </button>;
          }) : <div className="atlas-sidebar-empty"><Search size={24}/><p>{ar ? 'جرّب Search أو Category مختلف.' : 'Try a different search or category.'}</p><button type="button" onClick={reset}>{ar ? 'عرض كل الأماكن' : 'Show all places'}</button></div>}
        </div>
      </div>
      <div className="atlas-sidebar-foot"><span className="atlas-live-dot"/><span>{ar ? 'اضغط على أي Marker للتفاصيل' : 'Select any map marker for details'}</span><MapPin size={16}/></div>
    </aside>
  );
}
