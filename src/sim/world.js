// The outside world: partner countries, trade deals, tariffs, diplomacy, foreign investment in Aurelia
// and Aurelia's investments abroad. Pure functions on `g`; the engine passes helpers in.
import { growthDrivers } from './econ.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const gauss = (rnd) => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());

// gdp in $B, rel = starting relations, prox = how near (more trade), rival = hostile neighbour
export const COUNTRIES = {
  solmar: { name: 'Solmar', icon: '🌾', tag: 'Farming neighbour', gdp: 60, growth: 0.035, stab: 70, rel: 30, base: 25, prox: 1.5, asset: 'agri', perk: { imp: 0.04 }, perkText: 'food imports 4% cheaper', stake: 300, desc: 'A friendly farming nation next door. Cheap food, small market.' },
  tessaly: { name: 'Tessaly', icon: '🦅', tag: 'Rival neighbour', gdp: 90, growth: 0.025, stab: 60, rel: -15, base: -15, prox: 1.4, asset: 'industry', rival: true, perk: { out: 0.005 }, perkText: 'output +0.5%', stake: 400, desc: 'Proud and well-armed. Relations decide whether the border is calm.' },
  kharsan: { name: 'Kharsan', icon: '🛢️', tag: 'Oil exporter', gdp: 260, growth: 0.03, stab: 48, rel: 10, base: 5, prox: 0.9, asset: 'oil', perk: { imp: 0.06 }, perkText: 'fuel imports 6% cheaper', stake: 600, desc: 'Rich in oil, rocky in politics. Big returns, big risks.' },
  norvia: { name: 'Norvia', icon: '❄️', tag: 'Rich, high-tech', gdp: 380, growth: 0.016, stab: 92, rel: 25, base: 20, prox: 0.8, asset: 'tech', perk: { rp: 3 }, perkText: '+3 research/mo', stake: 900, desc: 'Wealthy and orderly. Buys quality goods and invests quietly.' },
  brasilda: { name: 'Brasilda', icon: '🌴', tag: 'Large emerging market', gdp: 700, growth: 0.045, stab: 62, rel: 15, base: 12, prox: 0.7, asset: 'agri', perk: { imp: 0.03 }, perkText: 'imports 3% cheaper', stake: 800, desc: 'A fast-growing giant across the ocean. Huge demand, lively politics.' },
  zhangor: { name: 'Zhangor', icon: '🐉', tag: 'Industrial superpower', gdp: 2400, growth: 0.04, stab: 80, rel: 5, base: 0, prox: 0.6, asset: 'industry', perk: { exp: 0.03 }, perkText: 'goods exports +3%', stake: 1500, desc: 'The workshop of the world. The biggest market, and the hardest bargainer.' },
  valtoria: { name: 'Valtoria', icon: '🏛️', tag: 'Financial hub', gdp: 1100, growth: 0.02, stab: 85, rel: 20, base: 15, prox: 0.6, asset: 'finance', perk: { stockPE: 0.05 }, perkText: 'stronger stock market', stake: 1500, desc: 'Banks and capital markets. Its investors decide how much money flows in.' },
  nambaru: { name: 'Nambaru', icon: '🌽', tag: 'Poor farming republic', gdp: 12, growth: 0.05, stab: 42, rel: 15, base: 12, prox: 1.0, asset: 'agri', perk: { imp: 0.02 }, perkText: 'food imports 2% cheaper', stake: 120, desc: 'Poor and young. A tiny market, but very cheap labour and food, and it loves a generous neighbour.' },
  kovra: { name: 'Kovra', icon: '⛏️', tag: 'Poor mining state', gdp: 20, growth: 0.045, stab: 36, rel: 5, base: 5, prox: 0.9, asset: 'minerals', perk: { imp: 0.03 }, perkText: 'imports 3% cheaper', stake: 180, desc: 'Dusty mines and coup rumours. Sells minerals cheap, and a risky place to invest.' },
  tisalo: { name: 'Tisalo', icon: '🏝️', tag: 'Poor island economy', gdp: 35, growth: 0.04, stab: 55, rel: 20, base: 15, prox: 1.1, asset: 'ports', perk: { exp: 0.015 }, perkText: 'exports +1.5%', stake: 200, desc: 'Fishing and beaches, little else. Cheap to befriend.' },
  nordhelm: { name: 'Nordhelm', icon: '🧊', tag: 'Rich, high-tech', gdp: 520, growth: 0.012, stab: 95, rel: 10, base: 8, prox: 0.7, asset: 'tech', perk: { rp: 2 }, perkText: '+2 research/mo', stake: 1100, desc: 'Cold, rich and rational. Buys premium goods and prizes trustworthy partners.' },
  veldt: { name: 'Veldt Union', icon: '🏭', tag: 'Rich industrial bloc', gdp: 850, growth: 0.018, stab: 88, rel: 0, base: 0, prox: 0.65, asset: 'industry', perk: { exp: 0.02 }, perkText: 'goods exports +2%', stake: 1300, desc: 'A rich federation of factories. Huge appetite for materials and a tough negotiator.' },
  aurum: { name: 'Aurum Emirates', icon: '👑', tag: 'Rich oil monarchy', gdp: 330, growth: 0.02, stab: 72, rel: 10, base: 8, prox: 0.75, asset: 'oil', perk: { imp: 0.04 }, perkText: 'fuel imports 4% cheaper', stake: 700, desc: 'Oil money looking for somewhere to go. Generous investors, picky about politics.' },
  isar: { name: 'Isar', icon: '⚓', tag: 'Island port state', gdp: 25, growth: 0.03, stab: 75, rel: 20, base: 18, prox: 1.1, asset: 'ports', perk: { exp: 0.02 }, perkText: 'exports +2%', stake: 250, desc: 'A small trading island with excellent harbours.' },
  varnak: { name: 'Varnak', icon: '🐻', tag: 'Steppe military power', gdp: 640, growth: 0.02, stab: 58, rel: -5, base: -5, prox: 0.55, asset: 'oil', perk: { imp: 0.04 }, perkText: 'fuel imports 4% cheaper', stake: 900, desc: 'A vast, armed and suspicious power on the far northern plains. Respects strength.' },
  zamira: { name: 'Zamira', icon: '🌍', tag: 'Young giant', gdp: 160, growth: 0.055, stab: 44, rel: 12, base: 10, prox: 0.7, asset: 'agri', perk: { imp: 0.03 }, perkText: 'food imports 3% cheaper', stake: 250, desc: 'A fast-growing, restless land of farms and new cities. Coups are common.' },
  ilvane: { name: 'Ilvane', icon: '💎', tag: 'Rare-earth highlands', gdp: 48, growth: 0.04, stab: 52, rel: 8, base: 6, prox: 0.8, asset: 'minerals', perk: { imp: 0.03 }, perkText: 'imports 3% cheaper', stake: 200, desc: 'High mountains full of rare minerals. Everyone wants its contracts.' },
  pelagos: { name: 'Pelagos', icon: '🐚', tag: 'Archipelago republic', gdp: 72, growth: 0.03, stab: 78, rel: 15, base: 12, prox: 0.9, asset: 'ports', perk: { exp: 0.015 }, perkText: 'exports +1.5%', stake: 220, desc: 'Hundreds of islands and a fleet of ferries. Neutral and friendly.' },
  hesperon: { name: 'Hesperon', icon: '🏺', tag: 'Old declining empire', gdp: 900, growth: 0.008, stab: 76, rel: 0, base: 2, prox: 0.6, asset: 'finance', perk: { stockPE: 0.04 }, perkText: 'stronger stock market', stake: 1300, desc: 'Ancient, rich and tired. Proud of its past and wary of rising powers.' },
  arkanth: { name: 'Arkanth League', icon: '🔱', tag: 'Naval trading league', gdp: 310, growth: 0.022, stab: 80, rel: 8, base: 5, prox: 0.7, asset: 'ports', perk: { exp: 0.02 }, perkText: 'exports +2%', stake: 700, desc: 'Merchant cities that own the sea lanes. They sell to everyone and fight when trade is threatened.' },
  qarun: { name: 'Qarun', icon: '🏜️', tag: 'Gas emirate', gdp: 210, growth: 0.025, stab: 54, rel: 8, base: 6, prox: 0.75, asset: 'oil', perk: { imp: 0.03 }, perkText: 'fuel imports 3% cheaper', stake: 500, desc: 'Desert gas fields and a ruler who plays every bloc against every other.' },
  mirador: { name: 'Mirador', icon: '🌶️', tag: 'Lively federation', gdp: 460, growth: 0.034, stab: 60, rel: 12, base: 10, prox: 0.7, asset: 'agri', perk: { imp: 0.02 }, perkText: 'imports 2% cheaper', stake: 700, desc: 'Noisy elections, big harvests and a strong sense of its own destiny.' },
  taikoo: { name: 'Taikoo', icon: '🎌', tag: 'Chip island', gdp: 520, growth: 0.03, stab: 82, rel: 10, base: 8, prox: 0.65, asset: 'tech', perk: { rp: 3 }, perkText: '+3 research/mo', stake: 1000, desc: 'A small island that makes the best microchips on Earth. Everyone needs it; one big neighbour covets it.' },
  lorien: { name: 'Lorien', icon: '🌲', tag: 'Forest confederation', gdp: 115, growth: 0.02, stab: 88, rel: 14, base: 12, prox: 0.8, asset: 'agri', perk: { imp: 0.02 }, perkText: 'imports 2% cheaper', stake: 260, desc: 'Timber, lakes and calm politics. Rarely makes news.' },
};
export const IDS = Object.keys(COUNTRIES);
export const DEAL_LABEL = { none: 'No deal', fta: 'Free trade', ally: 'Allied', embargo: 'Embargo' };

