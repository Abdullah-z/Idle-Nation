import React from 'react';
import { BUILDINGS, ARCH } from '../sim/data.js';
import * as E from '../sim/engine.js';
import { fmtM, fmtN, pct } from './util.js';
import { Spark } from './Economy.jsx';

const Bar = ({ v, color = '#5cc8a1' }) => (
  <div className="bar"><div style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>
);
const utilColor = (u) => (u > 0.95 ? '#e46b6b' : u > 0.8 ? '#e8c15a' : '#5cc8a1');
const TOUR_B = ['hotel', 'beachresort', 'skiresort', 'themepark', 'marina', 'museum', 'natpark', 'airport'];
const EVENT_B = ['stadium', 'sports', 'convention', 'metro', 'airport', 'hotel'];

export function InfraWatch({ g, act }) {
  const rows = [];
  for (const c of g.cities) {
    if (c.buildings.airport > 0) rows.push({ c, what: 'airport', u: c.d.airUtil || 0, lvl: c.up?.airport || 0, label: 'Airport' });
    if (c.buildings.port > 0) rows.push({ c, what: 'port', u: c.d.portUtil || 0, lvl: c.up?.port || 0, label: 'Seaport' });
  }
  const links = g.links.filter((l) => l.util > 0.6).sort((a, b) => b.util - a.util).slice(0, 6);
  return (
    <div className="card">
      <h4>Infrastructure watch</h4>
      {rows.length === 0 && links.length === 0 && <div className="muted small">No ports, airports or busy routes yet.</div>}
      {rows.map(({ c, what, u, lvl, label }) => {
        const proj = g.projects.some((p) => p.kind === 'upgrade' && p.cityId === c.id && p.what === what);
        return (
          <div className="row" key={c.id + what}>
            <span className="lab wide">{label} · {c.name} <span className="muted small">L{lvl}</span></span>
            <Bar v={u} color={utilColor(u)} /><b className="num">{Math.round(u * 100)}%</b>
            <button className="btn sm" disabled={lvl >= 3 || proj} onClick={() => act((g2) => E.queueUpgrade(g2, c.id, what))}>{lvl >= 3 ? 'Max' : proj ? 'Queued' : `Upgrade ${fmtM(E.upgradeCost(g, c, what))}`}</button>
          </div>
        );
      })}
      {links.map((l) => {
        const a = g.cities.find((c) => c.id === l.a), b = g.cities.find((c) => c.id === l.b);
        return (
          <div className="row" key={l.id}>
            <span className="lab wide">{E.routeCode ? E.routeCode(l) : l.type} · {a?.name} ↔ {b?.name}</span>
            <Bar v={Math.min(1, l.util)} color={utilColor(l.util)} /><b className="num">{Math.round(l.util * 100)}%</b>
            {l.type !== 'air' && <button className="btn sm" onClick={() => act((g2) => E.queueLinkUpgrade(g2, l.id))}>Upgrade</button>}
          </div>
        );
      })}
      <div className="muted small">Once usage nears 100%, traffic is turned away and income is lost. Upgrades add capacity in stages up to level 3.</div>
    </div>
  );
}

export function HostingCard({ g, act }) {
  const H = g.host, CL = E.costLevel(g);
  return (
    <div className="card">
      <h4>Hosting world events</h4>
      <div className="muted small">Bid, build the venues in time, then host. Events bring a surge of visitors, a lump sum of income, national pride and lasting tourist reputation, but cost a lot to prepare. Fail to be ready and you are stripped of the event.</div>
      {E.GIDS.map((id) => {
        const G = E.GAMES[id], st = H.st[id], rq = E.reqs(g, id);
        return (
          <div className="build" key={id} style={{ display: 'block' }}>
            <div className="row between"><b>{G.icon} {G.name}</b>
              <span className={'pill ' + (st.state === 'live' ? 'st-active' : st.state === 'prep' ? 'st-active' : '')}>{st.state === 'idle' ? (H.cool[id] > 0 ? `Cooldown ${Math.ceil(H.cool[id] / 12)}y` : 'Open to bid') : st.state === 'bidding' ? `Bid decided in ${Math.ceil(st.left)} mo` : st.state === 'prep' ? `Opens in ${st.left >= 12 ? (st.left / 12).toFixed(1) + ' years' : Math.ceil(st.left) + ' months'}` : `Live: ${Math.ceil(st.left)} mo left`}</span></div>
            <div className="muted small">{G.desc}</div>
            <div className="chips">{rq.map((r) => <span className="chip" key={r.label} style={{ borderColor: r.ok ? '#2f7a5e' : '#7a3a3a' }}>{r.ok ? '✔' : '✖'} {r.label.split(' (')[0]} {fmtN(r.have)}/{fmtN(r.need)}</span>)}</div>
            <div className="small muted">Bid {fmtM(E.bidFee(g, id, CL))} · preparation {fmtM(E.prepCost(g, id, CL))} over {Math.round(G.prep / 12)} years · income about {fmtM(Math.round(G.revenue * Math.max(0.85, CL)))}{st.state === 'idle' ? ` · win chance ${Math.round(E.winChance(g, id) * 100)}%` : ''}</div>
            <div className="btns">
              {st.state === 'idle' && <button className="btn sm" disabled={H.cool[id] > 0} onClick={() => act((g2) => E.bid(g2, id, CL))}>Submit bid</button>}
              {(st.state === 'bidding' || st.state === 'prep') && <button className="btn sm ghost" onClick={() => act((g2) => E.withdraw(g2, id))}>Withdraw</button>}
            </div>
          </div>
        );
      })}
      {H.hist.length > 0 && <div className="sub">Hosted so far</div>}
      {H.hist.map((x, i) => <div className="small" key={i}>{E.GAMES[x.id].icon} {E.GAMES[x.id].name} {x.year}: took in {fmtM(x.earn)}, spent about {fmtM(x.cost)}</div>)}
    </div>
  );
}

