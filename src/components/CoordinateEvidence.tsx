import type { Lang } from '../types';
import { correctionFor } from '../data/corrections';

export function CoordinateEvidence({ uid, lang }: { uid: string; lang: Lang }) {
  const record = correctionFor(uid);
  if (!record) return null;
  const ar = lang === 'ar';
  return <p>
    {ar ? 'إحداثيات ورقة المصدر' : 'Workbook coordinates'} <bdi>{record.original[1]}, {record.original[0]}</bdi>
    {' · '}{record.accuracy[lang]} {' '}{record.reason[lang]} {' '}
    <a href={record.source} target="_blank" rel="noreferrer">{ar ? 'مصدر الإحداثيات' : 'Coordinate source'}</a>
    {' · '}<a href={record.corroboration} target="_blank" rel="noreferrer">{ar ? 'مصدر مؤيد' : 'Corroborating source'}</a>
    {' · '}<bdi>{record.date}</bdi>
  </p>;
}
