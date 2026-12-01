import { translate } from '../locales';
import type { Lang, Place } from '../types';

export function isMedicalFacility(place: Place) {
  return ['hospital', 'clinic', 'pharmacy'].includes(place.properties.group);
}

export function MedicalNotice({ place, lang }: { place: Place; lang: Lang }) {
  if (!isMedicalFacility(place)) return null;
  return <p className="atlas-medical-note">{translate(lang, 'This atlas is for tourism information only. Use official emergency services in an emergency. The pin is a reference point. Entrances, hours, services and driving access are unverified.', 'هذا الأطلس للمعلومات السياحية فقط. استخدم خدمات الطوارئ الرسمية عند الحاجة. النقطة مرجعية، والمدخل وساعات العمل والخدمات وإمكانية الوصول بالسيارة غير مؤكدة.')}</p>;
}
