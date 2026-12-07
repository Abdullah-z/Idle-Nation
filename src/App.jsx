import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as E from './sim/engine.js';
import { CONST, ARCH, ERAS } from './sim/data.js';
import MapView from './ui/MapView.jsx';
import { AdvisorsPanel, CityPanel, BudgetPanel, ProjectsPanel, EnergyPanel, ResearchPanel, NationPanel } from './ui/Panels.jsx';
import { PoliticsPanel } from './ui/Politics.jsx';
import { ParliamentPanel } from './ui/Parliament.jsx';
import { LegacyPanel } from './ui/Legacy.jsx';
import { SpacePanel } from './ui/Space.jsx';
import { DebtPanel } from './ui/Debt.jsx';
import { IndustryPanel } from './ui/Industry.jsx';
import { RegimePanel } from './ui/Regime.jsx';
import { MainMenu } from './ui/MainMenu.jsx';
import { WorldPanel } from './ui/World.jsx';
import { TourismPanel } from './ui/Tourism.jsx';
import { TradePanel } from './ui/Trade.jsx';
import { ClimatePanel } from './ui/Climate.jsx';
import { MilitaryPanel } from './ui/Military.jsx';
import { HistoryPanel } from './ui/History.jsx';
import { SocietyPanel } from './ui/Society.jsx';
import { playSound } from './ui/sound.js';
import { EconomyPanel } from './ui/Economy.jsx';
import { fmtN, fmtM } from './ui/util.js';

function boot() {
  let raw = null;
  try { raw = localStorage.getItem(E.SAVE_KEY); } catch { /* storage unavailable */ }
  const s = raw ? E.loadSave(raw) : null;
  if (!s) return { g: E.newGame(), speed: 1, report: null };
  let report = null;
  const secs = (Date.now() - s.lastSeen) / 1000;
  if (s.speed > 0 && s.g.status === 'running') {
    const months = Math.min(CONST.OFFLINE_CAP_MONTHS, Math.floor(secs / CONST.OFFLINE_SEC_PER_MONTH));
    if (months >= 1) { report = E.simulate(s.g, months); report.secs = secs; }
  }
  return { g: s.g, speed: SPEED_VALUES.includes(s.speed) ? s.speed : 4, report };
}

const TABS = [['advisors', 'Advisors'], ['city', 'City'], ['budget', 'Budget'], ['economy', 'Economy'], ['world', 'World'], ['trade', 'Trade'], ['climate', 'Climate'], ['military', 'Military'], ['society', 'Society'], ['tourism', 'Tourism'], ['politics', 'Politics'], ['parliament', 'Parliament'], ['projects', 'Projects'], ['energy', 'Energy'], ['research', 'Research'], ['nation', 'Nation'], ['history', 'History'], ['legacy', 'Legacy'], ['space', 'Space'], ['debt', 'Debt'], ['industry', 'Industry'], ['regime', 'Regime']];
const GROUPS = [['Govern', ['advisors', 'regime', 'politics', 'parliament', 'budget', 'military']], ['Economy', ['economy', 'debt', 'trade', 'industry', 'energy', 'projects', 'research']], ['Nation', ['city', 'society', 'tourism', 'climate']], ['World', ['world', 'space']], ['Records', ['legacy', 'history', 'nation']]];
// speed = weeks of game time per real second
const SPEEDS = [[0, '⏸', 'Pause (space)'], [1, '1×', '1 week per second'], [2, '2×', '2 weeks per second'], [4, '4×', '1 month per second'], [12, '12×', '3 months per second'], [48, '48×', '1 year per second']];
const SPEED_VALUES = SPEEDS.map((x) => x[0]);

