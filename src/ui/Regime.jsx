import React from 'react';
import * as E from '../sim/engine.js';
import { fmtM, pct } from './util.js';
import { FUELS } from '../sim/data.js';

const TR = { wise: ['Wise', 'steadies the realm'], warlike: ['Warlike', 'loved by the army, feared by the court'], cruel: ['Cruel', 'houses grow nervous'], frail: ['Frail', 'may die young'], charming: ['Charming', 'a favourite of the court'], grasping: ['Grasping', 'taxes the nobles harder'] };
const Bar = ({ v, color }) => <div className="bar"><div style={{ width: Math.round(Math.max(0, Math.min(100, v))) + '%', background: color }} /></div>;
const col = (v) => (v > 60 ? '#5fd0a0' : v > 35 ? '#e0b05f' : '#e46b6b');

function Kingdom({ g, act }) {
  const r = g.reg, R = Math.max(150, g.R.revenue);
  const rp = E.rebelPower(g);
  const ids = Object.keys(g.world?.c || {});
  return (
    <div className="stack">
      <div className="card">
        <div className="row between"><h4>👑 The Crown</h4><span className="pill">Dynasty {r.dynasty}</span></div>
        <div className="grid2">
          <div className={'stat ' + (r.legit > 55 ? 'good' : r.legit > 30 ? 'warn' : 'bad')}><div className="sl">Legitimacy</div><div className="sv">{Math.round(r.legit)}</div><div className="ss">below 12 for 6 months and you fall</div></div>
          <div className="stat"><div className="sl">King {r.king.name}</div><div className="sv">{Math.floor(r.king.age)}</div><div className="ss">{TR[r.king.trait][0]}: {TR[r.king.trait][1]}</div></div>
        </div>
        <div className="muted small">You rule by decree: reforms, taxes and wars need no vote. Legitimacy rises with loyal houses, an heir, and prosperity (approval counts only as a mood of the commons). Rebel houses stop paying tax{rp > 0 ? ` (now ${Math.round(rp)}% of the realm)` : ''}.</div>
        {r.regency > 0 && <div className="small" style={{ color: '#e0b05f' }}>Regency: the heir is a child. The houses are restless for {Math.ceil(r.regency / 12)} more years.</div>}
        <div className="btns">
          <button className="btn sm" disabled={r.cd.feast > 0} onClick={() => act((g2) => E.regimeAction(g2, 'feast'))}>Feast and tournament · {fmtM(R * 0.6)}</button>
        </div>
      </div>
      <div className="card">
        <h4>The Heir</h4>
        {r.heir ? <>
          <div className="row between"><span>{r.heir.name}, aged {Math.floor(r.heir.age)}</span><b>{TR[r.heir.trait][0]}</b></div>
          <div className="muted small">{TR[r.heir.trait][1]}. {r.heir.age < 16 ? 'Too young to rule: if the king dies now, a regency follows.' : 'Old enough to take the throne.'}</div>
          <div className="btns"><button className="btn sm ghost" disabled={r.cd.bless > 0} onClick={() => act((g2) => E.regimeAction(g2, 'name'))}>Present the heir · {fmtM(R * 0.4)}</button></div>
        </> : <>
          <div className="small" style={{ color: '#e46b6b' }}>{r.heirDue > 0 ? `An heir is expected in about ${Math.ceil(r.heirDue)} months.` : 'No heir. If the king dies, a civil war starts.'}</div>
          {!r.heirDue && <div className="btns">{ids.map((id) => <button key={id} className="btn sm" onClick={() => act((g2) => E.regimeAction(g2, 'marry', id))}>Marry into {E.COUNTRIES[id].name} · {fmtM(R * 1.2)}</button>)}</div>}
          <div className="muted small">A royal marriage secures an heir and also improves relations with the family's country.</div>
        </>}
      </div>
      <div className="card">
        <h4>The Houses</h4>
        {r.houses.map((h) => (
          <div key={h.id} style={{ margin: '8px 0', paddingBottom: 8, borderBottom: '1px solid var(--line, #243241)' }}>
            <div className="row between"><b>{h.name}</b><span className="muted small">{h.seat} · {Math.round(h.power)}% of the realm</span></div>
            <div className="row small"><span style={{ width: 70 }}>Loyalty</span><div style={{ flex: 1 }}><Bar v={h.loyal} color={col(h.loyal)} /></div><b style={{ width: 34, textAlign: 'right' }}>{Math.round(h.loyal)}</b></div>
            {h.rebel && <div className="small" style={{ color: '#e46b6b' }}>⚔ In revolt for {Math.ceil(h.rebelFor)} months. Not paying tax.</div>}
            <div className="btns" style={{ marginTop: 4 }}>
              <button className="btn sm ghost" disabled={r.cd['g' + h.id] > 0} onClick={() => act((g2) => E.regimeAction(g2, 'grant', h.id))}>{h.rebel ? 'Buy off' : 'Grant lands'} · {fmtM(R * 1.5)}</button>
              <button className="btn sm danger" disabled={!h.rebel && h.loyal > 35} onClick={() => act((g2) => E.regimeAction(g2, 'crush', h.id))}>Crush · {fmtM(R * (0.8 + h.power / 20))}</button>
            </div>
          </div>
        ))}
        <div className="muted small">Powerful houses grow restless, heavy taxes anger them, and a weak crown loses them. Favouring one house worries the others.</div>
      </div>
    </div>
  );
}

