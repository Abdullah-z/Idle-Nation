import React, { useState } from 'react';
import * as E from '../sim/engine.js';
import { fmtM, fmtN } from './util.js';
import { BUILDINGS, TECHS } from '../sim/data.js';

const tcol = (v) => (v > 15 ? '#5cc8a1' : v < -15 ? '#e46b6b' : '#e8c15a');
function Ctl({ v, label }) {
  return (<div className="row"><span className="lab wide">{label}</span><div className="front" style={{ flex: 1 }}><div className="mid" /><div className="mark" style={{ left: `${50 + v / 2}%` }} /></div><b className="num" style={{ color: tcol(v), minWidth: 90, textAlign: 'right' }}>{v > 15 ? 'ours' : v < -15 ? 'theirs' : 'contested'} {Math.round(v)}</b></div>);
}
function WarRoom({ g, act, CL, startPickTarget }) {
  const m = g.mil, w = m.war, F = E.COUNTRIES[w.foe], S = E.theatreStrength(g), Q = E.enemyStrength(g, w), over = E.isOverseas(g, w.foe), G = E.GOALS.war;
  const al = w.alloc, tot = Math.max(1, al.air + al.sea + al.land);
  const targets = E.targetableCells(g, w.enemies);
  const curTarget = w.targetCell != null ? targets.find((t) => t.cell === w.targetCell) : null;
  const canCap = curTarget && (w.f || 0) >= 15 && (w.supply ?? 75) >= 15 && (curTarget.adj || (w.sea || 0) > 10);
  const capWhy = !curTarget ? 'Pick a target hex first' : !curTarget.adj && (w.sea || 0) <= 10 ? 'Need sea control > 10 for amphibious landing' : (w.f || 0) < 15 ? `Need front line ≥ 15 (now ${Math.round(w.f || 0)})` : (w.supply ?? 75) < 15 ? 'Need supply ≥ 15%' : '';
  return (
    <div className="card banner" style={{ borderColor: '#e46b6b' }}>
      <h4 style={{ color: '#e46b6b' }}>⚔️ At war with {F.name}{w.enemies.length > 1 ? ` and ${w.enemies.slice(1).map((x) => E.COUNTRIES[x].name).join(', ')}` : ''}</h4>
      <div className="small muted">{Math.round(w.months)} months · {fmtN(w.dead)} dead · public support {Math.round(m.support)}% · fighting to take their capital or a quarter of their land{w.allies.length ? ` · allies: ${w.allies.map((x) => E.COUNTRIES[x].name).join(', ')}` : ''}</div>
      <div className="small">Enemy forces left: <b>air {Math.round((w.ero?.air ?? 1) * 100)}%</b> · <b>sea {Math.round((w.ero?.sea ?? 1) * 100)}%</b> · <b>land {Math.round((w.ero?.land ?? 1) * 100)}%</b> · about {fmtN(Math.round(w.eDead || 0))} enemy dead · hexes taken {w.caps || 0}/{Math.max(3, Math.ceil(0.25 * (g.atlas.base[w.foe] || 8)))}</div>
      {over && <div className="small" style={{ color: '#e8c15a' }}>{F.name} lies across the sea. No ground war can start until one side wins the sea; invade only with sea control.</div>}
      {['air', 'sea', 'land'].map((t) => {
        const T = E.THEATRES[t], v = t === 'land' ? w.f : w[t], os = E.ORDERS[t];
        return (
          <div key={t} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
            <div className="row between"><b>{T.icon} {T.name}</b><span className="small muted">our strength {Math.round(S[t])} vs {Math.round(Q[t])}{Q[t] < 1 ? ' (no force)' : ''}</span></div>
            <Ctl v={v} label={t === 'land' ? 'Front line' : 'Control'} />
            <div className="btns" style={{ margin: '4px 0' }}>{Object.entries(os).map(([k, o]) => <button key={k} className={'btn sm ' + (w.orders[t] === k ? '' : 'ghost')} title={o.desc} onClick={() => act((g2) => E.setOrderAct(g2, t, k))}>{o.name}</button>)}</div>
            <div className="muted small">{os[w.orders[t]].desc}</div>
            <div className="row"><span className="lab wide">Reserves {Math.round(al[t] / tot * 100)}%</span><input type="range" min="0" max="100" value={al[t]} onChange={(e) => act((g2) => E.setAllocAct(g2, t, +e.target.value))} style={{ flex: 1 }} aria-label={`Reserve share for ${T.name}`} /></div>
          </div>
        );
      })}
      <div className="muted small">Reserves are the flexible part of your army (base defence, drones, missiles) and go where you set the sliders. Control of the air adds up to 30% to the land battle and control of the sea 12%; losing them lets the enemy bomb our cities and choke our ports.</div>
      <div className="row"><span className="lab wide">Supply lines</span><Bar v={(w.supply ?? 75) / 100} color={(w.supply ?? 75) < 30 ? '#e46b6b' : '#5cc8a1'} /><b className="num">{Math.round(w.supply ?? 75)}%</b></div>
      <div className="row"><span className="lab wide">Pressure on them</span><Bar v={Math.min(1, w.pressure / 22)} color="#6aa6e8" /><b className="num">{Math.round(w.pressure)}</b></div>
      <div className="muted small">Strikes and blockades build pressure: it erodes their strength, and at 22 they sue for peace. Low supply cuts our strength by up to 35%.</div>
      <div className="btns">
        <button className="btn sm" disabled={(w.supply ?? 75) >= 95} onClick={() => act((g2) => E.resupplyAct(g2))}>Resupply ({fmtM(Math.round(110 * Math.max(0.85, CL)))})</button>
        <button className="btn sm" onClick={() => act((g2) => E.toggle(g2, 'mobil'))}>{m.mobil ? 'End mobilisation' : 'Total mobilisation'}</button>
        <button className="btn sm ghost" disabled={w.cd > 0} onClick={() => act((g2) => E.ceasefireAct(g2))}>Seek ceasefire ({fmtM(Math.round(60 * Math.max(0.85, CL)))})</button>
      </div>
      <div style={{ borderTop: '1px solid var(--line)', marginTop: 8, paddingTop: 8 }}>
        <div className="row between">
          <b>🎯 Target hex &amp; city</b>
          {startPickTarget && <button className="btn sm ghost" onClick={startPickTarget}>Pick on map</button>}
        </div>
        <div className="muted small" style={{ marginBottom: 6 }}>
          {curTarget
            ? <>Selected: <b>{curTarget.city ? `🏙️ ${curTarget.city.name} (${fmtN(curTarget.city.pop)})` : `⬡ Land plot`}</b> in {E.COUNTRIES[curTarget.foe].name} ({curTarget.adj ? 'border' : 'coastal'}). Capturing costs 20 front-line momentum and 12% supply.</>
            : 'Choose a reachable enemy border or coastal hex below (or click Pick on map) to attack and capture it. If a city exists on the hex, you take control of the city.'}
        </div>
        {curTarget && (
          <div className="btns" style={{ marginTop: 0, marginBottom: 6 }}>
            <button className="btn sm danger" disabled={!canCap} title={capWhy} onClick={() => act((g2) => E.captureHexAct(g2))}>
              ⚔️ Capture {curTarget.city ? curTarget.city.name : 'hex'}
            </button>
            {capWhy && <span className="small warn-t" style={{ alignSelf: 'center' }}>{capWhy}</span>}
          </div>
        )}
        <div className="btns" style={{ marginTop: 0 }}>
          {targets.slice(0, 8).map((t) => (
            <button
              key={t.cell}
              className={'btn sm ghost' + (w.targetCell === t.cell ? ' on' : '')}
              onClick={() => act((g2) => E.setTargetHexAct(g2, t.cell))}
              title={`${E.COUNTRIES[t.foe].name} · ${t.adj ? 'land border' : 'coastal'}`}
            >
              {t.city ? `🏙️ ${t.city.name}` : `⬡ ${E.COUNTRIES[t.foe].icon} #${t.cell}`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
function WarPlanner({ g, act, sure, setSure, preTarget, setPreTarget, startPickTarget }) {
  const m = g.mil, S = E.theatreStrength(g), [open, setOpen] = useState(false);
  const list = E.IDS.filter((id) => g.atlas.a[id].alive).map((id) => ({ id, d: E.regionDist(g, id, 'aurelia'), q: E.foeStrength(g, id), pr: E.theatreProfile(g, id) })).sort((a, b) => a.d - b.d);
  const shown = open || (sure && !list.slice(0, 6).some((x) => x.id === sure)) ? list : list.slice(0, 6);
  return (
    <div className="card">
      <div className="row between">
        <h4 style={{ margin: 0 }}>🌍 Foreign wars</h4>
        {!m.war && startPickTarget && <button className="btn sm ghost" onClick={startPickTarget}>🎯 Pick target hex on map</button>}
      </div>
      <div className="muted small">Our forces by theatre: air {Math.round(S.air)}, sea {Math.round(S.sea)}, land {Math.round(S.land)}. Any country can be a foe. Its bloc may join it, and your allies and bloc join you. Distant foes must be beaten at sea first.</div>
      {shown.map(({ id, d, q, pr }) => {
        const C = E.COUNTRIES[id], c = g.world.c[id], land = E.reachOf(g, id) === 'land', left = E.PROVINCES.filter((p) => p.nation === id && !g.territory.annexed.includes(p.id)), bl = E.blocOf(g, id);
        const hexTargets = sure === id ? E.targetableCells(g, [id]).slice(0, 8) : [];
        const selHex = preTarget?.foe === id ? preTarget.cell : null;
        const selInfo = selHex != null ? hexTargets.find((t) => t.cell === selHex) || E.targetableCells(g, [id]).find((t) => t.cell === selHex) : null;
        return (
          <div key={id} style={{ borderTop: '1px solid var(--line)', padding: '7px 0' }}>
            <div className="row between"><b>{C.icon} {C.name} {id === E.rivalId() && <span className="pill st-stalled">Rival</span>}</b><span className="small muted">{land ? 'land border' : `${d.toFixed(0)} regions by sea`} · relations {Math.round(c.rel)}</span></div>
            <div className="small muted">Strength {Math.round(q)}: air {Math.round(q * pr.air)} · sea {Math.round(q * pr.sea)} · land {Math.round(q * pr.land)}{bl ? ` · ${bl.name}` : ''}. {land && left.length ? `Provinces to win: ${left.map((p) => p.name).join(', ')}.` : ''}</div>
            {sure === id && (
              <div style={{ marginTop: 6, padding: '6px 8px', background: '#0e141b', borderRadius: 7, border: '1px solid var(--line)' }}>
                <div className="row between small">
                  <span>🎯 Opening target hex: {selInfo ? <b>{selInfo.city ? `🏙️ ${selInfo.city.name}` : `⬡ #${selInfo.cell}`}</b> : <span className="muted">auto (nearest)</span>}</span>
                  {startPickTarget && <button className="btn sm ghost" onClick={startPickTarget}>Pick on map</button>}
                </div>
                {hexTargets.length > 0 && (
                  <div className="btns" style={{ marginTop: 4 }}>
                    {hexTargets.map((t) => (
                      <button
                        key={t.cell}
                        className={'btn sm ghost' + (selHex === t.cell ? ' on' : '')}
                        onClick={() => setPreTarget(selHex === t.cell ? null : { foe: id, cell: t.cell })}
                      >
                        {t.city ? `🏙️ ${t.city.name}` : `⬡ #${t.cell}`}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="btns">
              {sure !== id ? <button className="btn sm danger" disabled={m.cd > 0 || !!m.war} onClick={() => setSure(id)}>Declare war…</button>
                : <><button className="btn sm danger" onClick={() => { const tc = selHex; setSure(null); setPreTarget(null); act((g2) => E.declareWarAct(g2, id, 'war', tc)); }}>Confirm declaration of war</button><button className="btn sm ghost" onClick={() => setSure(null)}>Cancel</button></>}
            </div>
          </div>
        );
      })}
      <div className="btns"><button className="btn sm ghost" onClick={() => setOpen(!open)}>{open ? 'Show nearest only' : `Show all ${list.length} countries`}</button></div>
    </div>
  );
}
function ProcurementCard({ g, act, CL }) {
  const P = g.mil.proc, needs = E.procNeeds(g), sug = E.procSuggest(g, CL), NAME = { air: '✈️ Air', sea: '🌊 Sea', land: '🪖 Land' };
  return (
    <div className="card">
      <h4>🏭 Procurement fund</h4>
      <div className="muted small">Set a monthly allocation and the general staff buy the equipment the forces lack most: jets, ships, tanks, in that order of need. Kit is cheaper when we own the plant that makes it. You can still buy unit by unit in the Arsenal.</div>
      <div className="row"><span className="lab wide">Monthly allocation</span><input type="range" min="0" max="600" step="10" value={P.rate} onChange={(e) => act((g2) => E.setProcAct(g2, { rate: +e.target.value }))} style={{ flex: 1 }} aria-label="Procurement allocation per month" /><b className="num" style={{ minWidth: 70, textAlign: 'right' }}>{fmtM(P.rate)}/mo</b></div>
      <div className="btns">
        {sug > 0 && <button className="btn sm" onClick={() => act((g2) => E.setProcAct(g2, { rate: sug }))}>Staff suggestion: {fmtM(sug)}/mo</button>}
        <button className="btn sm ghost" onClick={() => act((g2) => E.setProcAct(g2, { rate: 0 }))}>Stop</button>
        <button className="btn sm ghost" onClick={() => act((g2) => E.setProcAct(g2, { lump: 100 }))}>Top up $100M</button>
        <button className="btn sm ghost" onClick={() => act((g2) => E.setProcAct(g2, { lump: 300 }))}>Top up $300M</button>
      </div>
      <div className="small">Fund balance <b>{fmtM(Math.round(P.fund))}</b> · spent so far <b>{fmtM(Math.round(P.spent))}</b></div>
      <div className="sub">Priority</div>
      <div className="btns">{Object.entries(E.FOCUS).map(([k, f]) => <button key={k} className={'btn sm ' + (P.focus === k ? '' : 'ghost')} onClick={() => act((g2) => E.setProcAct(g2, { focus: k }))}>{f.name}</button>)}</div>
      {needs.map((n) => (<div key={n.t} className="row"><span className="lab wide">{NAME[n.t]}</span><Bar v={n.have / Math.max(1, n.want)} color={n.gap > 2 ? '#e8975a' : '#5cc8a1'} /><b className="num" style={{ minWidth: 90, textAlign: 'right' }}>{Math.round(n.have)} / {Math.round(n.want)}</b></div>))}
      <div className="muted small">Bars show our strength in each theatre against what the staff think we need (the threat level, or the enemy in a war).</div>
      {P.log.length > 0 && <><div className="sub">Recent purchases</div>{P.log.map((l, i) => <div key={i} className="small">{E.EQUIP[l.k].icon} {l.n} × {E.EQUIP[l.k].name.toLowerCase()} <span className="muted">· {fmtM(l.cost)} · month {Math.round(l.t)}</span></div>)}</>}
    </div>
  );
}
const Bar = ({ v, color = '#5cc8a1' }) => (<div className="bar"><div style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>);

export function MilitaryPanel({ g, act, startPickTarget, preTarget, setPreTarget }) {
  const m = g.mil, CL = E.costLevel(g), w = m.war, foe = w ? w.foe : E.rivalId(), F = foe && E.COUNTRIES[foe];
  const [sureLocal, setSureLocal] = useState(null);
  const sure = preTarget?.foe || sureLocal;
  const setSure = (v) => { setSureLocal(v); if (!v && setPreTarget) setPreTarget(null); };
  const [qty, setQty] = useState({});
  const Q = foe ? E.foeStrength(g, foe) : 0, work = g.cities.reduce((s, c) => s + c.bands[1] + c.bands[2] + c.bands[3], 0);
  return (
    <div className="stack">
      {w && <WarRoom g={g} act={act} CL={CL} startPickTarget={startPickTarget} />}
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
      <ProcurementCard g={g} act={act} CL={CL} />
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
      {!w && <WarPlanner g={g} act={act} sure={sure} setSure={setSure} preTarget={preTarget} setPreTarget={setPreTarget} startPickTarget={startPickTarget} />}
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
