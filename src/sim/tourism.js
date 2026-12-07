// Tourism: appeal, lodging capacity, airport throughput, reputation, visitors and the money they bring.
import { BUILDINGS, ARCH } from './data.js';
import { terrainAt } from './geo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);

export const V0 = 30000; // visitors a month per point of appeal at access 1, reputation 0.75, mid-season
export const AIR_CAP0 = 300000; // passengers a month for a level-0 airport
export const airCap = (c) => AIR_CAP0 * (1 + 0.9 * (c.up?.airport || 0));
export const govShare = 0.42;

export function initTour(g) {
  g.tour = { rep: 35, cd: 0, hist: [], year: 0, now: { visitors: 0, revenue: 0, cap: 0, turned: 0, spend: 600, appeal: 0 } };
}
export function repairTour(g) {
  if (!g.tour) initTour(g);
  const t = g.tour;
  for (const [k, d] of Object.entries({ rep: 35, cd: 0, year: 0 })) if (!Number.isFinite(t[k])) t[k] = d;
  t.hist = Array.isArray(t.hist) ? t.hist : []; t.now = { visitors: 0, revenue: 0, cap: 0, turned: 0, spend: 600, appeal: 0, ...(t.now || {}) };
  for (const c of g.cities) c.up = { port: 0, airport: 0, ...(c.up || {}) };
}

export function seasonF(arch, tick) {
  const m = ((Math.floor(tick) % 12) + 12) % 12;
  if (arch === 'alpine') return 1 + 0.4 * Math.cos(((m - 0.5) / 12) * 2 * Math.PI);
  if (arch === 'resort') return 1 + 0.35 * Math.cos(((m - 6.5) / 12) * 2 * Math.PI);
  return 1 + 0.12 * Math.cos(((m - 6.5) / 12) * 2 * Math.PI);
}
const BASE = { capital: 1.2, port: 0.8, industrial: 0.1, tech: 0.3, agri: 0.35, energy: 0.15 };
export function appealParts(g, c) {
  const t = terrainAt(c.x, c.y), b = c.buildings, parts = [];
  const a = ARCH[c.arch];
  parts.push(['Character', a.tour ?? BASE[c.arch] ?? 0.2]);
  if (c.coastal && c.arch !== 'industrial') parts.push(['Coast & beaches', 0.8]);
  if (t.nearLake) parts.push(['Lake', 0.35]);
  if (t.nearMountain || t.mountain) parts.push(['Mountains', 0.45]);
  if (t.forest > 0.25) parts.push(['Forests', 0.3]);
  if (t.nearRiver) parts.push(['River', 0.15]);
  let bld = 0;
  for (const k in b) bld += (BUILDINGS[k]?.tour?.appeal || 0) * b[k];
  if (bld) parts.push(['Attractions', bld]);
  return parts;
}
export const cityAppeal = (g, c) => sum(appealParts(g, c).map((p) => p[1]));
export function lodging(g, c) {
  let cap = c.d.pop * 0.004;
  for (const k in c.buildings) cap += (BUILDINGS[k]?.tour?.cap || 0) * c.buildings[k];
  return cap;
}

