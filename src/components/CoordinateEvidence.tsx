import { localized, translate } from '../locales';
import type { Lang } from '../types';
import { correctionFor } from '../data/corrections';

export function CoordinateEvidence({ uid, lang }: { uid: string; lang: Lang }) {
  const record = correctionFor(uid);
  if (!record) return null;
  const ar = lang === 'ar';
  return <p>
    {translate(lang, 'Workbook coordinates', 'إحداثيات ورقة المصدر')} <bdi>{record.original[1]}, {record.original[0]}</bdi>
    {' · '}{localized(lang, record.accuracy)} {' '}{localized(lang, record.reason)} {' '}
    <a href={record.source} target="_blank" rel="noreferrer">{translate(lang, 'Coordinate source', 'مصدر الإحداثيات')}</a>
    {' · '}<a href={record.corroboration} target="_blank" rel="noreferrer">{translate(lang, 'Corroborating source', 'مصدر مؤيد')}</a>
    {' · '}<bdi>{record.date}</bdi>
  </p>;
}
