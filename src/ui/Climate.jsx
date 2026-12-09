import React from 'react';
import * as E from '../sim/engine.js';
import { fmtM, pct } from './util.js';

const riskCol = (v) => (v > 0.7 ? '#e46b6b' : v > 0.35 ? '#e8c15a' : '#5cc8a1');

export function ClimatePanel({ g, act, go }) {
  const cl = g.climate, CL = E.costLevel(g), R = g.R;
  const active = (g.effects || []).filter((e) => e.disId);
  const avgPoll = g.stats?.pollution || 0;
  const warmRate = (0.0012 + 0.00012 * avgPoll) * 12;

  return (
    <div className="stack">
      {active.length > 0 && (
        <div className="card banner bad">
          <h4 style={{ color: '#f2b0b0', marginBottom: 4 }}>⚠️ Active disasters</h4>
          {active.map((e) => {
            const rec = cl.recent.find((d) => d.id === e.disId);
            const relCost = rec ? Math.round(rec.cost * 0.4 + 10) : 0;
            return (
              <div key={e.id} className="row between small" style={{ padding: '4px 0', borderTop: '1px solid rgba(255,255,255,.08)' }}>
                <span><b>{e.label}</b> · {Math.ceil(e.months)} mo left</span>
                {rec && (
                  <button className="btn sm" disabled={rec.relief || g.treasury < relCost} onClick={() => act((g2) => E.sendRelief(g2, rec.id))}>
                    {rec.relief ? 'Relief sent' : `Send relief (${fmtM(relCost)})`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="card">
        <h4>Climate &amp; reserve fund</h4>
        <div className="grid2">
          <div className={'stat ' + (cl.temp > 1 ? 'warn' : '')}>
            <div className="sl">Warming so far</div>
            <div className="sv">+{cl.temp.toFixed(2)}°C</div>
            <div className="ss">+{warmRate.toFixed(2)}°C/yr · weather risk ×{E.riskMult(g).toFixed(2)}</div>
          </div>
          <div className="stat">
            <div className="sl">Reserve fund</div>
            <div className="sv">{fmtM(cl.fund)}</div>
            <div className="ss">paid out {fmtM(cl.total)} · {cl.deaths ? `${cl.deaths.toLocaleString('en-US')} deaths` : '0 deaths'}</div>
          </div>
        </div>
        <div className="muted small" style={{ marginTop: 6 }}>
          Pollution warms the climate and raises the chance of floods, storms, wildfires and droughts (earthquakes follow mountain/volcanic terrain only). At least 6 months pass between major disasters.
        </div>
        <div className="row"><span className="lab wide">Fund contribution</span><input type="range" min="0" max="0.04" step="0.005" value={cl.contrib} onChange={(ev) => act((g2) => E.setContrib(g2, +ev.target.value))} /><b className="num">{pct(cl.contrib, 1)}</b></div>
        <div className="muted small">Share of revenue set aside each month ({fmtM(R.fundContrib || 0)}/mo now).</div>
        {go && (
          <div className="btns">
            <button className="btn sm ghost" onClick={() => go('energy')}>⚡ Clean power →</button>
            <button className="btn sm ghost" onClick={() => go('industry')}>🏭 Industry →</button>
          </div>
        )}
      </div>

      <div className="card">
        <h4>National defences</h4>
        {Object.keys(E.DEFENSE).map((k) => {
          const D = E.DEFENSE[k], L = cl.def[k], c = E.defCost(g, k, CL);
          return (
            <div className="build" key={k}>
              <div>
                <b>{D.icon} {D.name}</b> <span className="muted">level {L}/3{L > 0 ? ` (−${Math.round(Math.min(0.78, 0.26 * L) * 100)}% damage)` : ''}</span>
                <div className="muted small">{D.desc}</div>
              </div>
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
            <div className="row between small" key={d.id} style={{ padding: '4px 0', borderTop: '1px solid var(--line)' }}>
              <span>{E.KINDS[d.kind].icon} <b>{E.KINDS[d.kind].name}</b> in {d.city} · severity {Math.round(d.sev * 100)}%<div className="muted">{d.deaths ? `${d.deaths.toLocaleString('en-US')} dead · ` : ''}{d.lost ? `${d.lost} buildings lost · ` : ''}cost {fmtM(d.cost)}</div></span>
              <button className="btn sm ghost" disabled={d.relief || g.tick - d.t > 12} onClick={() => act((g2) => E.sendRelief(g2, d.id))}>{d.relief ? 'Relief sent' : `Relief ${fmtM(Math.round(d.cost * 0.4 + 10))}`}</button>
            </div>
          ))}
          <div className="muted small">Relief convoys lift morale and approval in the stricken city.</div>
        </div>
      )}

      <div className="card">
        <h4>City hazard exposure</h4>
        {g.cities.map((c) => {
          const h = E.hazards(c);
          const list = Object.keys(E.KINDS)
            .map((k) => ({ k, v: Math.max(0, h[k] * (1 - Math.min(0.78, E.guard(g, k)))) }))
            .filter((x) => x.v > 0.01)
            .sort((a, b) => b.v - a.v);
          return (
            <div key={c.id} className="row between" style={{ padding: '4px 0', borderTop: '1px solid var(--line)' }}>
              <b className="small">{c.name}</b>
              <div className="chips">
                {list.length === 0
                  ? <span className="chip good">Low risk</span>
                  : list.map(({ k, v }) => (
                    <span key={k} className="chip" style={{ borderColor: riskCol(v) }} title={`${E.KINDS[k].name} exposure after defences`}>
                      {E.KINDS[k].icon} {E.KINDS[k].name} {Math.round(v * 100)}%
                    </span>
                  ))}
              </div>
            </div>
          );
        })}
        <div className="muted small">Only terrain-relevant risks are shown after defences: coasts take storms and floods, rivers/lakes flood, mountains/volcanoes shake, forests burn, farmland dries out.</div>
      </div>
    </div>
  );
}
