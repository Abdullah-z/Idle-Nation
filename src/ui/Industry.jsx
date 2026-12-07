import React from 'react';
import * as E from '../sim/engine.js';
import { BUILDINGS, FUELS } from '../sim/data.js';
import { fmtM, pct } from './util.js';

const fmtU = (v) => (v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? v.toFixed(0) : v.toFixed(1));
const PROC = Object.keys(FUELS).filter((f) => FUELS[f].plantId);
const RAW = Object.keys(FUELS).filter((f) => FUELS[f].group === 'material');

const tone = (f) => (f < 0.6 ? 'critical' : f < 0.98 ? 'warn' : '');

function Chip({ g, id }) {
  const X = g.R.fuel?.[id], fu = FUELS[id];
  if (!X) return null;
  return <span className={'chip ' + tone(X.factor)} title={`${fu.name}: ${Math.round(X.factor * 100)}% of need covered`}>{fu.icon} {fu.name} {Math.round(X.factor * 100)}%</span>;
}

function Chain({ g, act, f }) {
  const X = g.R.fuel[f], fu = FUELS[f], pl = BUILDINGS[fu.plantId];
  const plants = g.cities.reduce((a, c) => a + (c.buildings[fu.plantId] || 0), 0);
  const building = g.projects.some((p) => p.kind === 'building' && p.defId === fu.plantId);
  const site = g.cities.find((c) => !E.canQueueBuilding(g, fu.plantId, c.id) && (['industrial', 'port', 'energy'].includes(c.arch)))
    || g.cities.find((c) => !E.canQueueBuilding(g, fu.plantId, c.id));
  const locked = !site ? E.canQueueBuilding(g, fu.plantId, g.cities[0].id) : null;
  const margin = X.cap > 0 ? X.supply * fu.exp - Object.keys(fu.make).reduce((a, i) => a + fu.make[i] * X.supply * FUELS[i].imp, 0) : 0;
  return (
    <div className="card">
      <div className="row between"><h4 style={{ margin: 0 }}>{fu.icon} {fu.name}</h4>
        <span className={'pill' + (X.factor < 0.98 ? ' critical' : '')}>{X.factor < 0.98 ? `${Math.round(X.factor * 100)}% covered` : plants ? (X.exp > 0 ? 'exporting' : 'self-supplied') : X.imp > 0 ? 'imported' : 'ok'}</span></div>
      <div className="muted small" style={{ margin: '4px 0' }}>Made from</div>
      <div className="chips">{Object.keys(fu.make).map((i) => <span key={i} style={{ display: 'inline-flex' }}><Chip g={g} id={i} /><span className="muted small" style={{ margin: '0 6px 0 2px' }}>×{fu.make[i]}</span></span>)}</div>
      <div className="ledger" style={{ marginTop: 6 }}>
        <span>{pl.name}s</span><b>{plants}{building ? ' (+1 building)' : ''}{plants ? ` · running at ${pct(X.eff ?? 1)}` : ''}</b>
        <span>Produced</span><b>{fmtU(X.supply)} {fu.unit}/mo</b>
        <span>Needed</span><b>{fmtU(X.demand)} {fu.unit}/mo</b>
        {X.imp > 0 && <><span>Imported</span><b className="neg">{fmtU(X.imp)} · {fmtM(X.impCost)}/mo</b></>}
        {X.exp > 0 && <><span>Exported</span><b className="pos">{fmtU(X.exp)} · {fmtM(X.expIncome)}/mo</b></>}
        {plants > 0 && <><span>Value added</span><b className={margin >= 0 ? 'pos' : 'neg'}>{fmtM(margin)}/mo</b></>}
      </div>
      <div className="muted small">Import ${fu.imp}M · export ${fu.exp}M per {fu.unit}. Needs no deposit, only a plant and its inputs.</div>
      <button className="btn sm" style={{ marginTop: 6 }} disabled={!site || building} title={locked || ''} onClick={() => act((g2) => E.queueBuilding(g2, fu.plantId, site.id))}>
        {building ? 'Under construction' : site ? `Build ${pl.name.toLowerCase()} in ${site.name} · ${fmtM(pl.cost)}` : locked || 'Unavailable'}
      </button>
    </div>
  );
}

export function IndustryPanel({ g, act, go }) {
  const F = g.R.fuel || {}, bf = E.buildF(g);
  const f = (k) => F[k]?.factor ?? 1;
  const effects = [
    ['Construction speed', 0.6 + 0.4 * bf, 'cement, steel, timber, copper'],
    ['Factory output', (0.82 + 0.18 * f('machinery')) * (0.94 + 0.06 * f('steel')), 'machinery, steel'],
    ['Car exports', 0.35 + 0.65 * Math.min(f('steel'), f('chips'), f('machinery')), 'steel, chips, machinery'],
    ['Food output', 0.9 + 0.1 * f('chemicals'), 'chemicals (fertiliser)'],
    ['Clothing and happiness', 1 - 0.07 * (1 - f('textiles')), 'textiles'],
  ];
  const importBill = [...PROC, ...RAW].reduce((a, k) => a + (F[k]?.impCost || 0), 0);
  const exportInc = [...PROC, ...RAW].reduce((a, k) => a + (F[k]?.expIncome || 0), 0);
  return (
    <div className="stack">
      {go && (
        <div className="btns" style={{ marginTop: 0 }}>
          <button className="btn sm ghost" onClick={() => go('trade')}>🚢 Trade &amp; tariffs →</button>
          <button className="btn sm ghost" onClick={() => go('projects')}>🏗️ Construction queue →</button>
          <button className="btn sm ghost" onClick={() => go('research')}>🔬 Tech tree →</button>
        </div>
      )}
      <div className="card">
        <h4>Supply chains</h4>
        <div className="muted small">Raw materials come from mines and logging camps. Plants turn them into steel, chemicals, textiles, chips and machinery, which in turn feed construction, factories, farms, cars and clothing. A shortage anywhere slows everything downstream. Anything you cannot make, you import at a premium, as long as ports have capacity.</div>
        <div className="ledger" style={{ marginTop: 6 }}>
          <span>Materials imported</span><b className="neg">{fmtM(importBill)}/mo</b>
          <span>Materials exported</span><b className="pos">{fmtM(exportInc)}/mo</b>
        </div>
      </div>
      <div className="card">
        <h4>What depends on what</h4>
        {effects.map(([n, v, d]) => (
          <div className="row between small" key={n}><span>{n}</span><span><b className={v < 0.95 ? 'warn-t' : ''}>{pct(v)}</b> <span className="muted">of full · {d}</span></span></div>
        ))}
      </div>
      {PROC.map((p) => <Chain key={p} g={g} act={act} f={p} />)}
      <div className="card">
        <h4>Raw materials</h4>
        {RAW.concat(['coal', 'oil', 'gas']).map((k) => {
          const X = F[k], fu = FUELS[k];
          if (!X || (X.supply <= 0 && X.demand <= 0)) return null;
          return <div className="row between small" key={k}><span>{fu.icon} {fu.name}</span><span className="num">made {fmtU(X.supply)} · need {fmtU(X.demand)}{X.imp > 0 ? ` · import ${fmtU(X.imp)}` : ''}{X.exp > 0 ? ` · export ${fmtU(X.exp)}` : ''} <span className={tone(X.factor) === 'critical' ? 'neg' : ''}>{pct(X.factor)}</span></span></div>;
        })}
        <div className="muted small">Mines and logging camps need a surveyed deposit; open them from the Energy tab or a city's build list.</div>
      </div>
    </div>
  );
}