export default function App() {
  const init = useRef(null);
  if (!init.current) init.current = boot();
  const gRef = useRef(init.current.g);
  const g = gRef.current;
  const [, setV] = useState(0);
  const bump = useCallback(() => setV((v) => v + 1), []);
  const [speed, setSpeed] = useState(init.current.speed);
  const speedRef = useRef(speed); speedRef.current = speed;
  const [tab, setTab] = useState('advisors');
  const [selCity, setSelCity] = useState(null);
  const [selLink, setSelLink] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [site, setSite] = useState(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [mapHidden, setMapHidden] = useState(false);
  const [report, setReport] = useState(init.current.report);
  const [menu, setMenu] = useState(true);
  const menuRef = useRef(true); menuRef.current = menu;
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem('idle-nation-seen'); } catch { return true; } });
  const [toast, setToast] = useState('');
  const [news, setNews] = useState(null);
  const [sound, setSound] = useState(() => { try { return localStorage.getItem('idle-nation-sound') === '1'; } catch { return false; } });
  const lastLog = useRef(init.current.g ? init.current.g.log[0]?.t + '|' + init.current.g.log[0]?.text : '');
  const hiddenAt = useRef(null);

  const save = useCallback(() => { try { localStorage.setItem(E.SAVE_KEY, E.serialize(gRef.current, speedRef.current)); } catch { /* ignore */ } }, []);
  const panelRef = useRef(null);
  useEffect(() => { panelRef.current?.scrollTo?.(0, 0); }, [selCity, selLink, tab]);
  useEffect(() => { if ((selCity || selLink) && window.innerWidth <= 900) panelRef.current?.parentElement?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); }, [selCity, selLink]);
  const toastTm = useRef(0);
  const say = (m) => { setToast(m); clearTimeout(toastTm.current); toastTm.current = setTimeout(() => setToast(''), 2800); };

  // game loop: speed is weeks per second; ticks are caught up from real elapsed time so it stays smooth
  useEffect(() => {
    if (!speed || menu) { save(); return undefined; }
    let acc = 0, last = performance.now(), lastSave = Date.now();
    const id = setInterval(() => {
      const now = performance.now();
      acc += (Math.min(now - last, 500) / 1000) * speed;
      last = now;
      const cur = gRef.current;
      let n = 0;
      while (acc >= 1 && n < 60) {
        if (cur.status !== 'running') { acc = 0; break; }
        E.tick(cur, CONST.week); acc -= 1; n++;
        if (cur.elections !== false && cur.pol?.warned1 && !cur.pol.paused1) { cur.pol.paused1 = 1; setSpeed(0); acc = 0; break; }
      }
      if (n) { if (Date.now() - lastSave > 5000) { save(); lastSave = Date.now(); } bump(); }
    }, 100);
    return () => clearInterval(id);
  }, [speed, menu, bump, save]);

  // tab hidden / closed: save, and catch up with capped offline progress on return
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) { hiddenAt.current = Date.now(); save(); return; }
      if (hiddenAt.current && !menuRef.current && speedRef.current > 0 && gRef.current.status === 'running') {
        const secs = (Date.now() - hiddenAt.current) / 1000;
        const months = Math.min(CONST.OFFLINE_CAP_MONTHS, Math.floor(secs / CONST.OFFLINE_SEC_PER_MONTH));
        if (secs > 20 && months >= 1) { const r = E.simulate(gRef.current, months); r.secs = secs; setReport(r); bump(); }
      }
      hiddenAt.current = null;
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { setPlacing(false); setSite(null); }
      if (e.key === ' ' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); setSpeed((s) => (s ? 0 : 1)); }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', save);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('beforeunload', save); window.removeEventListener('keydown', onKey); };
  }, [bump, save]);

  // news ticker and sounds for notable events
  useEffect(() => {
    const e = g.log[0]; if (!e) return;
    const key = e.t + '|' + e.text;
    if (key === lastLog.current) return;
    lastLog.current = key;
    if (e.kind === 'info') return;
    setNews(e); const tm = setTimeout(() => setNews((n) => (n === e ? null : n)), 5200);
    playSound(/⚔️|invades|declares war/.test(e.text) ? 'war' : /complete|finished|opens/i.test(e.text) && e.kind === 'good' ? 'done' : e.kind === 'warn' ? 'warn' : e.kind, sound);
    return () => clearTimeout(tm);
  });
  const act = (fn) => {
    const err = fn(gRef.current);
    if (err) say(err);
    E.compute(gRef.current);
    bump();
  };
  // browsers inside artifacts always answer confirm() with "no", so confirmation is an in-page modal
  const [confirmNew, setConfirmNew] = useState(false);
  const [diff, setDiff] = useState(1);
  const [stage, setStage] = useState(0);
  const [gov, setGovS] = useState(() => { try { return localStorage.getItem('idle-nation-gov') || 'republic'; } catch { return 'republic'; } });
  const setGov = (v) => { setGovS(v); try { localStorage.setItem('idle-nation-gov', v); } catch { /* ignore */ } };
  const [elect, setElect] = useState(() => { try { return localStorage.getItem('idle-nation-elections') !== '0'; } catch { return true; } });
  const setElections = (v) => { setElect(v); try { localStorage.setItem('idle-nation-elections', v ? '1' : '0'); } catch { /* ignore */ } };
  const resetGame = () => {
    gRef.current = E.newGame(undefined, diff, stage, elect, gov);
    setSelCity(null); setSelLink(null); setPlacing(false); setReport(null); setSite(null); setConfirmNew(false); setTab('advisors');
    save(); bump();
  };
  const newGame = () => (g.status === 'running' ? setConfirmNew(true) : resetGame());

  const s = g.stats, R = g.R, city = g.cities.find((c) => c.id === selCity);
  const alerts = E.getAdvisorAlerts(g);
  const crit = alerts.filter((a) => a.level === 'critical').length;

  const onPlace = ({ x, y }) => {
    const info = E.siteInfo(g, x, y);
    if (!info.ok) { say(info.why); return; }
    setSite({ x, y, info, name: E.nextCityName(g), arch: info.coastal ? 'port' : 'industrial' });
    setPlacing(false);
  };

  return (
    <div className="app">
      <header className="top">
        <div className="brand"><b>Idle Nation</b><span className="muted">Aurelia</span></div>
        <div className="kpi"><span className="kl">Date</span><b>{E.dateStr(g)} <span className="muted wk">wk {E.weekOf(g)}</span></b></div>
        <div className="kpi"><span className="kl">Era</span><b>{ERAS[g.eraIdx].name}</b></div>
        <div className="kpi"><span className="kl">Treasury</span><b className={g.treasury < 0 ? 'neg' : ''}>{fmtM(g.treasury)}</b></div>
        <div className="kpi"><span className="kl">Net / month</span><b className={R.balance >= 0 ? 'pos' : 'neg'}>{R.balance >= 0 ? '+' : ''}{fmtM(R.balance)}</b></div>
        <div className="kpi"><span className="kl">Approval</span><b className={g.approval < 35 ? 'neg' : g.approval > 55 ? 'pos' : ''}>{Math.round(g.approval)}%</b></div>
        {g.elections !== false && (() => { const left = E.monthsToElection(g), vs = E.voteShare(g); const hot = left <= 12; return (<div className="kpi" title="Months to the next election and what polls give you. You need over 50% of the vote, which is not the same as approval."><span className="kl">Election</span><b className={hot && vs < 0.52 ? 'neg' : hot ? 'warn-t' : ''}>{Math.ceil(left)} mo · polls {Math.round(vs * 100)}%</b></div>); })()}
        <div className="kpi"><span className="kl">Population</span><b>{fmtN(s.pop)}</b></div>
        <div className="kpi hide-sm"><span className="kl">HDI</span><b>{(s.hdi || 0).toFixed(3)}</b></div>
        <div className="kpi hide-sm"><span className="kl">Growth</span><b className={g.econ.gr < 0 ? 'neg' : ''}>{(g.econ.gr * 100).toFixed(1)}%</b></div>
        <div className="kpi hide-sm"><span className="kl">Crown</span><b className={E.fxRate(g) < 0.8 ? 'neg' : ''}>${E.fxRate(g).toFixed(2)}</b></div>
        <div className="kpi hide-sm"><span className="kl">GDP / person</span><b>${Math.round(s.gdpPc)}</b></div>
        <div className="speed">
          {SPEEDS.map(([v, l, t]) => (<button key={v} className={'sp' + (speed === v ? ' on' : '')} onClick={() => setSpeed(v)} title={t}>{l}</button>))}
          <button className="sp" onClick={() => { setMapHidden((m) => !m); setPanelOpen(true); }} title={mapHidden ? 'Show the map again' : 'Minimise the map and give the tabs the full screen'}>{mapHidden ? '🗺 Map' : '▣ Full'}</button>
          <button className="sp" onClick={() => setPanelOpen((o) => !o)} title={panelOpen ? 'Hide the side panel for a bigger map' : 'Show the side panel'}>{panelOpen ? '⤢ Map' : '☰ Panel'}</button>
          <button className="sp" onClick={() => { const v = !sound; setSound(v); try { localStorage.setItem('idle-nation-sound', v ? '1' : '0'); } catch { /* ignore */ } playSound('done', v); }} title="Sound effects">{sound ? '🔊' : '🔇'}</button>
          <button className="sp" onClick={() => setMenu(true)} title="Main menu and changelog">☰ Menu</button>
          <button className="sp" onClick={newGame} title="Reset and start a new nation">↻ New</button>
          <button className="sp" onClick={() => setHelp(true)} title="How to play">?</button>
        </div>
      </header>

      <main className="main">
        <section className="left" style={mapHidden ? { display: 'none' } : null}>
          <MapView g={g} selCity={selCity} selLink={selLink} placing={placing}
            onCity={(id) => { setSelCity(id); setSelLink(null); setTab('city'); setPanelOpen(true); }}
            onLink={(id) => { setSelLink(id); setSelCity(null); setTab('projects'); setPanelOpen(true); }}
            onPlace={onPlace} onBackground={() => { setSelCity(null); setSelLink(null); }} />
        </section>
        <aside className={'right' + (panelOpen || mapHidden ? '' : ' hidden') + (mapHidden ? ' full' : '')}>
          <nav className="tabs groups">
            {GROUPS.map(([gl, ids]) => (
              <button key={gl} className={'tab' + (ids.includes(tab) ? ' on' : '')} onClick={() => setTab(ids.includes(tab) ? tab : ids[0])}>
                {gl}{gl === 'Govern' && alerts.length > 0 && <span className={'badge' + (crit ? ' crit' : '')}>{alerts.length}</span>}
              </button>
            ))}
          </nav>
          <nav className="tabs">
            {TABS.filter(([id]) => (GROUPS.find(([, ids]) => ids.includes(tab)) || GROUPS[0])[1].includes(id) && !(id === 'regime' && g.gov !== 'kingdom' && g.gov !== 'socialist') && !(id === 'parliament' && g.gov && g.gov !== 'republic')).map(([id, l]) => (
              <button key={id} className={'tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>
                {id === 'regime' ? (g.gov === 'kingdom' ? '👑 Crown' : '☭ Party') : l}{id === 'advisors' && alerts.length > 0 && <span className={'badge' + (crit ? ' crit' : '')}>{alerts.length}</span>}
                {id === 'projects' && g.projects.length > 0 && <span className="badge">{g.projects.length}</span>}
              </button>
            ))}
          </nav>
          <div className="panel" ref={panelRef}>
            {tab === 'advisors' && <AdvisorsPanel g={g} act={act} />}
            {tab === 'city' && <CityPanel g={g} city={city} act={act} onPick={(id) => { setSelCity(id); setSelLink(null); }} />}
            {tab === 'politics' && <PoliticsPanel g={g} act={act} />}
            {tab === 'debt' && <DebtPanel g={g} act={act} />}
            {tab === 'industry' && <IndustryPanel g={g} act={act} />}
            {tab === 'regime' && <RegimePanel g={g} act={act} />}
            {tab === 'space' && <SpacePanel g={g} act={act} />}
            {tab === 'legacy' && <LegacyPanel g={g} />}
            {tab === 'parliament' && <ParliamentPanel g={g} act={act} />}
            {tab === 'world' && <WorldPanel g={g} act={act} />}
            {tab === 'society' && <SocietyPanel g={g} act={act} />}
            {tab === 'history' && <HistoryPanel g={g} />}
            {tab === 'military' && <MilitaryPanel g={g} act={act} />}
            {tab === 'climate' && <ClimatePanel g={g} act={act} />}
            {tab === 'trade' && <TradePanel g={g} act={act} />}
            {tab === 'tourism' && <TourismPanel g={g} act={act} />}
            {tab === 'economy' && <EconomyPanel g={g} act={act} />}
            {tab === 'budget' && <BudgetPanel g={g} act={act} />}
            {tab === 'projects' && <ProjectsPanel g={g} act={act} selLink={selLink} startPlacing={() => { setPlacing(true); setSelCity(null); }} />}
            {tab === 'energy' && <EnergyPanel g={g} act={act} />}
            {tab === 'research' && <ResearchPanel g={g} act={act} />}
            {tab === 'nation' && <NationPanel g={g} newGame={newGame} />}
          </div>
        </aside>
      </main>

      {toast && <div className="toast"><span>{toast}</span><button className="xbtn" onClick={() => setToast('')} aria-label="Close">✕</button></div>}
      {news && !toast && <div className={'news ' + news.kind}><div><span className="muted small">{news.date}</span> {news.text}</div><button className="xbtn" onClick={() => setNews(null)} aria-label="Close">✕</button></div>}

      {confirmNew && (
        <Modal onClose={() => setConfirmNew(false)} title="Start a new nation?">
          <p className="muted small">Your current nation, {E.dateStr(g)} with {fmtN(s.pop)} people, will be lost.</p>
          <div className="sub">Legacy</div>
          <div className="row between"><b>Grade {E.legacy(g).grade}</b><b className="num">{E.legacy(g).total} points · {Object.keys(g.ach.done).length} achievements</b></div>
          <div className="sub">Starting point</div>
          <div className="btns" style={{ marginTop: 0 }}>{E.STAGES.map((d, i) => <button key={d.name} className={'btn sm ghost' + (stage === i ? ' on' : '')} onClick={() => setStage(i)}>{d.name}</button>)}</div>
          <div className="muted small">{E.STAGES[stage].blurb}</div>
          <div className="sub">Difficulty</div>
          <div className="btns" style={{ marginTop: 0 }}>{E.DIFFS.map((d, i) => <button key={d.name} className={'btn sm ghost' + (diff === i ? ' on' : '')} onClick={() => setDiff(i)}>{d.name}</button>)}</div>
          <div className="sub">Government</div>
          <div className="btns" style={{ marginTop: 0 }}>{Object.keys(E.GOVS).map((k) => <button key={k} className={'btn sm ghost' + (gov === k ? ' on' : '')} onClick={() => setGov(k)}>{E.GOVS[k].icon} {E.GOVS[k].name}</button>)}</div>
          <div className="muted small">{E.GOVS[gov].blurb}</div>
          <label className="row small" hidden={gov !== 'republic'} style={{ marginTop: 8, display: gov === 'republic' ? undefined : 'none' }}><input type="checkbox" checked={elect} onChange={(e) => setElections(e.target.checked)} /> Elections on. Off: you rule until something else ends your term, and approval is only a statistic.</label>
          <div className="btns"><button className="btn danger" onClick={resetGame}>Abandon and start over</button><button className="btn" onClick={() => setConfirmNew(false)}>Keep playing</button></div>
        </Modal>
      )}

      {site && (
        <Modal onClose={() => setSite(null)} title="Found a new city">
          <p className="muted small">Site: {E.terrainText(site.info)}, {Math.round(site.info.d)} map units from {site.info.nearest.name} (a road link will be built to it). Rivers allow dams, mountains may hold geothermal heat, coasts are windy, forests clean the air.</p>
          <label className="field">Name<input value={site.name} onChange={(e) => setSite({ ...site, name: e.target.value })} /></label>
          <label className="field">Focus
            <select value={site.arch} onChange={(e) => setSite({ ...site, arch: e.target.value })}>
              {Object.keys(ARCH).filter((a) => a !== 'capital').map((a) => (<option key={a} value={a} disabled={a === 'port' && !site.info.coastal}>{ARCH[a].icon} {ARCH[a].name}{a === 'port' && !site.info.coastal ? ' (needs coast)' : ''}</option>))}
            </select>
          </label>
          <p className="muted small">{ARCH[site.arch].blurb} Starts as an outpost of 25,000 people and attracts migrants while it has jobs.</p>
          <p><b>{fmtM(E.cityFoundCost(site.info))}</b> over 24 months.</p>
          <div className="btns"><button className="btn" onClick={() => { act((g2) => E.queueNewCity(g2, site, site.name.trim() || 'New City', site.arch)); setSite(null); setTab('projects'); }}>Start project</button><button className="btn ghost" onClick={() => setSite(null)}>Cancel</button></div>
        </Modal>
      )}

      {menu && <MainMenu g={g} canContinue={g.status === 'running' || g.tick > 0} onContinue={() => setMenu(false)} onStart={() => { resetGame(); setMenu(false); }} stage={stage} setStage={setStage} diff={diff} setDiff={setDiff} gov={gov} setGov={setGov} elect={elect} setElections={setElections} />}
      {!menu && report && (
        <Modal onClose={() => setReport(null)} title={`While you were away (${report.months} months)`}>
          <div className="ledger">
            <span>Treasury</span><b>{fmtM(report.before.treasury)} → {fmtM(report.after.treasury)}</b>
            <span>Population</span><b>{fmtN(report.before.pop)} → {fmtN(report.after.pop)}</b>
            <span>Approval</span><b>{Math.round(report.before.approval)}% → {Math.round(report.after.approval)}%</b>
            <span>GDP per person</span><b>${Math.round(report.before.gdpPc)} → ${Math.round(report.after.gdpPc)}</b>
            <span>Projects finished</span><b>{report.after.completed - report.before.completed}</b>
          </div>
          <div className="log">{report.log.slice(-12).map((l, i) => (<div key={i} className={'logline ' + l.kind}><span className="muted">{l.date}</span> {l.text}</div>))}</div>
          <div className="muted small">Offline progress is capped at {CONST.OFFLINE_CAP_MONTHS} months. Your auto-pause rules kept watch.</div>
          <button className="btn" onClick={() => setReport(null)}>Back to work</button>
        </Modal>
      )}

      {g.status === 'lost' && (
        <Modal title="Your presidency has ended">
          <p>{g.lostReason}</p>
          <p className="muted small">You lasted until {E.dateStr(g)}, {Math.floor(g.tick / 12)} years in office.</p>
          <div className="grid2">
            <div className="stat"><div className="sl">Population</div><div className="sv">{fmtN(s.pop)}</div></div>
            <div className="stat"><div className="sl">GDP per person</div><div className="sv">${Math.round(s.gdpPc)}</div></div>
            <div className="stat"><div className="sl">HDI</div><div className="sv">{(s.hdi || 0).toFixed(3)}</div></div>
            <div className="stat"><div className="sl">Era reached</div><div className="sv">{ERAS[g.eraIdx].name}</div></div>
            <div className="stat"><div className="sl">Cities</div><div className="sv">{g.cities.length}</div></div>
            <div className="stat"><div className="sl">Disasters / wars</div><div className="sv">{g.climate.recent.length >= 8 ? '8+' : g.climate.recent.length} / {g.mil.wars.length}</div></div>
          </div>
          <div className="sub">Starting point</div>
          <div className="btns" style={{ marginTop: 0 }}>{E.STAGES.map((d, i) => <button key={d.name} className={'btn sm ghost' + (stage === i ? ' on' : '')} onClick={() => setStage(i)}>{d.name}</button>)}</div>
          <div className="sub">Government</div>
          <div className="btns" style={{ marginTop: 0 }}>{Object.keys(E.GOVS).map((k) => <button key={k} className={'btn sm ghost' + (gov === k ? ' on' : '')} onClick={() => setGov(k)}>{E.GOVS[k].icon} {E.GOVS[k].name}</button>)}</div>
          <div className="muted small">{E.GOVS[gov].blurb}</div>
          <label className="row small" hidden={gov !== 'republic'} style={{ marginTop: 8, display: gov === 'republic' ? undefined : 'none' }}><input type="checkbox" checked={elect} onChange={(e) => setElections(e.target.checked)} /> Elections on. Off: you rule until something else ends your term, and approval is only a statistic.</label>
          <div className="btns"><button className="btn" onClick={() => { gRef.current = E.newGame(undefined, diff, stage, elect, gov); setSelCity(null); setSelLink(null); setReport(null); save(); bump(); }}>Start a new nation</button></div>
        </Modal>
      )}

      {help && (
        <Modal onClose={() => { setHelp(false); try { localStorage.setItem('idle-nation-seen', '1'); } catch { /* ignore */ } }} title="You are the president of Aurelia">
          <ul className="howto">
            <li><b>Time runs by itself.</b> 1× is one week per second, 4× is a month per second. Space pauses. Close the tab and the country keeps going for a while; you get a report when you return.</li>
            <li><b>Read your advisors.</b> They are biased but spot problems early, and most alerts have a one-click fix.</li>
            <li><b>The map.</b> Scroll or pinch to zoom, drag to pan, double-click a city to see its buildings. Layer buttons show power, food, happiness, jobs, pollution and housing. Route badges (H, R, AU) match the Projects directory.</li>
            <li><b>Build.</b> Cities need power, food, housing and jobs. Each city has a few development slots; pick buildings in the City tab, grouped by category. Mega-projects cost a lot to run but change the nation. Ports and airports can be upgraded when they fill up.</li>
            <li><b>Money.</b> Budget shows income and spending and where the money flows. Economy covers the central bank, banks, stock market, companies (court them, then expand them abroad) and the sovereign wealth fund.</li>
            <li><b>Trade.</b> Sell goods, food, ore and fuels; buy what you lack. World prices swing. The Trade tab shows who buys what, and the World tab lets you sign deals, set tariffs and invest abroad.</li>
            <li><b>Tourism.</b> Beaches, mountains, lakes and attractions draw visitors, but beds and airports cap them. Found a Beach or Alpine Resort city to build a tourist industry.</li>
            <li><b>Politics.</b> Five factions, reforms, elections every four years. Spend political capital wisely.</li>
            <li><b>Danger.</b> Disasters hit more often as the climate warms; buy defences and keep a reserve fund (Climate tab). A strong army deters your rival; weak defences invite invasion (Military tab).</li>
            <li><b>Goal:</b> there is no scenario. Free play: raise GDP per person, HDI and approval and climb the eras. You lose if approval stays under 12% for six months, you default on debt, or you lose an election.</li>
          </ul>
          <button className="btn" onClick={() => { setHelp(false); try { localStorage.setItem('idle-nation-seen', '1'); } catch { /* ignore */ } }}>Let me govern</button>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}
