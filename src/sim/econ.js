// Money, markets and people: currency, inflation, central bank, banking, stock market, private companies,
// sovereign wealth fund, immigration and the GDP breakdown. Pure functions on the game object `g`.
// The engine passes helpers in (rnd, logEv) so this file never imports the engine.
import { BUILDINGS, CONST } from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const gauss = (rnd) => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());

export const CURRENCY = { name: 'Aurelian crown', code: 'AUC', sym: '₳' };

// ---- private companies the president can court
export const COMPANIES = {
  nimbus: { name: 'Nimbus Cloud', icon: '☁️', sector: 'Cloud & software', arch: ['tech', 'capital'], eduMin: 0.5, popMin: 500000, cost: 260, jobs: 22000, profit: 34, perk: { rp: 2.5 }, perkText: '+2.5 research/mo', desc: 'Data centres and software. Wants skilled workers and reliable power.' },
  orchard: { name: 'Orchard Devices', icon: '📱', sector: 'Consumer electronics', arch: ['tech', 'industrial', 'capital'], eduMin: 0.5, popMin: 800000, airport: true, cost: 340, jobs: 45000, profit: 55, perk: { exp: 0.03 }, perkText: 'goods exports +3%', era: 1, desc: 'Phones and gadgets sold worldwide. Needs an airport for its executives.' },
  titan: { name: 'Titan Motors', icon: '🚗', sector: 'Automotive', arch: ['industrial'], eduMin: 0.38, popMin: 800000, cost: 240, jobs: 60000, profit: 30, perk: { exp: 0.04 }, perkText: 'goods exports +4%', desc: 'Car factories mean huge employment, plus heavy power demand.' },
  helios: { name: 'Helios Energy', icon: '🔆', sector: 'Energy major', arch: ['energy', 'industrial'], eduMin: 0.35, popMin: 500000, cost: 300, jobs: 15000, profit: 40, perk: { svc: 8 }, perkText: '+$8M/mo licensing', desc: 'Runs power and fuel. Brings engineers and licensing income.' },
  meridian: { name: 'Meridian Bank', icon: '🏦', sector: 'Banking group', arch: ['capital', 'port', 'tech'], eduMin: 0.5, popMin: 1000000, cost: 200, jobs: 12000, profit: 28, perk: { bank: 8 }, perkText: 'bank health +8', desc: 'A national bank that steadies the financial system.' },
  verdant: { name: 'Verdant Foods', icon: '🥦', sector: 'Agri-business', arch: ['agri'], eduMin: 0.3, popMin: 600000, cost: 150, jobs: 30000, profit: 14, perk: { food: 400000 }, perkText: '+400k food/mo', desc: 'Processing and logistics for the farm belt.' },
  skyline: { name: 'Skyline Airways', icon: '✈️', sector: 'Airline', arch: null, eduMin: 0.4, popMin: 700000, airport: true, cost: 260, jobs: 18000, profit: 22, perk: { svc: 7 }, perkText: '+$7M/mo from flights', desc: 'A national airline. Needs an international airport.' },
  orion: { name: 'Orion Pharma', icon: '💊', sector: 'Pharmaceuticals', arch: ['tech', 'capital', 'industrial'], eduMin: 0.58, popMin: 900000, cost: 420, jobs: 14000, profit: 48, perk: { healthT: 0.02, rp: 1.5 }, perkText: 'health +0.02, +1.5 research', era: 1, desc: 'Drug discovery. Raises national health and research.' },
  stratos: { name: 'Stratos Aerospace', icon: '🚀', sector: 'Aerospace', arch: ['tech', 'industrial', 'capital'], eduMin: 0.6, popMin: 1200000, airport: true, cost: 600, jobs: 25000, profit: 60, perk: { rp: 4, svc: 10 }, perkText: '+4 research, +$10M/mo', era: 2, desc: 'Satellites and aircraft. The flagship of an advanced economy.' },
};

