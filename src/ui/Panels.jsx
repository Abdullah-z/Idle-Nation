import React, { useState } from 'react';
import { CONST, ARCH, BUILDINGS, FUELS, LINK_TYPES, TECHS, MINISTRIES, ERAS, ADMIN_PERCAP, BUILD_CATS } from '../sim/data.js';
import * as E from '../sim/engine.js';
import { GdpBreakdown } from './Economy.jsx';
import { Sankey, AgeBars } from './Charts.jsx';
import { DistrictView } from './Districts.jsx';
import { HdiCard } from './Politics.jsx';
import { fmtN, fmtM, fmtP, fmtU, pct, AGE_LABELS } from './util.js';

const Bar = ({ v, color = '#5cc8a1', label }) => (
  <div className="bar" title={label}><div style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: color }} /></div>
);
const Stat = ({ label, value, tone, sub }) => (
  <div className={'stat ' + (tone || '')}><div className="sl">{label}</div><div className="sv">{value}</div>{sub && <div className="ss">{sub}</div>}</div>
);
const tone = (v, good, bad, invert) => { const x = invert ? -v : v, g2 = invert ? -good : good, b2 = invert ? -bad : bad; return x >= g2 ? 'good' : x <= b2 ? 'bad' : 'warn'; };

// ---------------------------------------------------------------- advisors
const ADV_TAB = {
  finance: 'budget',
  energy: 'energy',
  health: 'society',
  education: 'society',
  defense: 'military',
  interior: 'city',
  transport: 'trade',
  tourism: 'tourism',
  foreign: 'world',
  science: 'research',
};
function alertTarget(a, g) {
  if (a.id === 'debt' || a.id === 'imf') return ['debt', 'Debt'];
  if (a.advisor === 'interior' && (a.id === 'unrest' || a.id === 'approval' || a.id === 'regime')) {
    return g.gov === 'republic' ? ['politics', 'Politics'] : ['regime', g.gov === 'kingdom' ? 'Crown' : 'Party'];
  }
  const t = ADV_TAB[a.advisor];
  if (!t) return null;
  const label = t[0].toUpperCase() + t.slice(1);
  return [t, label];
}

export function AdvisorsPanel({ g, act, go }) {
  const alerts = E.getAdvisorAlerts(g);
  return (
    <div className="stack">
      {alerts.length === 0 && <div className="card quiet">All quiet. Your advisors have nothing urgent to report.</div>}
      {alerts.map((a) => {
        const adv = E.ADVISORS[a.advisor];
        const dest = go && alertTarget(a, g);
        return (
          <div key={a.id} className={`card alert ${a.level}`}>
            <div className="alert-head">
              <span className="adv" title={adv.trait}>{adv.icon} {adv.name}</span>
              <span className={`pill ${a.level}`}>{a.level}</span>
            </div>
            <p>{a.text}</p>
            <div className="btns" style={{ marginTop: 0 }}>
              {a.action && <button className="btn sm" onClick={() => act((g2) => E.applyAction(g2, a.action))}>{a.action.label}</button>}
              {dest && <button className="btn sm ghost" onClick={() => go(dest[0])}>Open {dest[1]} →</button>}
            </div>
          </div>
        );
      })}
      <div className="hint">Advisors are biased: each cares about their own area. Read them, do not just obey them.</div>
    </div>
  );
}

