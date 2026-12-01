import type { Lang } from './locales';

export const brandName = 'TRAVELIO';
export const brandPlace = 'safaga';
export const brandTitle = brandName + ' ' + brandPlace;

const labels: Partial<Record<Lang, [string, string]>> = {
  fr: ['TRAVELIO', 'safaga · mer Rouge'],
  de: ['TRAVELIO', 'safaga · Rotes Meer'],
  it: ['TRAVELIO', 'safaga · Mar Rosso'],
  es: ['TRAVELIO', 'safaga · mar Rojo'],
  ru: ['ТРЕВЕЛИО', 'сафага · Красное море'],
};

export function brandFor(lang: Lang) {
  return labels[lang]?.join(' ') ?? brandTitle;
}

export function BrandLockup({ lang = 'en' }: { lang?: Lang }) {
  const [name, place] = labels[lang] ?? [brandName, brandPlace];
  return <bdi className="travelio-lockup" dir="ltr" lang={lang === 'ar' ? 'en' : lang}>
    <span className="travelio-name">{name}</span>
    <span className="travelio-place">{place}</span>
  </bdi>;
}