// ---- long-run growth: catch-up for poor countries, slow convergence for rich ones, scaled by how well the
// nation is run ("absorption": schooling, clean institutions, trade, reliable power, research, stability).
export const FRONTIER_PC = 40000;
export function growthDrivers(g) {
  const s = g.stats || {}, R = g.R || {}, e = g.econ;
  const pc = s.gdpPc || 3500, cs = g.cities;
  const trade = (((R.exports || 0) + (R.fuelExports || 0)) / Math.max(1, R.gdp || 1)) * 0.7 + 0.3 * clamp(((g.world?.fdi || 0) / Math.max(1, (R.gdp || 1) * 12)) / 0.2, 0, 1) * 0.2;
  const power = cs.length ? cs.reduce((a, c) => a + (c.d?.energyFactor ?? 1), 0) / cs.length : 1;
  const techN = Object.keys(g.techs || {}).length;
  const parts = [
    { k: 'base', name: 'Basic capacity', v: 0.15, max: 0.15 },
    { k: 'edu', name: 'Education', v: 0.45 * clamp(((s.avgEdu || 0.45) - 0.3) / 0.5, 0, 1), max: 0.45 },
    { k: 'inst', name: 'Clean government', v: 0.3 * clamp((0.4 - g.corruption) / 0.35, 0, 1), max: 0.3 },
    { k: 'open', name: 'Trade & openness', v: 0.25 * clamp(trade / 0.2, 0, 1), max: 0.25 },
    { k: 'infra', name: 'Reliable power', v: 0.1 * clamp(power, 0, 1), max: 0.1 },
    { k: 'tech', name: 'Research & technology', v: 0.15 * clamp(techN / 18, 0, 1), max: 0.15 },
    { k: 'stab', name: 'Stability & prices', v: clamp(0.15 * (g.approval / 100) - 0.6 * Math.max(0, e.infl - 0.06), -0.1, 0.15), max: 0.15 },
  ];
  const Q = parts.reduce((a, p) => a + p.v, 0);
  const catchup = 0.04 * Math.max(0, 1 - pc / FRONTIER_PC) * Math.pow(Math.max(0, Q), 1.5);
  const frontier = 0.005;
  return { parts, Q, catchup, frontier, annual: frontier + catchup, pc };
}

export const POLICY_LABELS = ['Closed borders', 'Selective visas', 'Open doors'];

export function initEcon(g, gdpAnnual = 0) {
  g.econ = {
    cycle: 0, lf: 0, S0: 0, rate: 0.05, infl: 0.03, printed: 0, reg: 1, corpTax: 0.2, immig: 1,
    gr: 0.02, gdpRef: { t: g.tick, v: gdpAnnual }, gdp0: gdpAnnual,
    bank: { npl: 0.025, crisis: 0, bailouts: 0 },
    stock: { lnI: Math.log(1000), idx: 1000, peak: 1000 },
    swf: { units: 0, invested: 0 },
    co: {}, mig: { inn: 0, out: 0 }, hist: { fx: [], idx: [], infl: [] },
    m: { exp: 1, imp: 1, out: 1 },
  };
}
export function repairEcon(g, gdpAnnual) {
  const n = (v, d) => (Number.isFinite(v) ? v : d);
  if (!g.econ) { initEcon(g, gdpAnnual); return; }
  const e = g.econ, b = {
    cycle: 0, lf: 0, S0: 0, rate: 0.05, infl: 0.03, printed: 0, reg: 1, corpTax: 0.2, immig: 1, gr: 0.02, gdp0: gdpAnnual,
  };
  for (const k in b) e[k] = n(e[k], b[k]);
  e.gdpRef = e.gdpRef && Number.isFinite(e.gdpRef.v) ? e.gdpRef : { t: g.tick, v: gdpAnnual };
  e.bank = { npl: 0.025, crisis: 0, bailouts: 0, ...(e.bank || {}) };
  e.bank.npl = n(e.bank.npl, 0.025); e.bank.crisis = n(e.bank.crisis, 0);
  e.stock = { lnI: Math.log(1000), idx: 1000, peak: 1000, ...(e.stock || {}) };
  e.stock.lnI = n(e.stock.lnI, Math.log(1000)); e.stock.idx = n(e.stock.idx, 1000); e.stock.peak = n(e.stock.peak, 1000);
  e.swf = { units: 0, invested: 0, ...(e.swf || {}) };
  e.co = e.co || {}; e.mig = e.mig || { inn: 0, out: 0 };
  e.hist = e.hist || { fx: [], idx: [], infl: [] };
  e.m = { exp: 1, imp: 1, out: 1, ...(e.m || {}) };
}

