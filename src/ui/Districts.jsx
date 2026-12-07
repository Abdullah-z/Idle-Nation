import React, { useState } from 'react';
import { BUILDINGS, BUILD_CATS, CONST } from '../sim/data.js';
import * as E from '../sim/engine.js';
import { fmtM } from './util.js';

const ICON = {
  housing: '🏘️', school: '🏫', hospital: '🏥', university: '🎓', clinic: '🩺', college: '📘', library: '📚', park: '🌳', sports: '🏟️', police: '👮', fire: '🚒', tower: '📡', barracks: '🪖',
  farm: '🌾', factory: '🏭', techpark: '💻', mall: '🛍️', indpark: '🏗️', logistics: '📦', bankhq: '🏦', datacenter: '🖥️', lab: '🔬', foodplant: '🥫', coldstore: '🧊', fishing: '🎣', greenhouse: '🥬', shipyard: '🚢', recycling: '♻️',
  port: '⚓', airport: '✈️', metro: '🚇', brt: '🚌', substation: '🔌',
  hotel: '🏨', beachresort: '🏖️', skiresort: '⛷️', themepark: '🎢', marina: '⛵', museum: '🏛️', natpark: '🦌',
  coal: '⚫', gasplant: '🔥', nuclear: '☢️', fusion: '🌞', solar: '☀️', wind: '🌬️', offshorewind: '🌊', hydro: '💧', geothermal: '🌋', coalmine: '⛏️', oilwell: '🛢️', gaswell: '⛽', uraniummine: '☢️', oremine: '⛏️',
};
const COL = { social: '#e8c15a', economy: '#e8805a', transport: '#4fb3e8', tourism: '#f2a65a', energy: '#9aa3ad', mega: '#a78bfa' };
const icon = (k) => ICON[k] || { social: '🏢', economy: '🏭', transport: '🛣️', tourism: '🏝️', energy: '⚡', mega: '🏛️' }[BUILDINGS[k]?.cat] || '🏢';

export function DistrictView({ g, city, act }) {
  const [sel, setSel] = useState(null); // {kind:'b',k} or {kind:'empty'}
  const d = city.d, free = Math.max(0, d.slotCap - d.slotsUsed);
  const queued = g.projects.filter((p) => p.kind === 'building' && p.cityId === city.id);
  const tiles = (cat) => {
    const out = [];
    for (const k of Object.keys(city.buildings)) if (BUILDINGS[k]?.cat === cat) for (let i = 0; i < city.buildings[k]; i++) out.push({ k, q: false });
    for (const p of queued) if (BUILDINGS[p.defId]?.cat === cat) out.push({ k: p.defId, q: true, p });
    return out;
  };
  const cats = BUILD_CATS.map(([id, label]) => ({ id, label, t: tiles(id) })).filter((c) => c.t.length);
  const b = sel?.k && BUILDINGS[sel.k];
  const buildable = Object.keys(BUILDINGS).filter((k) => !E.canQueueBuilding(g, k, city.id)).slice(0, 40);
  return (
    <div className="card">
      <div className="row between"><h4 style={{ margin: 0 }}>District plan</h4><span className="muted small">{d.slotsUsed} of {d.slotCap} plots used</span></div>
      <div className="muted small">Each tile is one building. Tap one to inspect or demolish; tap an empty plot to build. Planned work is dashed.</div>
      {cats.map(({ id, label, t }) => (
        <div className="district" key={id} style={{ borderColor: COL[id] }}>
          <div className="dhead"><span style={{ color: COL[id] }}>■</span> {label} <span className="muted small">{t.length}</span></div>
          <div className="tiles">
            {t.map((x, i) => (
              <button key={id + i} className={'tile' + (x.q ? ' q' : '') + (sel?.k === x.k && sel?.cat === id ? ' on' : '')} style={{ '--c': COL[id] }} title={BUILDINGS[x.k].name + (x.q ? ' (under construction)' : '')} onClick={() => setSel({ kind: 'b', k: x.k, cat: id, q: x.q, p: x.p })}>{icon(x.k)}</button>
            ))}
          </div>
        </div>
      ))}
      <div className="district" style={{ borderColor: '#5a6a7d' }}>
        <div className="dhead"><span style={{ color: '#8a98aa' }}>□</span> Free plots <span className="muted small">{free}</span></div>
        <div className="tiles">
          {Array.from({ length: Math.min(free, 60) }).map((_, i) => <button key={i} className={'tile empty' + (sel?.kind === 'empty' ? ' on' : '')} onClick={() => setSel({ kind: 'empty' })}>＋</button>)}
          {free === 0 && <span className="muted small">No free plots. The city grows more plots as its population grows.</span>}
        </div>
      </div>
      {sel?.kind === 'b' && b && (
        <div className="inspect">
          <b>{icon(sel.k)} {b.name}</b> {sel.q ? <span className="pill st-active">in progress</span> : <span className="muted small">×{city.buildings[sel.k]} here</span>}
          <div className="muted small">{b.desc}</div>
          <div className="muted small">Upkeep {fmtM(E.buildingCost(g, sel.k) * CONST.upkeep)}/mo{b.jobs ? ` · ${b.jobs.toLocaleString('en-US')} jobs` : ''}</div>
          <div className="btns">
            {sel.q ? <button className="btn sm danger" onClick={() => { act((g2) => E.cancelProject(g2, sel.p.id)); setSel(null); }}>Cancel project</button>
              : <button className="btn sm danger" disabled={!!b.unique} onClick={() => { act((g2) => E.demolish(g2, city.id, sel.k)); setSel(null); }}>Demolish (+{fmtM(E.buildingCost(g, sel.k) * 0.2)})</button>}
            <button className="btn sm ghost" onClick={() => setSel(null)}>Close</button>
          </div>
        </div>
      )}
      {sel?.kind === 'empty' && (
        <div className="inspect">
          <b>Build on this plot</b>
          <div className="pick">
            {BUILD_CATS.map(([id, label]) => {
              const ks = buildable.filter((k) => BUILDINGS[k].cat === id && !(BUILDINGS[k].only && !BUILDINGS[k].only.includes(city.arch)));
              return ks.length ? (
                <div key={id}><div className="muted small" style={{ marginTop: 4 }}>{label}</div>
                  <div className="chips">{ks.map((k) => <button key={k} className="chip btnchip" title={BUILDINGS[k].desc} onClick={() => { act((g2) => E.queueBuilding(g2, k, city.id)); setSel(null); }}>{icon(k)} {BUILDINGS[k].name} {fmtM(E.buildingCost(g, k))}</button>)}</div></div>
              ) : null;
            })}
          </div>
          <div className="btns"><button className="btn sm ghost" onClick={() => setSel(null)}>Close</button></div>
        </div>
      )}
    </div>
  );
}
