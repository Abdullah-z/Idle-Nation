import React from 'react';
import * as E from '../sim/engine.js';
import { fmtM } from './util.js';

export function DebtPanel({ g, act }) {
  const d = g.debt, r = E.rating(g), D = E.debtGDP(g), room = E.capacity(g), U = E.unit(g), y = E.bondYield(g);
  return (
    <div className="stack">
      <div className="card">
        <div className="row between"><h4>Sovereign debt</h4><span className="pill" style={{ background: r.color, color: '#0b1118', fontWeight: 800 }}>Rated {r.id}</span></div>
        <div className="muted small">Lenders judge debt against GDP, the size of your deficit, inflation, banking stress and political stability. A better rating means cheaper bonds and a stronger crown; a downgrade does the opposite. Bonds are rolled over while markets are open.</div>
        <div className="row between"><span>Bonds outstanding</span><b className="num">{fmtM(d.bonds)}</b></div>
        {d.imf && <div className="row between"><span>IMF loan ({Math.ceil(d.imf.left)} months left)</span><b className="num">{fmtM(d.imf.amount)}</b></div>}
        <div className="row between"><span>Total debt / GDP</span><b className="num">{Math.round(D * 100)}%</b></div>
        <div className="row"><span className="lab wide">Ceiling at {r.id}</span><div className="bar" style={{ flex: 1 }}><div style={{ width: `${Math.min(100, (D / r.cap) * 100)}%`, background: D > r.cap * 0.8 ? '#e46b6b' : r.color }} /></div><b className="num">{Math.round(r.cap * 100)}%</b></div>
        <div className="row between"><span>Bond yield</span><b className="num">{(y * 100).toFixed(1)}%</b></div>
        <div className="row between"><span>Interest paid</span><b className="num neg">{fmtM(g.R.interest)} / month</b></div>
        <div className="row between"><span>Creditworthiness score</span><b className="num">{Math.round(d.score)} / 100</b></div>
      </div>
      <div className="card">
        <h4>Borrow and repay</h4>
        <div className="muted small">Issue steps are multiples of one month’s revenue ({fmtM(U)}); repay steps are 5%, 20% and 100% of it. New bonds carry a 0.5% fee. Borrowing can fund investment that pays for itself, but the interest never stops.</div>
        <div className="btns">
          {[1, 3, 10].map((n) => <button key={n} className="btn sm" disabled={!E.marketOpen(g) || room < U * n * 0.5} onClick={() => act((g2) => E.issue(g2, n))}>Issue {fmtM(U * n)}</button>)}
        </div>
        <div className="btns">
          {[0.05, 0.2, 1].map((n) => <button key={n} className="btn sm ghost" disabled={d.bonds <= 0 || g.treasury < Math.min(U * n, d.bonds)} onClick={() => act((g2) => E.repay(g2, n))}>Repay {fmtM(Math.min(U * n, d.bonds))}</button>)}
          <button className="btn sm ghost" disabled={d.bonds <= 0 || g.treasury < 1} onClick={() => act((g2) => E.repay(g2, Math.max(0, Math.min(d.bonds, g2.treasury * 0.9)) / U))}>Repay up to 90% of cash</button>
        </div>
        <label className="row small"><input type="checkbox" checked={d.auto} onChange={() => act((g2) => E.toggleAuto(g2))} /> Borrow automatically when the treasury runs dry (otherwise you fall into costly overdraft and eventual default)</label>
        {!E.marketOpen(g) && <div className="small" style={{ color: '#e46b6b' }}>Markets are shut to you: {g.econ.bank.crisis > 0 ? 'the banks are in crisis' : 'your rating is too low'}. Maturing bonds must be paid from the treasury.</div>}
      </div>
      <div className="card">
        <h4>🏛️ IMF programme</h4>
        <div className="muted small">The lender of last resort. About eight months of revenue in emergency loans at 2.5%, one rating notch up, in return for income tax +2 points, budgets capped at 90% for three years and a hit to approval. Available once your rating falls to B or below, or you are deep in overdraft; usable once every ten years.</div>
        {d.imf ? <div className="pill">In a programme</div> : <button className="btn sm danger" disabled={!E.imfAvailable(g)} onClick={() => act((g2) => E.applyAction(g2, { type: 'imf' }))}>Request a programme</button>}
      </div>
      {d.hist.length > 0 && (<div className="card"><h4>Rating history</h4>{d.hist.map((h, i) => (<div className="row between" key={i}><span>{h.y}</span><b>{h.from} → {h.to}</b></div>))}</div>)}
    </div>
  );
}