// ---- building effects (mega projects and upgrades carry `eff`)
export function megaEff(g, key, cityId) {
  let v = 0;
  for (const c of g.cities) {
    if (cityId && c.id !== cityId) continue;
    for (const k in c.buildings) { const e = BUILDINGS[k]?.eff?.[key]; if (e) v += e * c.buildings[k]; }
  }
  return v;
}
export const megaBuilt = (g, defId) => g.cities.reduce((a, c) => a + (c.buildings[defId] || 0), 0);

export function companyCity(g, id) { return g.econ.co[id]?.state === 'domestic' ? g.econ.co[id].cityId : null; }
export function companyJobs(g, cityId) {
  let j = 0;
  for (const id in g.econ.co) { const c = g.econ.co[id]; if (c.state === 'domestic' && c.cityId === cityId) j += COMPANIES[id].jobs; }
  return j;
}
export function companyPerk(g, key, cityId) {
  let v = 0;
  if (!g.econ) return 0;
  for (const id in g.econ.co) {
    const c = g.econ.co[id];
    if (c.state === 'domestic' && (!cityId || c.cityId === cityId)) v += COMPANIES[id].perk?.[key] || 0;
  }
  return v;
}
export function companyProfit(g, id) {
  const c = g.econ.co[id];
  if (!c || c.state !== 'domestic') return 0;
  const L = c.global || 0;
  return COMPANIES[id].profit * g.prodIndex * clamp(g.econ.stock.idx / 1000, 0.5, 2) ** 0.3 * (1 + 0.4 * L * (1 + 4 * (g.world?.cycle || 0)));
}
export const companyValue = (g, id) => companyProfit(g, id) * 12 * 14 * clamp(g.econ.stock.idx / 1000, 0.3, 3);
export const globalCost = (g, id) => Math.round(courtCost(g, id) * (1 + (g.econ.co[id]?.global || 0)) * 1.3);
export function goGlobal(g, id) {
  const c = g.econ.co[id];
  if (!c || c.state !== 'domestic') return 'Not based here';
  if ((c.global || 0) >= 3) return 'Already a global giant';
  const cost = globalCost(g, id);
  if (g.treasury < cost) return `Needs $${cost}M`;
  g.treasury -= cost; c.global = (c.global || 0) + 1;
  return null;
}
export const GLOBAL_LABEL = ['Domestic', 'Regional exporter', 'Multinational', 'Global giant'];
export const courtCost = (g, id) => Math.round(COMPANIES[id].cost * CONST.costScale * clamp(1 + (g.econ.corpTax - 0.2) * 2, 0.7, 1.6));
export function companyBlock(g, id, city) {
  const co = COMPANIES[id], st = g.econ.co[id]?.state;
  if (st === 'domestic') return 'Already here';
  if (g.projects.some((p) => p.kind === 'company' && p.coId === id)) return 'Talks under way';
  if (co.era && g.eraIdx < co.era) return 'Not interested yet (higher era needed)';
  if (!city) return 'Pick a city';
  if (co.arch && !co.arch.includes(city.arch)) return 'Wrong kind of city';
  if (city.d.pop < co.popMin) return `Needs ${Math.round(co.popMin / 1000)}k people`;
  if (city.edu < co.eduMin) return `Needs education ${Math.round(co.eduMin * 100)}%`;
  if (co.airport && !city.d.airport) return 'Needs an airport';
  if (city.d.energyFactor < 0.9) return 'Unreliable power';
  if (g.econ.corpTax > 0.4) return 'Corporate tax too high';
  return null;
}