function weights() {
  const w = {}; let t = 0;
  for (const id of IDS) { w[id] = Math.pow(COUNTRIES[id].gdp, 0.6) * COUNTRIES[id].prox; t += w[id]; }
  for (const id of IDS) w[id] /= t;
  return w;
}
const W = weights();
export const demandShare = (id) => W[id];

export function initWorld(g) {
  const c = {};
  for (const id of IDS) {
    const k = COUNTRIES[id];
    c[id] = { rel: k.rel, deal: 'none', stake: 0, vidx: 1, gdp: k.gdp, gr: k.growth, stab: k.stab, tariff: 0.12, cd: 0, talks: 0, dispute: 0, invested: 0 };
  }
  g.world = { c, tariff: 0.1, cycle: 0, demand: 1, fdi: 0, fdiTarget: 0, attract: 0.5, M0: 0, I0: 0, m: { exp: 1, imp: 1, out: 1 }, income: 0, ready: false };
  setBaselines(g);
}
function setBaselines(g) {
  const w = g.world; w.M0 = access(g, false); w.I0 = supply(g, false); w.ready = true;
}
export function repairWorld(g) {
  if (!g.world) { initWorld(g); return; }
  const w = g.world;
  const old = !w.c?.varnak;
  w.c = w.c || {};
  for (const id of IDS) {
    const k = COUNTRIES[id];
    w.c[id] = { rel: k.rel, deal: 'none', stake: 0, vidx: 1, gdp: k.gdp, gr: k.growth, stab: k.stab, tariff: 0.12, cd: 0, talks: 0, dispute: 0, invested: 0, ...(w.c[id] || {}) };
    for (const f in w.c[id]) if (typeof w.c[id][f] === 'number' && !Number.isFinite(w.c[id][f])) w.c[id][f] = 0;
  }
  for (const [f, d] of Object.entries({ tariff: 0.1, cycle: 0, demand: 1, fdi: 0, fdiTarget: 0, attract: 0.5, income: 0 })) if (!Number.isFinite(w[f])) w[f] = d;
  w.m = { exp: 1, imp: 1, out: 1, ...(w.m || {}) };
  if (!w.ready || old) setBaselines(g);
}

