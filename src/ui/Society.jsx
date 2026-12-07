import React from 'react';
import * as E from '../sim/engine.js';
import { fmtN, pct } from './util.js';
import { LineChart } from './History.jsx';

const Bar = ({ v, color = '#5cc8a1' }) => (<div className="bar"><div style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>);
const col = (v, lo, hi) => (v < lo ? '#5cc8a1' : v < hi ? '#e8c15a' : '#e46b6b');

// Lorenz curve of a lognormal income distribution with the given Gini
function Lorenz({ G }) {
  const s = E.sigmaOfGini(G), pts = [];
  for (let i = 0; i <= 40; i++) { const p = i / 40; pts.push([p, E.Phi(E.invPhi(Math.min(0.9999, Math.max(0.0001, p))) - s)]); }
  const W = 160, H = 120, X = (p) => 6 + p * (W - 12), Y = (v) => H - 6 - v * (H - 12);
  const top10 = 1 - E.Phi(E.invPhi(0.9) - s), bot50 = E.Phi(E.invPhi(0.5) - s);
  return (
    <div className="row" style={{ alignItems: 'center', gap: 12 }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: 150, flex: 'none' }}>
        <rect x="6" y="6" width={W - 12} height={H - 12} fill="none" stroke="var(--line)" />
        <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke="var(--muted)" strokeDasharray="3 3" />
        <polygon fill="#e8c15a" opacity=".2" points={pts.map(([p, v]) => `${X(p)},${Y(v)}`).join(' ') + ` ${X(1)},${Y(1)}`} />
        <polyline fill="none" stroke="#e8c15a" strokeWidth="2" points={pts.map(([p, v]) => `${X(p)},${Y(v)}`).join(' ')} />
      </svg>
      <div className="small"><b>{Math.round(top10 * 100)}%</b> of income goes to the richest 10%.<br /><b>{Math.round(bot50 * 100)}%</b> goes to the poorer half.<div className="muted">Curve bows further from the dashed line as inequality grows.</div></div>
    </div>
  );
}

export function SocietyPanel({ g, act }) {
  const S = g.soc, hs = g.hist.pts, year0 = g.date.y + g.date.m / 12 - g.tick / 12;
  const gcol = col(S.gini, 0.36, 0.45);
  return (
    <div className="stack">
      <div className="card">
        <h4>Society</h4>
        <div className="grid2">
          <div className="stat"><div className="sl">Inequality (Gini)</div><div className="sv" style={{ color: gcol }}>{S.gini.toFixed(2)}</div><div className="ss">{S.gini < 0.32 ? 'very equal' : S.gini < 0.4 ? 'moderate' : S.gini < 0.48 ? 'high' : 'extreme'}</div></div>
          <div className="stat"><div className="sl">Poverty rate</div><div className="sv" style={{ color: col(S.poverty, 0.1, 0.25) }}>{pct(S.poverty, 0)}</div><div className="ss">below ${fmtN(E.povertyLine(g.stats.gdpPc))} a year</div></div>
          <div className="stat"><div className="sl">Crime</div><div className="sv" style={{ color: col(S.crime, 0.22, 0.34) }}>{Math.round(S.crime * 100)}</div><div className="ss">{S.crime < 0.15 ? 'very safe' : S.crime < 0.25 ? 'safe' : S.crime < 0.35 ? 'troubled' : 'dangerous'}</div></div>
          <div className="stat"><div className="sl">Brain drain</div><div className="sv" style={{ color: col(S.drain, 0.1, 0.4) }}>{Math.round(S.drain * 100)}%</div><div className="ss">educated people leaving</div></div>
        </div>
        <Lorenz G={S.gini} />
        <div className="muted small">Average income is ${fmtN(g.stats.gdpPc)}, but the typical city-weighted income after inequality is ${fmtN(S.pcEff)}: that is what HDI now counts. A booming hub no longer hides struggling regions.</div>
      </div>

      <div className="card">
        <h4>Class policy</h4>
        <div className="row"><span className="lab wide">Minimum wage</span><input type="range" min="0" max="1" step="0.05" value={S.minWage} onChange={(e) => act((g2) => E.setSocPolicy(g2, 'minWage', +e.target.value))} /><b className="num">{Math.round(S.minWage * 100)}%</b></div>
        <div className="muted small">Raises the floor for workers and lowers inequality, but a high wage destroys some low-paid jobs and weighs on output.</div>
        <div className="row"><span className="lab wide">Tax progressivity</span><input type="range" min="0" max="1" step="0.05" value={S.prog} onChange={(e) => act((g2) => E.setSocPolicy(g2, 'prog', +e.target.value))} /><b className="num">{Math.round(S.prog * 100)}%</b></div>
        <div className="muted small">The rich pay a larger share. Flattens incomes, delights unions, annoys business, and past about 60% the skilled start to leave.</div>
        <div className="row"><span className="lab wide">Police budget</span><input type="range" min="0" max="2" step="0.05" value={g.budget.interior} onChange={(e) => act((g2) => { g2.budget.interior = +e.target.value; })} /><b className="num">{Math.round(g.budget.interior * 100)}%</b></div>
        <div className="muted small">Policing lowers crime. Welfare, schools, a universal basic income reform and jobs lower it too, at the root.</div>
      </div>

      <div className="card">
        <h4>Trends</h4>
        <LineChart pts={hs} year0={year0} series={[{ key: 'gini', name: 'Gini ×100', color: '#e8c15a', fmt: (v) => v.toFixed(0) }, { key: 'crime', name: 'Crime', color: '#e46b6b', fmt: (v) => v.toFixed(0) }, { key: 'pov', name: 'Poverty %', color: '#a78bfa', fmt: (v) => v.toFixed(0) + '%' }]} fmt={(v) => v.toFixed(0)} />
      </div>

      <div className="card">
        <h4>City by city</h4>
        {[...g.cities].sort((a, b) => (b.pov || 0) - (a.pov || 0)).map((c) => (
          <div key={c.id} style={{ marginBottom: 8 }}>
            <div className="row between small"><b>{c.name}</b><span className="muted">${fmtN(c.d.pop ? (c.d.gdp * 12e6) / c.d.pop : 0)} per person · unemployment {pct(c.d.unemp || 0, 0)}</span></div>
            <div className="row"><span className="lab">Poverty</span><Bar v={(c.pov || 0) / 0.5} color={col(c.pov || 0, 0.1, 0.25)} /><b className="num">{pct(c.pov || 0, 0)}</b></div>
            <div className="row"><span className="lab">Crime</span><Bar v={(c.crime || 0) / 0.6} color={col(c.crime || 0, 0.22, 0.34)} /><b className="num">{Math.round((c.crime || 0) * 100)}</b></div>
            <div className="row"><span className="lab">Gini</span><Bar v={((c.gini || 0.3) - 0.2) / 0.4} color={col(c.gini || 0, 0.36, 0.45)} /><b className="num">{(c.gini || 0).toFixed(2)}</b></div>
          </div>
        ))}
      </div>
    </div>
  );
}
