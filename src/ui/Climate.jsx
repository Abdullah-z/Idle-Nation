import React from 'react';
import * as E from '../sim/engine.js';
import { fmtM, pct } from './util.js';

const Bar = ({ v, color = '#5cc8a1' }) => (<div className="bar"><div style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>);
const riskCol = (v) => (v > 0.8 ? '#e46b6b' : v > 0.45 ? '#e8c15a' : '#5cc8a1');

export function ClimatePanel({ g, act }) {
  const cl = g.climate, CL = E.costLevel(g), R = g.R;
  return (
    <div className="stack">
      <div className="card">
        <h4>Climate and disasters</h4>
        <div className="grid2">
          <div className={'stat ' + (cl.temp > 1 ? 'warn' : '')}><div className="sl">Warming so far</div><div className="sv">+{cl.temp.toFixed(2)}°C</div><div className="ss">risk ×{E.riskMult(g).toFixed(2)}</div></div>
          <div className="stat"><div className="sl">Reserve fund</div><div className="sv">{fmtM(cl.fund)}</div><div className="ss">paid out {fmtM(cl.total)} so far</div></div>
        </div>
        <div className="muted small">Pollution and fossil burning warm the planet, which makes floods, storms, fires and droughts more frequent and severe. Defences cut damage; a reserve fund pays rebuilding bills so the treasury does not take the hit.</div>
        <div className="row"><span className="lab wide">Fund contribution</span><input type="range" min="0" max="0.04" step="0.005" value={cl.contrib} onChange={(ev) => act((g2) => E.setContrib(g2, +ev.target.value))} /><b className="num">{pct(cl.contrib, 1)}</b></div>
        <div className="muted small">Share of revenue set aside each month ({fmtM(R.fundContrib || 0)}/mo now).</div>
      </div>

      <div className="card">
        <h4>National defences</h4>
        {Object.keys(E.DEFENSE).map((k) => {
          const D = E.DEFENSE[k], L = cl.def[k], c = E.defCost(g, k, CL);
          return (
            <div className="build" key={k}>
              <div><b>{D.icon} {D.name}</b> <span className="muted">level {L}/3</span><div className="muted small">{D.desc}</div></div>
              <button className="btn sm" disabled={c === null || g.treasury < c} onClick={() => act((g2) => E.buyDefense(g2, k, CL))}>{c === null ? 'Max' : `Upgrade ${fmtM(c)}`}</button>
            </div>
          );
        })}
        <div className="muted small">Upkeep {fmtM(E.defUpkeep(g, CL))}/mo.</div>
      </div>

      {cl.recent.length > 0 && (
        <div className="card">
          <h4>Recent disasters</h4>
          {cl.recent.map((d) => (
            <div className="row between small" key={d.id}>
              <span>{E.KINDS[d.kind].icon} {E.KINDS[d.kind].name} in {d.city} · severity {Math.round(d.sev * 100)}%<div className="muted">{d.deaths ? `${d.deaths.toLocaleString('en-US')} dead · ` : ''}{d.lost ? `${d.lost} buildings lost · ` : ''}cost {fmtM(d.cost)}</div></span>
              <button className="btn sm ghost" disabled={d.relief || g.tick - d.t > 12} onClick={() => act((g2) => E.sendRelief(g2, d.id))}>{d.relief ? 'Relief sent' : `Relief ${fmtM(Math.round(d.cost * 0.4 + 10))}`}</button>
            </div>
          ))}
          <div className="muted small">Relief convoys lift morale and approval in the stricken city for a modest price.</div>
        </div>
      )}

      <div className="card">
        <h4>Exposure by city</h4>
        {g.cities.map((c) => {
          const h = E.hazards(c);
          return (
            <div key={c.id} style={{ marginBottom: 6 }}>
              <b className="small">{c.name}</b>
              <div className="chips">{Object.keys(E.KINDS).map((k) => { const v = Math.max(0, h[k] * (1 - Math.min(0.78, E.guard(g, k)))); return <span key={k} className="chip" style={{ borderColor: riskCol(v) }}>{E.KINDS[k].icon} {Math.round(v * 100)}%</span>; })}</div>
            </div>
          );
        })}
        <div className="muted small">Exposure after your defences. Coasts flood and take storms, mountains shake, forests burn, farmland dries out.</div>
      </div>
    </div>
  );
}
