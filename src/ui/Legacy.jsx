import React from 'react';
import * as E from '../sim/engine.js';

export function LegacyPanel({ g }) {
  const L = E.legacy(g), done = g.ach.done, n = Object.keys(done).length;
  return (
    <div className="stack">
      <div className="card">
        <div className="row between"><h4>Legacy score</h4><span className="pill">Grade {L.grade}</span></div>
        <div className="stat good"><div className="sl">Total</div><div className="sv">{L.total}</div><div className="ss">how history would judge you today</div></div>
        {L.parts.map(([name, v]) => (<div className="row between" key={name}><span>{name}</span><b className="num">{v}</b></div>))}
        <div className="muted small">Prosperity, human development, fairness and safety, years in office, achievements, territory and hosting all count. Compare runs by this number.</div>
      </div>
      <div className="card">
        <h4>Achievements ({n} / {E.ACHS.length})</h4>
        {E.ACHS.map((a) => (
          <div className="row" key={a.id} style={{ opacity: done[a.id] ? 1 : 0.5, alignItems: 'flex-start' }}>
            <span style={{ width: 28, fontSize: 20 }}>{done[a.id] ? a.icon : '🔒'}</span>
            <div style={{ flex: 1 }}><b>{a.name}</b><div className="muted small">{a.desc}</div></div>
            {done[a.id] && <span className="muted small">{done[a.id].y}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