// called inside compute(): fills c.d.tour for every city and returns national totals
export function tourismCompute(g, cities, ctx) {
  const T = g.tour, { CL, dist, sm, threat, lf, wcycle } = ctx;
  const safety = (1 - clamp((threat - 40) / 100, 0, 0.4)) * (1 - 0.6 * clamp(ctx.crimeX || 0, -0.1, 0.5));
  const price = clamp(1 - 0.5 * lf, 0.75, 1.35);
  const rep = 0.4 + T.rep / 100;
  const spend = 600 * Math.pow(Math.max(0.85, CL), 0.7);
  const airports = cities.filter((c) => c.buildings.airport > 0);
  // pass 1: unconstrained demand
  for (const c of cities) {
    const d = c.d, appeal = cityAppeal(g, c);
    const link = airports.length && !d.airport ? (g.links || []).some((l) => (l.a === c.id || l.b === c.id) && airports.some((x) => x.id === (l.a === c.id ? l.b : l.a))) : false;
    const access = 0.4 + (d.airport ? 1 + 0.1 * Math.min(3, d.airConn || 0) : 0) + (c.buildings.port > 0 ? 0.3 : 0) + (c.buildings.marina > 0 ? 0.2 : 0) + (link ? 0.3 : 0);
    d.tour = { appeal, access, raw: appeal * V0 * access * rep * safety * price * seasonF(c.arch, g.tick) * sm * (1 + 0.4 * (wcycle || 0)) * (1 - 0.006 * Math.min(40, d.pollution || 0)) * (g.host?.boost || 1) };
  }
  // airport throughput: visitors arrive by air through the nearest airport
  const air = new Map(airports.map((c) => [c.id, { dem: c.d.pop * 0.03, cap: airCap(c) }]));
  for (const c of cities) {
    if (!airports.length) { c.d.tour.airId = null; continue; }
    const near = c.d.airport ? c : airports.slice().sort((a, b) => dist(c, a) - dist(c, b))[0];
    c.d.tour.airId = near.id; air.get(near.id).dem += 0.6 * c.d.tour.raw;
  }
  for (const c of airports) { const a = air.get(c.id); c.d.airUtil = a.dem / a.cap; }
  // pass 2: constrain by airport throughput and lodging
  let visitors = 0, cap = 0, turned = 0, appeal = 0;
  const w0 = ctx.megaTourismVisitors || (() => 0);
  for (const c of cities) {
    const d = c.d, tr = d.tour, a = tr.airId ? air.get(tr.airId) : null;
    const airF = a ? 0.4 + 0.6 * Math.min(1, a.cap / Math.max(1, a.dem)) : 1;
    const lodge = lodging(g, c);
    const wanted = tr.raw * airF;
    const v = Math.min(wanted, lodge);
    tr.visitors = v + w0(c.id, spend); tr.lodging = lodge; tr.turned = Math.max(0, wanted - lodge); tr.airLimited = tr.raw - wanted;
    visitors += tr.visitors; cap += lodge; turned += tr.turned; appeal += tr.appeal;
  }
  const revenue = (visitors * spend * govShare) / 1e6;
  return { visitors, revenue, cap, turned, spend, appeal };
}

export function tourismTick(g, dt, ctx) {
  const T = g.tour, em = (r) => 1 - Math.pow(1 - r, dt);
  const n = T.now, avgPoll = g.stats?.pollution || 0;
  const safety = 1 - clamp((g.threat - 40) / 100, 0, 0.4);
  const boost = clamp(((ctx.sm || 1) - 1) / 0.8, 0, 1) * 25;
  const target = clamp((g.host?.legacy || 0) + 15 + 14 * Math.log(1 + (n.appeal || 0)) + boost + 10 * safety - 0.4 * avgPoll + (g.econ?.bank?.crisis > 0 ? -3 : 0), 5, 100);
  T.rep += (target - T.rep) * em(0.03);
  T.cd = Math.max(0, T.cd - dt);
  if (Math.floor(g.tick + 1e-9) > Math.floor(g.tick - dt + 1e-9)) {
    T.hist.push(Math.round(n.visitors)); if (T.hist.length > 120) T.hist.shift();
  }
  T.year = sum(T.hist.slice(-12));
}
export const promoteCost = (CL) => Math.round(40 * Math.max(0.85, CL));
export function promote(g, CL) {
  const T = g.tour, cost = promoteCost(CL);
  if (T.cd > 0) return 'The last campaign is still running. Wait a few months.';
  if (g.treasury < cost) return `Needs $${cost}M.`;
  g.treasury -= cost; T.cd = 5; T.rep = Math.min(100, T.rep + 6);
  return null;
}
