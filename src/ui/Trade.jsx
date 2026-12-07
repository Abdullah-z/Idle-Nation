import React from 'react';
import * as E from '../sim/engine.js';
import { FUELS } from '../sim/data.js';
import { fmtM } from './util.js';
import { Sankey, MultiLine } from './Charts.jsx';
import { Spark } from './Economy.jsx';

export function TradePanel({ g, act }) {
  const T = g.trade, R = g.R, fl = E.tradeFlows(g);
  const expT = fl.exp.reduce((s, e) => s + e.value, 0), impT = fl.imp.reduce((s, e) => s + e.value, 0);
  const row = (e, key) => <div className="row between small" key={key}><span><i className="dot" style={{ background: e.color }} /> {e.name}</span><b>{fmtM(e.value)}/mo</b></div>;
  return (
    <div className="stack">
      <div className="card">
        <h4>Trade balance</h4>
        <div className="grid2">
          <div className="stat good"><div className="sl">Exports</div><div className="sv">{fmtM(expT)}</div><div className="ss">per month</div></div>
          <div className={'stat ' + (impT > expT ? 'warn' : '')}><div className="sl">Imports</div><div className="sv">{fmtM(impT)}</div><div className="ss">net {fmtM(expT - impT)}/mo</div></div>
        </div>
        <Spark data={T.bal} color="#4fb3e8" base={0} />
        <div className="muted small">Monthly trade balance, last {T.bal.length} months.</div>
      </div>
      <div className="card">
        <h4>Who we sell to</h4>
        <Sankey data={E.tradeSankey(g)} empty="No exports yet. Build factories, farms or mines, and a port to ship from." />
        <div className="muted small">Exports flow to partners by market size and relations. Embargoed countries drop out; trade deals boost the share.</div>
      </div>
      <div className="card">
        <h4>Who we buy from</h4>
        <Sankey data={E.importSankey(g)} empty="No imports." />
        <div className="muted small">Imports come mostly from the partner that specialises in the product.</div>
      </div>
      <div className="card">
        <h4>What we trade</h4>
        <div className="sub">Exports</div>{fl.exp.map((e) => row(e, 'x' + e.id))}{!fl.exp.length && <div className="muted small">None</div>}
        <div className="sub">Imports</div>{fl.imp.map((e) => row(e, 'i' + e.id))}{!fl.imp.length && <div className="muted small">None</div>}
        <label className="row small" style={{ marginTop: 6 }}><input type="checkbox" checked={g.foodExport !== false} onChange={(ev) => act((g2) => { g2.foodExport = ev.target.checked; })} /> Sell surplus food abroad</label>
        {Object.keys(FUELS).map((f) => (
          <label className="row small" key={f}><input type="checkbox" checked={!!g.fuelExport?.[f]} onChange={(ev) => act((g2) => { g2.fuelExport[f] = ev.target.checked; })} /> Export surplus {FUELS[f].name.toLowerCase()}</label>
        ))}
      </div>
      <div className="card">
        <h4>World prices</h4>
        <div className="muted small">Index, 1.00 = normal. Prices follow the world cycle and swing on supply shocks. Selling high and importing low is how a trading nation prospers.</div>
        {E.CIDS.map((k) => {
          const C = E.COMMODITIES[k], p = T.px[k], h = T.hist[k];
          return (
            <div className="row" key={k}>
              <span className="lab wide">{C.icon} {C.name}</span>
              <div style={{ flex: 1, minWidth: 0 }}><MultiLine series={[{ name: k, color: C.color, data: h.length > 2 ? h : [1, 1, 1] }]} h={26} /></div>
              <b className="num" style={{ color: p > 1.1 ? '#5cc8a1' : p < 0.9 ? '#e46b6b' : undefined }}>{p.toFixed(2)}</b>
            </div>
          );
        })}
        <div className="muted small">Green = dearer than normal: good for exporters, bad for importers.</div>
      </div>
    </div>
  );
}
