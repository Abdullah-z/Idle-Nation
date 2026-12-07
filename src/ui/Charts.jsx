import React from 'react';
import { fmtM } from './util.js';

// Generic Sankey: nodes {id,name,col,color}, links {s,t,v,color}. $M per month.
export function Sankey({ data, width = 560, height = 260, unit = fmtM, empty = 'Nothing to show yet.' }) {
  const { nodes, links } = data;
  if (!links.length) return <div className="muted small">{empty}</div>;
  const cols = Math.max(...nodes.map((n) => n.col)) + 1, padX = 118, nodeW = 10, gap = 7;
  const inV = {}, outV = {};
  links.forEach((l) => { outV[l.s] = (outV[l.s] || 0) + l.v; inV[l.t] = (inV[l.t] || 0) + l.v; });
  const val = (n) => Math.max(inV[n.id] || 0, outV[n.id] || 0);
  const byCol = Array.from({ length: cols }, (_, c) => nodes.filter((n) => n.col === c).sort((a, b) => val(b) - val(a)));
  const k = Math.min(...byCol.map((col) => (height - gap * (col.length - 1)) / Math.max(1e-9, col.reduce((s, n) => s + val(n), 0))));
  const pos = {};
  byCol.forEach((col, c) => {
    const tot = col.reduce((s, n) => s + val(n) * k, 0) + gap * (col.length - 1);
    let y = (height - tot) / 2;
    const x = padX + (c * (width - 2 * padX - nodeW)) / Math.max(1, cols - 1);
    col.forEach((n) => { pos[n.id] = { x, y, h: Math.max(2, val(n) * k), so: 0, si: 0 }; y += val(n) * k + gap; });
  });
  const ls = [...links].sort((a, b) => pos[a.t].y - pos[b.t].y || pos[a.s].y - pos[b.s].y);
  const paths = ls.map((l, i) => {
    const a = pos[l.s], b = pos[l.t], h = l.v * k;
    const y0 = a.y + a.so + h / 2, y1 = b.y + b.si + h / 2; a.so += h; b.si += h;
    const x0 = a.x + nodeW, x1 = b.x, cx = (x0 + x1) / 2;
    return <path key={i} d={`M${x0},${y0} C${cx},${y0} ${cx},${y1} ${x1},${y1}`} stroke={l.color} strokeWidth={Math.max(1, h)} fill="none" opacity="0.38"><title>{`${nodes.find((n) => n.id === l.s).name} → ${nodes.find((n) => n.id === l.t).name}: ${unit(l.v)}/mo`}</title></path>;
  });
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="sankey" role="img">
      {paths}
      {nodes.map((n) => {
        const p = pos[n.id]; if (!p) return null;
        const left = n.col < cols - 1 || cols === 1;
        return (
          <g key={n.id}>
            <rect x={p.x} y={p.y} width={nodeW} height={p.h} rx="2" fill={n.color} />
            <text x={left ? p.x - 5 : p.x + nodeW + 5} y={p.y + p.h / 2} textAnchor={left ? 'end' : 'start'} dominantBaseline="middle">{n.name} <tspan className="sv">{unit(val(n))}</tspan></text>
          </g>
        );
      })}
    </svg>
  );
}

// Several normalised lines on one chart
export function MultiLine({ series, h = 70, w = 300 }) {
  const all = series.flatMap((s) => s.data);
  if (all.length < 3) return <div className="muted small">Collecting data…</div>;
  const lo = Math.min(...all), hi = Math.max(...all), r = hi - lo || 1;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="spark" preserveAspectRatio="none" style={{ height: h }}>
      {series.map((s) => {
        const n = s.data.length;
        return <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" points={s.data.map((v, i) => `${(i / Math.max(1, n - 1)) * w},${h - 3 - ((v - lo) / r) * (h - 6)}`).join(' ')} />;
      })}
    </svg>
  );
}

// Population pyramid-ish stacked bars by age band
export function AgeBars({ g }) {
  const labels = ['0–14', '15–24', '25–44', '45–64', '65+'];
  const t = [0, 0, 0, 0, 0];
  g.cities.forEach((c) => c.bands.forEach((v, i) => (t[i] += v)));
  const m = Math.max(...t, 1);
  return (
    <div>
      {t.map((v, i) => (
        <div className="row" key={i}><span className="lab">{labels[i]}</span><div className="bar"><div style={{ width: `${(v / m) * 100}%`, background: ['#5cc8a1', '#7bc96f', '#4fb3e8', '#a78bfa', '#e8c15a'][i] }} /></div><b className="num">{(v / 1e6).toFixed(2)}M</b></div>
      ))}
    </div>
  );
}
