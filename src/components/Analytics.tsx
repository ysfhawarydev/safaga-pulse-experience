import { useMemo } from 'react';
import { BarChart3, Database, ShieldCheck } from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, CartesianGrid, XAxis, YAxis,
  Tooltip, PieChart, Pie, Cell,
} from 'recharts';
import type { Group, Lang, Place } from '../types';
import { groups } from '../lib/places';
import { groupLabels, t } from '../lib/i18n';

interface Props { lang: Lang; places: Place[]; }
const COLORS = ['#16afa9', '#dfac72', '#628a97', '#9cc5b9', '#d67f6e', '#93a3de', '#7d8e9c'];

export function Analytics({ lang, places }: Props) {
  const ui = t(lang);
  const counts = useMemo(() => groups.map((group: Group) => ({
    group: groupLabels[lang][group], value: places.filter(p => p.properties.group === group).length,
  })).filter((g) => g.value > 0), [places, lang]);
  const hotelCount = places.filter(p => p.properties.kind === 'hotel').length;
  const activityCount = places.length - hotelCount;
  const donut = [
    { name: ui.hotelType, value: hotelCount },
    { name: ui.activityType, value: activityCount },
  ].filter(d => d.value > 0);
  const verified = places.filter(p => p.properties.kind === 'activity' && p.properties.verified === true).length;
  const priced = places.filter(p => p.properties.kind === 'activity' && p.properties.price).length;
  const coverage = activityCount ? Math.round(100 * priced / activityCount) : 0;

  return <section id="insights" className="insights">
    <div className="section-heading"><div><span className="eyebrow">SAFAGA / RESEARCH</span><h2>{ui.analytics}</h2><p>{ui.analyticsHint}</p></div><span className="data-indicator"><Database size={15} />{places.length} {ui.records}</span></div>
    <div className="charts-grid">
      <div className="insight-card wide">
        <div className="chart-title"><BarChart3 size={17}/><h3>{ui.byCategory}</h3></div>
        <div className="chart-area">
          {counts.length ? <ResponsiveContainer width="100%" height="100%">
            <BarChart data={counts} layout="vertical" margin={{ top: 4, right: 14, bottom: 0, left: 8 }}>
              <CartesianGrid stroke="#243a47" strokeDasharray="3 5" horizontal={false}/>
              <XAxis type="number" allowDecimals={false} tick={{ fill: '#8aabba', fontSize: 11 }} axisLine={false} tickLine={false}/>
              <YAxis type="category" dataKey="group" width={110} tick={{ fill: '#bed0d8', fontSize: 11 }} axisLine={false} tickLine={false}/>
              <Tooltip cursor={{ fill: 'rgba(255,255,255,.05)' }} contentStyle={{ background: '#112a39', border: '1px solid #33515f', borderRadius: 10, color: '#fff' }} />
              <Bar dataKey="value" fill="#1bbdb6" barSize={14} radius={[0, 6, 6, 0]}/>
            </BarChart>
          </ResponsiveContainer> : <div className="chart-empty">{ui.noResults}</div>}
        </div>
      </div>
      <div className="insight-card">
        <div className="chart-title"><Database size={17}/><h3>{ui.byType}</h3></div>
        <div className="donut-section">
          <div className="donut-plot">
            {donut.length ? <ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie data={donut} dataKey="value" nameKey="name" innerRadius={58} outerRadius={78} paddingAngle={3} stroke="none">
                {donut.map((entry) => <Cell key={entry.name} fill={entry.name === ui.hotelType ? '#dfac72' : '#1dbcb5'}/>)}
              </Pie><Tooltip contentStyle={{ background: '#112a39', border: '1px solid #33515f', borderRadius: 10, color: '#fff' }}/></PieChart>
            </ResponsiveContainer> : null}
            <strong>{places.length}</strong>
          </div>
          <div className="chart-legend"><div><i className="dot gold"/>{ui.hotelType}<b>{hotelCount}</b></div><div><i className="dot turquoise"/>{ui.activityType}<b>{activityCount}</b></div></div>
        </div>
      </div>
      <div className="insight-card">
        <div className="chart-title"><ShieldCheck size={17}/><h3>{ui.verifiedShare}</h3></div>
        <div className="coverage-stat"><strong>{verified}<span> / {activityCount}</span></strong><span>{ui.verifiedYes}</span></div>
        <div className="progress-track"><div style={{width: `${activityCount ? verified/activityCount*100 : 0}%`}} /></div>
        <div className="coverage-bottom"><span>{ui.verifiedUnknown}</span><strong>{activityCount - verified}</strong></div>
        <div className="coverage-divider"/>
        <p className="coverage-label">{ui.priceCoverage}</p>
        <div className="progress-track secondary"><div style={{width: `${coverage}%`}} /></div>
        <div className="coverage-bottom"><span>{priced} / {activityCount}</span><strong>{coverage}%</strong></div>
      </div>
    </div>
  </section>;
}
