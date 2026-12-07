import React, { useState } from 'react';
import { fmtM, fmtN } from './util.js';

const M = { l: 44, r: 10, t: 8, b: 20 };
// Multi-series line chart with axes and a hover read-out. series: [{key,name,color,fmt}]
export function LineChart({ pts, series, year0, h = 150, w = 360, fmt = (v) => v }) {
  const [hov, setHov] = useState(null);
  if (pts.length < 2) return <div className="muted small">Collecting data… play a little longer.</div>;
  const W = w - M.l - M.r, H = h - M.t - M.b;
  const vals = series.flatMap((s) => pts.map((p) => p[s.key]));
  let lo = Math.min(0, ...vals), hi = Math.max(...vals);
  const mn = Math.min(...vals);
  if (mn > 0 && mn > hi * 0.25) lo = mn * 0.9; // zoom in when the line never gets near zero
  if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.06; hi += pad; if (lo !== 0) lo -= pad;
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t, X = (t) => M.l + ((t - t0) / Math.max(1e-9, t1 - t0)) * W, Y = (v) => M.t + H - ((v - lo) / (hi - lo)) * H;
  const ticks = [0, 0.5, 1].map((f) => lo + (hi - lo) * f);
  const yrs = []; for (let y = Math.ceil(year0 + t0 / 12); y <= year0 + t1 / 12; y += Math.max(1, Math.round((t1 - t0) / 12 / 5))) yrs.push(y);
  const move = (ev) => {
    const r = ev.currentTarget.getBoundingClientRect(), x = ((ev.clientX - r.left) / r.width) * w, t = t0 + ((x - M.l) / W) * (t1 - t0);
    let best = 0; pts.forEach((p, i) => { if (Math.abs(p.t - t) < Math.abs(pts[best].t - t)) best = i; }); setHov(best);
  };
  const hp = hov != null ? pts[Math.min(hov, pts.length - 1)] : null;
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="lchart" onMouseMove={move} onMouseLeave={() => setHov(null)} onTouchMove={(e) => move({ currentTarget: e.currentTarget, clientX: e.touches[0].clientX })}>
        {ticks.map((v, i) => (<g key={i}><line x1={M.l} x2={w - M.r} y1={Y(v)} y2={Y(v)} className="grid" /><text x={M.l - 5} y={Y(v)} textAnchor="end" dominantBaseline="middle">{fmt(v)}</text></g>))}
        {yrs.map((y) => (<text key={y} x={X((y - year0) * 12)} y={h - 5} textAnchor="middle">{y}</text>))}
        {series.map((s) => <polyline key={s.key} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" points={pts.map((p) => `${X(p.t).toFixed(1)},${Y(p[s.key]).toFixed(1)}`).join(' ')} />)}
        {hp && <><line x1={X(hp.t)} x2={X(hp.t)} y1={M.t} y2={M.t + H} className="cross" />{series.map((s) => <circle key={s.key} cx={X(hp.t)} cy={Y(hp[s.key])} r="3.5" fill={s.color} />)}</>}
      </svg>
      <div className="legend small">
        {series.map((s) => <span key={s.key}><i className="dot" style={{ background: s.color }} />{s.name}{hp ? <b> {(s.fmt || fmt)(hp[s.key])}</b> : <b> {(s.fmt || fmt)(pts[pts.length - 1][s.key])}</b>}</span>)}
        {hp && <span className="muted">{Math.floor(year0 + hp.t / 12)}</span>}
      </div>
    </div>
  );
}

const money = (v) => fmtM(v);
export function HistoryPanel({ g }) {
  const H = g.hist, pts = H.pts, year0 = g.date.y + g.date.m / 12 - g.tick / 12;
  const first = pts[0], last = pts[pts.length - 1];
  const best = (k, f = Math.max) => (pts.length ? f(...pts.map((p) => p[k])) : 0);
  const chg = (k) => (first && first[k] ? ((last[k] / first[k] - 1) * 100) : 0);
  const C = '#5cc8a1', B = '#4fb3e8', O = '#e8805a', P = '#a78bfa', Y = '#e8c15a', R = '#e46b6b';
  const cards = [
    ['Population', [{ key: 'pop', name: 'People', color: C, fmt: fmtN }], fmtN],
    ['Income per person', [{ key: 'pc', name: 'GDP / person', color: Y, fmt: (v) => '$' + Math.round(v).toLocaleString('en-US') }], (v) => '$' + fmtN(v)],
    ['Economy', [{ key: 'gdp', name: 'GDP (year)', color: B, fmt: money }], money],
    ['Government finances', [{ key: 'rev', name: 'Revenue', color: C, fmt: money }, { key: 'exp', name: 'Spending', color: R, fmt: money }], money],
    ['Treasury', [{ key: 'cash', name: 'Cash', color: Y, fmt: money }], money],
    ['Development', [{ key: 'hdi', name: 'HDI', color: P, fmt: (v) => v.toFixed(3), zero: false }], (v) => v.toFixed(2)],
    ['Public mood', [{ key: 'appr', name: 'Approval %', color: C, fmt: (v) => Math.round(v) + '%' }], (v) => Math.round(v) + ''],
    ['Health and schooling', [{ key: 'life', name: 'Life exp.', color: R, fmt: (v) => v.toFixed(1), zero: false }, { key: 'lit', name: 'Literacy %', color: B, fmt: (v) => Math.round(v) + '%', zero: false }], (v) => Math.round(v) + ''],
    ['Trade', [{ key: 'ex', name: 'Exports', color: C, fmt: money }, { key: 'im', name: 'Imports', color: O, fmt: money }], money],
    ['Tourism (visitors / month)', [{ key: 'vis', name: 'Visitors', color: Y, fmt: fmtN }], fmtN],
    ['Jobs and prices', [{ key: 'unemp', name: 'Unemployment %', color: O, fmt: (v) => v.toFixed(1) + '%' }, { key: 'infl', name: 'Inflation %', color: P, fmt: (v) => v.toFixed(1) + '%' }, { key: 'gr', name: 'Growth %', color: C, fmt: (v) => v.toFixed(1) + '%' }], (v) => v.toFixed(0)],
    ['Inequality and crime', [{ key: 'gini', name: 'Gini ×100', color: Y, fmt: (v) => v.toFixed(0) }, { key: 'crime', name: 'Crime', color: R, fmt: (v) => v.toFixed(0) }, { key: 'pov', name: 'Poverty %', color: P, fmt: (v) => v.toFixed(0) + '%' }], (v) => v.toFixed(0)],
    ['Environment', [{ key: 'poll', name: 'Pollution', color: '#9aa3ad', fmt: (v) => v.toFixed(1) }, { key: 'temp', name: 'Warming °C', color: R, fmt: (v) => v.toFixed(2) }], (v) => v.toFixed(1)],
    ['Defense power', [{ key: 'def', name: 'Defense', color: R, fmt: (v) => Math.round(v) + '' }], (v) => Math.round(v) + ''],
    ['Stock market', [{ key: 'idx', name: 'Index', color: P, fmt: (v) => Math.round(v) + '' }], (v) => Math.round(v) + ''],
  ];
  return (
    <div className="stack">
      <div className="card">
        <h4>Your record</h4>
        {first ? (
          <div className="grid2">
            <div className="stat"><div className="sl">Years in office</div><div className="sv">{(g.tick / 12).toFixed(1)}</div></div>
            <div className="stat"><div className="sl">Population</div><div className="sv">{chg('pop') >= 0 ? '+' : ''}{chg('pop').toFixed(0)}%</div><div className="ss">peak {fmtN(best('pop'))}</div></div>
            <div className="stat"><div className="sl">Income per person</div><div className="sv">{chg('pc') >= 0 ? '+' : ''}{chg('pc').toFixed(0)}%</div><div className="ss">peak ${fmtN(best('pc'))}</div></div>
            <div className="stat"><div className="sl">HDI</div><div className="sv">{last.hdi.toFixed(3)}</div><div className="ss">from {first.hdi.toFixed(3)}, best {best('hdi').toFixed(3)}</div></div>
          </div>
        ) : <div className="muted small">The record starts after the first quarter.</div>}
        <div className="muted small">Taken every {H.every} months. Hover or touch a chart to read exact values.</div>
      </div>
      {cards.map(([title, series, f]) => (
        <div className="card" key={title}><h4>{title}</h4><LineChart pts={pts} series={series} year0={year0} fmt={f} /></div>
      ))}
      <div className="card">
        <h4>Milestones</h4>
        {H.marks.length === 0 && <div className="muted small">Nothing notable yet.</div>}
        {H.marks.slice(0, 30).map((m, i) => <div className={'small mark ' + m.kind} key={i}><span className="muted">{Math.floor(year0 + m.t / 12)}</span> {m.text}</div>)}
      </div>
    </div>
  );
}