function Planned({ g, act }) {
  const r = g.reg, p = r.plan, P = r.party, R = Math.max(150, g.R.revenue);
  const pr = E.planProgress(g), pace = E.planPace(g), left = Math.max(0, p.end - g.tick);
  const early = g.tick - p.set <= 12;
  const fac = [['Hardliners', P.hard, 'like fulfilled plans, order and police'], ['Reformers', P.reform, 'like abundance, openness and a low black market'], ['The army', P.army, 'likes defence spending and quiet']];
  return (
    <div className="stack">
      <div className="card">
        <div className="row between"><h4>☭ Five-Year Plan No. {p.no}</h4><span className="pill">{Math.ceil(left / 12 * 10) / 10} years left</span></div>
        <div className="muted small">The state sets quotas for key materials, measured by average output. Fulfil the plan by its end for a bonus; fall under 75% and the politburo purges the managers. Fulfilled quotas are checked against a pace line of {Math.round(pace * 100)}% by now.</div>
        <div className="row between small" style={{ marginTop: 6 }}><span>Overall</span><b className={pr.total >= pace ? 'pos' : 'neg'}>{Math.round(pr.total * 100)}% of target</b></div>
        {Object.keys(p.targets).map((f) => {
          const t = p.targets[f], v = pr.by[f] || 0, fu = FUELS[f];
          return (
            <div key={f} style={{ margin: '6px 0' }}>
              <div className="row between small"><span>{fu.icon} {fu.name}</span><span className="num">making {t.made.toFixed(1)} of {t.target} {fu.unit}/mo · <b className={v >= pace ? 'pos' : 'neg'}>{Math.round(v * 100)}%</b></span></div>
              <Bar v={Math.min(100, v * 100)} color={v >= pace ? '#5fd0a0' : '#e0b05f'} />
            </div>
          );
        })}
        <div className="sub">Plan ambition {early ? '' : '(fixed after the first year)'}</div>
        <div className="btns" style={{ marginTop: 0 }}>
          {E.PLAN_LEVELS.map((l) => <button key={l.id} className={'btn sm ghost' + (p.level === l.id ? ' on' : '')} disabled={!early} onClick={() => act((g2) => E.regimeAction(g2, 'level', l.id))}>{l.name} (+{Math.round(l.grow * 100)}%) · bonus {l.reward}× revenue</button>)}
        </div>
        <div className="muted small">To raise output you need plants: see the Industry tab. Anything you cannot make you can still import, but imports do not count towards the plan.</div>
        {r.history.length > 0 && <div className="muted small" style={{ marginTop: 6 }}>Past plans: {r.history.map((h) => `#${h.no} ${Math.round(h.score * 100)}%`).join(' · ')}</div>}
      </div>
      <div className="card">
        <h4>Shortages and the black market</h4>
        <div className="row small"><span style={{ width: 90 }}>Black market</span><div style={{ flex: 1 }}><Bar v={r.black} color={r.black > 40 ? '#e46b6b' : '#e0b05f'} /></div><b style={{ width: 34, textAlign: 'right' }}>{Math.round(r.black)}</b></div>
        <div className="muted small">Shortages of steel, chemicals, textiles, chips, machinery and cement push goods into the black market. It cuts tax revenue by up to 35%. The state economy otherwise gives +8% tax, +8% factory output and +10% mine output, but services are stiffer.</div>
        <div className="sub">Police</div>
        <div className="btns" style={{ marginTop: 0 }}>
          {['None', 'Standard', 'Heavy'].map((n, i) => <button key={n} className={'btn sm ghost' + (r.police === i ? ' on' : '')} onClick={() => act((g2) => E.regimeAction(g2, 'police', i))}>{n}{i ? ` · ${fmtM(R * [0, 0.02, 0.05][i])}/mo` : ''}</button>)}
        </div>
        <div className="btns"><button className="btn sm" disabled={r.cd.raid > 0} onClick={() => act((g2) => E.regimeAction(g2, 'raid'))}>Militia raids · {fmtM(R * 0.5)}</button></div>
      </div>
      <div className="card">
        <h4>The Party</h4>
        {fac.map(([n, v, d]) => (
          <div key={n} style={{ margin: '6px 0' }}>
            <div className="row small"><span style={{ width: 90 }}>{n}</span><div style={{ flex: 1 }}><Bar v={v} color={col(v)} /></div><b style={{ width: 34, textAlign: 'right' }}>{Math.round(v)}</b></div>
            <div className="muted small">{d}</div>
          </div>
        ))}
        <div className="muted small">If any faction stays below 15, the politburo removes you.</div>
        <div className="btns">
          <button className="btn sm" disabled={r.cd.purge > 0} onClick={() => act((g2) => E.regimeAction(g2, 'purge'))}>Purge cadres</button>
          <button className="btn sm ghost" disabled={r.cd.thaw > 0} onClick={() => act((g2) => E.regimeAction(g2, 'thaw'))}>Cultural thaw</button>
          <button className="btn sm ghost" disabled={r.cd.army > 0} onClick={() => act((g2) => E.regimeAction(g2, 'army'))}>Reward the army · {fmtM(R * 1.2)}</button>
        </div>
      </div>
    </div>
  );
}

export function RegimePanel({ g, act }) {
  if (!g.reg) return <div className="card muted">Nothing here for a republic. See Politics and Parliament.</div>;
  return g.gov === 'kingdom' ? <Kingdom g={g} act={act} /> : <Planned g={g} act={act} />;
}