// ---- modifiers the economy applies to the rest of the sim
export function econMods(g) {
  const e = g.econ, lf = e.lf, wm = g.world?.m || { exp: 1, imp: 1, out: 1 };
  const ratePart = clamp(-0.01 * (e.rate * 100 - 5), -0.06, 0.04);
  const out = 1 + ratePart - 0.03 * (e.reg - 1) - (e.bank.crisis > 0 ? 0.08 : 0) - 0.5 * Math.max(0, -e.infl) - 0.4 * Math.max(0, e.infl - 0.12);
  return {
    // trade is priced in dollars: a weak crown makes exports earn more crowns and cheaper abroad; imports cost more crowns
    exp: clamp(Math.exp(-0.9 * lf), 0.55, 1.7) * (1 + companyPerk(g, 'exp') + megaEff(g, 'exportPct')) * wm.exp,
    imp: clamp(Math.exp(-1.0 * lf), 0.55, 2.2) * wm.imp,
    out: clamp(out * (1 + e.cycle) * (1 - 0.03 * (g.soc?.drain || 0)), 0.8, 1.08) * wm.out,
    cyc: e.cycle,
  };
}
export const fxRate = (g) => Math.exp(g.econ.lf); // USD per crown
export const stockIdx = (g) => g.econ.stock.idx;
export const bankHealth = (g) => clamp(100 - (g.econ.bank.npl - 0.02) * 700 + companyPerk(g, 'bank') + megaEff(g, 'bank'), 0, 100);
export const swfValue = (g) => (g.econ.swf.units * g.econ.stock.idx) / 1000;
export const marketCap = (g) => (g.econ.stock.idx / 1000) * 0.5 * (g.stats?.gdpAnnual || 0) * 1.0 + sum(Object.keys(g.econ.co).map((id) => companyValue(g, id)));

// ---- GDP split by sector (a fair estimate from what each city has and does)
export const SECTORS = {
  agri: { name: 'Agriculture', color: '#7bc96f' }, industry: { name: 'Manufacturing', color: '#e8805a' },
  energy: { name: 'Energy & mining', color: '#c9a27b' }, tech: { name: 'Tech & services', color: '#a78bfa' },
  trade: { name: 'Trade & transport', color: '#4fb3e8' }, tourism: { name: 'Tourism', color: '#f2a65a' }, public: { name: 'Government & social', color: '#e8c15a' },
};
export function citySectors(c) {
  const b = c.buildings, a = c.arch;
  const w = {
    agri: (a === 'agri' ? 3 : 0.3) + (b.farm || 0) * 1.6,
    industry: (a === 'industrial' ? 3 : 0.4) + (b.factory || 0) * 2,
    energy: (a === 'energy' ? 2.5 : 0.3) + ['coal', 'gasplant', 'nuclear', 'solar', 'wind', 'offshorewind', 'hydro', 'geothermal', 'fusion', 'coalmine', 'oilwell', 'gaswell', 'uraniummine'].reduce((s, k) => s + (b[k] || 0) * 0.9, 0),
    tech: (a === 'tech' ? 3.5 : 0.3) + (b.techpark || 0) * 3 + (b.university || 0) * 1.2,
    trade: (a === 'port' ? 3 : 0.3) + (b.port || 0) * 2.2 + (b.airport || 0) * 1.6,
    tourism: ((c.d && c.d.tour ? c.d.tour.visitors / 25000 : 0)) * 1.2,
    public: (a === 'capital' ? 3.5 : 0.6) + (b.hospital || 0) * 0.8 + (b.school || 0) * 0.5 + (b.barracks || 0) * 0.6,
  };
  const t = sum(Object.values(w)) || 1, out = {};
  for (const k in w) out[k] = w[k] / t;
  return out;
}
export function gdpBreakdown(g) {
  const bySector = {}, byCity = [];
  for (const k in SECTORS) bySector[k] = 0;
  for (const c of g.cities) {
    const own = c.d.gdp + c.d.services + c.d.air, sh = citySectors(c);
    for (const k in sh) bySector[k] += own * sh[k];
    byCity.push({ id: c.id, name: c.name, gdp: own, tax: own * g.taxRate, pc: c.d.pop ? (own * 12 * 1e6) / c.d.pop : 0, top: Object.keys(sh).sort((x, y) => sh[y] - sh[x])[0], pop: c.d.pop });
  }
  const total = sum(byCity.map((x) => x.gdp)) || 1;
  byCity.sort((a, b) => b.gdp - a.gdp);
  return { bySector, byCity, total };
}

