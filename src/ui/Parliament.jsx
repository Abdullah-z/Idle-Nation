import React from 'react';
import * as E from '../sim/engine.js';
import { FACTIONS } from '../sim/politics.js';

const FC = { labor: '#e8805a', business: '#6aa6e8', greens: '#5cc8a1', nats: '#c9a14a', liberals: '#b58be8' };
const FIDS = Object.keys(FACTIONS);

function Hemicycle({ g }) {
  const seats = g.parl.seats, coal = g.parl.coalition;
  const order = FIDS.slice().sort((a, b) => (FIDS.indexOf(a) - FIDS.indexOf(b)));
  const dots = [];
  order.forEach((f) => { for (let i = 0; i < (seats[f] || 0); i++) dots.push(f); });
  // 100 seats on 5 concentric arcs, wedge-ordered by angle so factions sit side by side
  const radii = [70, 90, 110, 130, 150], counts = [13, 16, 20, 24, 27], pos = [];
  radii.forEach((r, ri) => { for (let i = 0; i < counts[ri]; i++) pos.push({ a: Math.PI * (1 - i / (counts[ri] - 1)), r }); });
  pos.sort((p, q) => q.a - p.a || p.r - q.r);
  const cx = 200, cy = 190;
  return (
    <svg viewBox="0 0 400 210" style={{ width: '100%', maxWidth: 520, display: 'block', margin: '0 auto' }}>
      {pos.map((p, i) => { const f = dots[i]; return <circle key={i} cx={cx + p.r * Math.cos(p.a)} cy={cy - p.r * Math.sin(p.a)} r="6" fill={FC[f]} stroke={coal.includes(f) ? 'var(--fg)' : 'none'} strokeWidth="1.2" opacity={coal.includes(f) ? 1 : 0.7} />; })}
      <text x={cx} y={cy - 14} textAnchor="middle" fontSize="26" fontWeight="700" fill="var(--fg)">{E.coalitionSeats(g)}</text>
      <text x={cx} y={cy + 4} textAnchor="middle" fontSize="11" fill="var(--muted)">coalition seats · 51 needed</text>
    </svg>
  );
}

export function MotionBox({ g, act }) {
  const m = g.parl?.motion; if (!m) return null;
  const d = E.MOTIONS[m.kind];
  return (
    <div className="card" style={{ borderColor: '#e46b6b' }}>
      <div className="row between"><h4>{d.icon} {d.name}</h4><span className="pill bad">in {Math.ceil(m.left)} months</span></div>
      <div className="muted small">{d.text} Your coalition holds {E.coalitionSeats(g)} of 100 seats; approval is {Math.round(g.approval)}%.</div>
      <button className="btn" disabled={m.rally} onClick={() => act((g2) => E.respondMotion(g2))}>{m.rally ? 'Response in place ✓' : `${d.act} (${d.cost} PC)`}</button>
    </div>
  );
}

export function BillBox({ g, act }) {
  const b = g.parl?.bill; if (!b) return null;
  const pr = E.projection(g, b);
  return (
    <div className="card" style={{ borderColor: pr.pass ? '#5cc8a1' : '#e8c15a' }}>
      <div className="row between"><h4>🏛️ Bill before parliament</h4><span className="pill">{pr.pass ? 'likely to pass' : 'likely to fail'}</span></div>
      <div><b>{E.nameOf(g, b)}</b></div>
      <div className="muted small">Projected {pr.yes.toFixed(0)} yes of 100 (51 needed). Lobbying a faction costs 8 political capital and sways their votes.</div>
      {pr.rows.map((r) => (
        <div className="row" key={r.f}>
          <span style={{ color: FC[r.f], width: 150 }}>{FACTIONS[r.f].icon} {FACTIONS[r.f].name}{r.inC ? ' ★' : ''}</span>
          <span className="num" style={{ width: 70 }}>{r.seats} seats</span>
          <span className="num" style={{ width: 60 }}>{Math.round(r.p * 100)}% yes</span>
          <button className={`btn sm ${r.lobby ? '' : 'ghost'}`} onClick={() => act((g2) => E.lobby(g2, r.f))}>{r.lobby ? 'Lobbied ✓' : 'Lobby −8 PC'}</button>
        </div>
      ))}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn" onClick={() => act((g2) => E.holdVote(g2))}>Hold the vote</button>
        <button className="btn ghost" onClick={() => act((g2) => E.withdrawBill(g2))}>Withdraw</button>
      </div>
    </div>
  );
}

export function ParliamentPanel({ g, act }) {
  const P = g.parl, maj = E.hasMajority(g), p = g.pol;
  return (
    <div className="stack">
      <MotionBox g={g} act={act} />
      <BillBox g={g} act={act} />
      <div className="card">
        <div className="row between"><h4>Parliament</h4><span className={`pill ${maj ? '' : 'bad'}`}>{maj ? 'Governing majority' : 'Minority government'}</span></div>
        <Hemicycle g={g} />
        <div className="muted small">Next election in {Math.max(0, Math.round(p.next - g.tick))} months. Seats follow each faction’s mood and whether it sits in your coalition. Reforms, tax rises and declarations of war all need 51 votes.</div>
        {FIDS.map((f) => (
          <div className="row" key={f}>
            <span style={{ color: FC[f], flex: 1 }}>{FACTIONS[f].icon} {FACTIONS[f].name}</span>
            <b className="num">{P.seats[f]}</b>
            <button className={`btn sm ${P.coalition.includes(f) ? '' : 'ghost'}`} onClick={() => act((g2) => E.toggleCoalition(g2, f))}>{P.coalition.includes(f) ? 'In coalition' : 'Invite (12 PC)'}</button>
          </div>
        ))}
        <div className="muted small">Coalition partners vote with you more often and are rewarded at the polls, but leaving one out angers it.</div>
      </div>
      <div className="card">
        <h4>Cabinet</h4>
        {E.PIDS.map((post) => {
          const m = P.cabinet[post], d = E.POSTS[post];
          return (
            <div key={post} className="sub-card" style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
              <div className="row between"><b>{d.icon} {d.name}</b>{m && <button className="btn sm danger" onClick={() => act((g2) => E.fire(g2, post, Math.random))}>Fire (8 PC)</button>}</div>
              <div className="muted small">{d.effect}</div>
              {m && <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
                <span>{m.name}</span><span style={{ color: FC[m.faction] }}>{FACTIONS[m.faction].name}</span><span className="pill">{E.TRAITS[m.trait].name}</span>
                <span className="num">skill {m.comp}</span><span className="num">integrity {Math.round(m.integ)}</span><span className="num">loyalty {Math.round(m.loyal)}</span>
                {m.scandal > 0 && <span className="pill bad">SCANDAL</span>}
              </div>}
              <div className="muted small">Candidates:</div>
              {(P.pool[post] || []).map((c) => (
                <div className="row" key={c.id} style={{ flexWrap: 'wrap', gap: 10 }}>
                  <span style={{ flex: 1, minWidth: 140 }}>{c.name} <span style={{ color: FC[c.faction] }}>({FACTIONS[c.faction].name})</span> · {E.TRAITS[c.trait].name}</span>
                  <span className="num">skill {c.comp} · int {c.integ} · loy {c.loyal}</span>
                  <button className="btn sm ghost" onClick={() => act((g2) => E.appoint(g2, post, c.id))}>Appoint (6 PC)</button>
                </div>
              ))}
            </div>
          );
        })}
        <div className="muted small">Fixers get things done but steal; idealists stay clean. Firing a minister angers their faction, unless they are in a scandal.</div>
      </div>
    </div>
  );
}
