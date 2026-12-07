import React, { useState } from 'react';
import { ARCH } from '../sim/data.js';
import * as E from '../sim/engine.js';
import { fmtN, fmtM, pct } from './util.js';

const Bar = ({ v, color = '#5cc8a1' }) => (
  <div className="bar"><div style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>
);

export function Spark({ data, color = '#5cc8a1', h = 44, base }) {
  if (!data || data.length < 2) return <div className="muted small">Collecting data…</div>;
  const w = 300, lo = Math.min(...data, base ?? Infinity), hi = Math.max(...data, base ?? -Infinity), span = hi - lo || 1;
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - lo) / span) * (h - 6)).toFixed(1)}`).join(' ');
  const by = base !== undefined ? h - 3 - ((base - lo) / span) * (h - 6) : null;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="spark" preserveAspectRatio="none">
      {by !== null && <line x1="0" x2={w} y1={by} y2={by} stroke="#8a98aa" strokeDasharray="3 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// GDP by city and by industry, for the Budget tab
export function GdpBreakdown({ g }) {
  const [view, setView] = useState('city');
  const B = E.gdpBreakdown(g);
  const sec = Object.keys(E.SECTORS).sort((a, b) => B.bySector[b] - B.bySector[a]);
  const topCity = B.byCity[0];
  return (
    <div className="card">
      <div className="row between"><h4>Where the money comes from</h4>
        <div className="btns" style={{ margin: 0 }}>
          <button className={'btn sm ghost' + (view === 'city' ? ' on' : '')} onClick={() => setView('city')}>By city</button>
          <button className={'btn sm ghost' + (view === 'sector' ? ' on' : '')} onClick={() => setView('sector')}>By industry</button>
        </div>
      </div>
      <div className="muted small">Output {fmtM(B.total)}/mo, {fmtM(B.total * 12)}/yr. {topCity && `${topCity.name} alone makes ${pct(topCity.gdp / B.total)}.`}</div>
      {view === 'city' && B.byCity.map((c) => (
        <div className="gdprow" key={c.id}>
          <div className="row between"><span><b>{c.name}</b> <span className="muted small">{E.SECTORS[c.top].name}</span></span><span className="num">{fmtM(c.gdp)} · {pct(c.gdp / B.total)}</span></div>
          <Bar v={c.gdp / B.total / Math.max(0.01, topCity.gdp / B.total)} color={ARCH[g.cities.find((x) => x.id === c.id).arch].color} />
          <div className="muted small">${Math.round(c.pc).toLocaleString('en-US')} per person/yr · {fmtM(c.tax)}/mo tax base</div>
        </div>
      ))}
      {view === 'sector' && sec.map((k) => (
        <div className="gdprow" key={k}>
          <div className="row between"><span><b>{E.SECTORS[k].name}</b></span><span className="num">{fmtM(B.bySector[k])} · {pct(B.bySector[k] / B.total)}</span></div>
          <Bar v={B.bySector[k] / B.total / Math.max(0.01, B.bySector[sec[0]] / B.total)} color={E.SECTORS[k].color} />
        </div>
      ))}
      <div className="muted small" style={{ marginTop: 6 }}>Industry shares are estimated from each city's type and buildings.</div>
    </div>
  );
}

export function EconomyPanel({ g, act }) {
  const e = g.econ, R = g.R, fx = E.fxRate(g), bh = E.bankHealth(g), swf = E.swfValue(g), st = e.stock;
  const [pick, setPick] = useState({});
  const gain = swf - e.swf.invested;
  const mods = E.econMods(g);
  const fxTone = fx < 0.8 ? 'bad' : fx > 1.2 ? 'warn' : 'good';
  const eligible = (id) => g.cities.filter((c) => !E.companyBlock(g, id, c));
  return (
    <div className="stack">
      <div className="card">
        <h4>Growth</h4>
        {(() => {
          const D = E.growthDrivers(g), rec = e.cycle < -0.02;
          return (
            <>
              <div className="grid2">
                <div className={'stat ' + (e.gr < 0 ? 'bad' : e.gr < 0.02 ? 'warn' : 'good')}><div className="sl">GDP growth</div><div className="sv">{(e.gr * 100).toFixed(1)}%</div><div className="ss">last 3 months, annualised</div></div>
                <div className={'stat ' + (rec ? 'bad' : e.cycle > 0.015 ? 'warn' : '')}><div className="sl">Business cycle</div><div className="sv">{rec ? 'Recession' : e.cycle > 0.015 ? 'Boom' : 'Normal'}</div><div className="ss">{e.cycle >= 0 ? '+' : ''}{(e.cycle * 100).toFixed(1)}% vs trend</div></div>
              </div>
              <div className="muted small" style={{ marginTop: 6 }}>
                Productivity grows {(D.annual * 100).toFixed(1)}% a year: {(D.frontier * 100).toFixed(1)}% from world technology plus {(D.catchup * 100).toFixed(1)}% catch-up. Catch-up shrinks as income nears ${Math.round(E.FRONTIER_PC / 1000)}k per person, so rich nations grow slowly, while poor ones that are well run can grow fast.
              </div>
              <div className="sub">What lets you catch up (nation quality {D.Q.toFixed(2)})</div>
              {D.parts.map((p) => <div className="row" key={p.k}><span className="lab wide">{p.name}</span><Bar v={Math.max(0, p.v) / p.max} color={p.v / p.max > 0.6 ? '#5cc8a1' : p.v / p.max > 0.3 ? '#e8c15a' : '#e46b6b'} /><b className="num">{Math.round((Math.max(0, p.v) / p.max) * 100)}%</b></div>)}
            </>
          );
        })()}
      </div>

      <div className="card">
        <h4>Currency & prices</h4>
        <div className="grid2">
          <div className={'stat ' + fxTone}><div className="sl">{E.CURRENCY.name}</div><div className="sv">${fx.toFixed(3)}</div><div className="ss">1 {E.CURRENCY.sym} in US dollars</div></div>
          <div className={'stat ' + (e.infl > 0.08 ? 'bad' : e.infl > 0.05 ? 'warn' : 'good')}><div className="sl">Inflation</div><div className="sv">{(e.infl * 100).toFixed(1)}%</div><div className="ss">per year</div></div>
        </div>
        <Spark data={e.hist.fx} base={1} />
        <div className="muted small">
          {fx < 0.95 ? `A weak crown makes our exports ${Math.round((mods.exp - 1) * 100)}% more competitive but imports cost ${Math.round((mods.imp - 1) * 100)}% more.`
            : fx > 1.05 ? `A strong crown makes imports ${Math.round((1 - mods.imp) * 100)}% cheaper but exporters lose ${Math.round((1 - mods.exp) * 100)}%.` : 'The crown is steady. Growth, a trade surplus, stability and sensible rates strengthen it.'}
        </div>
        <div className="sub">Central bank</div>
        <div className="row"><span className="lab wide">Policy rate</span><input type="range" min="0" max="0.2" step="0.005" value={e.rate} onChange={(ev) => act((g2) => E.setPolicy(g2, 'rate', +ev.target.value))} /><b className="num">{pct(e.rate, 1)}</b></div>
        <div className="muted small">Low rates boost output and borrowing but fuel inflation and weaken the crown. High rates cool prices and attract capital but slow growth, raise bad loans and make debt costlier.</div>
        <div className="btns">
          <button className="btn sm ghost" onClick={() => act((g2) => E.printMoney(g2, 100))}>Print $100M</button>
          <button className="btn sm ghost" onClick={() => act((g2) => E.printMoney(g2, 500))}>Print $500M</button>
        </div>
        <div className="muted small">Printing money is instant cash, paid for with inflation and a falling currency.</div>
      </div>

      <div className="card">
        <h4>Banking system</h4>
        {e.bank.crisis > 0 && <div className="banner bad">Banking crisis: {Math.ceil(e.bank.crisis)} months left. Credit is frozen and output is down.</div>}
        <div className="row"><span className="lab wide">Bank health</span><Bar v={bh / 100} color={bh > 65 ? '#5cc8a1' : bh > 40 ? '#e8c15a' : '#e46b6b'} /><b className="num">{Math.round(bh)}</b></div>
        <div className="row"><span className="lab wide">Bad loans</span><Bar v={e.bank.npl / 0.15} color="#e8805a" /><b className="num">{pct(e.bank.npl, 1)}</b></div>
        <div className="row"><span className="lab wide">Supervision</span><input type="range" min="0.5" max="1.5" step="0.05" value={e.reg} onChange={(ev) => act((g2) => E.setPolicy(g2, 'reg', +ev.target.value))} /><b className="num">{e.reg < 0.85 ? 'Lax' : e.reg > 1.15 ? 'Strict' : 'Normal'}</b></div>
        <div className="muted small">Strict supervision keeps banks safe but slows lending (output −{Math.max(0, Math.round((e.reg - 1) * 3))}%). Lax supervision speeds growth and breeds crises. Banks pay {fmtM((e.bank.profit || 0) * e.corpTax)}/mo in tax.</div>
        <div className="btns"><button className="btn sm" disabled={e.bank.crisis <= 0 && bh > 55} onClick={() => act((g2) => E.bailout(g2))}>Bail out banks ({fmtM(E.bailoutCost(g))})</button></div>
      </div>

      <div className="card">
        <h4>Stock market & wealth fund</h4>
        <div className="grid2">
          <div className="stat"><div className="sl">Aurelia index</div><div className="sv">{Math.round(st.idx)}</div><div className="ss">fair value ≈ {Math.round(st.fund || st.idx)}</div></div>
          <div className="stat"><div className="sl">Market value</div><div className="sv">{fmtM(E.marketCap(g))}</div><div className="ss">all listed firms</div></div>
        </div>
        <Spark data={e.hist.idx} color="#a78bfa" base={1000} />
        <div className="muted small">Shares follow the economy, interest rates and confidence, and can overheat and crash.</div>
        <div className="sub">Sovereign wealth fund</div>
        <div className="row between"><span>Fund value <b>{fmtM(swf)}</b></span><span className={gain >= 0 ? 'pos' : 'neg'}>{gain >= 0 ? '+' : ''}{fmtM(gain)} · pays {fmtM(R.swf)}/mo</span></div>
        <div className="btns">
          {[100, 500, 2000].map((n) => <button key={n} className="btn sm" disabled={g.treasury < n} onClick={() => act((g2) => E.swfInvest(g2, n))}>Invest {fmtM(n)}</button>)}
          {[500, 2000].map((n) => <button key={'w' + n} className="btn sm ghost" disabled={swf < 1} onClick={() => act((g2) => E.swfWithdraw(g2, n))}>Withdraw {fmtM(n)}</button>)}
          <button className="btn sm ghost" disabled={swf < 1} onClick={() => act((g2) => E.swfWithdraw(g2, 1e9))}>All</button>
        </div>
      </div>

      <div className="card">
        <h4>Private companies</h4>
        <div className="row"><span className="lab wide">Corporate tax</span><input type="range" min="0.05" max="0.5" step="0.01" value={e.corpTax} onChange={(ev) => act((g2) => E.setPolicy(g2, 'corpTax', +ev.target.value))} /><b className="num">{pct(e.corpTax)}</b></div>
        <div className="muted small">Firms pay {fmtM(R.corp)}/mo in tax now. Above 32% they start to leave.</div>
        {Object.keys(E.COMPANIES).map((id) => {
          const co = E.COMPANIES[id], st2 = e.co[id], here = st2?.state === 'domestic';
          const city = g.cities.find((c) => c.id === (here ? st2.cityId : pick[id]));
          const opts = eligible(id), cid = pick[id] && opts.some((c) => c.id === pick[id]) ? pick[id] : opts[0]?.id;
          const why = !here ? E.companyBlock(g, id, g.cities.find((c) => c.id === cid)) : null;
          const firstWhy = !here && !opts.length ? g.cities.map((c) => E.companyBlock(g, id, c)).filter(Boolean)[0] : null;
          return (
            <div className={'co' + (here ? ' here' : '')} key={id}>
              <div className="row between"><span>{co.icon} <b>{co.name}</b> <span className="muted small">{co.sector}</span></span>
                {here ? <span className="pill st-active">in {city?.name}</span> : st2?.state === 'left' ? <span className="pill st-stalled">left</span> : null}</div>
              <div className="muted small">{co.desc} {co.jobs.toLocaleString('en-US')} jobs · {co.perkText}.</div>
              {here ? (
                <><div className="small"><b>{E.GLOBAL_LABEL[st2.global || 0]}</b> · Profit {fmtM(E.companyProfit(g, id))}/mo · worth {fmtM(E.companyValue(g, id))}{(st2.unrest || 0) > 2 && <span className="warn-t"> · thinking of leaving</span>}</div>
                <div className="btns"><button className="btn sm" disabled={(st2.global || 0) >= 3 || g.treasury < E.globalCost(g, id)} onClick={() => act((g2) => E.goGlobal(g2, id))}>{(st2.global || 0) >= 3 ? 'Global giant' : `Expand abroad (${fmtM(E.globalCost(g, id))})`}</button></div></>
              ) : (
                <div className="row">
                  {opts.length > 0 ? (
                    <>
                      <select value={cid} onChange={(ev) => setPick({ ...pick, [id]: ev.target.value })}>{opts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                      <button className="btn sm" disabled={!!why} onClick={() => act((g2) => E.queueCompany(g2, id, cid))}>Court ({fmtM(E.courtCost(g, id))})</button>
                    </>
                  ) : <span className="small warn-t">{firstWhy}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="card">
        <h4>Immigration</h4>
        <div className="btns" style={{ marginTop: 0 }}>
          {E.POLICY_LABELS.map((l, i) => <button key={l} className={'btn sm ghost' + (e.immig === i ? ' on' : '')} onClick={() => act((g2) => E.setPolicy(g2, 'immig', i))}>{l}</button>)}
        </div>
        <div className="grid2" style={{ marginTop: 8 }}>
          <div className="stat good"><div className="sl">Arriving</div><div className="sv">{fmtN(e.mig.inn)}/mo</div></div>
          <div className={'stat ' + (e.mig.out > 1500 ? 'bad' : '')}><div className="sl">Leaving</div><div className="sv">{fmtN(e.mig.out)}/mo</div></div>
        </div>
        <div className="row"><span className="lab wide">Attractiveness</span><Bar v={(Math.max(-1, Math.min(1, e.attract || 0)) + 1) / 2} color={(e.attract || 0) >= 0 ? '#5cc8a1' : '#e46b6b'} /><b className="num">{(e.attract || 0) >= 0 ? '+' : ''}{(e.attract || 0).toFixed(2)}</b></div>
        <div className="muted small">People move for happiness, income, jobs, stable prices, housing and safety. Open doors bring workers and strain housing; closed borders stop arrivals but not departures.</div>
      </div>
    </div>
  );
}