// how open each partner's market is to us (0..1.4)
function accessOf(g, id) {
  const c = g.world.c[id];
  if (c.deal === 'embargo') return 0.03;
  let a = 0.5 + 0.0025 * c.rel - 1.5 * c.tariff;
  if (c.deal === 'fta' || c.deal === 'ally') a += 0.42;
  if (c.deal === 'ally') a += 0.08;
  return clamp(a, 0.05, 1.4);
}
function access(g, useDemand = true) {
  let m = 0;
  for (const id of IDS) m += W[id] * accessOf(g, id) * (useDemand ? 1 + 0.5 * g.world.cycle : 1);
  return m;
}
function supply(g) {
  let m = 0;
  for (const id of IDS) { const c = g.world.c[id]; const a = c.deal === 'embargo' ? 0.1 : 0.5 + 0.0015 * c.rel + (c.deal === 'fta' || c.deal === 'ally' ? 0.3 : 0) - 0.5 * (g.world.tariff * (c.deal === 'fta' || c.deal === 'ally' ? 0 : 1)); m += W[id] * a; }
  return m;
}
export const ftaShare = (g) => sum(IDS.map((id) => (['fta', 'ally'].includes(g.world.c[id].deal) ? W[id] : 0)));
export const portfolio = (g) => sum(IDS.map((id) => g.world.c[id].stake * g.world.c[id].vidx));
export const yieldOf = (g, id) => clamp(0.035 + 0.6 * g.world.c[id].gr + (g.world.c[id].stab < 40 ? -0.02 : 0) + 0.00015 * g.world.c[id].rel, 0, 0.12);
export const allies = (g) => IDS.filter((id) => g.world.c[id].deal === 'ally');

