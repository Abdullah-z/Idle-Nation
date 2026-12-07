import React from 'react';
import * as E from '../sim/engine.js';
import { fmtM } from './util.js';

const ERA = ['Developing', 'Emerging', 'Industrial', 'Advanced', 'Superpower'];
export function SpacePanel({ g, act }) {
  const CL = E.costLevel(g);
  return (
    <div className="stack">
      <div className="card">
        <h4>🚀 Space program</h4>
        <div className="muted small">A long-term sink for a rich treasury. Each programme spends a fixed amount every month while it runs, stalls if the treasury runs low, and can suffer test failures. Costs scale with your revenue when you start.</div>
        <div className="row between"><span>Spending now</span><b className="num">{fmtM(g.R.spaceSpend || 0)} / month</b></div>
        <div className="row between"><span>Launch fees</span><b className="num pos">{fmtM(g.R.spaceRev || 0)} / month</b></div>
      </div>
      {E.SIDS.map((id) => {
        const P = E.PROGRAMS[id], p = g.space.p[id], open = E.unlocked(g, id), done = p?.done;
        const est = Math.round(Math.max(500, g.R.revenue) * P.rev);
        return (
          <div className="card" key={id} style={{ opacity: open || p ? 1 : 0.6 }}>
            <div className="row between"><h4>{P.icon} {P.name}</h4>{done ? <span className="pill">Complete {p.year}</span> : p?.stalled ? <span className="pill bad">Stalled: treasury low</span> : p?.active ? <span className="pill">In progress</span> : !open ? <span className="pill">Locked</span> : null}</div>
            <div className="muted small">{P.blurb}</div>
            {p && !done && (<div className="row"><div className="bar" style={{ flex: 1 }}><div style={{ width: `${Math.round(p.prog * 100)}%`, background: '#9b8cff' }} /></div><b className="num">{Math.round(p.prog * 100)}%</b></div>)}
            <div className="row between small muted"><span>Total cost {fmtM(p ? p.cost : est)} over {P.months} months</span><span>{fmtM(((p ? p.cost : est) / P.months))} / month</span></div>
            {!done && (<div className="btns">
              {p?.active ? <button className="btn sm ghost" onClick={() => act((g2) => E.pause(g2, id))}>Pause</button> : <button className="btn sm" disabled={!open} onClick={() => act((g2) => E.start(g2, id))}>{p ? 'Resume' : 'Start programme'}</button>}
              {!open && <span className="muted small">{P.pre && !E.isDone(g, P.pre) ? `Needs the ${E.PROGRAMS[P.pre].name}` : `Needs the ${ERA[P.era]} era`}</span>}
            </div>)}
          </div>
        );
      })}
    </div>
  );
}
