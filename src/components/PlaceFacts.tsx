import { localized, translate } from '../locales';
import { researchForPlace, type LocalText, type SourcedText } from '../data/place-details';
import type { Group, Lang, Place } from '../types';
import { publishedPrices } from '../gis/catalog';
import { groupLabels } from '../lib/i18n';
import { hasPlaceValue, locationCoords, urlSafe } from '../lib/presentation';
import { correctionFor } from '../data/corrections';
import './place-facts.css';

const activities: Record<Group, LocalText> = {
  hotel: { en: 'Accommodation', ar: 'إقامة ومبيت' },
  water: { en: 'Diving and snorkelling', ar: 'الغوص والسنوركلينج' },
  wind: { en: 'Wind sports', ar: 'رياضات الرياح والمياه' },
  boat: { en: 'Boat departure point', ar: 'نقطة انطلاق رحلات بحرية' },
  leisure: { en: 'Recreation', ar: 'أنشطة ترفيهية' },
  nature: { en: 'Nature visits', ar: 'زيارة موقع طبيعي' },
  port: { en: 'Port services', ar: 'خدمات الميناء' },
  hospital: { en: 'Hospital services', ar: 'خدمات المستشفى' },
  clinic: { en: 'Clinic services', ar: 'خدمات العيادة' },
  pharmacy: { en: 'Pharmacy services', ar: 'خدمات الصيدلية' },
  restaurant: { en: 'Food or drinks', ar: 'أكل أو مشروبات' },
  transport: { en: 'Passenger transport or marina access', ar: 'نقل ركاب أو الوصول للمرسى' },
  fuel: { en: 'Vehicle refuelling', ar: 'تموين السيارات بالوقود' },
  rest: { en: 'Roadside break', ar: 'استراحة على الطريق' },
  service: { en: 'Public services', ar: 'خدمات عامة' },
};

const priceUnits: Record<string, LocalText> = {
  night: { en: 'night', ar: 'ليلة' }, person: { en: 'person', ar: 'شخص' },
  session: { en: 'session', ar: 'جلسة' }, hour: { en: 'hour', ar: 'ساعة' },
  day: { en: 'day', ar: 'يوم' }, package: { en: 'package', ar: 'باقة' },
};

function Link({ href, children }: { href: string; children: string }) {
  const safe = urlSafe(href);
  return safe ? <a href={safe} target="_blank" rel="noreferrer">{children}</a> : null;
}

export function PlaceFacts({ place, lang }: { place: Place; lang: Lang }) {
  const l = (en: string, ar: string) => translate(lang, en, ar);
  const p = place.properties;
  const facts = researchForPlace(p.uid);
  const offers = publishedPrices[p.uid];
  const hotel = p.kind === 'hotel';
  const correction = correctionFor(p.uid);
  const rawSchedule = hasPlaceValue(p.hours) ? p.hours?.trim() : undefined;
  const usableSchedule = rawSchedule && !/\d\s*bm\b/i.test(rawSchedule);
  const isLength = !!rawSchedule && /^(?:\d+(?:\.\d+)?\s*(?:hours?|days?|minutes?)\b|full day\b)/i.test(rawSchedule);
  const source = l('Source', 'المصدر');
  const workbookOnly = !facts && !p.checkedOn;
  function verified(value: SourcedText) {
    return <><span dir="auto">{localized(lang, value)}</span> · <Link href={value.source}>{source}</Link></>;
  }
  const price = facts?.price ? verified(facts.price) :
    offers?.length ? l('See the dated offers below.', 'شوف العروض المؤرّخة تحت.') : null;
  const duration = facts?.duration ? verified(facts.duration) :
    isLength ? <>{rawSchedule} <small>{l('· Workbook record', '· من ملف المصدر')}</small></> : null;
  const fields = [
    [l('Category', 'التصنيف'), facts?.category ? verified(facts.category) : groupLabels[lang][p.group]],
    [l('Activity or service', 'النشاط أو الخدمة'), facts?.activity ? verified(facts.activity) : hasPlaceValue(p.activityType) ? p.activityType : localized(lang, activities[p.group])],
    [l('Price', 'السعر'), (price || facts?.booking) && <>{price}{facts?.booking && <>{price && ' · '}<Link href={facts.booking}>{l('Check rates or availability', 'راجع السعر والتوافر')}</Link></>}</>],
    [l('Duration', 'المدة'), duration],
    [l('Coordinates', 'الإحداثيات'), <bdi dir="ltr">{locationCoords(place)}</bdi>],
  ];
  if (facts?.hours || (usableSchedule && !isLength)) fields.push([hotel && facts?.hours ? l('Stay schedule', 'مواعيد الإقامة') : l('Opening hours', 'ساعات العمل'),
    facts?.hours ? verified(facts.hours) : <>{rawSchedule} <small>{l('· Source record', '· حسب السجل الأصلي')}</small></>]);
  return <div className="place-facts" data-place-id={p.uid}>
    <dl className="place-fact-grid">{fields.filter(([, value]) => value != null).map(([label, value]) =>
      <div key={String(label)}><dt>{label}</dt><dd dir="auto">{value}</dd></div>)}</dl>
    {offers?.length ? <ul className="place-fact-offers">{offers.map(offer => <li key={offer.service + offer.source}>
      <Link href={offer.source}>{`${offer.min === offer.max ? offer.min : `${offer.min}–${offer.max}`} ${offer.currency} / ${localized(lang, priceUnits[offer.unit])}`}</Link>
      {' · '}<bdi>{offer.date}</bdi>{' · '}{localized(lang, offer.terms)}
    </li>)}</ul> : null}
    {!facts?.price && !offers?.length && hasPlaceValue(p.price) && <p className="place-fact-note">
      {l('Source price without a billing unit', 'سعر في ملف المصدر من غير وحدة حساب')} · <bdi>{p.price}</bdi>
    </p>}
    {workbookOnly && <p className="place-fact-note">{l('Workbook listing. No independent listing for this place was confirmed.', 'المكان موجود في الملف، ومقدرتش أأكد له صفحة مستقلة.')}</p>}
    {facts?.locationNote && <p className="place-fact-note">{verified(facts.locationNote)}</p>}
    <p className="place-fact-note">{correction ? localized(lang, correction.accuracy) :
      p.sharedCoordinateCount > 1 ? l('Workbook pin shared by multiple records. Exact location is unconfirmed.', 'إحداثيات من الملف مشتركة بين كذا سجل، ومكان الدخول الدقيق مش مؤكّد.') :
        l('Mapped reference point. Entrance and survey accuracy are unconfirmed.', 'دي نقطة مرجعية على الخريطة. إحداثيات المدخل الدقيق مش مؤكدة.')}
      {correction && <> · <Link href={correction.source}>{l('Coordinate source', 'مصدر الإحداثيات')}</Link></>}
    </p>
  </div>;
}