export function threatBase(g) {
  if (!g.world) return 35;
  let t = 28;
  for (const id of IDS) { const c = g.world.c[id], k = COUNTRIES[id]; if (k.rival) t += 22 * clamp(-c.rel / 70 + 0.3, 0, 1.2); else if (c.rel < -40) t += 4; if (c.deal === 'ally') t -= 7; if (c.deal === 'embargo') t += 3; }
  return clamp(t, 8, 70);
}

// ---- derived modifiers used by the rest of the sim
export function worldMods(g) {
  const w = g.world, M = access(g);
  let perkExp = 0, perkImp = 0, perkOut = 0, pe = 0, rp = 0;
  for (const id of IDS) { const k = COUNTRIES[id]; if (w.c[id].stake * w.c[id].vidx >= k.stake) { perkExp += k.perk.exp || 0; perkImp += k.perk.imp || 0; perkOut += k.perk.out || 0; pe += k.perk.stockPE || 0; rp += k.perk.rp || 0; } }
  const fdiShare = clamp(w.fdi / Math.max(1, g.stats?.gdpAnnual || 1), 0, 0.5);
  return {
    exp: clamp(1 + 0.9 * (M - w.M0), 0.3, 1.7) * w.demand * (1 + perkExp),
    imp: clamp((1 - 0.5 * (supply(g) - w.I0)) * (1 + 0.5 * w.tariff * (1 - ftaShare(g))) / (1 + 0.5 * 0.1) * (1 - perkImp), 0.75, 1.5),
    out: 1 + 0.12 * fdiShare + perkOut, pe, rp,
  };
}
export function worldPerk(g, key) {
  let v = 0;
  for (const id of IDS) { const k = COUNTRIES[id]; if (g.world.c[id].stake * g.world.c[id].vidx >= k.stake) v += k.perk[key] || 0; }
  return v;
}

export function attractiveness(g) {
  const e = g.econ, Q = growthDrivers(g).Q;
  const s = 0.3 * clamp(Q / 1.2, 0, 1) + 0.2 * clamp(g.approval / 80, 0, 1) + 0.15 * clamp((0.45 - e.corpTax) / 0.35, 0, 1) + 0.15 * clamp(1 - g.corruption / 0.5, 0, 1)
    + 0.1 * clamp(ftaShare(g) / 0.4, 0, 1) + 0.1 * (e.bank.crisis > 0 ? 0 : 1) - (e.infl > 0.1 ? 0.2 : 0) - (g.threat > 70 ? 0.2 : 0) - 0.6 * Math.max(0, (g.soc?.crime ?? 0.3) - 0.3) - (e.cycle < -0.03 ? 0.08 : 0);
  return clamp(s, 0, 1);
}
// who owns the foreign stake in Aurelia (shares follow size and relations)
export function fdiShares(g) {
  const raw = {}; let t = 0;
  for (const id of IDS) { const c = g.world.c[id]; raw[id] = W[id] * clamp(0.4 + 0.012 * c.rel + (c.deal === 'embargo' ? -1 : 0) + (['fta', 'ally'].includes(c.deal) ? 0.4 : 0), 0, 2) * (COUNTRIES[id].asset === 'finance' ? 1.5 : 1); t += raw[id]; }
  const out = {};
  for (const id of IDS) out[id] = t > 0 ? raw[id] / t : 0;
  return out;
}