// ---- per-tick dynamics
export function econTick(g, dt, ctx) {
  const e = g.econ, { rnd, logEv } = ctx;
  const em = (r) => 1 - Math.pow(1 - r, dt), R = g.R, s = g.stats;
  const gdpAnn = Math.max(1, s.gdpAnnual || 1);

  // GDP growth, measured every 3 months
  if (g.tick - e.gdpRef.t >= 3 - 1e-9) {
    const yrs = (g.tick - e.gdpRef.t) / 12;
    if (e.gdpRef.v > 0) e.gr += (clamp(Math.pow(gdpAnn / e.gdpRef.v, 1 / yrs) - 1, -0.3, 0.3) - e.gr) * 0.4;
    e.gdpRef = { t: g.tick, v: gdpAnn };
  }
  e.printed *= Math.pow(0.93, dt);

  // business cycle: slow-moving booms and slumps; slumps deepen after bank crises
  e.cycle += -0.05 * e.cycle * dt + 0.005 * gauss(rnd) * Math.sqrt(dt) * (e.bank.crisis > 0 ? 1.6 : 1);
  if (e.bank.crisis > 0) e.cycle -= 0.004 * dt;
  e.cycle = clamp(e.cycle, -0.055, 0.035);
  // productivity: growth potential from catch-up and how well the nation is run
  g.prodIndex *= Math.pow(1 + growthDrivers(g).annual, dt / 12);

  // currency
  const tb = ((R.exportsTotal || R.exports + R.fuelExports) - R.importCost) / Math.max(1, R.gdp);
  const wcyc = g.world?.cycle || 0, fdiNet = ((g.world?.fdi || 0) - (g.world?.fdiPrev ?? g.world?.fdi ?? 0)) / Math.max(1, gdpAnn);
  const S = 6 * (e.gr - 0.02) + 3 * (e.rate - e.infl - 0.02) + 5 * tb + 0.008 * (g.approval - 55) - 3 * Math.max(0, e.infl - 0.04) + 4 * wcyc + 6 * fdiNet - 0.6 * Math.max(0, (g.crime || 0) - 0.4) - 0.35 * Math.max(0, 0.4 - (g.econ.reserveRatio ?? 0.4))
    - 0.3 * clamp(-g.treasury / Math.max(1, R.revenue * 6), 0, 1) - (e.bank.crisis > 0 ? 0.25 : 0) - 0.003 * Math.max(0, g.threat - 50) - 1.2 * e.printed + megaEff(g, 'fxStab');
  if (!e.s0set) { e.S0 = S; e.s0set = true; }
  e.lf += (clamp(S - e.S0, -1.1, 1) - e.lf) * em(0.07) + gauss(rnd) * 0.022 * Math.sqrt(dt);
  if (g.world) g.world.fdiPrev = g.world.fdi;
  e.lf = clamp(e.lf, -1.1, 1);

  // inflation
  const iT = 0.02 + 0.6 * Math.max(0, e.gr - 0.04) + (0.05 - e.rate) * 0.5 + 0.1 * Math.max(0, -e.lf) + 0.4 * e.printed - 0.05 * Math.max(0, s.unemployment - 0.1);
  e.infl += (clamp(iT, -0.02, 0.5) - e.infl) * em(0.08);

  // stock market: mean-reverts to fundamentals, with noise, bubbles and crashes
  const st = e.stock;
  const lnF = Math.log(1000) + Math.log(gdpAnn / Math.max(1, e.gdp0)) - 3 * (e.rate - 0.05) - 0.5 * Math.max(0, e.infl - 0.05) + 0.003 * (g.approval - 55) + megaEff(g, 'stockPE') + (g.world?.m?.pe || 0) + (e.bank.crisis > 0 ? -0.2 : 0);
  st.lnI += 0.8 * (lnF - st.lnI) * (dt / 12) + 0.15 * gauss(rnd) * Math.sqrt(dt / 12);
  if (st.lnI - lnF > 0.22 && rnd() < 0.1 * dt) { st.lnI -= 0.25 + rnd() * 0.1; logEv(g, 'Stock market crash: an overheated market fell sharply.', 'bad'); st.crashed = g.tick; }
  st.idx = Math.exp(st.lnI);
  st.peak = Math.max(st.peak * Math.pow(0.998, dt), st.idx);
  st.fund = Math.exp(lnF);

  // banking
  const b = e.bank, dd = 1 - st.idx / st.peak;
  const nT = 0.02 + 0.5 * Math.max(0, s.unemployment - 0.12) + 0.6 * Math.max(0, e.rate - 0.08) + 0.15 * dd + 0.1 * Math.max(0, 1 - e.reg) - 0.015 * (e.reg - 1) + 0.3 * Math.max(0, e.infl - 0.1) + (b.crisis > 0 ? 0.03 : 0);
  b.npl += (clamp(nT, 0.01, 0.3) - b.npl) * em(0.06);
  if (b.crisis > 0) { b.crisis -= dt; if (b.crisis <= 0) { b.crisis = 0; b.npl = Math.min(b.npl, 0.05); logEv(g, 'The banking crisis has passed.', 'good'); } }
  else if (bankHealth(g) < 30) {
    b.crisis = 12; st.lnI -= 0.2; g.approval = Math.max(0, g.approval - 5);
    logEv(g, 'BANKING CRISIS: banks are failing, credit has frozen, output falls. A bailout would end it faster.', 'bad');
  }
  b.profit = (gdpAnn / 12) * 0.012 * (bankHealth(g) / 100) * (b.crisis > 0 ? 0.3 : 1);

  // sovereign wealth fund pays a dividend (in compute) and rides the market
  // immigration and emigration
  const cs = g.cities, pop = Math.max(1, s.pop);
  const gpc = s.gdpPc, unemp = s.unemployment, homeless = s.homeless / pop;
  const A = 0.9 * clamp((s.avgHappy - 50) / 30, -1, 1) + 0.6 * clamp((gpc - 3500) / 6000, -1, 1) - 1.4 * Math.max(0, unemp - 0.08) - 0.9 * Math.max(0, e.infl - 0.06)
    - 3 * homeless + 0.4 * clamp(e.lf, -0.5, 0.5) - 0.01 * Math.max(0, g.threat - 60) + 0.003 * (g.approval - 55) + 0.2 * cs.filter((c) => c.d.airport).length / Math.max(1, cs.length) + 0.8 * ((s.hdi ?? 0.65) - 0.65);
  e.attract = A;
  const pol = ([0.15, 0.7, 1.4][e.immig] ?? 0.7) * (ctx.immigMult ?? 1);
  const rateYr = A >= 0 ? clamp(0.012 * A * pol, 0, 0.02) : clamp(0.015 * A, -0.02, 0);
  const flow = (pop * rateYr * dt) / 12;
  if (Math.abs(flow) > 1) {
    const w = cs.map((c) => {
      const base = c.d.pop * (flow > 0 ? clamp(1 + (c.happiness - s.avgHappy) / 30, 0.25, 2.5) * (c.d.airport ? 1.3 : 1) * (c.arch === 'port' ? 1.15 : 1) : clamp(1 - (c.happiness - s.avgHappy) / 30, 0.25, 2.5));
      return Math.max(0.0001, base);
    });
    const tw = sum(w);
    const mix = flow > 0 ? [0.08, 0.4, 0.42, 0.1, 0] : [0, 0.4, 0.45, 0.15, 0];
    cs.forEach((c, i) => {
      const share = (flow * w[i]) / tw;
      for (let k = 0; k < 5; k++) c.bands[k] = Math.max(0, c.bands[k] + share * mix[k]);
    });
  }
  const perMonth = dt > 0 ? flow / dt : 0;
  e.mig.inn += ((perMonth > 0 ? perMonth : 0) - e.mig.inn) * em(0.2);
  e.mig.out += ((perMonth < 0 ? -perMonth : 0) - e.mig.out) * em(0.2);

  // companies: profit grows with the economy; unhappy ones leave
  for (const id in e.co) {
    const c = e.co[id];
    if (c.state !== 'domestic') continue;
    const city = cs.find((x) => x.id === c.cityId);
    if (!city) { c.state = 'left'; continue; }
    const bad = e.corpTax > 0.32 || city.d.energyFactor < 0.8 || g.approval < 30 || g.corruption > 0.45 || city.d.unemp > 0.22 || (e.bank.crisis > 0 && !!COMPANIES[id].perk?.bank);
    c.unrest = bad ? (c.unrest || 0) + dt : Math.max(0, (c.unrest || 0) - dt * 0.5);
    if (c.unrest > 8) { c.state = 'left'; c.unrest = 0; logEv(g, `${COMPANIES[id].name} is leaving ${city.name}: ${e.corpTax > 0.32 ? 'corporate tax is too high' : city.d.energyFactor < 0.8 ? 'blackouts' : g.corruption > 0.45 ? 'corruption' : 'instability'}. ${COMPANIES[id].jobs.toLocaleString('en-US')} jobs lost.`, 'bad'); }
  }

  // history for charts, once a month
  if (Math.floor(g.tick + 1e-9) > Math.floor(g.tick - dt + 1e-9)) {
    const H = e.hist;
    H.fx.push(+Math.exp(e.lf).toFixed(4)); H.idx.push(Math.round(st.idx)); H.infl.push(+e.infl.toFixed(4));
    for (const k of ['fx', 'idx', 'infl']) if (H[k].length > 120) H[k].shift();
  }
}

