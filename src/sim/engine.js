import { CONST, ARCH, BUILDINGS, FUELS, LINK_TYPES, TECHS, MINISTRIES, ADMIN_PERCAP, ERAS, START_CITIES, START_LINKS, CITY_NAMES } from './data.js';
import * as X from './econ.js';
import * as WD from './world.js';
import * as PO from './politics.js';
import * as TR from './tourism.js';
import { extraAdvice } from './advice.js';
import * as TD from './trade.js';
import * as DS from './disasters.js';
import * as ML from './military.js';
import * as HS from './history.js';
import * as HO from './hosting.js';
import * as SC from './society.js';
import * as PA from './parliament.js';
import * as RG from './regime.js';
import * as AC from './achievements.js';
import * as CP from './campaign.js';
import * as AT from './atlas.js';
import * as SPC from './space.js';
import * as SD from './debt.js';
import { TERRITORIES, ANNEXED } from './geo.js';
import { MAP, NEIGHBOURS, insideCountry, inNeighbour, hexAt, allHexes, isCoastal, inLake, terrainAt, routeTerrain } from './geo.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dateStr = (g) => `${MONTHS[g.date.m]} ${g.date.y}`;
export const weekOf = (g) => Math.floor((g.tick % 1) * 4 + 1e-9) + 1;