// ---- dynamics
export function worldTick(g, dt, ctx) {
  const w = g.world, { rnd, logEv } = ctx, em = (r) => 1 - Math.pow(1 - r, dt);
  const gdpAnn = Math.max(1, g.stats?.gdpAnnual || 1);
  w.cycle += -0.1 * w.cycle * dt + 0.005 * gauss(rnd) * Math.sqrt(dt);
  w.cycle = clamp(w.cycle, -0.07, 0.04);
  let dg = 0;
  for (const id of IDS) {
    const c = w.c[id], k = COUNTRIES[id];
    c.gr = clamp(k.growth + 0.8 * w.cycle + 0.01 * gauss(rnd) * 0 + (c.stab < 30 ? -0.04 : 0), -0.08, 0.1);
    c.gdp *= Math.pow(1 + c.gr, dt / 12);
    c.stab = clamp(c.stab + (k.stab - c.stab) * em(0.03) + gauss(rnd) * 3 * Math.sqrt(dt), 5, 98);
    c.vidx = clamp(c.vidx * Math.exp(((c.gr + 0.01) * dt) / 12 + 0.12 * gauss(rnd) * Math.sqrt(dt / 12)), 0.15, 8);
    c.cd = Math.max(0, c.cd - dt); c.dispute = Math.max(0, c.dispute - dt);
    dg += W[id] * c.gr;
    // their tariff on us
    const tT = c.deal === 'fta' || c.deal === 'ally' ? 0 : clamp(0.08 + 0.7 * g.world.tariff + (c.dispute > 0 ? 0.06 : 0) - 0.0006 * c.rel, 0, 0.4);
    c.tariff += (tT - c.tariff) * em(0.08);
    // relations drift
    const tar = (c.ideo || 0) + k.base + (c.deal === 'fta' ? 15 : 0) + (c.deal === 'ally' ? 35 : 0) + (c.deal === 'embargo' ? -60 : 0) - (c.deal === 'fta' || c.deal === 'ally' ? 0 : Math.max(0, (g.world.tariff - 0.1) * 120)) + Math.min(15, (c.stake * c.vidx) / 120) - (c.dispute > 0 ? 12 : 0);
    c.rel = clamp(c.rel + (tar - c.rel) * em(0.04) + gauss(rnd) * 0.8 * Math.sqrt(dt), -100, 100);
    // trade talks
    if (c.talks > 0) {
      c.talks -= dt;
      if (c.talks <= 0) {
        c.talks = 0;
        if (rnd() < 0.55 + 0.004 * c.rel) { c.deal = 'fta'; c.tariff = 0; logEv(g, `${k.name} signs a free-trade agreement with Aurelia. Tariffs between us drop to zero.`, 'good'); }
        else { c.rel = Math.max(-100, c.rel - 6); logEv(g, `Trade talks with ${k.name} collapsed over farm and steel quotas. Relations cool.`, 'bad'); }
      }
    }
    // expropriation and bad times for our stakes
    if (c.stake > 0 && c.rel < -45 && rnd() < 0.04 * dt) { c.stake *= 0.5; logEv(g, `${k.name} seizes part of Aurelia's assets there. Half of the stake is lost.`, 'bad'); }
  }
  w.demand *= Math.pow(1 + dg, dt / 12);

  // random world events
  if (rnd() < 0.012 * dt) {
    const id = IDS[Math.floor(rnd() * IDS.length)], c = w.c[id], k = COUNTRIES[id], r = rnd();
    if (r < 0.28) { c.rel = Math.min(100, c.rel + 10); logEv(g, `${k.name} invites Aurelia to a summit. Relations warm.`, 'good'); }
    else if (r < 0.5) { c.dispute = 12; c.rel -= 8; logEv(g, `${k.name} accuses Aurelia of unfair trade and raises tariffs for a year.`, 'bad'); }
    else if (r < 0.8) { c.stab = Math.max(5, c.stab - 35); if (c.stake > 0) { c.vidx *= 0.65; logEv(g, `Crisis in ${k.name}: markets fall, and Aurelia's stake loses a third of its value.`, 'bad'); } else logEv(g, `Political crisis in ${k.name}.`, 'info'); }
    else if (k.rival) { g.threat = Math.min(95, g.threat + 8); c.rel -= 10; logEv(g, `${k.name} masses troops near the border. Tensions rise.`, 'bad'); }
    else { c.vidx *= 1.25; logEv(g, `${k.name} booms. Aurelia's holdings there jump in value.`, 'good'); }
  }

  // foreign investment into Aurelia
  const att = attractiveness(g);
  w.attract += (att - w.attract) * em(0.1);
  w.fdiTarget = w.attract * 0.3 * gdpAnn * (1 + 0.3 * clamp(ftaShare(g), 0, 1));
  const rate = w.fdi < w.fdiTarget ? 0.012 : 0.05;
  w.fdi = Math.max(0, w.fdi + (w.fdiTarget - w.fdi) * em(rate));
  if (w.fdi > 0.05 * gdpAnn && att < 0.25 && rnd() < 0.03 * dt) { g.econ.lf = Math.max(-1.1, g.econ.lf - 0.12); logEv(g, 'Capital flight: foreign investors pull money out and the crown slides.', 'bad'); }

  // overseas portfolio income (credited in compute)
  w.income = sum(IDS.map((id) => (w.c[id].stake * w.c[id].vidx * yieldOf(g, id)) / 12));
  w.m = worldMods(g);
}