export function TourismPanel({ g, act }) {
  const T = g.tour, n = T.now, cost = E.promoteCost(E.costLevel(g));
  const cs = [...g.cities].sort((a, b) => (b.d.tour?.visitors || 0) - (a.d.tour?.visitors || 0));
  const repColor = T.rep > 60 ? '#5cc8a1' : T.rep > 35 ? '#e8c15a' : '#e46b6b';
  return (
    <div className="stack">
      <div className="card">
        <h4>Tourism</h4>
        <div className="grid2">
          <div className="stat"><div className="sl">Visitors / month</div><div className="sv">{fmtN(n.visitors)}</div><div className="ss">{fmtN(T.year)} in the last 12 months</div></div>
          <div className="stat good"><div className="sl">Tourist income</div><div className="sv">{fmtM(n.revenue)}/mo</div><div className="ss">${Math.round(n.spend)} spent per visit</div></div>
        </div>
        <Spark data={T.hist} color="#4fb3e8" />
        <div className="row"><span className="lab wide">Reputation</span><Bar v={T.rep / 100} color={repColor} /><b className="num">{Math.round(T.rep)}</b></div>
        <div className="row"><span className="lab wide">Beds vs demand</span><Bar v={n.cap ? Math.min(1, n.visitors / n.cap) : 0} color={utilColor(n.cap ? n.visitors / n.cap : 0)} /><b className="num">{fmtN(n.visitors)} / {fmtN(n.cap)}</b></div>
        {n.turned > 2000 && <div className="small warn-t">About {fmtN(n.turned)} visitors a month are turned away by missing beds or airport capacity.</div>}
        <div className="btns"><button className="btn sm" disabled={T.cd > 0 || g.treasury < cost} onClick={() => act((g2) => E.promoteTourism(g2))}>{T.cd > 0 ? `Campaign running ${Math.ceil(T.cd)} mo` : `Promotion campaign ${fmtM(cost)}`}</button></div>
        <div className="muted small">Visitors depend on how attractive each city is (coast, mountains, lakes, attractions), flights in and out, beds, national reputation, safety and the season. Sports and big events (stadium, convention centre, Olympics, Expo) lift reputation while they last. Tourists spend money at home; the treasury keeps about {Math.round(E.govShare * 100)}% of it.</div>
      </div>

      <InfraWatch g={g} act={act} />

      {cs.map((c) => {
        const t = c.d.tour || {}, parts = E.appealParts(g, c), a = ARCH[c.arch];
        const sugg = TOUR_B.filter((k) => !E.canQueueBuilding(g, k, c.id) && !(BUILDINGS[k].only && !BUILDINGS[k].only.includes(c.arch))).slice(0, 5);
        return (
          <div className="card" key={c.id}>
            <div className="row between"><h4 style={{ margin: 0 }}>{a.icon} {c.name} <span className="muted small">{a.name}</span></h4><b>{fmtN(t.visitors || 0)}/mo</b></div>
            <div className="chips">{parts.map(([k, v]) => <span className="chip" key={k}>{k} +{v.toFixed(2)}</span>)}</div>
            <div className="small muted">Appeal {(t.appeal || 0).toFixed(1)} · access {Math.round((t.access || 0) * 100)}% · beds {fmtN(t.lodging || 0)}{t.turned > 1000 ? ` · ${fmtN(t.turned)} turned away${t.airLimited ? ' (airport full)' : ''}` : ''}{c.d.airport ? ` · airport ${Math.round((c.d.airUtil || 0) * 100)}%` : ' · no airport'}</div>
            <div className="btns">{sugg.map((k) => <button key={k} className="btn sm ghost" onClick={() => act((g2) => E.queueBuilding(g2, k, c.id))}>+ {BUILDINGS[k].name} {fmtM(E.buildingCost(g, k))}</button>)}</div>
          </div>
        );
      })}
      <HostingCard g={g} act={act} />
    </div>
  );
}
