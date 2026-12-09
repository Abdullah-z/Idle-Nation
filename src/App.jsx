import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as E from './sim/engine.js';
import { CONST, ARCH, ERAS } from './sim/data.js';
import WorldMap from './ui/WorldMap.jsx';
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

const GROUPS = [
  { id: 'Govern', icon: '🏛️', ids: ['advisors', 'regime', 'politics', 'parliament', 'budget', 'military'] },
  { id: 'Economy', icon: '💹', ids: ['economy', 'debt', 'trade', 'industry', 'energy', 'projects', 'research'] },
  { id: 'Nation', icon: '🏙️', ids: ['city', 'society', 'tourism', 'climate'] },
  { id: 'World', icon: '🌐', ids: ['world', 'space'] },
  { id: 'Records', icon: '📜', ids: ['legacy', 'history', 'nation'] },
];

const TAB_META = {
  advisors:   { label: 'Advisors',   icon: '🧭', kw: 'alerts ministers help fix' },
  regime:     { label: 'Regime',     icon: '👑', kw: 'crown king nobles heir legitimacy party five-year plan black market' },
  politics:   { label: 'Politics',   icon: '🗳️', kw: 'approval elections polls campaign rally reforms factions' },
  parliament: { label: 'Parliament', icon: '🏛️', kw: 'seats coalition bills cabinet votes motion' },
  budget:     { label: 'Budget',     icon: '💰', kw: 'tax spending treasury revenue expense deficit' },
  military:   { label: 'Military',   icon: '🪖', kw: 'army defense threat war recruit invasion garrison' },
  economy:    { label: 'Economy',    icon: '📈', kw: 'gdp inflation banks central bank stock market crown fx swf companies' },
  debt:       { label: 'Debt',       icon: '💳', kw: 'bonds credit rating imf borrow repay default' },
  trade:      { label: 'Trade',      icon: '🚢', kw: 'imports exports materials tariffs prices ports' },
  industry:   { label: 'Industry',   icon: '🏭', kw: 'supply chain steel chemicals textiles chips machinery plants' },
  energy:     { label: 'Energy',     icon: '⚡', kw: 'power grid coal oil gas nuclear solar wind hydro' },
  projects:   { label: 'Projects',   icon: '🏗️', kw: 'construction queue roads rail airports mega' },
  research:   { label: 'Research',   icon: '🔬', kw: 'tech science rp semiconductors unlock' },
  city:       { label: 'City',       icon: '🏙️', kw: 'cities districts housing jobs buildings found' },
  society:    { label: 'Society',    icon: '👥', kw: 'population health education literacy crime poverty gini hdi' },
  tourism:    { label: 'Tourism',    icon: '🏖️', kw: 'visitors hotels attractions airports beaches' },
  climate:    { label: 'Climate',    icon: '🌡️', kw: 'disasters warming pollution flood drought defences' },
  world:      { label: 'World',      icon: '🌍', kw: 'countries diplomacy fta allies embargo fdi' },
  space:      { label: 'Space',      icon: '🚀', kw: 'satellites spaceport moon mars launches' },
  legacy:     { label: 'Legacy',     icon: '🏆', kw: 'achievements score grade' },
  history:    { label: 'History',    icon: '📊', kw: 'charts graphs trends timeline chronicle' },
  nation:     { label: 'Nation',     icon: '📋', kw: 'overview era stats age structure' },
};

const TABS = Object.keys(TAB_META).map((id) => [id, TAB_META[id].label]);
// speed = weeks of game time per real second
const SPEEDS = [[0, '⏸', 'Pause (Space)'], [1, '1×', '1 week per second (1)'], [2, '2×', '2 weeks per second (2)'], [4, '4×', '1 month per second (3)'], [12, '12×', '3 months per second (4)'], [48, '48×', '1 year per second (5)']];
const SPEED_VALUES = SPEEDS.map((x) => x[0]);

function tabGroupOf(id) {
  return GROUPS.find((gr) => gr.ids.includes(id))?.id || 'Govern';
}

function isTabVisible(id, g) {
  if (id === 'regime' && g.gov !== 'kingdom' && g.gov !== 'socialist') return false;
  if (id === 'parliament' && g.gov && g.gov !== 'republic') return false;
  return true;
}

function tabLabel(id, g) {
  if (id === 'regime') return g.gov === 'kingdom' ? 'Crown' : 'Party';
  return TAB_META[id]?.label || id;
}