// ---- player actions (return an error string or null)
const CL = (g) => Math.max(0.85, Math.pow(Math.max(1000, g.stats?.gdpPc || 3500) / 3500, 1.05));
const fm = (g) => 1 - 0.3 * (g.parl?.cabinet?.foreign ? (g.parl.cabinet.foreign.comp - 60) / 100 : -0.15);
export const visitCost = (g) => Math.round(25 * CL(g) * fm(g));
export const dealCost = (g) => Math.round(60 * CL(g) * fm(g));
export const allyCost = (g) => Math.round(120 * CL(g) * fm(g));
function spend(g, n) { if (g.treasury < n) return `Not enough cash (${n >= 1000 ? '$' + (n / 1000).toFixed(2) + 'B' : '$' + n + 'M'}).`; g.treasury -= n; return null; }

export function setTariff(g, v) { g.world.tariff = clamp(v, 0, 0.4); return null; }
export function visit(g, id) {
  const c = g.world.c[id]; if (c.cd > 0) return 'A visit was made recently. Wait a few months.';
  const e = spend(g, visitCost(g)); if (e) return e;
  c.rel = Math.min(100, c.rel + 8); c.cd = 6; return null;
}
export function aid(g, id, amt) {
  const c = g.world.c[id], e = spend(g, amt); if (e) return e;
  c.rel = Math.min(100, c.rel + Math.min(20, (amt / 50) * 2)); c.stab = Math.min(98, c.stab + 3); return null;
}
export function negotiate(g, id) {
  const c = g.world.c[id];
  if (c.deal === 'fta' || c.deal === 'ally') return 'A deal is already in force.';
  if (c.deal === 'embargo') return 'Lift the embargo first.';
  if (c.talks > 0) return 'Talks are already under way.';
  if (c.rel < 25) return 'Relations are too cold for talks (need 25+). Try a state visit or aid.';
  const e = spend(g, dealCost(g)); if (e) return e;
  c.talks = 8; return null;
}
export function sanction(g, id) {
  const c = g.world.c[id];
  if (c.deal === 'embargo') { c.deal = 'none'; return null; }
  c.deal = 'embargo'; c.rel = Math.max(-100, c.rel - 40); c.talks = 0; return null;
}
export function alliance(g, id) {
  const c = g.world.c[id];
  if (c.deal === 'ally') { c.deal = 'fta'; return null; }
  if (c.deal !== 'fta') return 'An alliance needs a free-trade deal first.';
  if (c.rel < 55) return 'Relations must be 55+ for an alliance.';
  if (COUNTRIES[id].rival) return `${COUNTRIES[id].name} will not sign.`;
  const e = spend(g, allyCost(g)); if (e) return e;
  c.deal = 'ally'; return null;
}
export function investAbroad(g, id, amt) {
  const c = g.world.c[id];
  if (c.deal === 'embargo') return 'You cannot invest in a country under embargo.';
  if (c.rel < -20) return 'Relations are too poor for investors to be welcome.';
  const e = spend(g, amt); if (e) return e;
  c.stake += amt / c.vidx; c.invested += amt; return null;
}
export function divest(g, id, amt) {
  const c = g.world.c[id], val = c.stake * c.vidx;
  if (val <= 0) return 'No holdings there.';
  const take = Math.min(amt, val), f = take / val;
  c.stake *= 1 - f; c.invested *= 1 - f; g.treasury += take; return null;
}