// ---------------------------------------------------------------- city
function CityList({ g, city, onPick }) {
  const rows = g.cities.slice().sort((a, b) => b.d.pop - a.d.pop);
  return (
    <div className="card">
      <h4>Your cities ({rows.length})</h4>
      <div className="citylist">
        {rows.map((c) => {
          const warn = c.d.energyFactor < 0.9 || (c.occ || 0) > 70 || c.happiness < 35 || (c.crime || 0) > 0.45;
          return (
            <button key={c.id} className={'citybtn' + (city && city.id === c.id ? ' on' : '')} onClick={() => onPick(c.id)}>
              <span className="ci" style={{ background: ARCH[c.arch].color }}>{ARCH[c.arch].icon}</span>
              <span className="cn">{c.name}{warn && <span className="cw" title="Needs attention: power, unrest, crime or happiness">●</span>}</span>
              <span className="cp">{fmtN(c.d.pop)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CityName({ g, city, act }) {
  const [edit, setEdit] = React.useState(false), [v, setV] = React.useState('');
  if (!edit) return <h3>{city.name} <button className="btn sm ghost" title="Rename this city" aria-label="Rename city" onClick={() => { setV(city.name); setEdit(true); }}>✏️</button></h3>;
  const save = () => { act((g2) => E.renameCity(g2, city.id, v)); setEdit(false); };
  return (<div className="row" style={{ gap: 6 }}><input className="sel" value={v} maxLength={24} autoFocus aria-label="City name" onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEdit(false); }} /><button className="btn sm" onClick={save}>Save</button><button className="btn sm ghost" onClick={() => setEdit(false)}>Cancel</button></div>);
}
export function CityPanel({ g, city, act, onPick }) {
  if (!city) return <div className="stack"><CityList g={g} city={city} onPick={onPick} /><div className="card quiet">Pick a city above, or tap one on the map, to see its population, resources and build options.</div></div>;
  const d = city.d, A = ARCH[city.arch], s = d.slotsUsed;
  const mine = g.projects.filter((p) => p.cityId === city.id);
  return (
    <div className="stack">
      <CityList g={g} city={city} onPick={onPick} />
      <div className="card">
        <div className="city-head">
          <span className="bigicon" style={{ background: A.color }}>{A.icon}</span>
          <div><CityName g={g} city={city} act={act} /><div className="muted">{A.name} · {E.tierOf(d.pop)}</div></div>
        </div>
        <div className="muted small">{A.blurb}</div>
      </div>

      <div className="grid2">
        <Stat label="Population" value={fmtN(d.pop)} />
        <Stat label="Happiness" value={Math.round(city.happiness)} tone={tone(city.happiness, 55, 40)} />
        <Stat label="Health" value={pct(city.health)} tone={tone(city.health, 0.6, 0.45)} sub={`${Math.round(d.hospCov * 100)}% hospital cover`} />
        <Stat label="Education" value={pct(city.edu)} tone={tone(city.edu, 0.55, 0.4)} sub={`${Math.round(d.schoolCov * 100)}% school cover`} />
        <Stat label="Unemployment" value={pct(d.unemp, 1)} tone={tone(d.unemp, 0.1, 0.16, true)} sub={`${fmtN(d.employed)} of ${fmtN(d.labor)} workers`} />
        <Stat label="Homeless" value={fmtN(d.homeless)} tone={d.homeless > d.pop * 0.01 ? 'bad' : 'good'} sub={`housing ${fmtN(d.housingCap)}`} />
      </div>

      <div className="card">
        <h4>Population by age</h4>
        {city.bands.map((b, i) => (
          <div className="row" key={i}><span className="lab">{AGE_LABELS[i]}</span><Bar v={b / d.pop / 0.4} color="#6aa6e8" /><span className="num">{fmtN(b)}</span></div>
        ))}
      </div>

      <div className="card">
        <h4>Resources (per month)</h4>
        <div className="row"><span className="lab">Energy</span><Bar v={d.energyFactor} color={d.energyFactor < 0.97 ? '#e46b6b' : '#e8b45a'} /><span className="num">{fmtP(d.energySupply)} / {fmtP(d.energyDemand)}</span></div>
        <div className="row"><span className="lab">Food</span><Bar v={d.fed} color={d.fed < 0.97 ? '#e46b6b' : '#7bc96f'} /><span className="num">{fmtN(d.foodSupply + d.fRecv + d.fImp)} / {fmtN(d.foodDemand)}</span></div>
        <div className="muted small">Food: {fmtN(d.fRecv)} shipped in · {fmtN(d.fImp)} imported · {fmtN(d.fSur)} surplus. Power: {fmtP(d.eRecv)} from grid · {fmtP(d.eImp)} imported.</div>
        {d.goods > 0 && <div className="muted small">Goods made {fmtN(d.goods)}, exported {fmtN(d.goodsShipped)}{d.goods - d.goodsShipped > 1000 ? ' (rest lost: port or link bottleneck)' : ''}.</div>}
        {d.airport && <div className="muted small">✈ Airport: {d.airConn} air route{d.airConn === 1 ? '' : 's'} · {fmtM(d.air)}/mo traffic income</div>}
        <div className="muted small">Output {fmtM(d.gdp)}/mo · Pollution {d.pollution.toFixed(0)}</div>
      </div>

      <div className="card">
        <h4>Energy sites</h4>
        <div className="chips">
          <span className="chip">☀ sun {Math.round((city.site?.sun ?? 1) * 100)}%</span>
          <span className="chip">🌬 wind {Math.round((city.site?.wind ?? 1) * 100)}%</span>
          <span className="chip">{city.site?.hydro > 0 ? `💧 river ${Math.round(city.site.hydro * 100)}%` : '💧 no river site'}</span>
          <span className="chip">{city.site?.geo ? '🌋 geothermal' : '🌋 no geothermal'}</span>
          {city.coastal && <span className="chip">🌊 coastal</span>}
          {city.forest > 0.15 && <span className="chip">🌲 forested (−{Math.round(city.forest * 30)}% pollution)</span>}
          {city.water > 0 && <span className="chip">💧 water access (+10% food)</span>}
        </div>
        <div className="muted small">Solar and wind output scale with these. Dams need a river, geothermal needs volcanic ground.</div>
      </div>

      {(Object.keys(city.deposits || {}).some((f) => city.deposits[f].known) || !city.surveyed) && (
        <div className="card">
          <h4>Fuel deposits</h4>
          {Object.keys(city.deposits).filter((f) => city.deposits[f].known).map((f) => (
            <div className="row between small" key={f}><span>{FUELS[f].icon} {FUELS[f].name}</span><span className="num">{fmtU(city.deposits[f].amt)} {FUELS[f].unit} left{d.fuelOut?.[f] ? ` · mining ${fmtU(d.fuelOut[f])}/mo` : ''}</span></div>
          ))}
          {city.surveyed && Object.keys(city.deposits).length === 0 && <div className="muted small">Surveyed: nothing found.</div>}
          {!city.surveyed && (
            <div className="row between"><span className="muted small">{Object.keys(city.deposits).some((f) => city.deposits[f].known) ? 'More may be undiscovered.' : 'Not surveyed yet.'}</span>
              <button className="btn sm" onClick={() => act((g2) => E.queueSurvey(g2, city.id))}>Survey ({fmtM(E.surveyCost())})</button></div>
          )}
        </div>
      )}

      <div className="card">
        <h4>Buildings <span className="muted">({s}/{d.slotCap} slots)</span></h4>
        <div className="chips">
          {Object.keys(city.buildings).filter((k) => city.buildings[k] > 0).map((k) => (<span key={k} className="chip">{BUILDINGS[k].name} ×{city.buildings[k]}</span>))}
        </div>
        {mine.length > 0 && <div className="muted small" style={{ marginTop: 6 }}>In progress: {mine.map((p) => p.name.split(' · ')[0]).join(', ')}</div>}
      </div>

      <DistrictView g={g} city={city} act={act} />

      <div className="card">
        <h4>Build here</h4>
        {BUILD_CATS.map(([cat, label]) => {
          const keys = Object.keys(BUILDINGS).filter((k) => BUILDINGS[k].cat === cat).filter((k) => {
            const b = BUILDINGS[k];
            if (b.only && !b.only.includes(city.arch)) return false;
            if (b.mine && !(city.deposits?.[b.mine]?.known && city.deposits[b.mine].amt > 1)) return false;
            return true;
          });
          if (!keys.length) return null;
          return (
            <details key={cat} open={cat !== 'mega'} className="bcat">
              <summary className="sub">{label} <span className="muted small">{keys.length}</span></summary>
              {keys.map((k) => {
                const b = BUILDINGS[k], why = E.canQueueBuilding(g, k, city.id);
                return (
                  <div className="build" key={k}>
                    <div><b>{b.name}</b> <span className="muted">{fmtM(E.buildingCost(g, k))} · {b.months} mo · upkeep {fmtM(E.buildingCost(g, k) * CONST.upkeep)}/mo</span><div className="muted small">{b.desc}</div>{why && <div className="small warn-t">{why}</div>}</div>
                    <button className="btn sm" disabled={!!why} onClick={() => act((g2) => E.queueBuilding(g2, k, city.id))}>Queue</button>
                  </div>
                );
              })}
            </details>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- budget
export function BudgetPanel({ g, act }) {
  const R = g.R;
  return (
    <div className="stack">
      <div className="card">
        <h4>Taxes</h4>
        <div className="row">
          <input type="range" min="0.05" max="0.45" step="0.01" value={g.taxRate} onChange={(e) => act((g2) => E.setTaxRate(g2, +e.target.value))} />
          <b className="num">{pct(g.taxRate)}</b>
        </div>
        <div className="muted small">Above 25% drags growth, above 22% hurts happiness. Corruption leaks {pct(g.corruption * 0.7)} of collected tax.</div>
      </div>

      <div className="card">
        <h4>Monthly books</h4>
        <div className="ledger">
          <span>Tax revenue</span><b className="pos">{fmtM(R.tax)}</b>
          <span>Goods exports</span><b className="pos">{fmtM(R.exports)}</b>
          <span>Tech services</span><b className="pos">{fmtM(R.services)}</b>
          <span>Airport traffic</span><b className="pos">{fmtM(R.air)}</b>
          <span>Fuel exports</span><b className="pos">{fmtM(R.fuelExports)}</b>
          <span>Food exports</span><b className="pos">{fmtM(R.foodExports || 0)}</b>
          <span>Corporate tax</span><b className="pos">{fmtM(R.corp)}</b>
          <span>Tourism & events</span><b className="pos">{fmtM(R.tourism)}</b>
          <span>Wealth fund dividends</span><b className="pos">{fmtM(R.swf)}</b>
          <span>Tariffs</span><b className="pos">{fmtM(R.tariff || 0)}</b>
          <span>Launch fees</span><b className="pos">{fmtM(R.spaceRev || 0)}</b>
          <span>Overseas investments</span><b className="pos">{fmtM(R.finc || 0)}</b>
          <span>Ministries + admin</span><b className="neg">{fmtM(-(R.expense - R.interest - R.importCost - R.upkeep - R.pensions - (R.milUpkeep || 0) - (R.fundContrib || 0) - (R.hostSpend || 0) - (R.spaceSpend || 0)))}</b>
          <span>Space program</span><b className="neg">{fmtM(-(R.spaceSpend || 0))}</b>
          <span>World event preparation</span><b className="neg">{fmtM(-(R.hostSpend || 0))}</b>
          <span>Armed forces</span><b className="neg">{fmtM(-(R.milUpkeep || 0))}</b>
          <span>Disaster reserve fund</span><b className="neg">{fmtM(-(R.fundContrib || 0))}</b>
          <span>Pensions (65+)</span><b className="neg">{fmtM(-R.pensions)}</b>
          <span>Upkeep of buildings</span><b className="neg">{fmtM(-R.upkeep)}</b>
          <span>Imports (food, power, fuel)</span><b className="neg">{fmtM(-R.importCost)}</b>
          <span>Debt interest</span><b className="neg">{fmtM(-R.interest)}</b>
          <span>Projects</span><b className="neg">{fmtM(-R.projectSpend)}</b>
          <span className="tot">Net per month</span><b className={'tot ' + (R.balance >= 0 ? 'pos' : 'neg')}>{fmtM(R.balance)}</b>
        </div>
      </div>

      <div className="card"><h4>Where the money flows</h4><Sankey data={E.budgetSankey(g)} height={300} /><div className="muted small">Monthly. Hover a band for the exact figure.</div></div>
      <GdpBreakdown g={g} />

      <div className="card">
        <h4>Ministry budgets</h4>
        {Object.keys(MINISTRIES).map((k) => {
          const m = MINISTRIES[k];
          return (
            <div className="min" key={k}>
              <div className="row between"><span>{m.icon} <b>{m.name}</b></span><span className="num">{Math.round(g.budget[k] * 100)}% · {fmtM(R.ministry[k])}/mo</span></div>
              <input type="range" min="0" max="2" step="0.05" value={g.budget[k]} onChange={(e) => act((g2) => { g2.budget[k] = +e.target.value; })} />
              <div className="muted small">{m.effect}</div>
            </div>
          );
        })}
        <div className="muted small">Administration (fixed): {fmtM(((ADMIN_PERCAP) * g.stats.pop) / 1e6)}/mo</div>
      </div>

      <div className="card">
        <h4>Safety rules (for when you are away)</h4>
        <label className="check"><input type="checkbox" checked={g.autoPause.enabled} onChange={(e) => act((g2) => { g2.autoPause.enabled = e.target.checked; })} /> Auto-pause projects</label>
        <div className="row between small"><span>…if cash below</span><span><input className="numin" type="number" value={g.autoPause.treasuryMin} onChange={(e) => act((g2) => { g2.autoPause.treasuryMin = +e.target.value || 0; })} /> $M</span></div>
        <div className="row between small"><span>…or approval below</span><span><input className="numin" type="number" value={g.autoPause.approvalMin} onChange={(e) => act((g2) => { g2.autoPause.approvalMin = +e.target.value || 0; })} /> %</span></div>
        <div className="muted small">Projects marked 🛡 ignore these rules. Paused projects cost a holding fee and get pricier; restarting has a ramp-up.</div>
        <label className="check"><input type="checkbox" checked={g.autoImport} onChange={(e) => act((g2) => { g2.autoImport = e.target.checked; })} /> Auto-import food and power shortfalls</label>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- projects
const STATE_LABEL = { queued: 'Queued', active: 'Building', paused: 'Paused', stalled: 'Stalled (no funds)' };
export function ProjectsPanel({ g, act, selLink, startPlacing }) {
  const link = g.links.find((l) => l.id === selLink);
  const busy = g.projects.filter((p) => p.state === 'active' || p.state === 'stalled').length;
  return (
    <div className="stack">
      <div className="card">
        <div className="row between"><h4>Project queue</h4><span className="muted small">{busy}/{E.maxActive(g)} build slots in use</span></div>
        {g.projects.length === 0 && <div className="muted small">Nothing queued. Pick a city and queue a building, or take an advisor suggestion.</div>}
        {g.projects.map((p, i) => {
          const f = p.spent / p.cost, eta = Math.ceil((p.cost - p.spent) / (p.cost / p.months));
          return (
            <div className={'proj ' + p.state} key={p.id}>
              <div className="row between"><b className="pname">{p.name}</b><span className={'pill st-' + p.state}>{p.autoPaused ? 'Auto-paused' : STATE_LABEL[p.state]}</span></div>
              <Bar v={f} color={p.state === 'paused' ? '#8a98aa' : p.state === 'stalled' ? '#e46b6b' : '#5cc8a1'} />
              <div className="row between small muted"><span>{fmtM(p.spent)} of {fmtM(p.cost)} · ~{eta} mo left</span><span>{fmtM(p.cost / p.months)}/mo</span></div>
              <div className="btns">
                {p.state === 'paused' ? <button className="btn sm" onClick={() => act((g2) => E.resumeProject(g2, p.id))}>▶ Resume</button> : <button className="btn sm" onClick={() => act((g2) => E.pauseProject(g2, p.id))}>⏸ Pause</button>}
                <button className={'btn sm ghost' + (p.protected ? ' on' : '')} title="Protected projects ignore auto-pause" onClick={() => act((g2) => E.toggleProtect(g2, p.id))}>🛡</button>
                <button className="btn sm ghost" disabled={i === 0} onClick={() => act((g2) => E.moveProject(g2, p.id, -1))}>↑</button>
                <button className="btn sm ghost" disabled={i === g.projects.length - 1} onClick={() => act((g2) => E.moveProject(g2, p.id, 1))}>↓</button>
                <button className="btn sm danger" onClick={() => act((g2) => E.cancelProject(g2, p.id))}>Cancel</button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <h4>Route directory</h4>
        <div className="muted small">Highways H, railways R, flights AU. Same numbers as on the map.</div>
        {[...g.links].sort((a, b) => a.type.localeCompare(b.type) || a.num - b.num).map((l) => (
          <div className="row between routerow" key={l.id}><span><span className={'rcode ' + l.type}>{E.routeCode(l)}</span> {E.cityById(g, l.a).name} ↔ {E.cityById(g, l.b).name}</span>{l.type !== 'air' && <span className={'num small ' + (l.load / Math.max(1, l.cap) > 0.9 ? 'neg' : 'muted')}>{Math.round((l.load / Math.max(1, l.cap)) * 100)}%</span>}</div>
        ))}
      </div>

      {link && (
        <div className="card">
          <h4>Selected route</h4>
          <div><span className="rcode">{E.routeCode(link)}</span> <b>{E.linkTypeName(link)}: {E.cityById(g, link.a).name} ↔ {E.cityById(g, link.b).name}</b></div>
          {link.type === 'air'
            ? <div className="muted small">Air route. Raises airport traffic income in both cities. No freight capacity.</div>
            : <div className="muted small">Level {link.level} · capacity {fmtN(link.cap)}/mo · load {Math.round((link.load / Math.max(1, link.cap)) * 100)}% · condition {pct(link.cond)}</div>}
          {link.type !== 'air' && <button className="btn sm" style={{ marginTop: 8 }} disabled={link.level >= 4} onClick={() => act((g2) => E.queueLinkUpgrade(g2, link.id))}>Upgrade to L{link.level + 1} ({fmtM(E.linkUpgradeCost(g, link))})</button>}
        </div>
      )}
      {!link && <div className="hint">Tip: click a road or rail link on the map to upgrade it.</div>}

      <RouteBuilder g={g} act={act} />

      <div className="card">
        <h4>National programs</h4>
        <div className="build"><div><b>National grid upgrade</b> <span className="muted">{fmtM(E.gridUpgradeCost(g))} · 16 mo</span><div className="muted small">More power can move between cities. Level {g.gridLevel}/4.</div></div>
          <button className="btn sm" disabled={g.gridLevel >= 4} onClick={() => act((g2) => E.queueGridUpgrade(g2))}>Queue</button></div>
        <div className="build"><div><b>Found a new city</b> <span className="muted">from {fmtM(Math.round(250 * 1.5))} · 24 mo</span><div className="muted small">Choose a site on the map and what it should become. Linked to the nearest city.</div></div>
          <button className="btn sm" onClick={startPlacing}>Pick site</button></div>
      </div>
    </div>
  );
}

function RouteBuilder({ g, act }) {
  const [type, setType] = useState('rail');
  const [a, setA] = useState(g.cities[0].id);
  const [b, setB] = useState(g.cities[1].id);
  const why = E.canBuildLink(g, type, a, b);
  const cost = a && b && a !== b ? E.linkBuildCost(g, type, a, b) : null;
  return (
    <div className="card">
      <h4>Build a route</h4>
      <div className="seg">
        {Object.keys(LINK_TYPES).map((k) => (<button key={k} className={'segb' + (type === k ? ' on' : '')} onClick={() => setType(k)}>{{ road: '🛣 Highway', rail: '🚆 Railway', air: '✈ Air route' }[k]}</button>))}
      </div>
      <div className="row">
        <select id="route-a" className="sel" value={a} onChange={(e) => setA(e.target.value)}>{g.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <span className="muted">↔</span>
        <select id="route-b" className="sel" value={b} onChange={(e) => setB(e.target.value)}>{g.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      <div className="muted small">
        {type === 'road' && 'Highways add parallel freight capacity between two cities.'}
        {type === 'rail' && 'Railways carry about 1.9× a highway, cost more, and stack with existing roads.'}
        {type === 'air' && 'Both cities need an international airport. Air routes add passenger income, not freight.'}
      </div>
      {why && <div className="small warn-t">{why}</div>}
      {!why && cost !== null && E.linkTerrain(g, type, a, b).notes.length > 0 && <div className="small warn-t">Terrain: {E.linkTerrain(g, type, a, b).notes.join(', ')}</div>}
      <div className="row between"><span className="small">{cost !== null ? `${fmtM(cost)} · ${LINK_TYPES[type].months} mo` : ''}</span>
        <button className="btn sm" disabled={!!why} onClick={() => act((g2) => E.queueNewLink(g2, type, a, b))}>Queue route</button></div>
    </div>
  );
}

// ---------------------------------------------------------------- energy
const PLANT_COL = { coal: '#9aa3ad', gasplant: '#6aa6e8', nuclear: '#9be37a', solar: '#e8b45a', wind: '#5cc8a1', offshorewind: '#4fb3e8', hydro: '#4f8fe8', geothermal: '#e8805a', fusion: '#a78bfa' };
export function EnergyPanel({ g, act }) {
  const s = g.stats, F = g.R.fuel || {};
  const mix = Object.keys(PLANT_COL).map((k) => [k, g.cities.reduce((a, c) => a + (c.buildings[k] || 0) * E.plantOutput(g, c, k), 0)]).filter(([, v]) => v > 0);
  const top = Math.max(1, ...mix.map(([, v]) => v));
  const clean = mix.filter(([k]) => !BUILDINGS[k].burn || k === 'nuclear').reduce((a, [, v]) => a + v, 0), total = mix.reduce((a, [, v]) => a + v, 0);
  const unsurveyed = g.cities.filter((c) => !c.surveyed);
  const shown = Object.keys(FUELS).filter((f) => FUELS[f].group === 'energy' && F[f] && (F[f].supply > 0 || F[f].demand > 0 || F[f].reserve > 0));
  return (
    <div className="stack">
      <div className="grid2">
        <Stat label="Power supply" value={fmtP(s.energySupply)} sub={`demand ${fmtP(s.energyDemand)}`} />
        <Stat label="Grid load" value={pct(s.gridLoad)} tone={s.gridLoad > 1 ? 'bad' : s.gridLoad > 0.9 ? 'warn' : 'good'} sub={`transfer ${fmtP(g.R.gridTransfer)} of ${fmtP(g.R.gridCap)}`} />
      </div>
      <div className="card">
        <h4>Generation capacity</h4>
        {mix.map(([k, v]) => (<div className="row" key={k}><span className="lab wide2">{BUILDINGS[k].name.replace(' power plant', '').replace(' plant', '').replace(' farm', '').replace('Hydroelectric dam', 'Hydro').replace('Fusion reactor', 'Fusion')}</span><Bar v={v / top} color={PLANT_COL[k]} /><span className="num">{fmtP(v)}</span></div>))}
        <div className="muted small">Fuel-free or low-carbon share: {total ? Math.round(((total - mix.filter(([k]) => k === 'coal' || k === 'gasplant').reduce((a, [, v]) => a + v, 0)) / total) * 100) : 0}% of capacity. Plants that burn fuel slow down when fuel runs short.</div>
        {g.R.varShare > 0.05 && <div className={'small ' + (g.R.varDerate > 0.03 ? 'warn-t' : 'muted')}>Solar and wind are {Math.round(g.R.varShare * 100)}% of generation{g.R.varDerate > 0.03 ? `, so ${Math.round(g.R.varDerate * 100)}% of their output is wasted without storage.` : '. Above about 35% they need storage.'}</div>}
      </div>

      {shown.map((f) => {
        const X = F[f], fu = FUELS[f], yrs = X.used > 0 ? X.reserve / (X.used * 12) : null;
        return (
          <div className="card" key={f}>
            <div className="row between"><h4 style={{ margin: 0 }}>{fu.icon} {fu.name}</h4><span className={'pill' + (X.factor < 0.98 ? ' critical' : '')}>{X.factor < 0.98 ? `${Math.round(X.factor * 100)}% covered` : X.exp > 0 ? 'exporting' : X.imp > 0 ? 'importing' : 'balanced'}</span></div>
            <div className="ledger">
              <span>Produced</span><b>{fmtU(X.supply)} {fu.unit}/mo</b>
              <span>Needed</span><b>{fmtU(X.demand)} {fu.unit}/mo</b>
              {X.imp > 0 && <><span>Imported</span><b className="neg">{fmtU(X.imp)} · {fmtM(X.impCost)}/mo</b></>}
              {X.exp > 0 && <><span>Exported</span><b className="pos">{fmtU(X.exp)} · {fmtM(X.expIncome)}/mo</b></>}
              {X.surplus - X.exp > 0.5 && g.fuelExport[f] && <><span>Unsold surplus</span><b className="warn-t">{fmtU(X.surplus - X.exp)} (port capacity full)</b></>}
              <span>Known reserves</span><b>{fmtU(X.reserve)} {fu.unit}{yrs !== null ? ` · ~${yrs > 99 ? '99+' : yrs.toFixed(0)} yr` : ''}</b>
            </div>
            <div className="muted small">Import ${fu.imp}M · export ${fu.exp}M per {fu.unit}.</div>
            <label className="check"><input type="checkbox" checked={!!g.fuelExport[f]} onChange={(e) => act((g2) => { g2.fuelExport[f] = e.target.checked; })} /> Export surplus {fu.name.toLowerCase()}</label>
          </div>
        );
      })}

      <div className="card">
        <h4>Exploration</h4>
        {unsurveyed.length === 0 ? <div className="muted small">Every city has been surveyed.</div> : unsurveyed.map((c) => (
          <div className="build" key={c.id}><div><b>{c.name}</b><div className="muted small">{fmtM(E.surveyCost())} · 6 mo. May reveal coal, oil, gas or uranium.</div></div>
            <button className="btn sm" disabled={g.projects.some((p) => p.kind === 'survey' && p.cityId === c.id)} onClick={() => act((g2) => E.queueSurvey(g2, c.id))}>Survey</button></div>
        ))}
        <div className="muted small">Mines and wells need a surveyed deposit. Reserves are finite: once a field is dry you must find another or import.</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- research
const BRANCH_NAMES = { all: 'All', energy: '⚡ Energy', transport: '🚆 Transport', industry: '🏭 Industry', society: '🩺 Society', state: '🏛️ State & science' };
export function ResearchPanel({ g, act }) {
  const [branch, setBranch] = React.useState('all');
  const [hideDone, setHideDone] = React.useState(true);
  const ids = Object.keys(TECHS).filter((id) => (branch === 'all' || TECHS[id].branch === branch) && !(hideDone && g.techs[id])).sort((a, b) => TECHS[a].cost - TECHS[b].cost);
  const done = Object.keys(g.techs).length, total = Object.keys(TECHS).length;
  return (
    <div className="stack">
      <div className="card">
        <div className="row between"><h4>Research points</h4><b className="num">{g.rp.toFixed(0)} RP</b></div>
        <div className="muted small">+{g.stats.rpRate.toFixed(1)} per month. Raise science funding and build universities and tech parks. {done} of {total} technologies researched.</div>
        <div className="btns">{Object.keys(BRANCH_NAMES).map((k) => <button key={k} className={'btn sm ghost' + (branch === k ? ' on' : '')} onClick={() => setBranch(k)}>{BRANCH_NAMES[k]}</button>)}</div>
        <label className="row small" style={{ marginTop: 6 }}><input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} /> Hide researched</label>
      </div>
      {ids.map((id) => {
        const t = TECHS[id], st = E.techState(g, id);
        return (
          <div key={id} className={'card tech ' + st}>
            <div className="row between"><b>{t.name}</b><span className="muted small">{st === 'done' ? '✔ researched' : `${t.cost} RP`}</span></div>
            <div className="muted small">{t.desc}</div>
            {st === 'blocked' && <div className="small warn-t">Requires {E.techBlocked(g, id).map((r) => TECHS[r].name).join(', ')}</div>}
            {st !== 'done' && <Bar v={g.rp / t.cost} color="#a78bfa" />}
            {st === 'ready' && <button className="btn sm" onClick={() => act((g2) => E.research(g2, id) ? null : 'Not enough research points')}>Research</button>}
          </div>
        );
      })}
      {!ids.length && <div className="card muted small">Nothing to show here.</div>}
    </div>
  );
}

// ---------------------------------------------------------------- nation
function Spark({ data, color }) {
  if (data.length < 2) return <div className="spark" />;
  const w = 140, h = 36, min = Math.min(...data), max = Math.max(...data);
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - 3 - ((v - min) / (max - min || 1)) * (h - 6)}`).join(' ');
  return <svg viewBox={`0 0 ${w} ${h}`} className="spark"><polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" /></svg>;
}

export function NationPanel({ g, newGame }) {
  const s = g.stats, next = ERAS[g.eraIdx + 1], h = g.history;
  const req = next && [
    ['GDP per capita', s.gdpPc, next.req.gdpPc, (v) => '$' + Math.round(v)],
    ['Literacy', s.literacy, next.req.literacy, (v) => pct(v)],
    ['Life expectancy', s.lifeExp, next.req.lifeExp, (v) => v.toFixed(1)],
    ['Approval', g.approval, next.req.approval, (v) => Math.round(v) + '%'],
  ];
  return (
    <div className="stack">
      <HdiCard g={g} />
      <div className="card">
        <div className="row between"><h4>Era: {ERAS[g.eraIdx].name}</h4><span className="muted small">{next ? `Next: ${next.name}` : 'Top tier reached'}</span></div>
        {req && req.map(([n, v, t, f]) => (
          <div className="row" key={n}><span className="lab wide">{v >= t ? '✔' : '○'} {n}</span><Bar v={v / t} color={v >= t ? '#5cc8a1' : '#6aa6e8'} /><span className="num">{f(v)} / {f(t)}</span></div>
        ))}
        {next && <div className="muted small">Hold all four for 3 months to advance. Each era gives +1 project slot.{g.eraHold > 0 ? ` Holding: ${g.eraHold}/3` : ''}</div>}
      </div>

      <div className="grid2">
        <Stat label="Population" value={fmtN(s.pop)} />
        <Stat label="GDP (annual)" value={fmtM(s.gdpAnnual)} sub={`$${Math.round(s.gdpPc)} per person`} />
        <Stat label="Unemployment" value={pct(s.unemployment, 1)} tone={tone(s.unemployment, 0.1, 0.16, true)} />
        <Stat label="Homeless" value={fmtN(s.homeless)} tone={s.homeless > s.pop * 0.01 ? 'bad' : 'good'} />
        <Stat label="Literacy" value={pct(s.literacy)} />
        <Stat label="Life expectancy" value={s.lifeExp.toFixed(1)} />
        <Stat label="Grid load" value={pct(s.gridLoad)} tone={s.gridLoad > 1 ? 'bad' : s.gridLoad > 0.9 ? 'warn' : 'good'} sub={`${fmtP(s.energyDemand)} demand / ${fmtP(s.energySupply)} supply`} />
        <Stat label="Food supply" value={pct(s.foodSupply / s.foodDemand)} tone={s.foodSupply < s.foodDemand ? 'warn' : 'good'} />
        <Stat label="Defense vs threat" value={`${Math.round(g.defense)} / ${Math.round(g.threat)}`} tone={g.defense >= g.threat ? 'good' : 'bad'} />
        <Stat label="Corruption" value={pct(g.corruption)} tone={tone(g.corruption, 0.2, 0.32, true)} />
      </div>

      <div className="card">
        <h4>Age structure</h4>
        {s.bands.map((b, i) => (<div className="row" key={i}><span className="lab">{AGE_LABELS[i]}</span><Bar v={b / s.pop / 0.4} color="#6aa6e8" /><span className="num">{pct(b / s.pop)}</span></div>))}
      </div>

      <div className="card">
        <h4>Trends</h4>
        <div className="trends">
          <div><span className="muted small">Population</span><Spark data={h.map((x) => x.pop)} color="#6aa6e8" /></div>
          <div><span className="muted small">GDP per capita</span><Spark data={h.map((x) => x.gdpPc)} color="#5cc8a1" /></div>
          <div><span className="muted small">Treasury</span><Spark data={h.map((x) => x.treasury)} color="#e8b45a" /></div>
          <div><span className="muted small">Approval</span><Spark data={h.map((x) => x.approval)} color="#a78bfa" /></div>
        </div>
      </div>

      <div className="card">
        <h4>Chronicle</h4>
        <div className="log">{g.log.slice(0, 14).map((l, i) => (<div key={i} className={'logline ' + l.kind}><span className="muted">{l.date}</span> {l.text}</div>))}</div>
      </div>

      <button className="btn danger ghost" onClick={newGame}>Start a new nation…</button>
    </div>
  );
}