function tabIcon(id, g) {
  if (id === 'regime') return g.gov === 'kingdom' ? '👑' : '☭';
  return TAB_META[id]?.icon || '';
}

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
  const [tabHist, setTabHist] = useState([]);
  const groupTabRef = useRef({ Govern: 'advisors', Economy: 'economy', Nation: 'city', World: 'world', Records: 'legacy' });
  const [jumpOpen, setJumpOpen] = useState(false);
  const [selCity, setSelCity] = useState(null);
  const [selLink, setSelLink] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [pickingTarget, setPickingTarget] = useState(false);
  const [preTarget, setPreTarget] = useState(null);
  const [selCountry, setSelCountry] = useState(null);
  const [site, setSite] = useState(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [mapHidden, setMapHidden] = useState(false);

  const goTab = useCallback((nextId, opts = {}) => {
    if (!TAB_META[nextId]) return;
    setTab((cur) => {
      if (cur !== nextId) setTabHist((h) => [cur, ...h.filter((x) => x !== nextId)].slice(0, 10));
      return nextId;
    });
    groupTabRef.current[tabGroupOf(nextId)] = nextId;
    if (opts.openPanel !== false) setPanelOpen(true);
  }, []);

  const goBack = useCallback(() => {
    setTabHist((h) => {
      if (!h.length) return h;
      const [prev, ...rest] = h;
      setTab(prev);
      groupTabRef.current[tabGroupOf(prev)] = prev;
      return rest;
    });
  }, []);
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setJumpOpen((o) => !o); return; }
      if (e.key === 'Escape') { setJumpOpen(false); setPlacing(false); setPickingTarget(false); setSite(null); return; }
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === '/') { e.preventDefault(); setJumpOpen(true); return; }
      if (e.key === ' ') { e.preventDefault(); setSpeed((s) => (s ? 0 : 1)); return; }
      const spIdx = ['0', '1', '2', '3', '4', '5'].indexOf(e.key);
      if (spIdx !== -1) { e.preventDefault(); setSpeed(SPEED_VALUES[spIdx]); }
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
    setSelCity(null); setSelLink(null); setSelCountry(null); setPlacing(false); setReport(null); setSite(null); setConfirmNew(false); setTab('advisors'); setTabHist([]);
    groupTabRef.current = { Govern: 'advisors', Economy: 'economy', Nation: 'city', World: 'world', Records: 'legacy' };
    save(); bump();
  };
  const newGame = () => (g.status === 'running' ? setConfirmNew(true) : resetGame());

  const s = g.stats, R = g.R, city = g.cities.find((c) => c.id === selCity);
  const alerts = E.getAdvisorAlerts(g);
  const crit = alerts.filter((a) => a.level === 'critical').length;
  const activeGroup = GROUPS.find((gr) => gr.ids.includes(tab)) || GROUPS[0];

  const tabBadge = (id) => {
    if (id === 'advisors' && alerts.length > 0) return { count: alerts.length, crit: crit > 0 };
    if (id === 'projects' && g.projects.length > 0) return { count: g.projects.length };
    if (id === 'military' && (g.mil?.war || g.defense < g.threat)) return { dot: true, crit: !!g.mil?.war };
    if (id === 'parliament' && (g.parl?.motion || g.parl?.bill)) return { dot: true, crit: !!g.parl?.motion };
    if (id === 'regime' && (g.reg?.revolt || (g.gov === 'kingdom' && !g.reg?.heir && g.reg?.legitimacy < 50))) return { dot: true, crit: !!g.reg?.revolt };
    if (id === 'climate' && g.effects?.some((e) => e.disId)) return { dot: true, crit: true };
    if (id === 'debt' && (g.debt?.imf || (g.treasury < 0 && R.balance < 0))) return { dot: true, crit: g.treasury < 0 && R.balance < 0 };
    return null;
  };

  const groupBadge = (gr) => {
    let count = 0, dot = false, critAny = false;
    for (const id of gr.ids) {
      if (!isTabVisible(id, g)) continue;
      const b = tabBadge(id);
      if (!b) continue;
      if (b.count) count += b.count;
      if (b.dot) dot = true;
      if (b.crit) critAny = true;
    }
    if (!count && !dot) return null;
    return { count: count || null, dot: !count && dot, crit: critAny };
  };

  const selectGroup = (gr) => {
    if (gr.ids.includes(tab)) return;
    const remembered = groupTabRef.current[gr.id];
    const target = (remembered && isTabVisible(remembered, g)) ? remembered : gr.ids.find((id) => isTabVisible(id, g)) || gr.ids[0];
    goTab(target);
  };

  const onPlace = ({ x, y, cell = null }) => {
    const info = E.siteInfo(g, x, y, cell);
    if (!info.ok) { say(info.why); return; }
    setSite({ x: info.site.x, y: info.site.y, cell: info.cell ?? cell, info, name: E.nextCityName(g), arch: info.coastal ? 'port' : 'industrial' });
    setPlacing(false);
  };

  return (
    <div className="app">
      <header className="top">
        <div className="brand"><b>Idle Nation</b><span className="muted">Aurelia</span></div>
        <button className="kpi kpi-btn" onClick={() => goTab('nation')} title="Open Nation overview">
          <span className="kl">Date · {ERAS[g.eraIdx].name}</span>
          <b>{E.dateStr(g)} <span className="muted wk">wk {E.weekOf(g)}</span></b>
        </button>
        <button className="kpi kpi-btn" onClick={() => goTab('budget')} title="Open Budget">
          <span className="kl">Treasury</span>
          <b className={g.treasury < 0 ? 'neg' : ''}>{fmtM(g.treasury)}</b>
        </button>
        <button className="kpi kpi-btn" onClick={() => goTab('budget')} title="Open Budget">
          <span className="kl">Net / month</span>
          <b className={R.balance >= 0 ? 'pos' : 'neg'}>{R.balance >= 0 ? '+' : ''}{fmtM(R.balance)}</b>
        </button>
        <button className="kpi kpi-btn" onClick={() => goTab(g.gov === 'republic' ? 'politics' : 'regime')} title={g.gov === 'republic' ? 'Open Politics' : 'Open Regime'}>
          <span className="kl">Approval</span>
          <b className={g.approval < 35 ? 'neg' : g.approval > 55 ? 'pos' : ''}>{Math.round(g.approval)}%</b>
        </button>
        {g.elections !== false && (() => { const left = E.monthsToElection(g), vs = E.voteShare(g); const hot = left <= 12; return (<button className="kpi kpi-btn" onClick={() => goTab('politics')} title="Months to the next election and what polls give you. Click to open Politics."><span className="kl">Election</span><b className={hot && vs < 0.52 ? 'neg' : hot ? 'warn-t' : ''}>{Math.ceil(left)} mo · {Math.round(vs * 100)}%</b></button>); })()}
        <button className="kpi kpi-btn" onClick={() => goTab('society')} title="Open Society">
          <span className="kl">Population</span>
          <b>{fmtN(s.pop)}</b>
        </button>
        <button className="kpi kpi-btn hide-sm" onClick={() => goTab('economy')} title="Open Economy">
          <span className="kl">Growth · Crown</span>
          <b><span className={g.econ.gr < 0 ? 'neg' : ''}>{(g.econ.gr * 100).toFixed(1)}%</span> <span className="muted wk">· ${E.fxRate(g).toFixed(2)}</span></b>
        </button>
        <button className="kpi kpi-btn hide-sm" onClick={() => goTab('nation')} title="Open Nation overview">
          <span className="kl">GDP / person</span>
          <b>${Math.round(s.gdpPc)}</b>
        </button>
        <div className="speed">
          {SPEEDS.map(([v, l, t]) => (<button key={v} className={'sp' + (speed === v ? ' on' : '')} onClick={() => setSpeed(v)} title={t}>{l}</button>))}
          <span className="top-sep" />
          <button className="sp" onClick={() => setJumpOpen(true)} title="Quick jump to any screen (Ctrl+K or /)">🔍 Jump</button>
          <button className="sp" onClick={() => { setMapHidden((m) => !m); setPanelOpen(true); }} title={mapHidden ? 'Show the map again' : 'Minimise the map and give the tabs the full screen'}>{mapHidden ? '🗺 Map' : '▣ Full'}</button>
          {!mapHidden && <button className="sp" onClick={() => setPanelOpen((o) => !o)} title={panelOpen ? 'Hide the side panel for a bigger map' : 'Show the side panel'}>{panelOpen ? '⤢ Map' : '☰ Panel'}</button>}
          <button className="sp" onClick={() => { const v = !sound; setSound(v); try { localStorage.setItem('idle-nation-sound', v ? '1' : '0'); } catch { /* ignore */ } playSound('done', v); }} title="Sound effects">{sound ? '🔊' : '🔇'}</button>
          <button className="sp" onClick={() => setMenu(true)} title="Main menu and changelog">☰ Menu</button>
          <button className="sp" onClick={newGame} title="Reset and start a new nation">↻ New</button>
          <button className="sp" onClick={() => setHelp(true)} title="How to play">?</button>
        </div>
      </header>

      <main className="main">
        <section className="left" style={mapHidden ? { display: 'none' } : null}>
          <WorldMap g={g} sel={selCountry} selCity={selCity} selLink={selLink} placing={placing} pickingTarget={pickingTarget} preTarget={preTarget?.cell ?? null}
            onSel={(id) => { setSelCountry(id); setSelCity(null); setSelLink(null); goTab('world'); }}
            onCity={(id) => { setSelCity(id); setSelLink(null); setSelCountry(null); goTab('city'); }}
            onLink={(id) => { setSelLink(id); setSelCity(null); setSelCountry(null); goTab('projects'); }}
            onPlace={onPlace}
            onPickTarget={(cell) => {
              if (g.mil?.war) { act((g2) => E.setTargetHexAct(g2, cell)); }
              else {
                const o = g.atlas?.owner?.[cell];
                if (o > 0) setPreTarget({ foe: E.ATLAS_IDS[o], cell });
                else say('Pick a reachable foreign border or coastal hex.');
              }
              setPickingTarget(false);
              goTab('military');
            }}
            onBackground={() => { setSelCity(null); setSelLink(null); setSelCountry(null); }} />
        </section>
        <aside className={'right' + (panelOpen || mapHidden ? '' : ' hidden') + (mapHidden ? ' full' : '')}>
          {mapHidden ? (
            <nav className="nav-rail" aria-label="Sections">
              {GROUPS.map((gr) => (
                <div key={gr.id} className="rail-grp">
                  <div className="rail-head">{gr.icon} {gr.id}</div>
                  {gr.ids.filter((id) => isTabVisible(id, g)).map((id) => {
                    const b = tabBadge(id);
                    return (
                      <button key={id} className={'rail-item' + (tab === id ? ' on' : '')} onClick={() => goTab(id)}>
                        <span className="rail-ic">{tabIcon(id, g)}</span>
                        <span className="rail-lb">{tabLabel(id, g)}</span>
                        {b?.count && <span className={'badge' + (b.crit ? ' crit' : '')}>{b.count}</span>}
                        {b?.dot && <span className={'dot-badge' + (b.crit ? ' crit' : '')} />}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          ) : (
            <>
              <nav className="grp-bar" aria-label="Groups">
                {GROUPS.map((gr) => {
                  const b = groupBadge(gr);
                  return (
                    <button key={gr.id} className={'grp-btn' + (gr.id === activeGroup.id ? ' on' : '')} onClick={() => selectGroup(gr)}>
                      <span>{gr.icon}</span>
                      <span>{gr.id}</span>
                      {b?.count && <span className={'badge' + (b.crit ? ' crit' : '')}>{b.count}</span>}
                      {b?.dot && <span className={'dot-badge' + (b.crit ? ' crit' : '')} />}
                    </button>
                  );
                })}
              </nav>
              <nav className="subtabs" aria-label="Screens">
                {activeGroup.ids.filter((id) => isTabVisible(id, g)).map((id) => {
                  const b = tabBadge(id);
                  return (
                    <button key={id} className={'subtab' + (tab === id ? ' on' : '')} onClick={() => goTab(id)}>
                      <span>{tabIcon(id, g)}</span>
                      <span>{tabLabel(id, g)}</span>
                      {b?.count && <span className={'badge' + (b.crit ? ' crit' : '')}>{b.count}</span>}
                      {b?.dot && <span className={'dot-badge' + (b.crit ? ' crit' : '')} />}
                    </button>
                  );
                })}
              </nav>
            </>
          )}
          <div className="right-body">
            <div className="nav-crumb">
              <div className="crumb-left">
                {tabHist.length > 0 && <button className="btn sm ghost" onClick={goBack} title={`Back to ${tabLabel(tabHist[0], g)}`}>← Back</button>}
                <span className="muted small">{activeGroup.icon} {activeGroup.id}</span>
                <span className="muted small">›</span>
                <b>{tabIcon(tab, g)} {tabLabel(tab, g)}</b>
              </div>
              <button className="crumb-jump" onClick={() => setJumpOpen(true)} title="Quick jump (Ctrl+K or /)">Ctrl+K</button>
            </div>
            <div className="panel" ref={panelRef}>
              {tab === 'advisors' && <AdvisorsPanel g={g} act={act} go={goTab} />}
              {tab === 'city' && <CityPanel g={g} city={city} act={act} onPick={(id) => { setSelCity(id); setSelLink(null); }} />}
              {tab === 'politics' && <PoliticsPanel g={g} act={act} />}
              {tab === 'debt' && <DebtPanel g={g} act={act} />}
              {tab === 'industry' && <IndustryPanel g={g} act={act} go={goTab} />}
              {tab === 'regime' && <RegimePanel g={g} act={act} />}
              {tab === 'space' && <SpacePanel g={g} act={act} />}
              {tab === 'legacy' && <LegacyPanel g={g} />}
              {tab === 'parliament' && <ParliamentPanel g={g} act={act} />}
              {tab === 'world' && <WorldPanel g={g} act={act} sel={selCountry} onSel={setSelCountry} />}
              {tab === 'society' && <SocietyPanel g={g} act={act} />}
              {tab === 'history' && <HistoryPanel g={g} />}
              {tab === 'military' && <MilitaryPanel g={g} act={act} preTarget={preTarget} setPreTarget={setPreTarget} startPickTarget={() => { setPickingTarget(true); setPlacing(false); setMapHidden(false); }} />}
              {tab === 'climate' && <ClimatePanel g={g} act={act} go={goTab} />}
              {tab === 'trade' && <TradePanel g={g} act={act} />}
              {tab === 'tourism' && <TourismPanel g={g} act={act} />}
              {tab === 'economy' && <EconomyPanel g={g} act={act} />}
              {tab === 'budget' && <BudgetPanel g={g} act={act} />}
              {tab === 'projects' && <ProjectsPanel g={g} act={act} selLink={selLink} startPlacing={() => { setPlacing(true); setSelCity(null); }} />}
              {tab === 'energy' && <EnergyPanel g={g} act={act} />}
              {tab === 'research' && <ResearchPanel g={g} act={act} />}
              {tab === 'nation' && <NationPanel g={g} newGame={newGame} />}
            </div>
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
        <Modal title={g.gov === 'kingdom' ? 'Your reign has ended' : g.gov === 'socialist' ? 'Your rule has ended' : 'Your presidency has ended'}>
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
        <Modal onClose={() => { setHelp(false); try { localStorage.setItem('idle-nation-seen', '1'); } catch { /* ignore */ } }} title={g.gov === 'kingdom' ? 'You are the monarch of Aurelia' : g.gov === 'socialist' ? 'You are the premier of Aurelia' : 'You are the president of Aurelia'}>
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
      {jumpOpen && <QuickJumpModal g={g} currentTab={tab} onSelect={(id) => { goTab(id); setJumpOpen(false); }} onClose={() => setJumpOpen(false)} />}
    </div>
  );
}

function QuickJumpModal({ g, currentTab, onSelect, onClose }) {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const items = TABS
    .map(([id]) => ({ id, label: tabLabel(id, g), icon: tabIcon(id, g), group: tabGroupOf(id), kw: TAB_META[id]?.kw || '' }))
    .filter((item) => isTabVisible(item.id, g))
    .filter((item) => {
      const s = q.trim().toLowerCase();
      if (!s) return true;
      return item.label.toLowerCase().includes(s) || item.group.toLowerCase().includes(s) || item.kw.toLowerCase().includes(s);
    });
  const selIdx = Math.min(idx, Math.max(0, items.length - 1));
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(items.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter' && items[selIdx]) { e.preventDefault(); onSelect(items[selIdx].id); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal jump-modal" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h3>Quick Jump</h3>
          <span className="muted small">↑↓ navigate · Enter open · Esc close</span>
        </div>
        <input
          className="jump-input"
          autoFocus
          value={q}
          onChange={(e) => { setQ(e.target.value); setIdx(0); }}
          onKeyDown={onKeyDown}
          placeholder="Type a screen or topic (e.g. tax, bonds, war, mars, heir)…"
        />
        <div className="jump-list">
          {items.length === 0 && <div className="muted small" style={{ padding: '10px 4px' }}>No matching screens.</div>}
          {items.map((item, i) => (
            <button
              key={item.id}
              className={'jump-item' + (i === selIdx ? ' sel' : '') + (item.id === currentTab ? ' cur' : '')}
              onClick={() => onSelect(item.id)}
              onMouseEnter={() => setIdx(i)}
            >
              <span className="jump-ic">{item.icon}</span>
              <span className="jump-lb">{item.label}</span>
              <span className="muted small">{item.group}</span>
            </button>
          ))}
        </div>
      </div>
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
