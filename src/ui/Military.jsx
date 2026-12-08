import React, { useState } from 'react';
import * as E from '../sim/engine.js';
import { fmtM, fmtN } from './util.js';
import { BUILDINGS, TECHS } from '../sim/data.js';

const Bar = ({ v, color = '#5cc8a1' }) => (<div className="bar"><div style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>);

export function MilitaryPanel({ g, act }) {
  const m = g.mil, CL = E.costLevel(g), w = m.war, foe = w ? w.foe : E.rivalId(), F = foe && E.COUNTRIES[foe];
  const [sure, setSure] = useState(null);
  const [qty, setQty] = useState({});
  const Q = foe ? E.foeStrength(g, foe) : 0, work = g.cities.reduce((s, c) => s + c.bands[1] + c.bands[2] + c.bands[3], 0);
  return (
    <div className="stack">
      {w && (
        <div className="card banner" style={{ borderColor: '#e46b6b' }}>
          <h4 style={{ color: '#e46b6b' }}>⚔️ At war with {F.name}</h4>
          <div className="small muted">{Math.round(w.months)} months · {fmtN(w.dead)} dead · public support {Math.round(m.support)}%</div>
          <div className="front"><div className="mid" /><div className="mark" style={{ left: `${50 + w.f / 2}%` }} /></div>
          <div className="row between small muted"><span>Defeat</span><span>Front line {w.f > 5 ? 'pushing forward' : w.f < -5 ? 'falling back' : 'stalemate'}</span><span>Victory</span></div>
          <div className="small muted">War aim: <b>{E.GOALS[w.goal || 'province'].name}</b>. Our strength {Math.round((g.defense + E.allyPower(g)) * (0.65 + 0.35 * (w.supply ?? 75) / 100))} against {Math.round(Q)}. Win by pushing the front past +{E.GOALS[w.goal || 'province'].win}; lose at −70.</div>
          <div className="row"><span className="lab wide">Supply lines</span><Bar v={(w.supply ?? 75) / 100} color={(w.supply ?? 75) < 30 ? '#e46b6b' : '#5cc8a1'} /><b className="num">{Math.round(w.supply ?? 75)}%</b></div>
          <div className="muted small">Armies run out of ammunition and fuel: low supply cuts our strength by up to 35%. It drains faster in bigger wars.</div>
          <div className="btns">
            <button className="btn sm" disabled={(w.supply ?? 75) >= 95} onClick={() => act((g2) => E.resupplyAct(g2))}>Resupply ({fmtM(Math.round(110 * Math.max(0.85, CL)))})</button>
            <button className="btn sm" onClick={() => act((g2) => E.toggle(g2, 'mobil'))}>{m.mobil ? 'End mobilisation' : 'Total mobilisation'}</button>
            <button className="btn sm ghost" disabled={w.cd > 0} onClick={() => act((g2) => E.ceasefireAct(g2))}>Seek ceasefire ({fmtM(Math.round(60 * Math.max(0.85, CL)))})</button>
          </div>
          <div className="muted small">Mobilisation lifts power 20% but costs money and approval. Allies add strength.</div>
        </div>
      )}
      <div className="card">
        <h4>Armed forces: personnel</h4>
        <div className="grid2">
          <div className="stat"><div className="sl">Defense power</div><div className="sv">{Math.round(g.defense)}</div><div className="ss">threat {Math.round(g.threat)}</div></div>
          <div className="stat"><div className="sl">Upkeep</div><div className="sv">{fmtM(g.R.milUpkeep || 0)}/mo</div><div className="ss">{fmtN(E.personnel(g))} personnel</div></div>
        </div>
        <div className="row"><span className="lab wide">Readiness</span><Bar v={m.ready / 100} color={m.ready > 60 ? '#5cc8a1' : '#e8c15a'} /><b className="num">{Math.round(m.ready)}</b></div>
        <div className="muted small">Recruit soldiers, sailors and airmen here; buy or build their tanks, ships and aircraft in the Arsenal card below. Both add defense power. Readiness follows the defense budget. Units only fight at full strength when ready. Power also comes from bases, the defense budget and mega-projects.</div>
        <label className="row small"><input type="checkbox" checked={m.conscript} onChange={() => act((g2) => E.toggle(g2, 'conscript'))} /> Conscription: forces cost 25% less to keep, but young people resent it (approval −)</label>
        {E.UIDS.map((k) => {
          const U = E.UNITS[k], why = E.canRecruit(g, k), c = E.cost(k, CL);
          return (
            <div className="build" key={k}>
              <div><b>{U.icon} {U.name}</b> <span className="muted">×{Math.round(m.u[k])} · power {U.power} · upkeep {fmtM(U.up * Math.max(0.85, CL))}/mo</span><div className="muted small">{U.desc} {fmtN(U.men)} personnel.</div>{why && <div className="small warn-t">{why}</div>}</div>
              <div className="btns" style={{ margin: 0 }}>
                <button className="btn sm" disabled={!!why || g.treasury < c} onClick={() => act((g2) => E.recruit(g2, k, CL))}>Recruit {fmtM(c)}</button>
                <button className="btn sm ghost" disabled={m.u[k] < 1} onClick={() => act((g2) => E.disband(g2, k))}>Disband</button>
              </div>
            </div>
          );
        })}
        <div className="muted small">Personnel are capped at 5% of the working-age population ({fmtN(E.personnel(g))} of {fmtN(work * 0.05)}).</div>
      </div>
      <div className="card">
        <h4>Arsenal</h4>
        <div className="muted small">Equipment adds defense power on top of your brigades. Import it at a {Math.round((E.IMPORT_MARKUP - 1) * 100)}% premium ({Math.round((E.WAR_MARKUP - 1) * 100)}% in wartime), or build plants and make it at home for about {Math.round(E.LOCAL_SHARE * 100)}% of the price. Home production eats steel, chips, machinery and chemicals from your supply chains.</div>
        {E.EIDS.map((k) => {
          const Q = E.EQUIP[k], why = E.canBuyEq(g, k), n = E.plants(g, Q.maker), L = m.lines[k] || { on: false, target: 0 }, cap = E.lineCap(g, k), act2 = E.lineActive(g, k), mf = E.lineFactor(g, k);
          const price = E.eqCost(k, CL, !!w), mk = BUILDINGS[Q.maker];
          const maxQ = Math.max(1, Math.min(100, Q.max ? Q.max - (m.eq[k] || 0) : 100, Math.floor(g.treasury / price) || 1)), q = Math.max(1, Math.min(maxQ, qty[k] || 1));
          return (
            <div key={k} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
              <div className="row between"><b>{Q.icon} {Q.name}</b><span className="num"><b>{m.eq[k] || 0}</b> <span className="muted small">in service · power {Q.power} each · upkeep {fmtM(Q.up * Math.max(0.85, CL))}/mo</span></span></div>
              <div className="muted small">{Q.desc} {fmtN(Q.men)} personnel each.</div>
              <div className="btns" style={{ marginTop: 4 }}>
                <input type="range" min="1" max={maxQ} value={q} onChange={(e) => setQty({ ...qty, [k]: +e.target.value })} style={{ flex: '1 1 110px', minWidth: 90 }} aria-label={`Quantity of ${Q.name}`} />
                <b className="num" style={{ alignSelf: 'center', minWidth: 28, textAlign: 'right' }}>×{q}</b>
                <button className="btn sm" disabled={!!why || g.treasury < price} title={why || ''} onClick={() => act((g2) => E.buyEqN(g2, k, q, CL))}>Import {fmtM(price * q)}</button>
                <button className="btn sm ghost" disabled={(m.eq[k] || 0) < 1} onClick={() => act((g2) => E.sellEqN(g2, k, Math.min(q, m.eq[k] || 0), CL))}>Sell {Math.min(q, m.eq[k] || 0) || ''}</button>
                {why && <span className="muted small" style={{ alignSelf: 'center' }}>{why}</span>}
              </div>
              <div className="small" style={{ marginTop: 4 }}>
                {n > 0 ? (
                  <>
                    <span className="muted">{n} × {mk.name.toLowerCase()} · up to {(cap).toFixed(cap < 1 ? 2 : 1)}/mo · home price {fmtM(E.eqLocalCost(k, CL))} · materials {Math.round(mf * 100)}%</span>
                    <div className="btns" style={{ marginTop: 4 }}>
                      <button className={'btn sm ' + (L.on ? '' : 'ghost')} onClick={() => act((g2) => E.setLine(g2, k, { on: !L.on }))}>{L.on ? (act2 ? 'Producing' : 'Idle') : 'Production off'}</button>
                      <button className="btn sm ghost" onClick={() => act((g2) => E.setLine(g2, k, { target: L.target - 5 }))}>−5</button>
                      <span className="num" style={{ alignSelf: 'center' }}>build up to {L.target}</span>
                      <button className="btn sm ghost" onClick={() => act((g2) => E.setLine(g2, k, { target: L.target + 5 }))}>+5</button>
                    </div>
                  </>
                ) : <span className="muted">No {mk.name.toLowerCase()} yet: build one in a city to make these at home{mk.tech && !g.techs[mk.tech] ? ` (needs ${TECHS[mk.tech].name})` : ''}.</span>}
              </div>
            </div>
          );
        })}
      </div>
      {!w && ['tessaly', 'solmar'].map((id) => {
        const C = E.COUNTRIES[id], rival = id === E.rivalId(), Qn = E.foeStrength(g, id), left = E.PROVINCES.filter((p) => p.nation === id && !g.territory.annexed.includes(p.id));
        return (
          <div className="card" key={id}>
            <h4>{C.icon} {rival ? 'Rival' : 'Neighbour'} across the land border: {C.name}</h4>
            <div className="small muted">Their military strength is about {Math.round(Qn)} against our {Math.round(g.defense)}. Relations {Math.round(g.world.c[id].rel)}. {left.length ? `Provinces we could win: ${left.map((p) => p.name).join(', ')}.` : 'Only their heartland remains.'}</div>
            <Bar v={Math.min(1, g.defense / (Qn * 1.5))} color={g.defense >= Qn ? '#5cc8a1' : '#e46b6b'} />
            <div className="muted small">{rival ? 'If relations collapse and our defense is weaker than theirs, they may invade across the border.' : 'An unprovoked war on a friendly neighbour is unpopular at home and frightens every other country (relations fall), but a victory takes their nearest province.'} A won war moves the border: the province becomes a new city of ours.</div>
            <div className="btns">
              {sure !== id ? <button className="btn sm danger" disabled={m.cd > 0 || !left.length} onClick={() => setSure(id)}>Declare war…</button>
                : <>{E.WGIDS.map((gk) => (<button key={gk} className="btn sm danger" title={E.GOALS[gk].desc} onClick={() => { setSure(null); act((g2) => E.declareWarAct(g2, id, gk)); }}>{E.GOALS[gk].name}</button>))}<button className="btn sm ghost" onClick={() => setSure(null)}>Back</button></>}
            </div>
          </div>
        );
      })}
      {Object.keys(g.occ).length > 0 && (
        <div className="card">
          <h4>🏴 Occupied provinces</h4>
          <div className="muted small">Conquered people resist. Unrest drives crime and unhappiness and, above 85, insurgent attacks; if it stays near 100 with no garrison the province expels us. Garrisons cost $4M a month per level and need 2 infantry brigades each. Education speeds assimilation.</div>
          {Object.entries(g.occ).map(([id, o]) => {
            const P = E.PROVINCES.find((p) => p.id === +id);
            return (
              <div key={id} style={{ borderTop: '1px solid var(--line)', padding: '6px 0' }}>
                <div className="row between"><b>{P.name}</b><span className="muted small">{E.COUNTRIES[P.nation].name}’s former land</span></div>
                <div className="row"><span className="lab wide">Unrest</span><Bar v={o.unrest / 100} color={o.unrest > 85 ? '#e46b6b' : o.unrest > 60 ? '#e8c15a' : '#5cc8a1'} /><b className="num">{Math.round(o.unrest)}</b></div>
                <div className="row"><span className="lab wide">Assimilated</span><Bar v={o.assim} color="#6aa6e8" /><b className="num">{Math.round(o.assim * 100)}%</b></div>
                <div className="row between"><span>Garrison level {o.garrison}</span><span className="btns" style={{ margin: 0 }}><button className="btn sm ghost" disabled={o.garrison <= 0} onClick={() => act((g2) => E.setGarrison(g2, +id, o.garrison - 1))}>−</button><button className="btn sm" disabled={o.garrison >= 3} onClick={() => act((g2) => E.setGarrison(g2, +id, o.garrison + 1))}>+</button></span></div>
              </div>
            );
          })}
        </div>
      )}
      {m.wars.length > 0 && (
        <div className="card"><h4>War history</h4>
          {m.wars.map((x, i) => <div className="small" key={i}>{E.COUNTRIES[x.foe].icon} {E.COUNTRIES[x.foe].name}: {x.result === 'won' ? 'Victory' : x.result === 'lost' ? 'Defeat' : 'Ceasefire'} after {x.months} months, {fmtN(x.dead)} dead</div>)}
        </div>
      )}
    </div>
  );
}
