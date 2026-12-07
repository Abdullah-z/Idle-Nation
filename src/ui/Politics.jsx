import React from 'react';
import * as E from '../sim/engine.js';
import { BillBox, MotionBox } from './Parliament.jsx';
import { Spark } from './Economy.jsx';
import { fmtM, pct } from './util.js';

const Bar = ({ v, color = '#5cc8a1' }) => (
  <div className="bar"><div style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>
);
const moodColor = (m) => (m > 25 ? '#5cc8a1' : m > -15 ? '#e8c15a' : m > -40 ? '#e8805a' : '#e46b6b');
const moodWord = (m) => (m > 40 ? 'Delighted' : m > 15 ? 'Pleased' : m > -15 ? 'Neutral' : m > -40 ? 'Unhappy' : 'Furious');

export function HdiCard({ g }) {
  const H = E.hdiNow(g), R = E.hdiRank(g), s = g.stats;
  return (
    <div className="card">
      <div className="row between"><h4>Human Development Index</h4><span className="pill">{E.hdiBand(H.hdi)}</span></div>
      <div className="grid2">
        <div className="stat good"><div className="sl">HDI</div><div className="sv">{H.hdi.toFixed(3)}</div><div className="ss">rank {R.rank} of {R.of} nations</div></div>
        <div className="stat"><div className="sl">Life expectancy</div><div className="sv">{s.lifeExp.toFixed(1)}</div><div className="ss">literacy {pct(s.literacy)}</div></div>
      </div>
      {[['Health', H.health, '#e46b6b'], ['Education', H.edu, '#6aa6e8'], ['Income', H.income, '#e8c15a']].map(([n, v, c]) => (
        <div className="row" key={n}><span className="lab wide">{n} index</span><Bar v={v} color={c} /><b className="num">{v.toFixed(2)}</b></div>
      ))}
      <div className="muted small">The UN measure: the geometric mean of health, schooling and the log of income, so a weak side drags the score and no one factor can carry it. High HDI makes people want to live here.</div>
      <div className="sub">League table</div>
      {R.list.map((x, i) => (
        <div className="row" key={x.id} style={x.id === 'me' ? { color: 'var(--accent)', fontWeight: 600 } : null}>
          <span className="lab">{i + 1}</span><span style={{ flex: 1 }}>{x.name}</span><b className="num">{x.v.toFixed(3)}</b>
        </div>
      ))}
    </div>
  );
}

export function PoliticsPanel({ g, act }) {
  const p = g.pol, left = E.monthsToElection(g), vs = E.voteShare(g);
  const CL = E.costLevel(g);
  return (
    <div className="stack">
      <MotionBox g={g} act={act} />
      <BillBox g={g} act={act} />
      {g.elections === false ? <div className="card"><h4>Election</h4><div className="muted small">Elections are switched off in this game. Approval ({Math.round(g.approval)}%) is only a statistic here. Impeachment, coups, default and defeat in war can still end your rule. Choose a new game with elections on to face voters.</div></div> : <div className="card">
        <h4>Election</h4>
        <div className="grid2">
          <div className={'stat ' + (vs > 0.54 ? 'good' : vs > 0.5 ? 'warn' : 'bad')}><div className="sl">Polls</div><div className="sv">{Math.round(vs * 100)}%</div><div className="ss">you need over 50%</div></div>
          <div className="stat"><div className="sl">Next election</div><div className="sv">{left >= 12 ? (left / 12).toFixed(1) + ' yrs' : Math.ceil(left) + ' mo'}</div><div className="ss">term {p.term}</div></div>
        </div>
        <div className="muted small">Voters follow approval, and organised groups sway the result. Lose the election and your presidency is over.</div>
        <div className="btns">
          <button className="btn sm" disabled={p.cd > 0} onClick={() => act((g2) => E.runCampaign(g2, 'rally'))}>Rally ({fmtM(E.campaignCost(g, 'rally', CL))}, +3 approval)</button>
          <button className="btn sm ghost" disabled={p.cd > 0} onClick={() => act((g2) => E.runCampaign(g2, 'gift'))}>Handouts ({fmtM(E.campaignCost(g, 'gift', CL))}, +7, adds inflation)</button>
        </div>
        {p.results.length > 0 && <div className="muted small" style={{ marginTop: 6 }}>Past elections: {p.results.map((r) => `${r.year}: ${(r.vote * 100).toFixed(1)}% ${r.won ? 'won' : 'lost'}`).join(' · ')}</div>}
      </div>}

      <div className="card">
        <h4>Groups & moods</h4>
        <div className="muted small">Each group's mood follows your policies. Pleased groups lift approval; furious ones strike or protest.</div>
        {Object.keys(E.FACTIONS).map((id) => {
          const f = E.FACTIONS[id], m = p.mood[id];
          return (
            <div className="gdprow" key={id}>
              <div className="row between"><span>{f.icon} <b>{f.name}</b> <span className="muted small">{Math.round(f.w * 100)}% of voters</span></span><span className="num" style={{ color: moodColor(m) }}>{moodWord(m)} {Math.round(m)}</span></div>
              <Bar v={(m + 100) / 200} color={moodColor(m)} />
              <div className="muted small">Likes: {f.likes}</div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="row between"><h4>Reforms</h4><span className="chip good">Political capital {Math.floor(p.pc)}/100</span></div>
        <div className="muted small">Political capital grows with approval and an election win. Reforms are permanent but anger some groups, and the anger fades over a few years.</div>
        {Object.keys(E.REFORMS).map((id) => {
          const r = E.REFORMS[id], on = !!p.reforms[id];
          return (
            <div className="build" key={id}>
              <div>
                <b>{on ? '✔ ' : ''}{r.name}</b> <span className="muted">{r.pc} PC{r.cost > 0 ? ` · ${fmtM(r.cost * CL)}` : ''}</span>
                <div className="muted small">{r.desc}</div>
                <div className="small">{Object.entries(r.fac).map(([f, v]) => <span key={f} className={'rf ' + (v > 0 ? 'pos' : 'neg')}>{E.FACTIONS[f].icon} {v > 0 ? '+' : ''}{v}</span>)}</div>
              </div>
              {on ? <button className="btn sm ghost" onClick={() => act((g2) => E.repealReform(g2, id))}>Repeal</button>
                : <button className="btn sm" disabled={p.pc < r.pc} onClick={() => act((g2) => E.reform(g2, id))}>Propose bill</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