// ---- player actions (return an error string or null)
export function setPolicy(g, key, v) {
  const e = g.econ;
  if (key === 'rate') e.rate = clamp(v, 0, 0.2);
  else if (key === 'reg') e.reg = clamp(v, 0.5, 1.5);
  else if (key === 'corpTax') e.corpTax = clamp(v, 0.05, 0.5);
  else if (key === 'immig') e.immig = clamp(Math.round(v), 0, 2);
  return null;
}
export function printMoney(g, amount) {
  const e = g.econ, gdpM = Math.max(1, g.R.gdp);
  if (e.printed > 0.25) return 'The printing presses are already running hot. Wait for prices to settle.';
  g.treasury += amount; e.printed += amount / gdpM;
  return null;
}
export const bailoutCost = (g) => Math.round(Math.max(200, g.R.gdp * 0.35));
export function bailout(g) {
  const e = g.econ, cost = bailoutCost(g);
  if (e.bank.crisis <= 0 && bankHealth(g) > 55) return 'The banks do not need a bailout right now.';
  if (g.treasury < cost) return `A bailout costs ${cost >= 1000 ? '$' + (cost / 1000).toFixed(2) + 'B' : '$' + cost + 'M'}. Not enough cash.`;
  g.treasury -= cost; e.bank.npl = 0.035; e.bank.crisis = 0; e.bank.bailouts++; g.approval = Math.max(0, g.approval - 2);
  return null;
}
export function swfInvest(g, amount) {
  if (amount <= 0 || g.treasury < amount) return 'Not enough cash.';
  const e = g.econ, px = e.stock.idx / 1000;
  g.treasury -= amount; e.swf.units += amount / px; e.swf.invested += amount;
  return null;
}
export function swfWithdraw(g, amount) {
  const e = g.econ, val = swfValue(g);
  if (val <= 0) return 'The fund is empty.';
  const take = Math.min(amount, val), frac = take / val;
  e.swf.invested = Math.max(0, e.swf.invested * (1 - frac));
  e.swf.units *= 1 - frac; g.treasury += take;
  return null;
}
