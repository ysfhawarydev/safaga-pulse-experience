import { hydrateRoot } from 'react-dom/client';
import type { Lang } from '../types';
import { places } from '../lib/places';
import { Activities, MarineHotspots, Stays } from './Discover';
import { activityIds, marineIds, selectPlaces, stayIds } from './places';

export function mountDiscovery(lang: Lang) {
  const islands = [
    ['reef-island', <MarineHotspots entries={selectPlaces(places, marineIds)} lang={lang} />],
    ['activities-island', <Activities entries={selectPlaces(places, activityIds)} lang={lang} />],
    ['stays-island', <Stays entries={selectPlaces(places, stayIds)}
      activities={selectPlaces(places, places.filter(place => place.properties.kind === 'activity').map(place => place.properties.uid))}
      lang={lang} />],
  ] as const;
  for (const [id, content] of islands) {
    const host = document.getElementById(id);
    if (host) hydrateRoot(host, content);
  }
}