// ---------- seeded random (mulberry32), state lives in the save ----------
export function buildF(g) { // how well construction materials are covered, 0-1
  const f = g.R?.fuel; if (!f) return 1;
  const v = (k) => f[k]?.factor ?? 1;
  return 0.45 * v('cement') + 0.3 * v('steel') + 0.15 * v('timber') + 0.1 * v('copper');
}
function rnd(g) {
  let a = (g.rng = (g.rng + 0x6d2b79f5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (g, arr) => arr[Math.floor(rnd(g) * arr.length)];

// ---------- geometry (the map itself lives in geo.js) ----------
export { insideCountry, isCoastal };
export * from './econ.js';
export * from './world.js';
export * from './politics.js';
export * from './tourism.js';
export * from './trade.js';
export * from './disasters.js';
export * from './military.js';
export * from './history.js';
export * from './hosting.js';
export * from './society.js';
export * from './parliament.js';
export * from './regime.js';
export * from './achievements.js';
export * from './campaign.js';
export * from './atlas.js';
export * from './space.js';
export * from './debt.js';
export const reform = (g, id) => {
  const r = PO.REFORMS[id];
  if (g.pol.reforms[id]) return 'Already enacted.';
  if (g.pol.pc < r.pc) return `Needs ${r.pc} political capital (you have ${Math.floor(g.pol.pc)}).`;
  if (!RG.isRepublic(g)) return PO.enactReform(g, id, { CL: costLevel(g) });
  return PA.draft(g, { kind: 'reform', id }) || 'Bill drafted: hold the vote in the Parliament tab.';
};
export const setTaxRate = (g, v) => {
  if (v <= g.taxRate + 1e-9) { g.taxRate = v; return null; }
  if (v - g.taxRate < 0.005) return null;
  if (!RG.isRepublic(g)) { g.taxRate = v; return null; }
  return PA.draft(g, { kind: 'tax', v: +v.toFixed(2) }) || 'Tax bill drafted: hold the vote in the Parliament tab.';
};
export function holdVote(g) {
  const res = PA.holdVote(g, () => rnd(g)); if (!res) return 'No bill';
  logEv(g, `🏛️ ${res.text}`, res.passed ? 'good' : 'warn');
  if (res.passed) {
    const b = res.bill;
    if (b.kind === 'reform') PO.enactReform(g, b.id, { CL: costLevel(g) });
    else if (b.kind === 'tax') g.taxRate = b.v;
    else if (b.kind === 'war') ML.declareWar(g, { rnd: () => rnd(g), logEv }, b.foe, b.goal, b.targetCell ?? null);
  } else if (res.bill.kind === 'reform') { g.pol.pc += Math.round(PO.REFORMS[res.bill.id].pc * 0.4); }
  return null;
}
export const runCampaign = (g, kind) => PO.campaign(g, kind, { CL: costLevel(g) });

export const routeCode = (l) => (l.type === 'air' ? `AU${100 + (l.num || 0)}` : l.type === 'rail' ? `R${l.num || '?'}` : `H${l.num || '?'}`);
export function numberLinks(g) {
  const n = { road: 0, rail: 0, air: 0 };
  for (const l of g.links) if (l.num) n[l.type || 'road'] = Math.max(n[l.type || 'road'], l.num);
  for (const l of g.links) if (!l.num) l.num = ++n[l.type || 'road'];
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / MAP.unit; // map units, so costs do not depend on drawing size

// ---------- creation ----------
function terrainTraits(x, y) {
  const t = terrainAt(x, y);
  return { forest: t.forest, water: t.nearRiver || t.nearLake ? 1 : 0 };
}
function makeCity(id, spec) {
  const share = [0.3, 0.18, 0.28, 0.17, 0.07];
  const a = ARCH[spec.arch];
  return {
    id, name: spec.name, arch: spec.arch, x: spec.x, y: spec.y, cell: spec.cell ?? null,
    bands: share.map((s) => s * spec.pop),
    edu: spec.edu ?? 0.4, health: spec.health ?? 0.55, happiness: 55,
    buildings: { ...(spec.buildings || {}) },
    farmland: spec.pop * a.foodSelf,
    housingBase: spec.pop * (spec.housing ?? 1.0),
    newBonus: spec.newBonus || 0,
    deposits: JSON.parse(JSON.stringify(spec.deposits || {})), surveyed: false,
    site: spec.site ? { ...spec.site } : { wind: 1, sun: 1, hydro: 0, geo: false }, coastal: spec.coastal ?? isCoastal(spec.x, spec.y),
    ...terrainTraits(spec.x, spec.y),
    d: {},
  };
}
const mkLink = (a, b, type = 'road') => ({ id: type === 'road' ? `${a}-${b}` : `${a}-${b}-${type}`, a, b, type, level: 1, cond: 1, load: 0, cap: 0, util: 0 });

export const DIFFS = [{ name: 'Relaxed', tax: 1.1, ev: 0.7, cash: 1300 }, { name: 'Normal', tax: 1, ev: 1, cash: 900 }, { name: 'Hard', tax: 0.9, ev: 1.4, cash: 600 }];
export const STAGES = [
  { name: 'Developing', blurb: 'Poor, young and fast to grow. Catch-up growth is yours to win.', prod: 1, edu: 0, health: 0, corr: 0.28, era: 0, cash: 1, ages: [0.3, 0.18, 0.28, 0.17, 0.07], techs: [] },
  { name: 'Emerging', blurb: 'Middle income. Growth is solid but the easy gains are taken.', prod: 1.9, edu: 0.14, health: 0.1, corr: 0.2, era: 1, cash: 1.6, ages: [0.24, 0.16, 0.28, 0.22, 0.1], techs: ['farming', 'education', 'medicine', 'logistics'] },
  { name: 'Developed', blurb: 'Rich and ageing. Growth is slow, costs are high, and every point is hard-won.', prod: 4.2, edu: 0.28, health: 0.2, corr: 0.1, era: 3, cash: 3, ages: [0.17, 0.12, 0.27, 0.27, 0.17], techs: ['farming', 'education', 'medicine', 'logistics', 'automation', 'digital', 'solar', 'wind', 'nuclear', 'hydro'] },
];
// public-sector costs rise with national income (wages, services, pensions)
export const costLevel = (g) => clamp(Math.pow(Math.max(1000, g.stats?.gdpPc || 3500) / 3500, 1.05), 0.85, 14);
export function newGame(seed = Math.floor(Math.random() * 99999) + 1, diff = 1, stage = 0, elections = true, gov = 'republic') {
  const g = {
    elections: gov === 'republic' ? elections : false, gov, v: CONST.version, seed, rng: seed | 0, tick: 0, date: { y: 2027, m: 0 }, status: 'running', lostReason: '',
    treasury: Math.round(DIFFS[diff].cash * STAGES[stage].cash), diff, stage, approval: 55, prodIndex: STAGES[stage].prod, rp: 0, techs: {}, threat: 35, corruption: STAGES[stage].corr,
    gridLevel: 1, gridCond: 1, defense: 60,
    budget: { health: 1, education: 1, defense: 1, transport: 1, utilities: 1, science: 1, welfare: 1, interior: 1 },
    taxRate: [0.2, 0.22, 0.27][stage], autoImport: true, fuelExport: { coal: true, oil: true, gas: true, uranium: true, timber: true, copper: true, steel: true, chemicals: true, textiles: true, chips: true, machinery: true }, autoPause: { enabled: true, treasuryMin: 120, approvalMin: 30 },
    cities: START_CITIES.map((s) => makeCity(s.id, s)),
    links: START_LINKS.map(([a, b]) => mkLink(a, b)),
    projects: [], effects: [], log: [], history: [], completed: 0, nextId: 1, eraIdx: STAGES[stage].era, eraHold: 0,
    lowApproval: 0, debtMonths: 0, stats: {}, R: {}, usedNames: [],
  };
  const st = STAGES[stage];
  for (const c of g.cities) {
    const tot = sum(c.bands);
    c.bands = st.ages.map((a) => a * tot);
    c.edu = Math.min(0.92, c.edu + st.edu); c.health = Math.min(0.92, c.health + st.health);
  }
  for (const t of st.techs) g.techs[t] = true;
  X.initEcon(g, 0);
  WD.initWorld(g);
  AT.initAtlas(g);
  PO.initPolitics(g);
  TR.initTour(g);
  TD.initTrade(g);
  DS.initClimate(g);
  ML.initMil(g);
  HS.initHistory(g);
  HO.initHost(g);
  SC.initSociety(g);
  PA.initParl(g, () => rnd(g));
  RG.initRegime(g, () => rnd(g));
  AC.initAch(g);
  CP.initCampaign(g);
  SPC.initSpace(g);
  SD.initDebt(g);
  g.territory = { annexed: [] };
  for (const c of g.cities) c.up = { port: 0, airport: 0 };
  compute(g);
  numberLinks(g);
  g.world.fdi = 0.08 * g.stats.gdpAnnual;
  g.econ.gdp0 = g.econ.gdpRef.v = g.stats.gdpAnnual;
  compute(g);
  logEv(g, 'Welcome, President. The nation of Aurelia awaits your orders.', 'good');
  return g;
}

export function logEv(g, text, kind = 'info') {
  g.log.unshift({ t: g.tick, date: dateStr(g), text, kind });
  HS.maybeMark(g, text, kind);
  if (g.log.length > 160) g.log.length = 160;
}

// ---------- modifiers ----------
const TM = new WeakMap();
export function techMult(g, key) {
  let n = 0; for (const id in g.techs) n++;
  let c = TM.get(g);
  if (!c || c.n !== n) { c = { n, v: {} }; for (const id in g.techs) { const b = TECHS[id]?.bonus; if (b) for (const k in b) c.v[k] = (c.v[k] || 0) + b[k]; } TM.set(g, c); }
  return c.v[key] || 0;
}
function mod(g, key, cityId) {
  let m = 1;
  for (const e of g.effects) if (e.mods[key] !== undefined && (!e.cityId || e.cityId === cityId)) m *= e.mods[key];
  m *= 1 + techMult(g, 'm_' + key);
  const sm = RG.stateMods(g); if (sm && sm[key]) m *= sm[key];
  return m;
}
const modAdd = (g, key, cityId) => {
  let m = 0;
  for (const e of g.effects) if (e.add?.[key] !== undefined && (!e.cityId || e.cityId === cityId)) m += e.add[key];
  return m;
};

// MW (in kW) one building of this type delivers in this city, before losses and fuel limits
export function plantOutput(g, c, k) {
  const def = BUILDINGS[k];
  let v = def.power || 0;
  if (k === 'solar') v *= (1 + techMult(g, 'solar')) * (c.site?.sun ?? 1);
  else if (k === 'wind' || k === 'offshorewind') v *= c.site?.wind ?? 1;
  else if (k === 'hydro') v *= (c.site?.hydro ?? 0) * mod(g, 'hydroMult', c.id);
  return v;
}
export const linkCap = (g, l) => CONST.linkBase * LINK_TYPES[l.type || 'road'].cap * (1 + 0.6 * (l.level - 1)) * (1 + techMult(g, 'link') + X.megaEff(g, 'link')) * l.cond;
export const cityById = (g, id) => g.cities.find((c) => c.id === id);
export const portCap = (g, c) => (c.buildings.port > 0 ? (c.buildings.port * 250000 + (c.arch === 'port' ? 300000 : 0)) * mod(g, 'tradeMult', c.id) * (1 + 0.6 * (c.up?.port || 0)) : 0);
export const slotCap = (c) => 12 + Math.floor(sum(c.bands) / 200000);
export const slotsUsed = (g, c) => sum(Object.values(c.buildings)) + g.projects.filter((p) => p.kind === 'building' && p.cityId === c.id).length;
export const tierOf = (pop) => (pop < 50000 ? 'Outpost' : pop < 250000 ? 'Town' : pop < 1000000 ? 'City' : 'Metropolis');

// ---------- the monthly economy snapshot ----------
// Computes derived values (demand, supply, flows, output, revenue). Safe to call any time.
export function compute(g) {
  syncGeo(g);
  const cities = g.cities;
  const R = { tax: 0, exports: 0, services: 0, air: 0, importCost: 0, exportedUnits: 0, fuelImportCost: 0, fuelExports: 0, corp: 0, tourism: 0, swf: 0, upkeep: 0, pensions: 0 };
  const EM = g.econ?.m || { exp: 1, imp: 1, out: 1 };
  const PX = g.trade?.px || {};

  // transport network
  const adj = {};
  cities.forEach((c) => (adj[c.id] = []));
  const cors = new Map();
  const airConn = {}, railN = {};
  for (const l of g.links) {
    l.cap = linkCap(g, l); l.load = 0;
    if (l.type === 'rail') { railN[l.a] = (railN[l.a] || 0) + 1; railN[l.b] = (railN[l.b] || 0) + 1; }
    if (l.type === 'air') { airConn[l.a] = (airConn[l.a] || 0) + 1; airConn[l.b] = (airConn[l.b] || 0) + 1; continue; }
    const key = [l.a, l.b].sort().join('|');
    let cr = cors.get(key);
    if (!cr) { cr = { links: [], cap: 0, load: 0 }; cors.set(key, cr); adj[l.a]?.push({ l: cr, to: l.b }); adj[l.b]?.push({ l: cr, to: l.a }); }
    cr.links.push(l); cr.cap += l.cap;
  }
  const pathCache = new Map();
  const path = (from, to) => {
    const key = from + '|' + to;
    if (pathCache.has(key)) return pathCache.get(key);
    let res = null;
    if (from === to) res = [];
    else {
      const prev = { [from]: null }, q = [from];
      while (q.length) {
        const cur = q.shift();
        if (cur === to) break;
        for (const { l, to: nx } of adj[cur] || []) if (!(nx in prev)) { prev[nx] = { from: cur, l }; q.push(nx); }
      }
      if (to in prev) { res = []; let n = to; while (prev[n]) { res.unshift(prev[n].l); n = prev[n].from; } }
    }
    pathCache.set(key, res);
    return res;
  };
  const ship = (from, to, amt) => {
    const p = path(from, to);
    if (!p) return 0;
    let take = amt;
    for (const l of p) take = Math.min(take, l.cap - l.load);
    take = Math.max(0, take);
    for (const l of p) l.load += take;
    return take;
  };
  const hops = (a, b) => path(a, b)?.length ?? null;

  // per-city static values
  for (const c of cities) {
    const d = (c.d = {}), b = c.buildings, A = ARCH[c.arch];
    d.pop = sum(c.bands);
    d.airport = (b.airport || 0) > 0;
    d.airConn = d.airport ? airConn[c.id] || 0 : 0;
    d.labor = c.bands[1] * 0.55 + c.bands[2] * 0.8 + c.bands[3] * 0.65;
    d.jobs = d.labor * A.jobBase + sum(Object.keys(b).map((k) => (BUILDINGS[k]?.jobs || 0) * b[k])) + (g.econ ? X.companyJobs(g, c.id) : 0);
    if (g.econ) d.jobs *= 1 + 1.2 * g.econ.cycle;
    d.housingCap = c.housingBase + sum(Object.keys(b).map((k) => (BUILDINGS[k]?.housing || 0) * b[k]));
    const shortage = Math.max(0, d.pop - d.housingCap);
    const jobless = d.labor > 0 ? Math.max(0, 1 - Math.min(d.jobs, d.labor) / d.labor) : 0;
    d.pricedOut = d.pop * Math.max(0, jobless - 0.08) * 0.05 * clamp(1.5 - 0.5 * g.budget.welfare, 0.5, 1.5);
    d.shortage = shortage;
    d.homeless = shortage + d.pricedOut;
    d.energyDemand = (d.pop * CONST.energyPerCap + (b.factory || 0) * 60000 + (b.techpark || 0) * 30000 + (b.airport || 0) * 40000 + (b.datacenter || 0) * 80000 + ((b.coalmine || 0) + (b.oilwell || 0) + (b.gaswell || 0) + (b.uraniummine || 0) + (b.oremine || 0) + (b.quarry || 0) + (b.mineralmine || 0)) * 20000 + sum(Object.keys(b).map((k) => (BUILDINGS[k]?.use || 0) * b[k]))) * mod(g, 'energyDemandMult', c.id) * (1 - Math.min(0.4, X.megaEff(g, 'energySave', c.id) + techMult(g, 'energySave')));
    d.foodDemand = d.pop * CONST.foodPerCap;
    d.foodSupply = (c.farmland + (b.farm || 0) * 300000 + sum(Object.keys(b).map((k) => (k === 'farm' ? 0 : (BUILDINGS[k]?.food || 0)) * b[k]))) * (1 + techMult(g, 'farm') * (b.farm ? 1 : 0.4)) * (1 + 0.1 * (c.water || 0)) * mod(g, 'foodMult', c.id) * (0.9 + 0.1 * (g.R?.fuel?.chemicals?.factor ?? 1)) + (g.econ ? X.companyPerk(g, 'food', c.id) : 0);
  }

  // --- ports and fuels: mines and wells produce, plants burn, ports carry imports and exports
  const ports = cities.filter((c) => portCap(g, c) > 0).map((c) => ({ c, imp: portCap(g, c) * 0.6, exp: portCap(g, c) }));
  const portLeft = (k) => sum(ports.map((p) => p[k]));
  const F = {};
  for (const f in FUELS) F[f] = { supply: 0, demand: 0, imp: 0, exp: 0, factor: 1, reserve: 0, used: 0, impCost: 0, expIncome: 0 };
  const cap = {}, pcA = g.stats?.gdpPc || 3500, aff = 0.5 + clamp(pcA / 7000, 0, 2.5);
  for (const c of cities) {
    const d = c.d, b = c.buildings;
    d.fuelOut = {};
    for (const k in b) {
      const def = BUILDINGS[k];
      if (def?.mine) {
        const dep = c.deposits?.[def.mine];
        const out = Math.min(b[k] * def.yield * mod(g, 'mineMult', c.id), dep ? dep.amt : 0);
        d.fuelOut[def.mine] = (d.fuelOut[def.mine] || 0) + out;
        F[def.mine].supply += out;
      }
      if (def?.burn) for (const f in def.burn) F[f].demand += b[k] * def.burn[f];
      if (def?.make) cap[def.make] = (cap[def.make] || 0) + b[k] * def.yield;
    }
    const rails = (railN[c.id] || 0) * ((b.hsrhub || 0) ? 2 : 1);
    const carUse = Math.max(0.4, 1 - 0.12 * (b.metro || 0) - 0.06 * (b.brt || 0) - 0.07 * (b.tram || 0) - 0.05 * (b.coach || 0) - 0.10 * (b.hsrhub || 0) - 0.03 * Math.min(3, rails)) * Math.max(0.55, 1 - 0.09 * (g.eraIdx || 0));
    const motor = 0.5 + clamp((g.stats?.gdpPc || 3500) / 12000, 0, 2.6); // richer people drive more
    F.oil.demand += (d.pop * CONST.oilPerCap * motor * carUse) * (1 - clamp(techMult(g, 'oilUse') + PO.reformEff(g, 'oilUse'), 0, 0.6)) + (b.factory || 0) * CONST.oilPerFactory + (b.carplant || 0) * 20;
    F.ore.demand += (b.factory || 0) * 18 + (b.shipyard || 0) * 10 + (b.indpark || 0) * 8 + (b.carplant || 0) * 25;
    const building = g.projects.filter((p) => p.kind === 'building' && p.cityId === c.id && p.state === 'active').length;
    F.cement.demand += d.pop * CONST.cementPerCap * (0.6 + clamp((g.stats?.gdpPc || 3500) / 15000, 0, 1.5)) + 22 * building + (b.housing || 0) * 4;
    F.minerals.demand += (b.techpark || 0) * 3 + (b.datacenter || 0) * 5 + (b.lab || 0) * 1.5 + (b.solar || 0) * 0.8 + (b.wind || 0) * 1 + (b.carplant || 0) * 3;
    { // consumer and industrial demand for materials and processed goods
      const mines = sum(Object.keys(b).map((k) => (BUILDINGS[k]?.mine ? b[k] : 0)));
      const pop = d.pop;
      F.steel.demand += (pop * 4.5e-6 * aff + (b.factory || 0) * 10 + (b.carplant || 0) * 25 + (b.shipyard || 0) * 14 + (b.indpark || 0) * 6 + 12 * building + (b.housing || 0) * 3) * 0.06;
      F.chemicals.demand += (pop * 3e-6 * aff + (b.farm || 0) * 2 + (c.farmland || 0) * 1e-6 + (b.factory || 0) * 6 + (b.indpark || 0) * 3 + (b.carplant || 0) * 4) * 0.03;
      F.textiles.demand += pop * 1.2e-6 * aff * 0.1;
      F.chips.demand += (pop * 4e-7 * aff + (b.techpark || 0) * 0.3 + (b.datacenter || 0) * 0.6 + (b.lab || 0) * 0.2 + (b.carplant || 0) * 0.25 + (b.factory || 0) * 0.1 + (b.airport || 0) * 0.1) * 0.12;
      F.machinery.demand += (pop * 3e-7 * aff + (b.factory || 0) * 2 + (b.indpark || 0) + (b.farm || 0) * 0.5 + mines * 0.5 + (b.carplant || 0) * 1.5 + (b.shipyard || 0)) * 0.07;
      F.timber.demand += pop * 2e-6 * aff + 8 * building + (b.housing || 0) * 2;
      F.copper.demand += pop * 5e-7 * aff + (b.techpark || 0) * 0.4 + (b.datacenter || 0) * 0.5 + (b.carplant || 0) * 2 + ((b.solar || 0) + (b.wind || 0)) * 0.3 + (b.substation || 0) * 0.5;
    }
    for (const f in c.deposits || {}) if (c.deposits[f].known && F[f]) F[f].reserve += c.deposits[f].amt;
  }
  // plants plan to run flat out, so their inputs are demanded at full capacity
  for (const f in FUELS) if (FUELS[f].make && cap[f]) for (const i in FUELS[f].make) F[i].demand += cap[f] * FUELS[f].make[i];
  ML.armsDemand(g, F);
  for (const f in FUELS) {
    const X = F[f], W = FUELS[f].weight;
    if (FUELS[f].make) { // output is limited by the scarcest input (inputs were resolved earlier in this loop)
      X.cap = cap[f] || 0;
      X.eff = Math.min(1, ...Object.keys(FUELS[f].make).map((i) => F[i].factor));
      X.supply = X.cap * X.eff; X.chainIn = FUELS[f].make;
    }
    const need = Math.max(0, X.demand - X.supply);
    if (need > 0 && g.autoImport) {
      X.imp = Math.min(need, portLeft('imp') / W);
      let left = X.imp * W;
      for (const p of ports) { const u = Math.min(p.imp, left); p.imp -= u; left -= u; }
      X.impCost = X.imp * FUELS[f].imp * mod(g, 'importPriceMult') * EM.imp * (PX[f] || 1);
      R.importCost += X.impCost; R.fuelImportCost += X.impCost;
    }
    X.factor = X.demand > 0 ? clamp((X.supply + X.imp) / X.demand, 0, 1) : 1;
  }
  R.fuel = F;
  const oilF = 0.75 + 0.25 * F.oil.factor;

  // --- energy grid
  const loss = (0.04 + 0.16 * (1 - g.gridCond)) * (1 - techMult(g, 'lossCut'));
  let rawVarT = 0, rawAllT = 0;
  for (const c of cities) {
    const b = c.buildings;
    let fix = 0, vr = 0;
    for (const k in b) {
      const def = BUILDINGS[k];
      if (!def?.power) continue;
      const fuelF = def.burn ? Math.min(...Object.keys(def.burn).map((f) => F[f].factor)) : 1;
      const out = b[k] * plantOutput(g, c, k) * fuelF;
      if (def.variable) vr += out; else fix += out;
    }
    c.d.rawFix = fix; c.d.rawVar = vr; rawVarT += vr; rawAllT += fix + vr;
  }
  // too much sun and wind without storage wastes part of their output
  const varShare = rawAllT > 0 ? rawVarT / rawAllT : 0;
  const derate = clamp((varShare - 0.35) * 0.7, 0, 0.45) * clamp(1 - techMult(g, 'storage'), 0, 1);
  R.varShare = varShare; R.varDerate = derate;
  let totDef = 0, totSur = 0;
  for (const c of cities) {
    const d = c.d;
    const raw = d.rawFix + d.rawVar * (1 - derate);
    d.energySupply = raw * (1 - loss) * mod(g, 'powerMult', c.id);
    d.eLocal = Math.min(d.energySupply, d.energyDemand);
    d.eDef = Math.max(0, d.energyDemand - d.energySupply);
    d.eSur = Math.max(0, d.energySupply - d.energyDemand);
    totDef += d.eDef; totSur += d.eSur;
  }
  const gridCap = CONST.gridBase * (1 + 0.5 * (g.gridLevel - 1)) * (0.5 + 0.5 * g.gridCond);
  const moved = Math.min(totDef, totSur, gridCap);
  let remDef = totDef - moved;
  const imported = g.autoImport ? Math.min(remDef, CONST.energyImportBase * g.gridLevel) : 0;
  for (const c of cities) {
    const d = c.d;
    d.eRecv = totDef > 0 ? (moved * d.eDef) / totDef : 0;
    d.eImp = remDef > 0 ? (imported * (d.eDef - d.eRecv)) / remDef : 0;
    d.energyFactor = d.energyDemand > 0 ? clamp((d.eLocal + d.eRecv + d.eImp) / d.energyDemand, 0, 1) : 1;
  }
  R.energyImportCost = (imported * CONST.energyImportPrice * mod(g, 'importPriceMult') * EM.imp) / 1e6; R.importCost += R.energyImportCost;
  R.gridTransfer = moved; R.gridCap = gridCap;

  // --- food
  for (const c of cities) {
    const d = c.d;
    d.fDef = Math.max(0, d.foodDemand - d.foodSupply);
    d.fSur = Math.max(0, d.foodSupply - d.foodDemand);
    d.fRecv = 0; d.fImp = 0;
  }
  const deficits = cities.filter((c) => c.d.fDef > 0).sort((a, b) => b.d.fDef - a.d.fDef);
  for (const dc of deficits) {
    const srcs = cities.filter((s) => s.d.fSur > 1 && hops(s.id, dc.id) !== null).sort((a, b) => hops(a.id, dc.id) - hops(b.id, dc.id));
    for (const s of srcs) {
      const need = dc.d.fDef - dc.d.fRecv;
      if (need <= 1) break;
      const got = ship(s.id, dc.id, Math.min(need, s.d.fSur));
      s.d.fSur -= got; dc.d.fRecv += got;
    }
  }
  if (g.autoImport) {
    for (const dc of deficits) {
      for (const p of ports) {
        const need = dc.d.fDef - dc.d.fRecv - dc.d.fImp;
        if (need <= 1) break;
        if (p.imp <= 0) continue;
        const got = ship(p.c.id, dc.id, Math.min(need, p.imp));
        p.imp -= got; dc.d.fImp += got;
        { const fc = (got * CONST.foodImportPrice * mod(g, 'importPriceMult') * EM.imp * (PX.food || 1)) / 1e6; R.importCost += fc; R.foodImportCost = (R.foodImportCost || 0) + fc; }
      }
    }
  }
  for (const c of cities) {
    const d = c.d;
    d.fed = d.foodDemand > 0 ? clamp((Math.min(d.foodSupply, d.foodDemand) + d.fRecv + d.fImp) / d.foodDemand, 0, 1) : 1;
  }

  // --- goods and exports
  let exported = 0;
  for (const c of cities) {
    const d = c.d;
    d.goods = ((c.buildings.factory || 0) * 100000 + sum(Object.keys(c.buildings).map((k) => (k === 'factory' ? 0 : (BUILDINGS[k]?.goods || 0)) * c.buildings[k]))) * (1 + techMult(g, 'goods')) * mod(g, 'goodsMult', c.id) * d.energyFactor * (0.88 + 0.12 * (F.ore?.factor ?? 1)) * (0.92 + 0.08 * (F.minerals?.factor ?? 1)) * (0.82 + 0.18 * (F.machinery?.factor ?? 1)) * (0.94 + 0.06 * (F.steel?.factor ?? 1));
    d.goodsShipped = 0;
    if (d.goods > 0 && ports.length) {
      const order = [...ports].filter((p) => hops(c.id, p.c.id) !== null).sort((a, b) => hops(c.id, a.c.id) - hops(c.id, b.c.id));
      let left = d.goods;
      for (const p of order) {
        if (left <= 1) break;
        const got = ship(c.id, p.c.id, Math.min(left, p.exp));
        p.exp -= got; left -= got; d.goodsShipped += got; exported += got;
      }
    }
  }
  for (const f in FUELS) {
    const X = F[f], W = FUELS[f].weight, surplus = Math.max(0, X.supply - X.demand);
    X.surplus = surplus;
    if (surplus > 0 && g.fuelExport?.[f]) {
      X.exp = Math.min(surplus, portLeft('exp') / W);
      let left = X.exp * W;
      for (const p of ports) { const u = Math.min(p.exp, left); p.exp -= u; left -= u; }
      X.expIncome = X.exp * FUELS[f].exp * mod(g, 'exportMult') * EM.exp * (PX[f] || 1);
      R.fuelExports += X.expIncome;
    }
    X.used = Math.min(X.supply, X.demand + X.exp); // mines throttle to what is actually used
  }
  // --- surplus food is sold abroad
  R.foodExports = 0; R.foodExportUnits = 0;
  for (const c of cities) c.d.foodShipped = 0;
  if (g.foodExport !== false && ports.length) {
    for (const c of cities) {
      const d = c.d; let left = d.fSur;
      if (left < 1) continue;
      const order = [...ports].filter((p) => hops(c.id, p.c.id) !== null).sort((a, b) => hops(c.id, a.c.id) - hops(c.id, b.c.id));
      for (const p of order) {
        if (left <= 1) break;
        const got = ship(c.id, p.c.id, Math.min(left, p.exp));
        p.exp -= got; left -= got; d.foodShipped += got; R.foodExportUnits += got;
      }
    }
    R.foodExports = (R.foodExportUnits * CONST.foodExportPrice * mod(g, 'exportMult') * EM.exp * (PX.food || 1)) / 1e6;
  }
  for (const cr of cors.values()) for (const l of cr.links) l.load = cr.cap > 0 ? (cr.load * l.cap) / cr.cap : 0;
  R.exportedUnits = exported;
  R.exports = (exported * CONST.goodsPrice * mod(g, 'exportMult') * EM.exp * (PX.goods || 1)) / 1e6;
  for (const p of ports) p.c.d.portUtil = 1 - p.exp / Math.max(1, portCap(g, p.c));
  R.portUtil = ports.length ? 1 - sum(ports.map((p) => p.exp)) / Math.max(1, sum(ports.map((p) => portCap(g, p.c)))) : 0;

  // --- employment, output, revenue
  const taxDrag = 1 - Math.max(0, g.taxRate - 0.25 - 0.05 * (g.stage || 0)) * 0.6;
  let gdp = 0;
  for (const c of cities) {
    const d = c.d;
    d.employed = Math.min(d.jobs, d.labor) * (1 - 0.07 * Math.max(0, (g.soc?.minWage ?? 0.3) - 0.3));
    d.unemp = d.labor > 0 ? 1 - d.employed / d.labor : 0;
    const skill = 0.55 + 0.9 * c.edu;
    d.gdp = (d.employed * CONST.workerOutput * ARCH[c.arch].prod * skill * d.energyFactor * Math.min(1, 0.6 + 0.4 * d.fed) * (d.airport ? 1.04 + 0.01 * Math.min(3, d.airConn) : 1) * oilF * g.prodIndex * taxDrag * mod(g, 'outputMult', c.id) * EM.out * (1 + techMult(g, 'outNat') + X.megaEff(g, 'outNat') + PO.reformEff(g, 'outNat')) * (1 + X.megaEff(g, 'outCity', c.id))) / 1e6;
    d.services = (c.buildings.techpark || 0) * CONST.techparkIncome * (0.6 + c.edu) * d.energyFactor * mod(g, 'serviceMult', c.id);
    d.air = d.airport ? (CONST.airportBase + CONST.airportPerRoute * Math.min(4, d.airConn)) * Math.sqrt(d.pop / 1e6) * (0.6 + c.edu) * d.energyFactor * clamp(g.approval / 55, 0.5, 1.3) * (1 + 0.25 * (c.up?.airport || 0)) * (1 + techMult(g, 'air')) : 0;
    gdp += d.gdp;
    R.services += d.services;
    R.air += d.air;
    d.schoolCov = clamp((c.buildings.school || 0) / Math.max(0.5, d.pop / 400000) + X.megaEff(g, 'eduCov', c.id), 0, 1);
    d.uniCov = clamp((c.buildings.university || 0) / Math.max(0.5, d.pop / 1200000), 0, 1);
    d.hospCov = clamp((c.buildings.hospital || 0) / Math.max(0.5, d.pop / 700000) + X.megaEff(g, 'healthCov', c.id), 0, 1);
    d.pollution = clamp((((c.buildings.factory || 0) * 3 + (c.buildings.coal || 0) * 6 + (c.buildings.nuclear || 0) * 0.5 + (c.buildings.gasplant || 0) * 2 + (c.buildings.coalmine || 0) * 2 + (c.buildings.oilwell || 0) * 1.5 + (c.buildings.gaswell || 0) + (c.buildings.oremine || 0) * 2 + (c.buildings.quarry || 0) * 1.5 + (c.buildings.mineralmine || 0) * 2 + (c.buildings.uraniummine || 0) * 0.5 + sum(Object.keys(c.buildings).map((k) => (BUILDINGS[k]?.poll || 0) * c.buildings[k]))) / Math.max(0.3, d.pop / 1e6)) * 0.8 * (1 - 0.3 * (c.forest || 0)), 0, 25);
    d.pollution *= (1 + Math.max(-0.7, PO.reformEff(g, 'poll') + techMult(g, 'poll'))) * (1 + Math.max(-0.6, X.megaEff(g, 'pollCity', c.id)));
    d.slotsUsed = slotsUsed(g, c); d.slotCap = slotCap(c);
  }
  R.gdp = gdp;
  R.tax = gdp * g.taxRate * (1 - g.corruption * 0.7) * (DIFFS[g.diff ?? 1].tax) * (1 - 0.45 * SC.crimeX(g)) * (1 + 0.05 * PA.mEff(g, 'finance')) * RG.taxMult(g) * (1 - 0.05 * Math.max(0, (g.soc?.prog ?? 0.3) - 0.5));
  R.services += X.megaEff(g, 'svc') + X.companyPerk(g, 'svc');
  if (g.econ) {
    const e = g.econ;
    R.coProfit = sum(Object.keys(e.co).map((id) => X.companyProfit(g, id)));
    R.corp = (R.coProfit + (e.bank.profit || 0)) * e.corpTax * (1 - g.corruption * 0.5);
    R.swf = X.swfValue(g) * 0.025 / 12;
  }
  R.tariff = g.world ? g.world.tariff * (1 - WD.ftaShare(g)) * R.importCost * 0.5 : 0;
  R.finc = g.world ? g.world.income + AT.colonyIncome(g) : 0;
  if (g.tour) {
    const tn = TR.tourismCompute(g, cities, { crimeX: SC.crimeX(g), CL: costLevel(g), dist, sm: mod(g, 'serviceMult'), threat: g.threat, lf: g.econ?.lf || 0, wcycle: g.world?.cycle || 0, megaTourismVisitors: (id, spend) => (X.megaEff(g, 'tourism', id) * 1e6) / (spend * TR.govShare) * (0.5 + g.approval / 100) });
    g.tour.now = tn; R.tourism = tn.revenue * (1 + techMult(g, 'tour')); R.visitors = tn.visitors;
  }
  { // vehicles: richer people buy cars; a car factory replaces imports and exports the rest
    const plants = sum(cities.map((c) => c.buildings.carplant || 0)), gdpM = (g.stats?.gdpAnnual || 0) / 12;
    const dom = Math.min(0.85, 0.3 * plants) * (0.5 + 0.5 * Math.min(F.steel?.factor ?? 1, F.chips?.factor ?? 1));
    R.vehImport = gdpM * CONST.vehShare * Math.min(2.2, 0.5 + (g.stats?.gdpPc || 3500) / 9000) * (1 - dom) * mod(g, 'importPriceMult') * EM.imp * (PX.goods || 1);
    R.vehExport = plants * CONST.vehExport * Math.max(0.85, costLevel(g)) * mod(g, 'exportMult') * EM.exp * (PX.goods || 1) * (0.9 + 0.1 * (F.ore?.factor ?? 1)) * (0.35 + 0.65 * Math.min(F.steel?.factor ?? 1, F.chips?.factor ?? 1, F.machinery?.factor ?? 1));
    R.importCost += R.vehImport; R.exports += R.vehExport;
  }
  R.exportsTotal = R.exports + R.fuelExports + (R.foodExports || 0) + R.services + R.tourism;
  R.spaceRev = g.space ? SPC.launchIncome(g) : 0;
  R.revenue = R.spaceRev + R.tax + R.exports + (R.foodExports || 0) + R.services + R.air + R.fuelExports + R.corp + R.tourism + R.swf + R.tariff + R.finc;

  // --- expenses
  const pop = sum(cities.map((c) => c.d.pop));
  R.ministry = {};
  let exp = (ADMIN_PERCAP * pop) / 1e6;
  const CL = costLevel(g);
  exp *= CL;
  for (const k in MINISTRIES) { R.ministry[k] = (MINISTRIES[k].perCap * pop * g.budget[k] * CL) / 1e6; exp += R.ministry[k]; }
  R.interest = (g.debt ? SD.interest(g) : 0) + (g.treasury < 0 ? (-g.treasury * (0.03 + (g.econ?.rate ?? 0.05) + 0.01 * clamp(-g.treasury / Math.max(1, R.revenue * 6), 0, 1) * 4)) / 12 : 0);
  R.upkeep = sum(cities.map((c) => sum(Object.keys(c.buildings).map((k) => (BUILDINGS[k]?.cost || 0) * c.buildings[k])))) * CONST.costScale * CONST.upkeep;
  R.pensions = ((sum(cities.map((c) => c.bands[4])) * 40 * costLevel(g) * (0.6 + 0.4 * g.budget.welfare)) / 1e6) * (1 + PO.reformEff(g, 'pension'));
  R.ubi = PO.reformEff(g, 'ubi') * gdp;
  R.fundContrib = g.climate ? g.climate.contrib * Math.max(0, R.revenue) : 0;
  R.upkeep += g.climate ? DS.defUpkeep(g, CL) : 0;
  R.hostSpend = g.host ? HO.monthlySpend(g, CL) : 0;
  R.spaceSpend = g.space ? SPC.monthlySpend(g, CL) : 0;
  R.milUpkeep = (g.mil ? ML.upkeep(g, CL) + CP.garrisonCost(g, CL) : 0) + RG.policeCost(g);
  R.expense = exp + R.hostSpend + R.spaceSpend + R.milUpkeep + R.fundContrib + R.interest + R.importCost + R.upkeep + R.pensions + R.ubi;
  R.projectSpend = g.R?.projectSpend || 0;
  R.balance = R.revenue - R.expense - R.projectSpend;

  g.R = R;
  buildStats(g, pop, gdp);
}

function buildStats(g, pop, gdp) {
  const cs = g.cities;
  const w = (f) => sum(cs.map((c) => f(c) * c.d.pop)) / Math.max(1, pop);
  const bands = [0, 0, 0, 0, 0];
  cs.forEach((c) => c.bands.forEach((b, i) => (bands[i] += b)));
  const totalDemand = sum(cs.map((c) => c.d.energyDemand)), totalSupply = sum(cs.map((c) => c.d.energySupply));
  const labor = sum(cs.map((c) => c.d.labor)), employed = sum(cs.map((c) => c.d.employed));
  g.stats = {
    pop, bands, gdpAnnual: gdp * 12, gdpPc: pop ? (gdp * 12 * 1e6) / pop : 0,
    labor, employed, unemployment: labor ? 1 - employed / labor : 0,
    homeless: sum(cs.map((c) => c.d.homeless)),
    literacy: clamp(0.4 + 0.58 * w((c) => c.edu), 0, 0.99), lifeExp: 45 + 40 * w((c) => c.health),
    avgHealth: w((c) => c.health), avgEdu: w((c) => c.edu), avgHappy: w((c) => c.happiness),
    energyDemand: totalDemand, energySupply: totalSupply, gridLoad: totalSupply ? totalDemand / totalSupply : 1,
    foodDemand: sum(cs.map((c) => c.d.foodDemand)), foodSupply: sum(cs.map((c) => c.d.foodSupply)),
    fed: w((c) => c.d.fed), pollution: w((c) => c.d.pollution),
    rpRate: researchRate(g),
  };
  g.stats.hdi = PO.hdiNow(g).hdi;
}

export function researchRate(g) {
  const cs = g.cities;
  const uni = sum(cs.map((c) => c.buildings.university || 0)), tp = sum(cs.map((c) => c.buildings.techpark || 0));
  const extra = g.econ ? X.megaEff(g, 'rp') + X.companyPerk(g, 'rp') + (g.world?.m?.rp || 0) : 0;
  return (g.budget.science * 1.5 + uni * 1.0 + tp * 0.7 + extra) * (0.8 + (g.stats?.avgEdu ?? 0.45) * 0.4) * (1 + techMult(g, 'rpPct') + PO.reformEff(g, 'rpPct'));
}

export const maxActive = (g) => 3 + g.eraIdx + techMult(g, 'slots');
export const creditLimit = (g) => Math.max(500, g.R.revenue * 4);

// ---------- projects ----------
export function buildingCost(g, defId) {
  const b = BUILDINGS[defId];
  let cost = b.cost;
  if (defId === 'solar') cost *= 1 - (g.techs.solar ? 0.2 : 0);
  return Math.round(cost * CONST.costScale * (1 + 0.4 * (costLevel(g) - 1)));
}
export function canQueueBuilding(g, defId, cityId) {
  const c = cityById(g, cityId), b = BUILDINGS[defId];
  if (!c || !b) return 'Unknown';
  if (b.only && !b.only.includes(c.arch)) return `Only in ${b.only.map((a) => ARCH[a].name).join(' / ')}`;
  if (b.tech && !g.techs[b.tech]) return `Needs ${TECHS[b.tech].name}`;
  if (b.coastal && !c.coastal) return 'Needs a coastal site';
  if (b.site === 'hydro' && !(c.site?.hydro > 0)) return 'No suitable river or dam site here';
  if (b.site === 'geo' && !c.site?.geo) return 'No geothermal activity here';
  if (b.site === 'mountain') { const t = terrainAt(c.x, c.y); if (!(t.nearMountain || t.mountain)) return 'Needs mountains nearby'; }
  if (b.site === 'wild') { const t = terrainAt(c.x, c.y); if (!(t.forest > 0.25 || t.nearMountain || t.nearLake)) return 'Needs forest, lake or mountains nearby'; }
  if (b.mine) {
    const dep = c.deposits?.[b.mine];
    if (!dep || !dep.known) return `Needs a surveyed ${FUELS[b.mine].name.toLowerCase()} deposit`;
    if (dep.amt <= 1) return 'Deposit exhausted';
  }
  if (b.max && (c.buildings[defId] || 0) + g.projects.filter((p) => p.kind === 'building' && p.defId === defId && p.cityId === cityId).length >= b.max) return 'Already has one';
  if (b.unique && g.cities.some((x) => (x.buildings[defId] || 0) > 0) || b.unique && g.projects.some((p) => p.kind === 'building' && p.defId === defId)) return 'Only one in the nation';
  if (b.era && g.eraIdx < b.era) return `Needs the ${ERAS[b.era].name} era`;
  if (b.needs?.some((k) => !(c.buildings[k] > 0))) return `Needs ${b.needs.map((k) => (/^[aeiou]/i.test(BUILDINGS[k].name) ? 'an ' : 'a ') + BUILDINGS[k].name.toLowerCase()).join(' and ')} in this city`;
  if (b.requires?.some((k) => !g.cities.some((x) => x.buildings[k] > 0))) return `Build the ${b.requires.map((k) => BUILDINGS[k].name.toLowerCase()).join(' and ')} first`;
  if (b.minPop && sum(c.bands) < b.minPop) return `Needs ${Math.round(b.minPop / 1000)}k people`;
  if (slotsUsed(g, c) >= slotCap(c)) return 'No free development slots';
  return null;
}
function addProject(g, p) {
  const proj = { id: g.nextId++, state: 'queued', spent: 0, ramp: 1, protected: false, autoPaused: false, stalled: 0, paused: 0, ...p };
  g.projects.push(proj);
  return proj;
}
export function queueBuilding(g, defId, cityId) {
  const why = canQueueBuilding(g, defId, cityId);
  if (why) return why;
  const c = cityById(g, cityId), b = BUILDINGS[defId];
  addProject(g, { kind: 'building', defId, cityId, name: `${b.name} · ${c.name}`, cost: buildingCost(g, defId), months: b.months });
  return null;
}
export const upgradeCost = (g, c, what) => Math.round(BUILDINGS[what].cost * (1 + (c.up?.[what] || 0)) * 1.2 * CONST.costScale * (1 + 0.4 * (costLevel(g) - 1)));
export function syncGeo(g) { ANNEXED.clear(); for (const id of g.territory?.annexed || []) ANNEXED.add(id); }
// war spoils: the next unclaimed territory becomes ours, with a new city on it
export function annexTerritory(g, foe) {
  const free = (x) => !g.territory.annexed.includes(x.id);
  const t = TERRITORIES.filter((x) => x.land && x.nation === foe).find(free) || (PROVINCES.some((x) => x.nation === foe) ? null : [3, 4, 0, 1, 2].map((i) => TERRITORIES[i]).find(free));
  if (!t) return null;
  g.territory.annexed.push(t.id); syncGeo(g);
  const id = 'c' + g.nextId++;
  const city = makeCity(id, { name: t.name.replace('The ', ''), arch: t.arch, x: Math.round(t.cx), y: Math.round(t.cy), pop: t.pop, edu: 0.3, housing: 1.3, buildings: { housing: 1, ...(t.arch === 'resort' ? { port: 1 } : {}) }, deposits: t.arch === 'industrial' ? { ore: { amt: 40000, known: true }, minerals: { amt: 12000, known: false } } : t.arch === 'agri' ? { cement: { amt: 30000, known: true }, ore: { amt: 15000, known: false } } : t.arch === 'alpine' ? { minerals: { amt: 7000, known: false } } : {} });
  city.site = { wind: 1.1, sun: 1, hydro: 0, geo: false };
  g.cities.push(city);
  const near = g.cities.filter((c) => c.id !== id).sort((a, b) => dist(a, city) - dist(b, city))[0];
  g.links.push(mkLink(near.id, id)); numberLinks(g);
  if (t.land) CP.onAnnex(g, t, city);
  logEv(g, `🏴 ${t.name} is annexed. Our borders grow: a new city is founded there, linked to ${near.name}.`, 'good');
  return city;
}
function removeCity(g, id) {
  g.cities = g.cities.filter((c) => c.id !== id);
  g.links = g.links.filter((l) => l.a !== id && l.b !== id);
  g.projects = g.projects.filter((p) => p.cityId !== id && p.a !== id && p.b !== id);
  g.effects = g.effects.filter((e) => e.cityId !== id);
  numberLinks(g);
}
export function loseProvince(g, provId, why) {
  const o = g.occ?.[provId], t = TERRITORIES.find((x) => x.id === provId);
  g.territory.annexed = g.territory.annexed.filter((i) => i !== provId); syncGeo(g);
  if (o) removeCity(g, o.city);
  delete g.occ[provId];
  g.approval = Math.max(0, g.approval - 4);
  logEv(g, `🏴 ${t.name} is lost. ${why}`, 'bad');
}
export const setGarrison = (g, id, lvl) => CP.setGarrison(g, id, lvl);
export const resupplyAct = (g) => CP.resupply(g, costLevel(g));
export function demolish(g, cityId, defId) {
  const c = cityById(g, cityId), b = BUILDINGS[defId];
  if (!c || !b || !(c.buildings[defId] > 0)) return 'Nothing to demolish';
  if (b.unique) return 'Landmarks cannot be demolished';
  c.buildings[defId]--;
  if (c.buildings[defId] <= 0) delete c.buildings[defId];
  g.treasury += Math.round(buildingCost(g, defId) * 0.2);
  logEv(g, `${b.name} demolished in ${c.name} (20% of cost recovered).`, 'info');
  return null;
}
export function queueUpgrade(g, cityId, what) {
  const c = cityById(g, cityId), lvl = c?.up?.[what] || 0;
  if (!c || !['port', 'airport'].includes(what)) return 'Cannot upgrade that';
  if (!(c.buildings[what] > 0)) return `${c.name} has no ${BUILDINGS[what].name.toLowerCase()}`;
  if (lvl >= 3) return 'Already at the maximum level';
  if (g.projects.some((p) => p.kind === 'upgrade' && p.cityId === cityId && p.what === what)) return 'An upgrade is already queued';
  addProject(g, { kind: 'upgrade', cityId, what, name: `Upgrade ${BUILDINGS[what].name.toLowerCase()} · ${c.name} (L${lvl + 1})`, cost: upgradeCost(g, c, what), months: 10 + 4 * lvl });
  return null;
}
export const declareWarAct = (g, foe, goal, targetCell = null) => { if (g.mil.war) return 'Already at war'; if (!RG.isRepublic(g)) return ML.declareWar(g, { rnd: () => rnd(g), logEv }, foe || ML.rivalId(), goal || 'province', targetCell); return PA.draft(g, { kind: 'war', foe: foe || ML.rivalId(), goal: goal || 'province', targetCell }) || 'War resolution drafted: Parliament must vote.'; };
export const setProcAct = (g, patch) => ML.setProc(g, patch);
export const joinBlocAct = (g, id) => AT.joinBloc(g, id, costLevel(g));
export const leaveBlocAct = (g) => AT.leaveBloc(g);
export const setOrderAct = (g, th, o) => ML.setOrder(g, th, o);
export const setAllocAct = (g, th, v) => ML.setAlloc(g, th, v);
export const ceasefireAct = (g) => ML.ceasefire(g, { rnd: () => rnd(g), logEv }, costLevel(g));
export function renameCity(g, id, name) {
  const c = cityById(g, id), n = String(name || '').trim().replace(/\s+/g, ' ');
  if (!c) return 'Unknown city';
  if (n.length < 2 || n.length > 24) return 'Names need 2 to 24 characters.';
  if (g.cities.some((x) => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) return 'Another city already has that name.';
  g.usedNames = g.usedNames.filter((x) => x !== c.name); g.usedNames.push(n);
  c.name = n; return null;
}
export function setTargetHexAct(g, cell) {
  const w = g.mil?.war; if (!w) return 'Not at war';
  const o = g.atlas?.owner?.[cell], foeId = o > 0 ? AT.ATLAS_IDS[o] : null;
  if (!foeId || !w.enemies.includes(foeId)) return 'Pick a hex held by an enemy in this war.';
  const adj = AT.neighbours(cell).some((n) => g.atlas.owner[n] === 0);
  const coastal = AT.neighbours(cell).length < 6 || AT.neighbours(cell).some((n) => g.atlas.owner[n] < 0);
  if (!adj && !coastal) return 'That hex is inland behind the enemy front; capture a border or coastal hex first.';
  w.targetCell = cell;
  return null;
}
export function captureHexAct(g, cellArg = null, free = false, quiet = false) {
  const w = g.mil?.war; if (!free && !w) return 'Not at war';
  const cell = cellArg ?? w?.targetCell;
  if (cell == null) return 'Select a target enemy hex first.';
  const o = g.atlas?.owner?.[cell], foeId = o > 0 ? AT.ATLAS_IDS[o] : null;
  if (!foeId || (!free && !w.enemies.includes(foeId))) return 'Target hex is not held by an enemy.';
  if (!free) {
    const adj = AT.neighbours(cell).some((n) => g.atlas.owner[n] === 0);
    const coastal = AT.neighbours(cell).length < 6 || AT.neighbours(cell).some((n) => g.atlas.owner[n] < 0);
    if (!adj && !coastal) return 'Target hex is not reachable by land or sea.';
    if (!adj && (w.sea || 0) <= 10) return 'Need sea control (> 10) for an amphibious landing.';
    if ((w.f || 0) < 15) return `Need front-line momentum ≥ 15 to capture (now ${Math.round(w.f || 0)}).`;
    if ((w.supply ?? 75) < 15) return 'Supply lines too low (< 15%). Resupply first.';
    w.f = Math.max(0, (w.f || 0) - 20);
    w.supply = Math.max(0, (w.supply ?? 75) - 12);
    w.targetCell = null;
  }
  const ec = AT.enemyCityAt(g, cell);
  if (w && !free) { w.caps = (w.caps || 0) + 1; if (cell === AT.capitalCell(foeId)) w.capital = true; }
  g.atlas.owner[cell] = 0;
  g.atlas.colonies = (g.atlas.colonies || 0) + 1;
  g.threat = Math.min(95, g.threat + 3);

  if (ec && !g.cities.some((c) => c.cell === cell)) {
    const [cx, cy] = AT.cellXY(cell);
    const gx = Math.round(200 + ((cx + 0.9 - 51.6) / 12.8) * 1260);
    const gy = Math.round(150 + ((cy + 1 - 11.7) / 8.1) * 800);
    const id = 'c' + g.nextId++;
    const name = g.cities.some((c) => c.name === ec.name) ? `${ec.name} (${WD.COUNTRIES[foeId].name})` : ec.name;
    const city = makeCity(id, {
      name, arch: ec.arch, x: gx, y: gy, cell, coastal: ec.coastal, pop: ec.pop, edu: 0.35, housing: 1.2,
      buildings: { housing: 1, school: 1, ...(ec.coastal ? { port: 1 } : { factory: 1 }) },
    });
    g.cities.push(city);
    const near = g.cities.filter((c) => c.id !== id).sort((a, b) => dist(a, city) - dist(b, city))[0];
    if (near) { g.links.push(mkLink(near.id, id)); numberLinks(g); }
    logEv(g, `🏴 Captured ${name} from ${WD.COUNTRIES[foeId].name}! The city is now under Aurelian control.`, 'good');
  } else {
    if (!quiet) logEv(g, `🏴 Captured a hex from ${WD.COUNTRIES[foeId].name}. It is now a free land plot for a new city.`, 'good');
  }

  // taking the capital means taking the whole country: every remaining hex and town falls
  if (cell === AT.capitalCell(foeId) && !quiet) {
    const rest = AT.regionsOf(g, foeId); for (const c2 of rest) captureHexAct(g, c2, true, true);
    logEv(g, `🏛️ The fall of ${WD.COUNTRIES[foeId].name}'s capital ends the state. All ${rest.length + 1} of its regions are now Aurelian.`, 'good');
    if (w) w.capital = true;
  }
  if (AT.regionsOf(g, foeId).length === 0 && g.atlas.a[foeId].alive) {
    g.atlas.a[foeId].alive = false;
    logEv(g, `🏳️ ${WD.COUNTRIES[foeId].name} has lost all territory!`, 'good');
  }
  return null;
}
export function promoteTourism(g) { return TR.promote(g, costLevel(g)); }
export function queueCompany(g, coId, cityId) {
  const city = cityById(g, cityId), why = X.companyBlock(g, coId, city);
  if (why) return why;
  const co = X.COMPANIES[coId];
  addProject(g, { kind: 'company', coId, cityId, name: `Court ${co.name} · ${city.name}`, cost: X.courtCost(g, coId), months: 6 });
  return null;
}
export const linkTypeName = (l) => LINK_TYPES[l.type || 'road'].name;
export const linkUpgradeCost = (g, l) => Math.round((30 + dist(cityById(g, l.a), cityById(g, l.b)) * 0.45 * l.level) * CONST.costScale * LINK_TYPES[l.type || 'road'].up);
export function queueLinkUpgrade(g, linkId) {
  const l = g.links.find((x) => x.id === linkId);
  if (!l) return 'Unknown link';
  if (l.type === 'air') return 'Air routes cannot be upgraded';
  if (g.projects.some((p) => p.kind === 'link' && p.linkId === linkId)) return 'Already queued';
  if (l.level >= 4) return 'Max level';
  const a = cityById(g, l.a), b = cityById(g, l.b);
  addProject(g, { kind: 'link', linkId, name: `Upgrade ${linkTypeName(l)} ${a.name} ↔ ${b.name} (L${l.level + 1})`, cost: linkUpgradeCost(g, l), months: 10 + l.level * 2 });
  return null;
}
export function linkTerrain(g, type, aId, bId) {
  if (type === 'air') return { mult: 1, notes: [] };
  const a = cityById(g, aId), b = cityById(g, bId);
  return routeTerrain(a.x, a.y, b.x, b.y);
}
export function linkBuildCost(g, type, aId, bId) {
  const T = LINK_TYPES[type];
  return Math.round((T.build[0] + T.build[1] * dist(cityById(g, aId), cityById(g, bId))) * CONST.costScale * linkTerrain(g, type, aId, bId).mult);
}
const samePair = (x, a, b) => (x.a === a && x.b === b) || (x.a === b && x.b === a);
export function canBuildLink(g, type, aId, bId) {
  if (!LINK_TYPES[type]) return 'Unknown route type';
  if (!aId || !bId || aId === bId) return 'Choose two different cities';
  if (g.links.some((l) => (l.type || 'road') === type && samePair(l, aId, bId))) return 'That route already exists';
  if (g.projects.some((p) => p.kind === 'newlink' && p.linkType === type && samePair(p, aId, bId))) return 'Already queued';
  if (type === 'air') for (const id of [aId, bId]) { const c = cityById(g, id); if (!(c.buildings.airport > 0)) return `${c.name} needs an international airport first`; }
  return null;
}
export function queueNewLink(g, type, aId, bId) {
  const why = canBuildLink(g, type, aId, bId);
  if (why) return why;
  const T = LINK_TYPES[type];
  addProject(g, { kind: 'newlink', linkType: type, a: aId, b: bId, name: `New ${T.name}: ${cityById(g, aId).name} ↔ ${cityById(g, bId).name}`, cost: linkBuildCost(g, type, aId, bId), months: T.months });
  return null;
}
export const gridUpgradeCost = (g) => Math.round(160 * g.gridLevel * CONST.costScale);
export function queueGridUpgrade(g) {
  if (g.projects.some((p) => p.kind === 'grid')) return 'Already queued';
  if (g.gridLevel >= 4) return 'Max level';
  addProject(g, { kind: 'grid', name: `National grid upgrade (L${g.gridLevel + 1})`, cost: gridUpgradeCost(g), months: 16 });
  return null;
}
export function cityHexes(g) {
  const m = {};
  for (const c of g.cities) m[hexAt(c.x, c.y).id] = c.id;
  for (const p of g.projects) if (p.kind === 'city') m[hexAt(p.site.x, p.site.y).id] = 'pending';
  return m;
}
// a site is always a whole hex: one city per hex, and only on land we hold
export function siteInfo(g, x, y, cell = null) {
  const nearest = g.cities.reduce((best, c) => (!best || dist(c, { x, y }) < dist(best, { x, y }) ? c : best), null);
  if (cell != null && g.atlas?.owner) {
    const o = g.atlas.owner[cell];
    if (o !== 0) {
      const id = o > 0 ? AT.ATLAS_IDS[o] : null;
      return { ok: false, why: id ? `This hex belongs to ${AT.aName(id)}.` : 'That hex is open sea.' };
    }
    const used = new Set();
    for (const c of g.cities) if (c.cell != null) used.add(c.cell);
    for (const p of g.projects) if (p.kind === 'city' && p.site?.cell != null) used.add(p.site.cell);
    if (used.has(cell)) return { ok: false, why: 'This hex already holds a city.' };
    const coastal = AT.neighbours(cell).length < 6 || AT.neighbours(cell).some((n) => g.atlas.owner[n] < 0);
    return { ok: true, hex: 'a' + cell, cell, site: { x, y, cell }, coastal, terrain: terrainAt(x, y), nearest, d: dist(nearest, { x, y }), free: freeHexes(g) };
  }
  const h = hexAt(x, y), hx = h.x, hy = h.y;
  if (!insideCountry(hx, hy)) { const nb = inNeighbour(hx, hy); return { ok: false, why: nb ? `This hex belongs to ${NEIGHBOURS[nb].name}. Win it in war.` : 'That hex is open sea.' }; }
  if (inLake(hx, hy)) return { ok: false, why: 'That hex is a lake.' };
  if (cityHexes(g)[h.id]) return { ok: false, why: 'This hex already holds a city.' };
  return { ok: true, hex: h.id, site: { x: hx, y: hy }, coastal: isCoastal(hx, hy), terrain: terrainAt(hx, hy), nearest, d: dist(nearest, { x: hx, y: hy }), free: freeHexes(g) };
}
export function freeHexes(g) {
  if (g?.atlas?.owner) {
    const owned = g.atlas.owner.filter((o) => o === 0).length;
    const used = g.cities.length + g.projects.filter((p) => p.kind === 'city').length;
    return Math.max(0, owned - used);
  }
  const used = cityHexes(g); return allHexes().filter((h) => insideCountry(h.x, h.y) && !inLake(h.x, h.y) && !used[h.id]).length;
}
export const ownedHexes = (g) => (g?.atlas?.owner ? g.atlas.owner.filter((o) => o === 0).length : allHexes().filter((h) => insideCountry(h.x, h.y)).length);
export function terrainText(info) {
  const t = info.terrain, out = [info.coastal ? 'coastal' : 'inland'];
  if (t.mountain) out.push('in the mountains');
  if (t.nearRiver) out.push('on a river');
  if (t.nearLake && !t.nearRiver) out.push('by a lake');
  if (t.forest > 0.3) out.push('forested');
  if (t.desert) out.push('desert');
  return out.join(', ');
}
export const cityFoundCost = (info) => Math.round((CONST.cityFoundCost + info.d * 0.5) * CONST.costScale);
export const surveyCost = () => Math.round(40 * CONST.costScale);
export function queueSurvey(g, cityId) {
  const c = cityById(g, cityId);
  if (!c) return 'Unknown city';
  if (c.surveyed) return 'Already surveyed';
  if (g.projects.some((p) => p.kind === 'survey' && p.cityId === cityId)) return 'Already queued';
  addProject(g, { kind: 'survey', cityId, name: `Geological survey · ${c.name}`, cost: surveyCost(), months: 6 });
  return null;
}
export function queueNewCity(g, site, name, arch) {
  const info = siteInfo(g, site.x, site.y, site.cell ?? null);
  if (!info.ok) return info.why;
  if (arch === 'port' && !info.coastal) return 'Ports need a coastal site.';
  if (arch === 'resort' && !info.coastal) return 'A beach resort needs a coastal site.';
  if (arch === 'alpine' && !(info.terrain.nearMountain || info.terrain.mountain)) return 'A mountain resort needs mountains nearby.';
  g.usedNames.push(name);
  addProject(g, { kind: 'city', name: `Found ${name} (${ARCH[arch].name})`, cost: cityFoundCost(info), months: CONST.cityFoundMonths, site: { x: info.site.x, y: info.site.y, cell: info.cell ?? null, coastal: info.coastal, name, arch, nearestId: info.nearest.id } });
  return null;
}
export const nextCityName = (g) => CITY_NAMES.find((n) => !g.usedNames.includes(n)) || `New City ${g.usedNames.length + 1}`;

export function pauseProject(g, id) { const p = g.projects.find((x) => x.id === id); if (p && (p.state === 'active' || p.state === 'stalled' || p.state === 'queued')) { p.state = 'paused'; p.autoPaused = false; } }
export function resumeProject(g, id) { const p = g.projects.find((x) => x.id === id); if (p && p.state === 'paused') { p.state = 'queued'; p.autoPaused = false; p.ramp = 0.4; } }
export function cancelProject(g, id) {
  const i = g.projects.findIndex((x) => x.id === id);
  if (i < 0) return;
  const p = g.projects[i];
  g.treasury += p.spent * 0.25;
  if (p.kind === 'city') g.usedNames = g.usedNames.filter((n) => n !== p.site.name);
  g.projects.splice(i, 1);
  logEv(g, `Cancelled "${p.name}". 25% of the $${Math.round(p.spent)}M spent was recovered.`, 'bad');
}
export function moveProject(g, id, dir) {
  const i = g.projects.findIndex((x) => x.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= g.projects.length) return;
  [g.projects[i], g.projects[j]] = [g.projects[j], g.projects[i]];
}
export function toggleProtect(g, id) { const p = g.projects.find((x) => x.id === id); if (p) p.protected = !p.protected; }

function completeProject(g, p) {
  g.completed++;
  if (p.kind === 'building') {
    const c = cityById(g, p.cityId);
    c.buildings[p.defId] = (c.buildings[p.defId] || 0) + 1;
    logEv(g, `Completed: ${p.name}.`, 'good');
    const od = BUILDINGS[p.defId].onDone;
    if (od === 'olympics') { g.effects.push({ id: 'olympics', label: 'Olympic Games', months: 12, total: 12, mods: { serviceMult: 1.8 }, add: { happy: 6 }, kind: 'good' }); g.approval = Math.min(100, g.approval + 8); logEv(g, `The Olympic Games open in ${c.name}! Visitors pour in and the whole nation celebrates.`, 'good'); }
    if (od === 'expo') { g.effects.push({ id: 'expo', label: 'World Expo', months: 8, total: 8, mods: { exportMult: 1.25, serviceMult: 1.3 }, kind: 'good' }); logEv(g, `The World Expo opens in ${c.name}: export orders flood in.`, 'good'); }
  } else if (p.kind === 'upgrade') {
    const c = cityById(g, p.cityId); c.up = { port: 0, airport: 0, ...(c.up || {}) }; c.up[p.what]++;
    logEv(g, `${BUILDINGS[p.what].name} in ${c.name} upgraded to level ${c.up[p.what]}.`, 'good');
  } else if (p.kind === 'company') {
    g.econ.co[p.coId] = { state: 'domestic', cityId: p.cityId, since: g.tick, unrest: 0 };
    logEv(g, `${X.COMPANIES[p.coId].name} opens its Aurelian headquarters in ${cityById(g, p.cityId).name}: ${X.COMPANIES[p.coId].jobs.toLocaleString('en-US')} jobs.`, 'good');
  } else if (p.kind === 'link') {
    const l = g.links.find((x) => x.id === p.linkId); l.level++;
    logEv(g, `Completed: ${p.name}.`, 'good');
  } else if (p.kind === 'survey') {
    const c = cityById(g, p.cityId);
    c.surveyed = true;
    const found = Object.keys(c.deposits).filter((f) => !c.deposits[f].known);
    found.forEach((f) => (c.deposits[f].known = true));
    logEv(g, found.length ? `Survey of ${c.name} found: ${found.map((f) => `${FUELS[f].name.toLowerCase()} (${Math.round(c.deposits[f].amt).toLocaleString('en-US')} ${FUELS[f].unit})`).join(', ')}.` : `Survey of ${c.name} found no new fuel deposits.`, found.length ? 'good' : 'info');
  } else if (p.kind === 'newlink') {
    g.links.push(mkLink(p.a, p.b, p.linkType)); numberLinks(g);
    logEv(g, `Completed: ${p.name}.`, 'good');
  } else if (p.kind === 'grid') {
    g.gridLevel++; logEv(g, `National grid upgraded to level ${g.gridLevel}.`, 'good');
  } else if (p.kind === 'city') {
    const s = p.site, id = 'c' + g.nextId++;
    const city = makeCity(id, { name: s.name, arch: s.arch, x: s.x, y: s.y, cell: s.cell ?? null, coastal: s.coastal, pop: 25000, edu: 0.4, housing: 1.6, newBonus: 12, buildings: s.arch === 'port' ? { port: 1 } : {} });
    const t = terrainAt(s.x, s.y);
    city.site = { wind: +(0.75 + rnd(g) * 0.5 + (city.coastal ? 0.25 : 0) + (t.mountain ? 0.1 : 0) - (t.forest > 0.3 ? 0.1 : 0)).toFixed(2), sun: +(0.85 + rnd(g) * 0.35 + (t.desert ? 0.1 : 0) - (t.forest > 0.3 ? 0.05 : 0)).toFixed(2), hydro: t.nearRiver ? +(0.5 + rnd(g) * 0.9).toFixed(2) : t.nearLake ? +(0.3 + rnd(g) * 0.4).toFixed(2) : 0, geo: t.volcanic ? rnd(g) < 0.6 : t.mountain ? rnd(g) < 0.3 : rnd(g) < 0.04 };
    const ch = s.arch === 'energy' ? 0.55 : 0.18, size = { minerals: [2500, 12000], cement: [15000, 60000], ore: [8000, 30000], coal: [6000, 25000], oil: [20000, 80000], gas: [3000, 9000], uranium: [100, 300], timber: [8000, 30000], copper: [2500, 9000] };
    for (const f in FUELS) if (FUELS[f].mineId && rnd(g) < ch) city.deposits[f] = { amt: Math.round(size[f][0] + rnd(g) * (size[f][1] - size[f][0])), known: false };
    g.cities.push(city);
    g.links.push(mkLink(s.nearestId, id)); numberLinks(g);
    logEv(g, `${s.name} has been founded, connected by road to ${cityById(g, s.nearestId).name}.`, 'good');
  }
}

function updateProjects(g, cash, dt = 1) {
  // auto-pause rules
  const ap = g.autoPause;
  if (ap.enabled) {
    const bad = cash < ap.treasuryMin || g.approval < ap.approvalMin;
    if (bad) {
      let n = 0;
      for (const p of g.projects) if (!p.protected && (p.state === 'active' || p.state === 'stalled' || p.state === 'queued')) { p.state = 'paused'; p.autoPaused = true; n++; }
      if (n) logEv(g, `Auto-pause: ${n} project(s) paused (cash or approval below your limits).`, 'bad');
    } else if (cash > ap.treasuryMin * 1.3 && g.approval > ap.approvalMin + 3) {
      let n = 0;
      for (const p of g.projects) if (p.autoPaused) { p.state = 'queued'; p.autoPaused = false; p.ramp = 0.4; n++; }
      if (n) logEv(g, `Auto-resume: ${n} project(s) restarting.`, 'good');
    }
  }
  // promote queued
  let slots = maxActive(g) - g.projects.filter((p) => p.state === 'active' || p.state === 'stalled').length;
  for (const p of g.projects) if (slots > 0 && p.state === 'queued') { p.state = 'active'; slots--; }

  let spend = 0;
  const done = [];
  for (const p of g.projects) {
    if (p.state === 'active' || p.state === 'stalled') {
      const pay = Math.min((p.cost / p.months) * p.ramp * dt * (p.kind === 'building' || p.kind === 'link' ? 0.6 + 0.4 * buildF(g) : 1), p.cost - p.spent);
      if (cash >= pay) {
        cash -= pay; spend += pay; p.spent += pay; p.state = 'active'; p.ramp = Math.min(1, p.ramp + 0.2 * dt);
        if (p.spent >= p.cost - 0.01) done.push(p);
      } else { p.state = 'stalled'; p.stalled++; p.cost *= 1 + 0.002 * dt; }
    } else if (p.state === 'paused') {
      const hold = (p.cost / p.months) * 0.08 * dt;
      if (p.spent > 0) { cash -= hold; spend += hold; p.cost *= 1 + 0.004 * dt; }
      p.paused++;
    }
  }
  for (const p of done) { g.projects.splice(g.projects.indexOf(p), 1); completeProject(g, p); }
  g.R.projectSpend = spend / dt; // shown as a per-month rate
  return cash;
}

// ---------- events ----------
const EVENTS = [
  { id: 'drought', w: 0.4, ok: (g) => g.cities.some((c) => c.arch === 'agri'), make: (g) => { const c = pick(g, g.cities.filter((c) => c.arch === 'agri')); return { cityId: c.id, months: 6, mods: { foodMult: 0.65 }, kind: 'bad', label: 'Drought', text: `Drought hits ${c.name}: harvests fall by a third for months.` }; } },
  { id: 'heat', w: 1, ok: () => true, make: () => ({ months: 3, mods: { energyDemandMult: 1.25 }, kind: 'bad', label: 'Heatwave', text: 'A heatwave strains the grid: energy demand +25% for 3 months.' }) },
  { id: 'strike', w: 1, ok: (g) => g.cities.some((c) => c.buildings.port > 0), make: (g) => { const c = pick(g, g.cities.filter((c) => c.buildings.port > 0)); return { cityId: c.id, months: 3, mods: { tradeMult: 0.4 }, kind: 'bad', label: 'Port strike', text: `Dockworkers strike in ${c.name}: trade capacity falls 60%.` }; } },
  { id: 'fire', w: 1, ok: (g) => g.cities.some((c) => c.buildings.factory > 0), make: (g) => { const c = pick(g, g.cities.filter((c) => c.buildings.factory > 0)); return { cityId: c.id, months: 4, mods: { goodsMult: 0.5 }, kind: 'bad', label: 'Factory fire', text: `A major fire cuts factory output in ${c.name} by half.` }; } },
  { id: 'flood', w: 0.4, ok: (g) => g.links.length > 0, make: (g) => { const l = pick(g, g.links); l.cond = Math.max(0.3, l.cond - 0.35); const a = cityById(g, l.a), b = cityById(g, l.b); return { months: 0, mods: {}, kind: 'bad', label: 'Flood', text: `Floods wash out the ${a.name}–${b.name} route. Capacity drops until repaired.` }; } },
  { id: 'minecollapse', w: 0.6, ok: (g) => g.cities.some((c) => (c.buildings.coalmine || 0) + (c.buildings.oilwell || 0) + (c.buildings.gaswell || 0) > 0), make: (g) => { const c = pick(g, g.cities.filter((c) => (c.buildings.coalmine || 0) + (c.buildings.oilwell || 0) + (c.buildings.gaswell || 0) > 0)); return { cityId: c.id, months: 5, mods: { mineMult: 0.5 }, kind: 'bad', label: 'Mining accident', text: `An accident halts half of the mines and wells in ${c.name} for 5 months.` }; } },
  { id: 'dryspell', w: 0.6, ok: (g) => g.cities.some((c) => c.buildings.hydro > 0), make: () => ({ months: 6, mods: { hydroMult: 0.55 }, kind: 'bad', label: 'Dry spell', text: 'A dry spell shrinks river flows: hydro output falls 45% for 6 months.' }) },
  { id: 'recession', w: 0.7, ok: () => true, make: () => ({ months: 12, mods: { exportMult: 0.7 }, kind: 'bad', label: 'Global recession', text: 'Global recession: export prices fall 30% for a year.' }) },
  { id: 'boom', w: 0.8, ok: (g) => g.cities.some((c) => c.buildings.techpark > 0), make: () => ({ months: 8, mods: { serviceMult: 1.4 }, kind: 'good', label: 'Tech boom', text: 'A global tech boom lifts service exports by 40% for 8 months.' }) },
  { id: 'pandemic', w: 0.5, ok: () => true, make: () => ({ months: 8, mods: { deathMult: 1.3, outputMult: 0.94 }, kind: 'bad', label: 'Pandemic', text: 'An epidemic spreads: deaths up 30% and output down 6% for 8 months.' }) },
  { id: 'fuel', w: 0.8, ok: () => true, make: () => ({ months: 6, mods: { importPriceMult: 1.8 }, kind: 'bad', label: 'Import price spike', text: 'Global price spike: imported food, power and fuel cost 80% more for 6 months.' }) },
  { id: 'mktcrash', w: 0.5, ok: (g) => g.econ.stock.idx > 1.05 * (g.econ.stock.fund || 0), make: (g) => { g.econ.stock.lnI -= 0.3; return { months: 6, mods: { serviceMult: 0.8 }, add: { happy: -3 }, kind: 'bad', label: 'Market crash', text: 'Panic on the exchange: shares plunge 25%. Savings shrink and service income dips for 6 months.' }; } },
  { id: 'globalrec', w: 0.5, ok: (g) => g.tick > 24 && g.econ.cycle > -0.02, make: (g) => { g.econ.cycle -= 0.025; g.world.cycle -= 0.025; return { months: 10, mods: { exportMult: 0.8 }, kind: 'bad', label: 'Global recession', text: 'The world economy slumps. Demand for our exports falls and unemployment rises for a while.' }; } },
  { id: 'festival', w: 0.6, ok: (g) => g.tour && g.tour.now.visitors > 0, make: (g) => { g.tour.rep = Math.min(100, g.tour.rep + 6); return { months: 3, mods: { serviceMult: 1.15 }, kind: 'good', label: 'Festival season', text: 'A film and music festival goes viral. Visitor numbers jump for a few months.' }; } },
  { id: 'travelscare', w: 0.4, ok: (g) => g.tour && g.tour.now.visitors > 0, make: (g) => { g.tour.rep = Math.max(5, g.tour.rep - 10); return { months: 5, mods: { serviceMult: 0.85 }, kind: 'bad', label: 'Travel warning', text: 'Foreign governments issue travel warnings after a bad news cycle. Bookings fall for five months.' }; } },
  { id: 'rally', w: 0.6, ok: () => true, make: (g) => { g.econ.stock.lnI += 0.12; return { months: 4, mods: { serviceMult: 1.15 }, kind: 'good', label: 'Investor rally', text: 'Foreign investors pile into Aurelian shares. The market jumps and service income rises.' }; } },
  { id: 'fxattack', w: 0.5, ok: (g) => (g.econ.infl > 0.06 || g.treasury < 0) && g.econ.lf > -0.45, make: (g) => { g.econ.lf = Math.max(-1.1, g.econ.lf - 0.22); return { months: 0, mods: {}, kind: 'bad', label: 'Currency attack', text: 'Speculators dump the crown. The currency falls sharply; imports will cost more.' }; } },
  { id: 'refugees', w: 0.5, ok: () => true, make: (g) => { const c = pick(g, g.cities); const n = Math.round(30000 + rnd(g) * 50000); [1, 2, 3].forEach((k) => (c.bands[k] += n / 3)); g.approval = Math.max(0, g.approval - 1.5); return { months: 0, mods: {}, kind: 'info', label: 'Refugees', text: `Refugees from a neighbouring conflict arrive in ${c.name}: ${n.toLocaleString('en-US')} people need homes and jobs.` }; } },
  { id: 'fdi', w: 0.6, ok: (g) => g.approval > 45, make: (g) => { const v = Math.round(80 + rnd(g) * 140); g.treasury += v; return { months: 0, mods: {}, kind: 'good', label: 'Foreign investment', text: `A foreign fund buys government bonds: +$${v}M in the treasury.` }; } },
  { id: 'labour', w: 0.7, ok: (g) => g.stats.unemployment > 0.1 || g.budget.welfare < 0.8, make: (g) => { g.approval = Math.max(0, g.approval - 2); return { months: 4, mods: { outputMult: 0.96 }, kind: 'bad', label: 'General strike', text: 'Unions call a general strike over jobs and wages: output -4% for 4 months.' }; } },
  { id: 'scandal', w: 0.7, ok: (g) => g.corruption > 0.25, make: (g) => { g.approval = Math.max(0, g.approval - 4); return { months: 3, mods: {}, add: { happy: -2 }, kind: 'bad', label: 'Corruption scandal', text: 'A newspaper exposes a corruption scandal in the ministries. Approval drops 4 points.' }; } },
  { id: 'cup', w: 0.6, ok: (g) => g.cities.some((c) => c.buildings.stadium > 0 || c.buildings.sports > 0), make: (g) => { if (g.tour) g.tour.rep = Math.min(100, g.tour.rep + 4); return { months: 3, mods: { serviceMult: 1.1 }, add: { happy: 3 }, kind: 'good', label: 'National team success', text: 'The national team wins a major tournament. Streets fill with flags, spirits soar.' }; } },
  { id: 'inventor', w: 0.6, ok: (g) => g.cities.some((c) => c.arch === 'tech' || c.buildings.university > 0), make: (g) => { g.rp += 40; return { months: 0, mods: {}, kind: 'good', label: 'Invention', text: 'A homegrown inventor patents a breakthrough. +40 research points.' }; } },
  { id: 'harvestfest', w: 0.6, ok: (g) => g.cities.some((c) => c.arch === 'agri'), make: (g) => { const c = pick(g, g.cities.filter((c) => c.arch === 'agri')); return { cityId: c.id, months: 4, mods: { foodMult: 1.18 }, add: { happy: 2 }, kind: 'good', label: 'Bumper harvest', text: `A bumper harvest in ${c.name}: food output +18% for 4 months.` }; } },
  { id: 'blackoutprotest', w: 0.7, ok: (g) => g.cities.some((c) => c.d.energyFactor < 0.9), make: (g) => { const c = pick(g, g.cities.filter((c) => c.d.energyFactor < 0.9)); g.approval = Math.max(0, g.approval - 2); return { cityId: c.id, months: 3, mods: {}, add: { happy: -4 }, kind: 'bad', label: 'Blackout protests', text: `Protesters take to the streets of ${c.name} over power cuts.` }; } },
  { id: 'heroes', w: 0.5, ok: () => true, make: (g) => { g.approval = Math.min(100, g.approval + 2); return { months: 0, mods: {}, kind: 'good', label: 'National pride', text: 'Aurelian rescuers save miners trapped abroad. National pride lifts approval by 2.' }; } },
  { id: 'brain', w: 0.5, ok: (g) => g.stats.avgEdu > 0.5 && g.econ.stock.idx > 900, make: (g) => { g.econ.immig = g.econ.immig; return { months: 6, mods: { serviceMult: 1.08 }, kind: 'good', label: 'Talent returns', text: 'Skilled Aurelians return from abroad with startups and savings. Service exports +8% for 6 months.' }; } },
  { id: 'tension', w: 0.8, ok: () => true, make: (g) => { g.threat = Math.min(95, g.threat + 14); return { months: 0, mods: {}, kind: 'bad', label: 'Border tension', text: 'Tensions rise along the border. Foreign threat level jumps.' }; } },
];

function fireEvent(g) {
  const pool = EVENTS.filter((e) => e.ok(g) && !g.effects.some((x) => x.id === e.id));
  if (!pool.length) return;
  let r = rnd(g) * sum(pool.map((e) => e.w));
  let ev = pool[0];
  for (const e of pool) { r -= e.w; if (r <= 0) { ev = e; break; } }
  const eff = ev.make(g);
  logEv(g, eff.text, eff.kind);
  if (eff.months > 0) g.effects.push({ id: ev.id, label: eff.label, months: eff.months, total: eff.months, mods: eff.mods, add: eff.add, cityId: eff.cityId, kind: eff.kind });
}

// ---------- advance by dt months (default one month; the game normally steps one week = 0.25) ----------
export function tick(g, dt = 1) {
  if (g.status !== 'running') return;
  const R = g.R, cs = g.cities;
  const em = (rate) => 1 - Math.pow(1 - rate, dt); // smoothing factor that stays consistent for any step size
  const m0 = Math.floor(g.tick + 1e-9);
  g.tick += dt;
  for (let m = m0; m < Math.floor(g.tick + 1e-9); m++) { g.date.m++; if (g.date.m > 11) { g.date.m = 0; g.date.y++; } }

  // money
  let cash = g.treasury + (R.revenue - R.expense) * dt;
  const nCities = cs.length;
  cash = updateProjects(g, cash, dt);
  g.treasury = cash;
  if (g.cities.length !== nCities) { const ps = g.R.projectSpend; compute(g); g.R.projectSpend = ps; } // fresh derived stats for the new city

  // research
  g.rp += researchRate(g) * dt;

  // slow national drift
  const avgEdu = g.stats.avgEdu;
  const corrT = 0.34 - 0.18 * avgEdu + PA.cabinetCorruption(g) - 0.04 * PA.mEff(g, 'interior') + techMult(g, 'corruption') + X.megaEff(g, 'corrupt') + PO.reformEff(g, 'corrupt');
  g.corruption += (clamp(corrT, 0.05, 0.6) - g.corruption) * em(0.02);
  g.gridCond += (clamp(0.3 + 0.7 * g.budget.utilities, 0.3, 1) - g.gridCond) * em(0.04);
  for (const l of g.links) l.cond += (clamp(0.3 + 0.7 * g.budget.transport, 0.3, 1) - l.cond) * em(0.04);

  // defense / threat
  const barracks = sum(cs.map((c) => c.buildings.barracks || 0));
  g.defense = clamp(techMult(g, 'defense') + PO.reformEff(g, 'defense') + 40 * g.budget.defense + 6 * barracks + X.megaEff(g, 'defense') + (g.mil ? ML.powerBonus(g) * (1 + 0.2 * PA.mEff(g, 'defense')) : 0), 0, 260);
  g.threat = clamp(g.threat + (WD.threatBase(g) + PO.reformEff(g, 'threat') - g.threat) * em(0.03) + (rnd(g) - 0.5) * 3 * Math.sqrt(dt), 10, 95);
  if (g.defense < g.threat && rnd(g) < ((g.threat - g.defense) / 150) * dt) {
    g.treasury -= 20; g.approval = Math.max(0, g.approval - 2.5);
    logEv(g, 'Border incident: your weak defenses invite provocation. -$20M, approval down.', 'bad');
  }

  // events
  for (const e of g.effects) e.months -= dt;
  for (const e of g.effects.filter((x) => x.months <= 1e-9)) logEv(g, `${e.label} has ended.`, 'info');
  g.effects = g.effects.filter((e) => e.months > 1e-9);
  if (rnd(g) < CONST.eventChance * DIFFS[g.diff ?? 1].ev * dt) fireEvent(g);

  // city dynamics
  for (const c of cs) {
    const d = c.d, hunger = 1 - d.fed, homelessRate = d.pop ? d.homeless / d.pop : 0;
    const healthT = 0.15 + 0.3 * clamp(g.budget.health, 0, 1.5) + 0.25 * d.hospCov + techMult(g, 'healthT') + PO.reformEff(g, 'healthT') + X.megaEff(g, 'healthT') + X.companyPerk(g, 'healthT') - 0.008 * d.pollution - 0.35 * hunger - 0.1 * (1 - d.energyFactor);
    c.health += (clamp(healthT, 0.05, 1) - c.health) * em(0.02);
    const eduT = 0.15 + 0.3 * clamp(g.budget.education, 0, 1.5) + 0.2 * d.schoolCov + 0.12 * d.uniCov + techMult(g, 'eduT') + PO.reformEff(g, 'eduT');
    c.edu += (clamp(eduT, 0.05, 1) - c.edu) * em(0.008);
    const hT = 52 + clamp(-80 * (d.unemp - 0.1), -28, 12) - 65 * hunger - 55 * (1 - d.energyFactor) - clamp(220 * homelessRate, 0, 25)
      - 0.3 * (c.occ || 0) - 7 * (1 - (g.R?.fuel?.textiles?.factor ?? 1)) + 28 * (c.health - 0.55) + 12 * (c.edu - 0.45) + 14 * (clamp(g.budget.welfare, 0, 1.5) - 1) - d.pollution * 0.5 - 40 * Math.max(0, (c.crime ?? 0.3) - 0.3) - 45 * Math.max(0, g.taxRate - 0.22 - 0.03 * (g.stage || 0)) + modAdd(g, 'happy', c.id) + X.megaEff(g, 'happyNat') + PO.reformEff(g, 'happyNat') + X.megaEff(g, 'happyCity', c.id) - clamp(150 * (g.econ.infl - 0.05), 0, 20) - (g.econ.bank.crisis > 0 ? 6 : 0);
    c.happiness += (clamp(hT, 0, 100) - c.happiness) * em(0.12);
    // private housing market: families and developers build when people can pay
    const gpc = d.pop ? (d.gdp * 12 * 1e6) / d.pop : 0;
    const want = Math.max(0, d.pop * 1.03 - d.housingCap);
    const rate = c.housingBase * 0.004 * clamp(gpc / 4000, 0.3, 2.5) * (0.5 + 0.5 * d.energyFactor) * mod(g, 'outputMult', c.id);
    c.housingBase += Math.min(want, rate * dt);
    if (c.newBonus > 0) c.newBonus = Math.max(0, c.newBonus - (2 / 12) * dt);
  }

  // reserves deplete by what was actually used
  for (const c of cs) {
    for (const f in c.d.fuelOut || {}) {
      const X = g.R.fuel?.[f], dep = c.deposits[f];
      if (!X || !dep || X.supply <= 0) continue;
      dep.amt = Math.max(0, dep.amt - c.d.fuelOut[f] * (X.used / X.supply) * dt);
    }
  }

  // population cohorts
  const mort = [0.004, 0.002, 0.004, 0.012, 0.06];
  for (const c of cs) {
    const d = c.d, b = c.bands, hunger = 1 - d.fed, homelessRate = d.pop ? d.homeless / d.pop : 0;
    const birthAnnual = 0.0215 * (1.3 - 0.65 * c.edu) * (0.7 + 0.006 * c.happiness) * (1 - clamp(homelessRate * 3, 0, 0.3)) * clamp(1 - (0.3 * Math.log(Math.max(1000, g.stats.gdpPc || 3500) / 3500)) / Math.log(5.6), 0.5, 1.15);
    const births = ((d.pop * birthAnnual) / 12) * clamp((b[1] + b[2]) / Math.max(1, d.pop) / 0.46, 0.5, 1.5) * dt;
    const f0 = (b[0] / 180) * dt, f1 = (b[1] / 120) * dt, f2 = (b[2] / 240) * dt, f3 = (b[3] / 240) * dt;
    b[0] += births - f0; b[1] += f0 - f1; b[2] += f1 - f2; b[3] += f2 - f3; b[4] += f3;
    const mult = clamp(1.8 - 1.2 * c.health, 0.5, 2) * (1 + 2 * hunger) * mod(g, 'deathMult', c.id);
    for (let i = 0; i < 5; i++) b[i] *= 1 - (mort[i] / 12) * mult * dt;
  }
  // migration
  const attr = cs.map((c) => {
    const d = c.d;
    return c.happiness + 40 * clamp((d.jobs - d.labor) / Math.max(1, d.labor), -0.3, 0.3) + c.newBonus + (d.airport ? 6 : 0) - (d.pop && d.homeless / d.pop > 0.02 ? 15 : 0);
  });
  const mean = sum(cs.map((c, i) => attr[i] * c.d.pop)) / Math.max(1, sum(cs.map((c) => c.d.pop)));
  const spread = Math.max(...attr) - Math.min(...attr);
  const M = (sum(cs.map((c) => c.d.pop)) * 0.00025 * clamp(spread, 0, 30) / 10) * dt;
  const posW = cs.map((c, i) => Math.max(0, attr[i] - mean)), negW = cs.map((c, i) => Math.max(0, mean - attr[i]) * c.d.pop);
  const pw = sum(posW), nw = sum(negW);
  if (pw > 0 && nw > 0) {
    const mix = [0, 0.35, 0.4, 0.25, 0];
    cs.forEach((c, i) => {
      const net = (M * posW[i]) / pw - (M * negW[i]) / nw;
      for (let k = 1; k <= 3; k++) c.bands[k] = Math.max(0, c.bands[k] + net * mix[k]);
    });
  }

  // approval
  const pop = sum(cs.map((c) => c.d.pop));
  const avgHap = sum(cs.map((c) => c.happiness * c.d.pop)) / Math.max(1, pop);
  const apT = avgHap + 3 + 3 * Math.max(0, 1 - g.tick / 96) - 30 * (g.corruption - 0.25) + PO.approvalAdj(g); // early-game grace fades over eight years
  g.approval += (clamp(apT, 0, 100) - g.approval) * em(0.1);
  g.approval = clamp(g.approval, 0, 100);

  // lose conditions (counted in months)
  g.lowApproval = g.approval < 12 ? g.lowApproval + dt : 0;
  g.debtMonths = g.treasury < -creditLimit(g) ? g.debtMonths + dt : 0;
  if (g.elections !== false && g.lowApproval >= 6 - 1e-9) { g.status = 'lost'; g.lostReason = 'Revolution. Months of public fury ended your presidency.'; }
  if (g.debtMonths >= 3 - 1e-9) { g.status = 'lost'; g.lostReason = 'Sovereign default. Creditors seized control of the budget.'; }

  X.econTick(g, dt, { rnd: () => rnd(g), logEv, immigMult: 1 + PO.reformEff(g, 'immigMult') });
  WD.worldTick(g, dt, { rnd: () => rnd(g), logEv });
  AT.atlasTick(g, dt, { rnd: () => rnd(g), logEv });
  PO.politicsTick(g, dt, { rnd: () => rnd(g), logEv, onElection: (v) => PA.onElection(g, v) });
  if (RG.isRepublic(g)) PA.parlTick(g, dt, { rnd: () => rnd(g), logEv });
  RG.regimeTick(g, dt, { rnd: () => rnd(g), logEv });
  CP.campaignTick(g, dt, { rnd: () => rnd(g), logEv, lose: (id, why) => loseProvince(g, id, why) });
  SD.debtTick(g, dt, { logEv });
  SPC.spaceTick(g, dt, { rnd: () => rnd(g), logEv, CL: costLevel(g) });
  AC.achTick(g, logEv);
  TR.tourismTick(g, dt, { sm: mod(g, 'serviceMult') });
  TD.tradeTick(g, dt, { rnd: () => rnd(g), logEv });
  DS.disastersTick(g, dt, { rnd: () => rnd(g), logEv, CL: costLevel(g) });
  SC.societyTick(g, dt, { rnd: () => rnd(g), logEv, ubi: PO.reformEff(g, 'ubi'), interior: PA.mEff(g, 'interior'), crimeCut: techMult(g, 'crime') + PO.reformEff(g, 'crime') });
  HO.hostTick(g, dt, { rnd: () => rnd(g), logEv, CL: costLevel(g) });
  ML.milTick(g, dt, { rnd: () => rnd(g), logEv, CL: costLevel(g), captureHex: (cell, free) => captureHexAct(g, cell, free), annex: (foe) => annexTerritory(g, foe), retake: (foe) => { const h = CP.heldFrom(g, foe).pop(); if (h) loseProvince(g, h.id, `${WD.COUNTRIES[foe].name} retakes it after our defeat.`); } });
  compute(g);
  HS.recordHistory(g);

  // era progress
  const next = ERAS[g.eraIdx + 1];
  if (next) {
    const s = g.stats, r = next.req;
    if (s.gdpPc >= r.gdpPc && s.literacy >= r.literacy && s.lifeExp >= r.lifeExp && g.approval >= r.approval) g.eraHold += dt; else g.eraHold = 0;
    if (g.eraHold >= 3 - 1e-9) { g.eraIdx++; g.eraHold = 0; logEv(g, `MILESTONE: Aurelia has entered the ${ERAS[g.eraIdx].name} era! +1 project slot.`, 'good'); }
  }

  if (Math.floor(g.tick / 3 + 1e-9) > Math.floor((g.tick - dt) / 3 + 1e-9)) {
    g.history.push({ t: g.tick, pop: g.stats.pop, gdpPc: g.stats.gdpPc, treasury: g.treasury, approval: g.approval });
    if (g.history.length > 120) g.history.shift();
  }
}

export function simulate(g, months) {
  const before = { tick: g.tick, pop: g.stats.pop, treasury: g.treasury, approval: g.approval, gdpPc: g.stats.gdpPc, completed: g.completed, era: g.eraIdx };
  for (let i = 0; i < months && g.status === 'running'; i++) tick(g);
  return { months: g.tick - before.tick, before, after: { pop: g.stats.pop, treasury: g.treasury, approval: g.approval, gdpPc: g.stats.gdpPc, completed: g.completed, era: g.eraIdx }, log: g.log.filter((l) => l.t > before.tick).reverse() };
}

// ---------- tech ----------
export const techBlocked = (g, id) => (TECHS[id].req || []).filter((r) => !g.techs[r]);
export function techState(g, id) { return g.techs[id] ? 'done' : techBlocked(g, id).length ? 'blocked' : g.rp >= TECHS[id].cost ? 'ready' : 'locked'; }
export function research(g, id) {
  const t = TECHS[id];
  if (!t || g.techs[id] || g.rp < t.cost || techBlocked(g, id).length) return false;
  g.rp -= t.cost; g.techs[id] = true;
  logEv(g, `Research complete: ${t.name}.`, 'good');
  return true;
}

// ---------- advisors ----------
export const ADVISORS = {
  finance: { name: 'Finance Minister', icon: '💰', trait: 'Wants cuts everywhere.' },
  energy: { name: 'Energy Secretary', icon: '⚡', trait: 'Always one blackout from panic.' },
  health: { name: 'Health Minister', icon: '🩺', trait: 'Wants more hospitals.' },
  education: { name: 'Education Minister', icon: '🎓', trait: 'Schools first, always.' },
  defense: { name: 'Defense Chief', icon: '🛡️', trait: 'Army is never big enough.' },
  interior: { name: 'Interior Minister', icon: '🏠', trait: 'Watches jobs, housing and unrest.' },
  transport: { name: 'Transport & Trade', icon: '🚚', trait: 'Every road is a bottleneck.' },
  tourism: { name: 'Tourism Minister', icon: '🏖️', trait: 'Sees a hotel in every empty field.' },
  foreign: { name: 'Foreign Minister', icon: '🌐', trait: 'Thinks every problem needs a summit.' },
  science: { name: 'Chief Scientist', icon: '🔬', trait: 'Research is always underfunded.' },
};
const LV = { critical: 0, warn: 1, info: 2 };
const fmtM = (m) => (Math.abs(m) >= 1e6 ? `$${(m / 1e6).toFixed(2)}T` : Math.abs(m) >= 1000 ? `$${(m / 1000).toFixed(2)}B` : `$${Math.round(m)}M`);

export function getAdvisorAlerts(g) {
  const A = [], s = g.stats, R = g.R, cs = g.cities;
  const add = (advisor, level, id, text, action) => A.push({ advisor, level, id, text, action });
  const freeCity = (arch, defId) => {
    const list = cs.filter((c) => !canQueueBuilding(g, defId, c.id));
    return list.find((c) => arch?.includes(c.arch)) || list[0];
  };
  const queued = (defId, cityId) => g.projects.some((p) => p.kind === 'building' && p.defId === defId && (!cityId || p.cityId === cityId));

  // Finance
  const m = R.balance;
  if (g.treasury < 0) add('finance', 'critical', 'debt', `We are in debt: ${fmtM(-g.treasury)} owed, costing ${fmtM(R.interest)}/mo in interest. Raise taxes or cut spending now.`);
  else if (m < 0 && g.treasury / -m < 12) add('finance', 'warn', 'runway', `We lose ${fmtM(-m)}/mo. At this pace cash runs out in about ${Math.max(1, Math.floor(g.treasury / -m))} months. Pause projects or raise taxes.`);
  else if (m > 0 && g.treasury > R.expense * 8 && g.projects.length < 3) add('finance', 'info', 'idle', `${fmtM(g.treasury)} sits idle. Money not working for the nation is wasted. Queue some projects.`);
  if (g.projects.some((p) => p.state === 'stalled')) add('finance', 'warn', 'stalled', 'Some projects are stalled for lack of funds. Delays make them more expensive.');
  if (g.projects.some((p) => p.autoPaused)) add('finance', 'info', 'autopaused', 'Auto-pause rules have frozen projects. They resume when cash and approval recover.');
  if (g.taxRate > 0.3) add('finance', 'warn', 'tax', 'High taxes drag growth and happiness. Our business leaders are complaining.');

  {
    const e = g.econ, bh = X.bankHealth(g), fxv = X.fxRate(g);
    const mega = Object.keys(BUILDINGS).filter((k) => BUILDINGS[k].mega && g.cities.some((c) => !canQueueBuilding(g, k, c.id)) && !queued(k)).filter((k) => g.cities.some((c) => !canQueueBuilding(g, k, c.id)));
    if (g.treasury > R.expense * 6 && g.projects.length < 3 && mega.length) {
      const k = mega[0], c = cs.find((x) => !canQueueBuilding(g, k, x.id));
      add('finance', 'info', 'mega', `${fmtM(g.treasury)} in the bank and a big ambition to spend it on: the ${BUILDINGS[k].name} (${fmtM(buildingCost(g, k))}) would lift the nation. ${BUILDINGS[k].desc}`, { label: `Build in ${c.name}`, type: 'building', defId: k, cityId: c.id });
    }
    if (g.treasury > R.expense * 14 && X.swfValue(g) < g.treasury * 0.2) add('finance', 'info', 'swf', 'Idle cash can earn a return. The sovereign wealth fund on the Economy tab invests it in the stock market, though shares can fall.');
    if (e.bank.crisis > 0) add('finance', 'critical', 'bankcrisis', `Banking crisis: credit has frozen. A bailout costs ${fmtM(X.bailoutCost(g))} but ends it now.`);
    else if (bh < 50) add('finance', 'warn', 'bankweak', `Banks are weakening (health ${Math.round(bh)}). High rates and unemployment raise bad loans. Lower rates or tighten supervision before a crisis.`);
    if (e.cycle < -0.025) add('finance', 'warn', 'recession', `The economy is in recession (${(e.gr * 100).toFixed(1)}% growth). Unemployment will rise. Lower rates, spend on projects and avoid tax rises until it passes.`);
    if (e.infl > 0.08) add('finance', e.infl > 0.15 ? 'critical' : 'warn', 'infl', `Inflation is ${(e.infl * 100).toFixed(1)}%. Prices hurt happiness. Raise the policy rate and stop printing money.`);
    if (fxv < 0.75) add('finance', 'warn', 'fxweak', `The crown has fallen to $${fxv.toFixed(2)}. Imports cost ${Math.round((X.econMods(g).imp - 1) * 100)}% more, though exporters gain.`);
    if (e.stock.idx > 1.25 * (e.stock.fund || e.stock.idx)) add('finance', 'info', 'bubble', 'Shares trade far above what the economy justifies. A correction is likely; the wealth fund may want to cash out.');
    const leaving = Object.keys(e.co).find((id) => e.co[id].state === 'domestic' && (e.co[id].unrest || 0) > 3);
    if (leaving) add('finance', 'warn', 'coleave', `${X.COMPANIES[leaving].name} is thinking of leaving. Check corporate tax, blackouts, corruption and unemployment in ${cityById(g, e.co[leaving].cityId).name}.`);
    else if (Object.keys(X.COMPANIES).every((id) => e.co[id]?.state !== 'domestic') && g.tick > 6) add('finance', 'info', 'courtco', 'No private companies have set up here yet. Court one on the Economy tab for jobs, tax and research.');
    if (e.attract < -0.35 && e.mig.out > 1500) add('interior', 'warn', 'exodus', `Citizens are leaving: about ${Math.round(e.mig.out / 100) * 100} a month emigrate. Fix jobs, prices and happiness.`);
  }

  if (g.pol) {
    const p = g.pol, left = PO.monthsToElection(g), vs = PO.voteShare(g);
    if (g.elections !== false && left <= 18 && vs < 0.54) add('interior', vs < 0.5 ? 'critical' : 'warn', 'poll', `Election in ${Math.ceil(left)} months and polls give you ${Math.round(vs * 100)}%. Lift approval, or run a rally or handouts on the Politics tab.`);
    const angry = Object.keys(PO.FACTIONS).filter((f) => p.mood[f] < -30).sort((a, b) => p.mood[a] - p.mood[b])[0];
    if (angry) add('interior', p.mood[angry] < -45 ? 'warn' : 'info', 'angry', `${PO.FACTIONS[angry].name} are angry (mood ${Math.round(p.mood[angry])}). They like: ${PO.FACTIONS[angry].likes.toLowerCase()}. Expect protests if it continues.`);
    if (p.pc >= 40) add('interior', 'info', 'pc', `You have ${Math.floor(p.pc)} political capital. Spend it on a reform before it goes to waste.`);
  }
  if (g.world) {
    const w = g.world, ids = WD.IDS, ca = (id) => w.c[id];
    const cand = ids.filter((id) => !['fta', 'ally', 'embargo'].includes(ca(id).deal) && ca(id).talks <= 0 && ca(id).rel >= 25).sort((a, b) => WD.demandShare(b) - WD.demandShare(a))[0];
    if (cand) add('foreign', 'info', 'deal', `${WD.COUNTRIES[cand].name} is open to a free-trade deal (${Math.round(WD.demandShare(cand) * 100)}% of world demand for us, relations ${Math.round(ca(cand).rel)}). Talks cost ${fmtM(WD.dealCost(g))}.`);
    const warm = ids.filter((id) => !['fta', 'ally', 'embargo'].includes(ca(id).deal) && ca(id).rel < 25 && ca(id).rel > -20 && WD.demandShare(id) > 0.14).sort((a, b) => WD.demandShare(b) - WD.demandShare(a))[0];
    if (warm) add('foreign', 'info', 'warm', `${WD.COUNTRIES[warm].name} is a big market but relations are only ${Math.round(ca(warm).rel)}. A state visit (${fmtM(WD.visitCost(g))}) or aid would warm them for a trade deal.`);
    const riv = ids.find((id) => WD.COUNTRIES[id].rival && ca(id).rel < -35);
    if (riv) add('foreign', ca(riv).rel < -55 ? 'critical' : 'warn', 'rival', `Relations with ${WD.COUNTRIES[riv].name} have soured (${Math.round(ca(riv).rel)}). The border threat is rising. Visits, aid or an alliance with its neighbours can calm it.`);
    if (g.treasury > R.expense * 8 && WD.portfolio(g) < g.treasury * 0.15) add('foreign', 'info', 'abroad', 'Idle cash can buy stakes in other countries (World tab). They pay about 3–8% a year and bring perks, but crises abroad can hurt.');
    if (w.fdi > 0.04 * (g.stats.gdpAnnual || 1) && w.attract < 0.3) add('foreign', 'warn', 'fdilow', `Foreign investors are losing confidence (attractiveness ${Math.round(w.attract * 100)}%). Fight corruption, lower corporate tax and stabilise prices before they pull out.`);
    const hurt = ids.find((id) => ca(id).stake > 0 && ca(id).stab < 30);
    if (hurt) add('foreign', 'warn', 'stakerisk', `${WD.COUNTRIES[hurt].name} is in political turmoil and Aurelia holds a stake there. Consider selling.`);
  }

  // Energy
  const bestPower = () => {
    let best = null;
    for (const defId of ['solar', 'wind', 'offshorewind', 'hydro', 'geothermal']) for (const c of cs) {
      if (canQueueBuilding(g, defId, c.id) || queued(defId, c.id)) continue;
      const v = plantOutput(g, c, defId) / buildingCost(g, defId);
      if (!best || v > best.v) best = { defId, c, v };
    }
    return best;
  };
  const powerAct = () => {
    const b = bestPower();
    return b ? { label: `Build ${BUILDINGS[b.defId].name.toLowerCase()} in ${b.c.name} (+${Math.round(plantOutput(g, b.c, b.defId) / 1000)} MW)`, type: 'building', defId: b.defId, cityId: b.c.id } : null;
  };
  const brown = cs.filter((c) => c.d.energyFactor < 0.97);
  if (brown.length) {
    const worst = brown.sort((a, b) => a.d.energyFactor - b.d.energyFactor)[0];
    add('energy', 'critical', 'brownout', `Blackouts in ${brown.map((c) => c.name).join(', ')}: ${worst.name} gets only ${Math.round(worst.d.energyFactor * 100)}% of its power. Production and happiness are suffering.`, powerAct());
  } else if (s.gridLoad > 0.9) {
    add('energy', 'warn', 'gridload', `Grid load is at ${Math.round(s.gridLoad * 100)}% of supply. Demand grows with every new factory and citizen. Blackouts are likely within a year.`, powerAct());
  }
  if (R.varDerate > 0.03) add('energy', 'warn', 'curtail', `Solar and wind are ${Math.round(R.varShare * 100)}% of generation. Without storage about ${Math.round(R.varDerate * 100)}% of their output is wasted. Add steady sources or research Grid-Scale Storage.`,
    techState(g, 'storage') === 'ready' ? { label: 'Research Grid-Scale Storage', type: 'tech', techId: 'storage' } : null);
  if (R.gridTransfer > R.gridCap * 0.9) add('energy', 'warn', 'gridcap', 'The national grid is carrying near its transfer limit. Surplus power cannot reach cities that need it.', { label: 'Upgrade national grid', type: 'grid' });
  const Fx = R.fuel || {};
  const mineHost = (f) => cs.find((c) => !canQueueBuilding(g, FUELS[f].mineId, c.id) && c.deposits?.[f]?.known);
  for (const f in FUELS) {
    const X = Fx[f], fu = FUELS[f];
    if (!X) continue;
    if (fu.plantId) {
      const pl = BUILDINGS[fu.plantId], site = freeCity(['industrial', 'port', 'energy'], fu.plantId);
      const pAct = site && !queued(fu.plantId) ? { label: `Build ${pl.name.toLowerCase()} in ${site.name}`, type: 'building', defId: fu.plantId, cityId: site.id } : null;
      const inputs = Object.keys(fu.make).map((i) => FUELS[i].name.toLowerCase()).join(', ');
      if (X.factor < 0.9 && X.demand > 1) add('finance', X.factor < 0.6 ? 'critical' : 'warn', 'chain:' + f, `${fu.name} is short: we cover ${Math.round(X.factor * 100)}% of need. ${X.cap > 0 && X.eff < 0.95 ? `Our ${pl.name.toLowerCase()} runs at ${Math.round(X.eff * 100)}% because inputs (${inputs}) are scarce.` : 'Industries that rely on it are slowing down.'}`, pAct);
      else if (X.impCost > Math.max(10, R.revenue * 0.03) && !X.cap) add('finance', 'info', 'chainimp:' + f, `We import ${fmtM(X.impCost)}/mo of ${fu.name.toLowerCase()}. A home ${pl.name.toLowerCase()} would turn ${inputs} into ${fu.name.toLowerCase()} here, and sell the surplus abroad.`, pAct);
      continue;
    }
    const host = mineHost(f);
    const act2 = host && !queued(fu.mineId) ? { label: `Open ${BUILDINGS[fu.mineId].name.toLowerCase()} in ${host.name}`, type: 'building', defId: fu.mineId, cityId: host.id } : null;
    if (X.factor < 0.98) {
      add('energy', X.factor < 0.8 ? 'critical' : 'warn', 'fuel:' + f, `${fu.name} is short: supply covers ${Math.round(X.factor * 100)}% of need${g.autoImport ? ', and port capacity cannot carry more imports' : ' and auto-import is off'}. ${f === 'oil' ? 'Output is falling.' : fu.group === 'energy' ? 'Plants that burn it are running below capacity.' : 'Plants and builders that need it are slowing down.'}`, act2);
    } else if (X.impCost > Math.max(8, R.revenue * 0.02)) {
      add('energy', 'info', 'fimp:' + f, `We spend ${fmtM(X.impCost)}/mo importing ${fu.name.toLowerCase()}. Home production would be cheaper.`, act2);
    }
  }
  for (const f in FUELS) {
    const X = Fx[f];
    if (X && FUELS[f].plantId) continue;
    if (X && g.fuelExport?.[f] && X.surplus > 0 && X.surplus - X.exp > 0.1 * X.surplus && (X.surplus - X.exp) * FUELS[f].exp > 1.5) {
      const pc = freeCity(['port'], 'port');
      add('transport', 'info', 'strand:' + f, `We produce ${Math.round(X.surplus - X.exp)} ${FUELS[f].unit} more ${FUELS[f].name.toLowerCase()} than we use but ports have no spare export capacity. That is about ${fmtM((X.surplus - X.exp) * FUELS[f].exp)}/mo of lost sales.`,
        pc ? { label: `Build port terminal in ${pc.name}`, type: 'building', defId: 'port', cityId: pc.id } : null);
    }
  }
  let soonest = null;
  for (const c of cs) for (const f in c.d.fuelOut || {}) {
    const dep = c.deposits[f], X = Fx[f];
    if (!dep?.known || !X || X.supply <= 0) continue;
    const rate = c.d.fuelOut[f] * (X.used / X.supply);
    if (rate > 0 && dep.amt / rate < 48 && (!soonest || dep.amt / rate < soonest.m)) soonest = { c, f, m: dep.amt / rate };
  }
  const unsurveyed = cs.filter((c) => !c.surveyed && !g.projects.some((p) => p.kind === 'survey' && p.cityId === c.id)).sort((a, b) => (a.arch === 'energy' ? -1 : 0) - (b.arch === 'energy' ? -1 : 0) || b.d.pop - a.d.pop)[0];
  if (soonest) add('energy', 'warn', 'depleting', `${soonest.c.name}'s ${FUELS[soonest.f].name.toLowerCase()} reserve will run dry in about ${Math.max(1, Math.round(soonest.m / 12))} year(s). Find new deposits or prepare to import.`,
    unsurveyed ? { label: `Survey ${unsurveyed.name} (${fmtM(surveyCost())})`, type: 'survey', cityId: unsurveyed.id } : null);
  else if (unsurveyed && g.treasury > 700) add('energy', 'info', 'survey', `${unsurveyed.name} has not been surveyed. A geological survey could reveal coal, oil, gas or uranium deposits.`, { label: `Survey ${unsurveyed.name} (${fmtM(surveyCost())})`, type: 'survey', cityId: unsurveyed.id });
  const dirty = cs.filter((c) => c.d.pollution > 14).sort((a, b) => b.d.pollution - a.d.pollution)[0];
  if (dirty) add('energy', 'info', 'pollution', `${dirty.name} is heavily polluted (index ${dirty.d.pollution.toFixed(0)}). Health and happiness there are taking a hit. Solar and nuclear are cleaner.`);

  // Health
  const sick = cs.filter((c) => c.d.hospCov < 0.65 && c.health < 0.55).sort((a, b) => a.d.hospCov - b.d.hospCov)[0];
  if (sick) add('health', 'warn', 'hospitals', `${sick.name} has only ${Math.round(sick.d.hospCov * 100)}% hospital coverage and health at ${Math.round(sick.health * 100)}%. More hospitals will cut deaths.`,
    !queued('hospital', sick.id) && !canQueueBuilding(g, 'hospital', sick.id) ? { label: `Build hospital in ${sick.name}`, type: 'building', defId: 'hospital', cityId: sick.id } : null);
  if (g.budget.health < 0.9) add('health', 'info', 'hbudget', `Health is funded at ${Math.round(g.budget.health * 100)}%. We recommend at least 100%.`);
  const hunger = cs.filter((c) => c.d.fed < 0.97);
  if (hunger.length) add('health', 'critical', 'hunger', `Food shortage in ${hunger.map((c) => c.name).join(', ')}. Hunger raises deaths and unrest. Build farms or fix transport.`,
    freeCity(['agri'], 'farm') && !queued('farm') ? { label: `Build farm in ${freeCity(['agri'], 'farm').name}`, type: 'building', defId: 'farm', cityId: freeCity(['agri'], 'farm').id } : null);

  // Education
  const dumb = cs.filter((c) => c.d.schoolCov < 0.7).sort((a, b) => a.d.schoolCov - b.d.schoolCov)[0];
  if (dumb) add('education', 'warn', 'schools', `${dumb.name} has ${Math.round(dumb.d.schoolCov * 100)}% school coverage. Low skills cap productivity and raise birth rates.`,
    !queued('school', dumb.id) && !canQueueBuilding(g, 'school', dumb.id) ? { label: `Build schools in ${dumb.name}`, type: 'building', defId: 'school', cityId: dumb.id } : null);
  if (s.avgEdu > 0.5 && sum(cs.map((c) => c.buildings.university || 0)) < 3) add('education', 'info', 'uni', 'Our schools are doing well. Universities would add research points and skills.');

  // Defense
  if (g.defense < g.threat) add('defense', 'critical', 'defweak', `Defense power ${Math.round(g.defense)} is below the threat level ${Math.round(g.threat)}. Expect incidents.`,
    freeCity(['blackrock', 'capital'], 'barracks') ? { label: `Build base in ${freeCity(['capital', 'energy'], 'barracks').name}`, type: 'building', defId: 'barracks', cityId: freeCity(['capital', 'energy'], 'barracks').id } : null);
  else if (g.defense < g.threat * 1.25 && g.budget.defense < 1) add('defense', 'info', 'defbias', `Defense power ${Math.round(g.defense)} only just covers the threat of ${Math.round(g.threat)}. A shock could tip it.`);

  // Interior
  const jobless = cs.filter((c) => c.d.unemp > 0.15).sort((a, b) => b.d.unemp - a.d.unemp)[0];
  if (jobless) add('interior', 'warn', 'jobs', `Unemployment in ${jobless.name} is ${Math.round(jobless.d.unemp * 100)}%. Idle hands breed unrest. Industry or farms would create jobs.`,
    !canQueueBuilding(g, 'factory', jobless.id) && !queued('factory', jobless.id) ? { label: `Build factory in ${jobless.name}`, type: 'building', defId: 'factory', cityId: jobless.id } : null);
  const homeless = cs.filter((c) => c.d.pop && c.d.homeless / c.d.pop > 0.015).sort((a, b) => b.d.homeless - a.d.homeless)[0];
  if (homeless) {
    const h = homeless.d;
    if (h.pricedOut > h.shortage) add('interior', 'warn', 'homeless', `${Math.round(h.homeless / 1000)}k people in ${homeless.name} cannot afford a home because ${Math.round(h.unemp * 100)}% are out of work. More jobs or higher welfare funding would fix this, not more housing.`,
      !canQueueBuilding(g, 'factory', homeless.id) && !queued('factory', homeless.id) ? { label: `Build factory in ${homeless.name}`, type: 'building', defId: 'factory', cityId: homeless.id } : null);
    else add('interior', 'warn', 'homeless', `Housing in ${homeless.name} is ${Math.round(h.shortage / 1000)}k homes short. Private builders are catching up but lag behind migration. Public housing speeds it up.`,
      !canQueueBuilding(g, 'housing', homeless.id) && !queued('housing', homeless.id) ? { label: `Build housing in ${homeless.name}`, type: 'building', defId: 'housing', cityId: homeless.id } : null);
  }
  if (g.approval < 35) add('interior', 'critical', 'approval', `Approval is ${Math.round(g.approval)}%. Below 12% for six months means revolution. Fix the unhappiest cities first.`);

  // Transport
  const ground = g.links.filter((l) => l.type !== 'air');
  const jam = [...ground].sort((a, b) => b.load / Math.max(1, b.cap) - a.load / Math.max(1, a.cap))[0];
  if (jam && jam.load / jam.cap > 0.9) {
    const a = cityById(g, jam.a), b = cityById(g, jam.b);
    const railQueued = g.projects.some((p) => p.kind === 'newlink' && p.linkType === 'rail' && samePair(p, jam.a, jam.b));
    const hasRail = g.links.some((l) => l.type === 'rail' && samePair(l, jam.a, jam.b));
    let action = null;
    if (!hasRail && !railQueued) action = { label: `Build a railway (${fmtM(linkBuildCost(g, 'rail', jam.a, jam.b))})`, type: 'newlink', linkType: 'rail', a: jam.a, b: jam.b };
    else if (jam.level < 4 && !g.projects.some((p) => p.kind === 'link' && p.linkId === jam.id)) action = { label: `Upgrade ${linkTypeName(jam)} (${fmtM(linkUpgradeCost(g, jam))})`, type: 'link', linkId: jam.id };
    add('transport', 'warn', 'jam:' + jam.id, `The ${a.name} ↔ ${b.name} corridor is ${Math.round((jam.load / jam.cap) * 100)}% saturated. Food and goods are bottlenecked, forcing costly imports or lost exports.`, action);
  }
  const airports = cs.filter((c) => c.buildings.airport > 0);
  const aCost = BUILDINGS.airport.cost * costLevel(g);
  if (g.treasury > aCost * 1.5) {
    const cand = cs.filter((c) => !(c.buildings.airport > 0) && !canQueueBuilding(g, 'airport', c.id) && !g.projects.some((p) => p.kind === 'building' && p.defId === 'airport' && p.cityId === c.id))
      .sort((a, b) => (b.d.tour?.appeal || 0) * 400000 + b.d.pop - ((a.d.tour?.appeal || 0) * 400000 + a.d.pop))[0];
    if (cand && (airports.length === 0 || cand.d.pop >= 500000 || (cand.d.tour?.appeal || 0) >= 1.2)) add('transport', 'info', 'airport:' + cand.id, `${cand.name} (${Math.round(cand.d.pop / 1000).toLocaleString('en-US')}k people) has no international airport. ${airports.length ? 'A second airport and an air route between them raises traffic income, tourism and city output.' : 'Air links bring business and tourism income and make a city more attractive.'}`, { label: `Build airport in ${cand.name} (${fmtM(aCost)})`, type: 'building', defId: 'airport', cityId: cand.id });
  }
  if (airports.length >= 2) {
    for (let i = 0; i < airports.length; i++) for (let j = i + 1; j < airports.length; j++) {
      const x = airports[i], y = airports[j];
      if (!canBuildLink(g, 'air', x.id, y.id)) add('transport', 'info', `air:${x.id}:${y.id}`, `${x.name} and ${y.name} both have airports but no direct air route. Each route raises traffic income.`, { label: `Open air route (${fmtM(linkBuildCost(g, 'air', x.id, y.id))})`, type: 'newlink', linkType: 'air', a: x.id, b: y.id });
    }
  }
  { // oil and cars: public transport cuts both
    const oil = g.R?.fuel?.oil;
    if (oil && oil.impCost > Math.max(8, (g.R.revenue || 0) * 0.015)) {
      const opts = [['metro', 1200000], ['tram', 250000], ['brt', 400000], ['coach', 150000]];
      let pick = null;
      for (const [id] of opts) { const c = cs.filter((x) => !canQueueBuilding(g, id, x.id)).sort((a, b) => b.d.pop - a.d.pop)[0]; if (c) { pick = { id, c }; break; } }
      const polTxt = !g.pol?.reforms?.transitsub && g.gov === 'republic' ? ' Policies like a fuel tax or a transit subsidy also cut oil use.' : '';
      add('energy', 'info', 'oiltransit', `We import ${fmtM(oil.impCost)}/mo of oil. Public transport and rail cut car use, so we burn less. Electric vehicles research also helps.${polTxt}`, pick ? { label: `Build ${BUILDINGS[pick.id].name.toLowerCase()} in ${pick.c.name} (${fmtM(BUILDINGS[pick.id].cost * costLevel(g))})`, type: 'building', defId: pick.id, cityId: pick.c.id } : null);
    }
  }
  const worn = g.links.find((l) => l.type !== 'air' && l.cond < 0.7);
  if (worn) add('transport', 'info', 'worn', `The ${cityById(g, worn.a).name} ↔ ${cityById(g, worn.b).name} route is in poor condition (${Math.round(worn.cond * 100)}%). Transport funding repairs it.`);
  const lostGoods = sum(cs.map((c) => Math.max(0, c.d.goods - c.d.goodsShipped)));
  if (lostGoods > 30000) add('transport', 'warn', 'lostgoods', `${Math.round(lostGoods / 1000)}k goods per month cannot be exported (port capacity or transport). That is lost income.`,
    freeCity(['port'], 'port') ? { label: `Build port terminal in ${freeCity(['port'], 'port').name}`, type: 'building', defId: 'port', cityId: freeCity(['port'], 'port').id } : null);

  // Science
  const ready = Object.keys(TECHS).filter((id) => techState(g, id) === 'ready');
  if (ready.length) add('science', 'info', 'tech', `We can afford ${ready.length} new technolog${ready.length > 1 ? 'ies' : 'y'}, e.g. ${TECHS[ready[0]].name}.`, { label: `Research ${TECHS[ready[0]].name}`, type: 'tech', techId: ready[0] });
  if (g.budget.science < 1.2 && !ready.length && Object.keys(TECHS).some((id) => !g.techs[id])) add('science', 'info', 'sbudget', `Research runs at ${s.rpRate.toFixed(1)} points a month. The next technology is ${Math.max(0, Math.ceil((Math.min(...Object.keys(TECHS).filter((id) => !g.techs[id]).map((id) => TECHS[id].cost)) - g.rp) / Math.max(0.1, s.rpRate)))} months away. More science funding shortens that.`);

  extraAdvice(g, add, { CL: costLevel(g), fmtM, canQueue: (d, id) => canQueueBuilding(g, d, id), cost: (d) => buildingCost(g, d), B: BUILDINGS, upCost: (c, w) => upgradeCost(g, c, w), cityById: (id) => cityById(g, id) });
  A.sort((a, b) => LV[a.level] - LV[b.level]);
  const real = A.filter((a) => a.level !== 'info');
  if (real.length < 3) return A;
  const by = {}; for (const a of A) if (a.level === 'info') (by[a.advisor] ||= []).push(a);
  const infos = []; for (let r = 0; r < 2; r++) for (const k in by) if (by[k][r]) infos.push(by[k][r]); // too many warnings: keep them plus the first two minor notes from each advisor
  return [...real, ...infos];
}

export function regimeAction(g, op, arg) {
  const names = {}; for (const id in WD.COUNTRIES) names[id] = WD.COUNTRIES[id].name;
  return RG.regimeAct(g, op, arg, { rnd: () => rnd(g), logEv, g, world: g.world, names });
}
export function applyAction(g, a) {
  if (!a) return null;
  if (a.type === 'building') return queueBuilding(g, a.defId, a.cityId);
  if (a.type === 'link') return queueLinkUpgrade(g, a.linkId);
  if (a.type === 'survey') return queueSurvey(g, a.cityId);
  if (a.type === 'newlink') return queueNewLink(g, a.linkType, a.a, a.b);
  if (a.type === 'grid') return queueGridUpgrade(g);
  if (a.type === 'promote') return promoteTourism(g);
  if (a.type === 'regime') return regimeAction(g, a.op, a.arg);
  if (a.type === 'fire') return PA.fire(g, a.post, () => rnd(g));
  if (a.type === 'bonds') return SD.issue(g, a.n || 3);
  if (a.type === 'imf') return SD.imfProgramme(g, logEv);
  if (a.type === 'space') return SPC.start(g, a.id);
  if (a.type === 'taxup') return setTaxRate(g, +(g.taxRate + 0.01).toFixed(3));
  if (a.type === 'garrison') return CP.setGarrison(g, a.prov, a.v);
  if (a.type === 'resupply') return resupplyAct(g);
  if (a.type === 'budget') { g.budget[a.key] = a.v; return null; }
  if (a.type === 'hostbid') return HO.bid(g, a.id, costLevel(g));
  if (a.type === 'ceasefire') return ceasefireAct(g);
  if (a.type === 'procure') return ML.setProc(g, { rate: a.rate, lump: a.lump });
  if (a.type === 'arms') return ML.buyEqN(g, a.key, a.qty || 1, costLevel(g));
  if (a.type === 'recruit') return ML.recruit(g, a.key, costLevel(g));
  if (a.type === 'defense') return DS.buyDefense(g, a.key, costLevel(g));
  if (a.type === 'fundrate') return void DS.setContrib(g, a.v);
  if (a.type === 'relief') return DS.sendRelief(g, a.id);
  if (a.type === 'upgrade') return queueUpgrade(g, a.cityId, a.what);
  if (a.type === 'company') return queueCompany(g, a.coId, a.cityId);
  if (a.type === 'tech') return research(g, a.techId) ? null : 'Not enough research points';
  return null;
}

// ---------- persistence ----------
export const SAVE_KEY = 'idle-nation-save-v1';
export function serialize(g, speed) { return JSON.stringify({ g, speed, lastSeen: Date.now() }); }
const num = (v, d) => (Number.isFinite(v) ? v : d);
function repair(g) {
  g.treasury = num(g.treasury, 300); g.approval = num(g.approval, 50); g.prodIndex = num(g.prodIndex, 1);
  g.rp = num(g.rp, 0); g.threat = num(g.threat, 35); g.corruption = num(g.corruption, 0.28);
  g.gridCond = num(g.gridCond, 1); g.defense = num(g.defense, 60);
  numberLinks(g);
  X.repairEcon(g, g.stats?.gdpAnnual || 0);
  WD.repairWorld(g);
  AT.repairAtlas(g);
  PO.repairPolitics(g);
  TR.repairTour(g);
  TD.repairTrade(g);
  DS.repairClimate(g);
  ML.repairMil(g);
  HS.repairHistory(g);
  HO.repairHost(g);
  SC.repairSociety(g);
  PA.repairParl(g, () => Math.random());
  RG.repairRegime(g, () => Math.random());
  AC.repairAch(g);
  CP.repairCampaign(g);
  SPC.repairSpace(g);
  SD.repairDebt(g);
  g.territory = g.territory || { annexed: [] };
  for (const c of g.cities) if (!c.matRolled) { c.matRolled = true; if (!c.deposits.cement && Math.random() < 0.55) c.deposits.cement = { amt: 20000 + Math.round(Math.random() * 40000), known: false }; if (!c.deposits.minerals && Math.random() < 0.3) c.deposits.minerals = { amt: 3000 + Math.round(Math.random() * 9000), known: false }; }
  for (const c of g.cities) if (!c.oreRolled) { c.oreRolled = true; if (!c.deposits.ore && Math.random() < 0.4) c.deposits.ore = { amt: 9000 + Math.round(Math.random() * 20000), known: false }; }
  for (const c of g.cities) if (!c.chainRolled) { c.chainRolled = true; if (!c.deposits.timber && Math.random() < 0.5) c.deposits.timber = { amt: 9000 + Math.round(Math.random() * 20000), known: false }; if (!c.deposits.copper && Math.random() < 0.3) c.deposits.copper = { amt: 3000 + Math.round(Math.random() * 6000), known: false }; }
  g.fuelExport = { coal: true, oil: true, gas: true, uranium: true, ...(g.fuelExport || {}) };
  for (const f in FUELS) if ((FUELS[f].plantId || f === 'timber' || f === 'copper') && g.fuelExport[f] === undefined) g.fuelExport[f] = true;
  for (const c of g.cities) {
    if (!Array.isArray(c.bands) || c.bands.some((b) => !Number.isFinite(b))) c.bands = [0.3, 0.18, 0.28, 0.17, 0.07].map((x) => x * 25000);
    c.edu = num(c.edu, 0.4); c.health = num(c.health, 0.55); c.happiness = num(c.happiness, 55);
    if (!c.deposits) {
      const st = START_CITIES.find((x) => x.id === c.id);
      c.deposits = JSON.parse(JSON.stringify(st?.deposits || {}));
      c.surveyed = false;
    }
    for (const f in c.deposits) c.deposits[f].amt = num(c.deposits[f].amt, 0);
    if (!c.site) c.site = { ...(START_CITIES.find((x) => x.id === c.id)?.site || { wind: 1, sun: 1, hydro: 0, geo: false }) };
    if (c.coastal === undefined) c.coastal = isCoastal(c.x, c.y);
    if (c.forest === undefined) Object.assign(c, terrainTraits(c.x, c.y));
    c.farmland = num(c.farmland, 0); c.housingBase = num(c.housingBase, 0); c.newBonus = num(c.newBonus, 0);
  }
  for (const l of g.links) { l.type = l.type || 'road'; l.cond = num(l.cond, 1); l.level = num(l.level, 1); }
  for (const p of g.projects) { p.spent = num(p.spent, 0); p.cost = num(p.cost, 100); }
  g.history = g.history.filter((h) => [h.pop, h.gdpPc, h.treasury, h.approval].every(Number.isFinite));
}
export function loadSave(raw) {
  try {
    const o = JSON.parse(raw);
    if (!o?.g) return null;
    if (o.g.v >= 1 && o.g.v < 4) o.g.v = 4;
    if (o.g.v < 5) { // v5 doubled the map: scale every position
      for (const c of o.g.cities) { c.x *= 2; c.y *= 2; }
      for (const p of o.g.projects) if (p.site) { p.site.x *= 2; p.site.y *= 2; }
      o.g.v = 5;
    } // older saves: repair adds link types, deposits and fuel settings
    if (o.g.v < 6) { o.g.v = 6; o.g.stats = o.g.stats || {}; }
    if (o.g.v !== CONST.version) return null;
    repair(o.g);
    compute(o.g);
    if (!o.g.econ.gdp0) o.g.econ.gdp0 = o.g.stats.gdpAnnual;
    if (!o.g.world.fdi) o.g.world.fdi = 0.08 * o.g.stats.gdpAnnual;
    if (!o.g.econ.gdpRef.v) o.g.econ.gdpRef.v = o.g.stats.gdpAnnual;
    compute(o.g);
    return o;
  } catch { return null; }
}
export { PROVINCES, NEIGHBOURS } from './geo.js';
