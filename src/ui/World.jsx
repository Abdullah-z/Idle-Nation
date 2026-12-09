import React from 'react';
import * as E from '../sim/engine.js';
import { fmtM, pct } from './util.js';

const Bar = ({ v, color = '#5cc8a1' }) => (
  <div className="bar"><div style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>
);
const relColor = (r) => (r > 40 ? '#5cc8a1' : r > 0 ? '#9ccf7a' : r > -30 ? '#e8c15a' : '#e46b6b');
const relWord = (r) => (r > 60 ? 'Close friends' : r > 30 ? 'Friendly' : r > 5 ? 'Cordial' : r > -20 ? 'Cool' : r > -50 ? 'Hostile' : 'Enemy');

export function WorldPanel({ g, act, sel: propSel, onSel }) {
  const [localSel, setLocalSel] = React.useState(null);
  const sel = propSel !== undefined ? propSel : localSel;
  const setSel = onSel || setLocalSel;
  const w = g.world, R = g.R, gdpAnn = Math.max(1, g.stats.gdpAnnual);
  const port = E.portfolio(g), fdiShare = E.fdiShares(g);
  const dealN = E.IDS.filter((id) => ['fta', 'ally'].includes(w.c[id].deal)).length;
  const ids = [...E.IDS].filter((id) => g.atlas.a[id].alive).sort((a, b) => (b === sel) - (a === sel) || E.demandShare(b) - E.demandShare(a));
  const A = g.atlas, mine = A.blocs.find((b) => b.id === A.mem), sc = sel && sel !== 'aurelia' ? sel : null;
  return (
    <div className="stack">
      {!sc && <div className="hint">Click any country on the world map to inspect it, or switch map layers between Countries, Blocs, and Relations.</div>}
      {sc && <div className="card"><div className="row between"><b>{E.aIcon(sc)} {E.aName(sc)}</b><button className="btn sm ghost" onClick={() => setSel(null)}>Close</button></div>
        <div className="small muted">{E.REGIME_NAME[A.a[sc].reg]} · {E.blocOf(g, sc)?.name || 'no bloc'} · {E.reachOf(g, sc) === 'land' ? 'land border with Aurelia' : `${E.regionDist(g, sc, 'aurelia').toFixed(0)} regions away by sea`} · {E.regionsOf(g, sc).length} regions · military power {Math.round(E.foeStrength(g, sc))} (ours {Math.round(g.defense)})</div>
        <div className="small muted">{E.ATLAS_IDS.filter((x) => x !== sc && x !== 'aurelia' && A.a[x].alive).sort((x, y) => E.relOf(g, sc, y) - E.relOf(g, sc, x)).slice(0, 3).map((x) => `${E.aName(x)} ${Math.round(E.relOf(g, sc, x))}`).join(', ')} are its closest ties. Its card is first in the list below.</div></div>}
      {A.offer && !A.mem && <div className="card banner"><b>Invitation:</b> the {A.blocs.find((b) => b.id === A.offer.bloc)?.name} invites Aurelia to join ({A.offer.months} mo left). <div className="btns"><button className="btn sm" onClick={() => act((g2) => E.joinBlocAct(g2, A.offer.bloc))}>Join</button></div></div>}
      <div className="card">
        <h4>Blocs and wars</h4>
        <div className="muted small">Countries form blocs, fall out, fight and annex each other. {mine ? <>Aurelia belongs to the <b>{mine.name}</b>: free trade inside, and its members tend to stand with us in a war.</> : 'Joining a bloc gives free trade with every member and allies in a war, but their enemies become ours.'}</div>
        {A.blocs.map((b) => <div key={b.id} className="row between small" style={{ borderTop: '1px solid var(--line)', padding: '5px 0' }}><span><b style={{ color: b.color }}>●</b> <b>{b.name}</b> <span className="muted">{b.members.map((m) => E.aIcon(m) + ' ' + E.aName(m)).join(', ')}</span></span>
          {b.id === A.mem ? <button className="btn sm ghost" onClick={() => act((g2) => E.leaveBlocAct(g2))}>Leave</button> : !A.mem && <button className="btn sm ghost" onClick={() => act((g2) => E.joinBlocAct(g2, b.id))}>Join</button>}</div>)}
        {A.wars.length > 0 && <><div className="sub">Wars between other countries</div>{A.wars.map((w, i) => <div key={i} className="small">⚔️ {w.att.map(E.aName).join(' + ')} vs {w.def.map(E.aName).join(' + ')} <span className="muted">· {w.months} mo · {w.f > 15 ? 'attackers ahead' : w.f < -15 ? 'defenders ahead' : 'stalemate'}</span></div>)}</>}
      </div>
      <div className="card"><h4>World news</h4>{A.news.length ? A.news.slice(0, 12).map((n, i) => <div key={i} className="small" style={{ color: n.kind === 'bad' ? '#e8975a' : n.kind === 'good' ? '#5cc8a1' : undefined }}><span className="muted">month {n.t}</span> · {n.text}</div>) : <div className="muted small">Quiet so far.</div>}</div>
      <div className="card">
        <h4>Trade</h4>
        <div className="grid2">
          <div className={'stat ' + (w.m.exp >= 1 ? 'good' : 'warn')}><div className="sl">Export demand</div><div className="sv">{Math.round(w.m.exp * 100)}%</div><div className="ss">of what we start with</div></div>
          <div className={'stat ' + (w.m.imp <= 1 ? 'good' : 'warn')}><div className="sl">Import prices</div><div className="sv">{Math.round(w.m.imp * 100)}%</div><div className="ss">tariff income {fmtM(R.tariff)}/mo</div></div>
        </div>
        <div className="muted small">{dealN} trade deal{dealN === 1 ? '' : 's'} in force, covering {pct(E.ftaShare(g))} of the world market. Partners' own growth lifts demand; global recessions cut it.</div>
        <div className="row"><span className="lab wide">Our import tariff</span><input type="range" min="0" max="0.4" step="0.01" value={w.tariff} onChange={(ev) => act((g2) => E.setTariff(g2, +ev.target.value))} /><b className="num">{pct(w.tariff)}</b></div>
        <div className="muted small">Tariffs raise money and protect prices at home, but partners without a deal retaliate and relations sour. Free-trade partners are exempt both ways.</div>
      </div>

      <div className="card">
        <h4>Foreign investment</h4>
        <div className="grid2">
          <div className="stat"><div className="sl">In Aurelia</div><div className="sv">{fmtM(w.fdi)}</div><div className="ss">{pct(w.fdi / gdpAnn, 1)} of GDP, target {fmtM(w.fdiTarget)}</div></div>
          <div className={'stat ' + (port > 0 ? 'good' : '')}><div className="sl">Our overseas stakes</div><div className="sv">{fmtM(port)}</div><div className="ss">earning {fmtM(R.finc)}/mo</div></div>
        </div>
        <div className="row"><span className="lab wide">Investor appetite</span><Bar v={w.attract} color={w.attract > 0.55 ? '#5cc8a1' : w.attract > 0.3 ? '#e8c15a' : '#e46b6b'} /><b className="num">{Math.round(w.attract * 100)}%</b></div>
        <div className="muted small">Investors come for good schools, clean government, low corporate tax, trade deals and calm politics. Foreign money lifts output (+{((w.m.out - 1) * 100).toFixed(1)}% now) but flees quickly when confidence breaks.</div>
        <div className="chips" style={{ marginTop: 6 }}>
          {ids.filter((id) => fdiShare[id] > 0.05).sort((a, b) => fdiShare[b] - fdiShare[a]).map((id) => <span key={id} className="chip">{E.COUNTRIES[id].icon} {E.COUNTRIES[id].name} {Math.round(fdiShare[id] * 100)}%</span>)}
        </div>
      </div>

      {ids.map((id) => {
        const k = E.COUNTRIES[id], c = w.c[id], val = c.stake * c.vidx, perkOn = val >= k.stake, why = (fn) => !!fn;
        return (
          <div className="card country" key={id} style={id === sel ? { borderColor: 'var(--accent)' } : undefined}>
            <div className="row between"><h4 style={{ margin: 0 }}>{k.icon} {k.name} <span className="muted small">{k.tag}</span></h4>
              <span className={'pill ' + (c.deal === 'embargo' ? 'st-stalled' : c.deal === 'none' ? '' : 'st-active')}>{c.talks > 0 ? `Talks ${Math.ceil(c.talks)} mo` : E.DEAL_LABEL[c.deal]}</span></div>
            <div className="muted small">{k.desc}</div>
            <div className="row"><span className="lab wide">Relations</span><Bar v={(c.rel + 100) / 200} color={relColor(c.rel)} /><b className="num">{relWord(c.rel)} {Math.round(c.rel)}</b></div>
            <div className="small muted">Economy ${Math.round(c.gdp).toLocaleString('en-US')}B, growing {pct(c.gr, 1)} · {Math.round(E.demandShare(id) * 100)}% of our market · stability {Math.round(c.stab)}{c.stab < 30 ? ' ⚠' : ''} · their tariff on us {pct(c.tariff)}</div>
            <div className="btns">
              <button className="btn sm ghost" disabled={c.cd > 0} onClick={() => act((g2) => E.visit(g2, id))}>State visit ({fmtM(E.visitCost(g))})</button>
              <button className="btn sm ghost" onClick={() => act((g2) => E.aid(g2, id, 100))}>Aid $100M</button>
              {c.deal === 'embargo' ? <button className="btn sm" onClick={() => act((g2) => E.sanction(g2, id))}>Lift embargo</button>
                : <>
                  {c.deal === 'none' && <button className="btn sm" disabled={c.talks > 0} onClick={() => act((g2) => E.negotiate(g2, id))}>Trade deal ({fmtM(E.dealCost(g))})</button>}
                  {c.deal === 'fta' && !k.rival && <button className="btn sm" onClick={() => act((g2) => E.alliance(g2, id))}>Alliance ({fmtM(E.allyCost(g))})</button>}
                  {c.deal === 'ally' && <button className="btn sm ghost" onClick={() => act((g2) => E.alliance(g2, id))}>End alliance</button>}
                  <button className="btn sm danger" onClick={() => act((g2) => E.sanction(g2, id))}>Embargo</button>
                </>}
            </div>
            <div className="sub">Our investment here</div>
            <div className="row between"><span><b>{fmtM(val)}</b> <span className="muted small">{c.invested > 0 ? `(put in ${fmtM(c.invested)})` : ''}</span></span><span className="small muted">yields {pct(E.yieldOf(g, id), 1)}/yr · {fmtM((val * E.yieldOf(g, id)) / 12)}/mo</span></div>
            <div className="small" style={{ color: perkOn ? 'var(--accent)' : 'var(--muted)' }}>{perkOn ? '✔ ' : ''}Strategic stake of {fmtM(k.stake)}: {k.perkText}</div>
            <div className="btns">
              {[100, 500, 1000].map((n) => <button key={n} className="btn sm" disabled={g.treasury < n} onClick={() => act((g2) => E.investAbroad(g2, id, n))}>Invest {fmtM(n)}</button>)}
              <button className="btn sm ghost" disabled={val < 1} onClick={() => act((g2) => E.divest(g2, id, 500))}>Sell $500M</button>
              <button className="btn sm ghost" disabled={val < 1} onClick={() => act((g2) => E.divest(g2, id, 1e9))}>Sell all</button>
            </div>
            {k.rival && <div className="muted small">Border threat now {Math.round(g.threat)}. Cold relations with a rival raise it.</div>}
          </div>
        );
      })}
    </div>
  );
}
