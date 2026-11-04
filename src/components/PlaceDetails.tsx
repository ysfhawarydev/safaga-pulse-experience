import { ArrowUpRight, CheckCircle2, Compass, ExternalLink, MapPin, Navigation, ShieldAlert, X } from 'lucide-react';
import type { Lang, Place } from '../types';
import { findCoordinateNeighbors, googleMapsDirectionsUrl, googleMapsPlaceUrl } from '../lib/places';
import { groupLabels, t } from '../lib/i18n';

interface Props {
  lang: Lang;
  place: Place | null;
  onSelect: (place: Place) => void;
  onClose: () => void;
}

export function PlaceDetails({ lang, place, onSelect, onClose }: Props) {
  const ui = t(lang);
  if (!place) return (
    <aside className="empty-details" aria-label={ui.details}>
      <div className="empty-icon"><Compass size={28} /></div>
      <span className="eyebrow">{ui.details}</span>
      <p>{ui.select}</p>
    </aside>
  );
  const { properties: p, geometry: { coordinates: [lng, lat] } } = place;
  const neighbors = findCoordinateNeighbors(place);
  return (
    <aside className="place-details" aria-label={ui.details}>
      <div className="details-top"><span className="eyebrow">{ui.details}</span><button aria-label={ui.close} onClick={onClose}><X size={18}/></button></div>
      <div className="details-icon"><MapPin size={22} /></div>
      <h2 dir="auto">{p.name}</h2>
      <div className="details-subtitle"><span className="tag soft">{groupLabels[lang][p.group]}</span><span className="source-id" dir="ltr">{p.sourceId || p.uid}</span></div>
      {p.kind === 'activity' && p.verified === true && <p className="verified"><CheckCircle2 size={16} />{ui.verifiedYes}</p>}
      {p.kind === 'activity' && p.verified !== true && <p className="caution"><ShieldAlert size={16} />{ui.warningUnverified}</p>}
      {neighbors.length > 1 && <p className="caution"><ShieldAlert size={16} />{ui.warningShared}</p>}
      <div className="detail-fields">
        <div><span>{ui.coordinates}</span><strong dir="ltr">{lat.toFixed(6)}, {lng.toFixed(6)}</strong></div>
        {p.category && <div><span>{ui.category}</span><strong dir="auto">{p.category}</strong></div>}
        {p.activityType && <div><span>{ui.activityTypeLabel}</span><strong dir="auto">{p.activityType}</strong></div>}
        {p.price && <div><span>{ui.price}</span><strong dir="auto">{p.price}</strong></div>}
        {p.hours && <div><span>{ui.hours}</span><strong dir="auto">{p.hours}</strong></div>}
        {p.contact && <div><span>{ui.contact}</span><strong dir="auto">{p.contact}</strong></div>}
        {p.photoRef && <div><span>{ui.photoRefLabel}</span><strong dir="auto">{p.photoRef}</strong></div>}
        {p.jsonFileRef && <div><span>{ui.jsonRefLabel}</span><strong dir="auto">{p.jsonFileRef}</strong></div>}
        {p.verificationStatus && <div><span>{ui.verificationStatusLabel}</span><strong dir="auto">{p.verificationStatus}</strong></div>}
        {p.coordinateQuality && <div><span>{ui.qualityLabel}</span><strong dir="auto">{p.coordinateQuality}</strong></div>}
      </div>
      {p.description && <div className="details-description"><span className="mini-heading">{ui.description}</span><p dir="auto">{p.description}</p></div>}
      {p.kind === 'hotel' && <p className="info-note">{ui.hotelNote}</p>}
      {neighbors.length > 1 && <div className="other-locations">
        <span className="mini-heading">{ui.recordsAtPoint} ({neighbors.length})</span>
        <div className="nearby-scroll">{neighbors.map((item) => (
          <button key={item.properties.uid} className={item.properties.uid === p.uid ? 'active' : ''} onClick={() => onSelect(item)} dir="auto">{item.properties.name}</button>
        ))}</div>
      </div>}
      <div className="detail-actions">
        <a href={googleMapsDirectionsUrl(place)} target="_blank" rel="noopener noreferrer" className="primary-link"><Navigation size={16}/>{ui.directions}<ArrowUpRight size={15}/></a>
        <a href={googleMapsPlaceUrl(place)} target="_blank" rel="noopener noreferrer" className="secondary-link"><MapPin size={15}/>{ui.openGoogle}</a>
        {p.sourceUrl && /^https?:\/\//i.test(p.sourceUrl) && <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="secondary-link"><ExternalLink size={15}/>{ui.source}</a>}
      </div>
      <p className="record-source">{ui.sourceRef}: {p.sourceFile}, row {p.sourceRow}</p>
    </aside>
  );
}
