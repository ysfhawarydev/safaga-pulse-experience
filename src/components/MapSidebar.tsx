import { translate } from '../locales';
import { Compass, Hotel, MapPin, Search, Ship, Sparkles, TreePine, Waves, Wind, X } from 'lucide-react';
import type { Group, GroupFilter, Lang, Place } from '../types';
import { groupLabels, t } from '../lib/i18n';
import { groups } from '../lib/places';
import { displayName } from '../lib/presentation';
import { CategorySymbol, categoryLabel, markerCategory } from '../atlas/categories';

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

const groupIcon: Partial<Record<Group, typeof MapPin>> = {
  hotel: Hotel, water: Waves, wind: Wind, boat: Ship,
  leisure: Sparkles, nature: TreePine, port: Compass,
};

export function MapSidebar({ lang, allPlaces, visible, selected, search, group, verified, priced, onSearch, onGroup, onVerified, onPriced, onSelect, onFit }: Props) {
  const ar = lang === 'ar';
  const ui = t(lang);
  const countFor = (value: GroupFilter) => value === 'all' ? allPlaces.length : allPlaces.filter((item) => item.properties.group === value).length;
  const reset = () => { onSearch(''); onGroup('all'); onVerified(false); onPriced(false); };
  const hasFilters = Boolean(search || group !== 'all' || verified || priced);

  return (
    <aside className="atlas-sidebar" aria-label={translate(lang, 'Map place explorer', 'لوحة استكشاف الأماكن')}>
      <div className="atlas-sidebar-scroll">
        <div className="atlas-sidebar-search">
          <Search size={18} aria-hidden="true" />
          <input aria-label={translate(lang, 'Search places', 'بحث عن مكان')} value={search} onChange={(event) => onSearch(event.target.value)} placeholder={ui.search} />
          {search && <button type="button" aria-label={translate(lang, 'Clear search', 'مسح البحث')} onClick={() => onSearch('')}><X size={15}/></button>}
        </div>
        <details className="atlas-directory-filters">
          <summary>{translate(lang, 'Directory filters', 'تصفية الدليل')}{hasFilters ? ' •' : ''}</summary>
        <div className="atlas-category-grid" role="group" aria-label={ui.category}>
          <button type="button" className={group === 'all' ? 'active' : ''} aria-pressed={group === 'all'} onClick={() => onGroup('all')}><Compass size={17}/><span>{translate(lang, 'All', 'الكل')}</span><b>{countFor('all')}</b></button>
          {[...new Set([...groups, ...allPlaces.map(place => place.properties.group)])].map(item => {
            const Icon = groupIcon[item];
            return <button type="button" key={item} className={group === item ? 'active' : ''} aria-pressed={group === item} onClick={() => onGroup(item)}>{Icon ? <Icon size={17}/> : <CategorySymbol category={markerCategory({ group: item, kind: item })} />}<span>{groupLabels[lang][item]}</span><b>{countFor(item)}</b></button>;
          })}
        </div>
        <div className="atlas-sidebar-switches">
          <label><input type="checkbox" checked={verified} onChange={(event) => onVerified(event.target.checked)}/><span>{ui.showVerified}</span></label>
          <label><input type="checkbox" checked={priced} onChange={(event) => onPriced(event.target.checked)}/><span>{ui.priced}</span></label>
        </div>
        </details>
        <div className="atlas-sidebar-result-head"><div><span>{translate(lang, 'Visible places', 'نتائج البحث')}</span><strong>{visible.length} <small>/ {allPlaces.length}</small></strong></div><div className="atlas-sidebar-action-row"><button type="button" onClick={onFit}>{translate(lang, 'Fit map', 'إظهار الكل')}</button>{hasFilters && <button type="button" onClick={reset}>{translate(lang, 'Reset', 'إعادة ضبط')}</button>}</div></div>
        <div className="atlas-place-list">
          {visible.length ? visible.map((place) => {
            const category = markerCategory(place.properties);
            const active = selected?.properties.uid === place.properties.uid;
            return <button key={place.properties.uid} type="button" className={`atlas-place-item${active ? ' active' : ''}`} aria-pressed={active} onClick={() => onSelect(place)}>
              <CategorySymbol category={category} />
              <span className="atlas-place-name"><strong dir="auto">{displayName(place, lang)}</strong><small>{categoryLabel(category, lang)} · {place.properties.sourceId || 'Safaga'}</small></span>
              <MapPin size={16} className="atlas-place-pin"/>
            </button>;
          }) : <div className="atlas-sidebar-empty"><Search size={24}/><p>{translate(lang, 'Try a different search or category.', 'جرّب بحثًا أو تصنيفًا آخر.')}</p><button type="button" onClick={reset}>{translate(lang, 'Show all places', 'عرض كل الأماكن')}</button></div>}
        </div>
      </div>
    </aside>
  );
}
