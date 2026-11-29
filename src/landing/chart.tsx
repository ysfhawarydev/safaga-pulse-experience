import React from 'react';
import type { Lang } from '../types';
import { copy } from './copy';

export const chartWidth = 600;
export const chartHeight = 630;
const west = 33.70;
const north = 26.94;
const xScale = 1300;
const yScale = xScale / Math.cos(26.8 * Math.PI / 180);

export function chartPoint(point: readonly number[]) {
  return [(point[0] - west) * xScale, (north - point[1]) * yScale] as const;
}

export function chartPath(line: readonly (readonly number[])[], closed = false) {
  return line.map((point, index) => {
    const [x, y] = chartPoint(point);
    return `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join('') + (closed ? 'Z' : '');
}

export function ChartBase({ lang }: { lang: Lang }) {
  const t = copy[lang];
  return <g className="coordinate-chart" aria-hidden="true">
    <rect className="chart-field" width="20000" height="20000" x="-10000" y="-10000" />
    <image className="chart-land" href="/expedition/field-chart.svg" width={chartWidth} height={chartHeight} />
    <g className="chart-grid">
      {Array.from({length: 13}, (_, i) => <path key={i} d={`M${i * 50} 0V630 M0 ${i * 50}H600`} />)}
    </g>
    <g className="chart-map-labels">
      <text x="492" y="306" textAnchor="middle">{t.redSea}</text>
      <text x="400" y="150" textAnchor="middle">{t.somaBay}</text>
      <text x="317" y="232" textAnchor="end">{t.safagaBay}</text>
      <path d="M33 63V26m-5 10 5-10 5 10" />
      <text x="33" y="22" textAnchor="middle">N</text>
    </g>
  </g>;
}
