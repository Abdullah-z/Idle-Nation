// Armed forces, readiness, and wars with the rival neighbour.
import { COUNTRIES } from './world.js';
import { PROVINCES } from './geo.js';
import { GOALS } from './campaign.js';
import { TECHS } from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const gauss = (rnd) => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());

export const UNITS = {
  inf: { name: 'Army infantry', icon: '🪖', cost: 30, up: 0.6, power: 2, men: 12000, desc: 'Foot soldiers (12,000 per unit). Cheap and numerous: they hold ground.' },
  arm: { name: 'Army armoured corps', icon: '🛡️', cost: 90, up: 1.6, power: 6, men: 8000, desc: 'Tank crews and mechanised troops (8,000 per unit). They fight best with tanks from the Arsenal.' },
  navy: { name: 'Navy personnel', icon: '⚓', cost: 140, up: 2.2, power: 8, men: 5000, need: 'port', desc: 'Sailors and naval staff (5,000 per unit). Need a port. Ships come from the Arsenal.' },
  air: { name: 'Air force personnel', icon: '✈️', cost: 180, up: 2.8, power: 10, men: 3000, need: 'airport', desc: 'Pilots and ground crew (3,000 per unit). Need an airport. Aircraft come from the Arsenal.' },
};
export const UIDS = Object.keys(UNITS);

// Equipment: bought abroad at a premium, or built at home in military plants (which draw on the supply chains).
export const EQUIP = {
  tank: { name: 'Main battle tanks', icon: '🛡️', cost: 14, up: 0.05, power: 1, men: 4, maker: 'tankworks', rate: 2.5, mats: { steel: 0.45, machinery: 0.05 }, desc: 'Armoured punch for land wars.' },
  sam: { name: 'Air-defence batteries', icon: '📡', cost: 22, up: 0.08, power: 1.5, men: 30, maker: 'tankworks', rate: 1, mats: { steel: 0.2, chips: 0.02, machinery: 0.03 }, desc: 'Missiles that shoot planes and rockets down.' },
  jet: { name: 'Fighter jets', icon: '🛩️', cost: 55, up: 0.3, power: 3, men: 40, need: 'airport', maker: 'aircraftplant', rate: 1, mats: { steel: 0.25, chips: 0.06, machinery: 0.06, copper: 0.02 }, desc: 'Win the skies. Needs an airport.' },
  drone: { name: 'Combat drones', icon: '🛸', cost: 9, up: 0.03, power: 0.8, men: 1, tech: 'drones', maker: 'aircraftplant', rate: 4, mats: { chips: 0.02, copper: 0.006, machinery: 0.004 }, desc: 'Cheap, expendable and no pilots. Needs the Drone Warfare technology.' },
  destroyer: { name: 'Destroyers', icon: '🚢', cost: 85, up: 0.35, power: 5, men: 250, need: 'port', maker: 'shipyard', rate: 0.22, mats: { steel: 6, machinery: 0.5, chips: 0.1 }, desc: 'Escort the coast and the sea lanes. Needs a port.' },
  sub: { name: 'Submarines', icon: '🐋', cost: 80, up: 0.3, power: 4, men: 120, need: 'port', maker: 'shipyard', rate: 0.15, mats: { steel: 5, machinery: 0.5, chips: 0.1 }, desc: 'Silent hunters. Needs a port.' },
  carrier: { name: 'Aircraft carriers', icon: '🛳️', cost: 800, up: 4, power: 40, men: 3200, need: 'port', tech: 'navalair', max: 3, maker: 'shipyard', rate: 0.03, mats: { steel: 40, machinery: 3, chips: 0.6, copper: 0.3 }, desc: 'A floating airbase. Needs Carrier Aviation, a port and a shipyard to build.' },
  missile: { name: 'Missiles', icon: '🚀', cost: 7, up: 0.03, power: 0.6, men: 3, tech: 'rockets', maker: 'missileworks', rate: 6, mats: { chemicals: 0.08, steel: 0.05, chips: 0.01 }, desc: 'Long-range strike. Needs the Rocketry technology.' },
};
export const EIDS = Object.keys(EQUIP);
export const IMPORT_MARKUP = 1.6, WAR_MARKUP = 2.2, LOCAL_SHARE = 0.55;

export function initMil(g) { g.mil = { eq: {}, lines: {}, prog: {}, u: { inf: 0, arm: 0, navy: 0, air: 0 }, ready: 60, conscript: false, mobil: false, war: null, wars: [], cd: 0, support: 60, casualties: 0 }; repairMil(g); }
export function repairMil(g) {
  if (!g.mil) return initMil(g);
  const m = g.mil; m.eq = m.eq || {}; m.lines = m.lines || {}; m.prog = m.prog || {}; for (const k of EIDS) { m.eq[k] ??= 0; m.lines[k] = { on: false, target: 0, ...(m.lines[k] || {}) }; m.prog[k] ??= 0; }
  m.u = { inf: 0, arm: 0, navy: 0, air: 0, ...(m.u || {}) };
  for (const k in m.u) m.u[k] = Math.round(m.u[k]); for (const k in m.eq) m.eq[k] = Math.round(m.eq[k]); // older saves may hold fractions m.wars = m.wars || []; m.ready ??= 60; m.cd ??= 0; m.support ??= 60; m.casualties ??= 0;
}

export const cost = (k, CL) => Math.round(UNITS[k].cost * Math.max(0.85, CL));
export const personnel = (g) => sum(UIDS.map((k) => g.mil.u[k] * UNITS[k].men)) + sum(EIDS.map((k) => (g.mil.eq?.[k] || 0) * EQUIP[k].men));
export const rawPower = (g) => sum(UIDS.map((k) => g.mil.u[k] * UNITS[k].power)) + sum(EIDS.map((k) => (g.mil.eq?.[k] || 0) * EQUIP[k].power));
export const upkeep = (g, CL) => (sum(UIDS.map((k) => g.mil.u[k] * UNITS[k].up)) + sum(EIDS.map((k) => (g.mil.eq?.[k] || 0) * EQUIP[k].up))) * Math.max(0.85, CL) * (g.mil.conscript ? 0.75 : 1) * (g.mil.mobil ? 1.5 : 1) * (g.mil.war ? 1.8 : 1);
// extra defense power the forces add on top of the base budget and bases
export const powerBonus = (g) => rawPower(g) * 0.55 * (0.5 + 0.5 * g.mil.ready / 100) * (1 + 0.06 * (g.eraIdx || 0)) * (g.mil.mobil ? 1.2 : 1);
export const foeStrength = (g, id) => { const c = g.world.c[id]; return 25 + 4.8 * Math.sqrt(Math.max(1, c.gdp)) + c.stab / 6; };
export const allyPower = (g) => sum(Object.keys(COUNTRIES).filter((id) => g.world.c[id].deal === 'ally').map((id) => 6 + 2 * Math.sqrt(g.world.c[id].gdp)));
export const rivalId = () => Object.keys(COUNTRIES).find((id) => COUNTRIES[id].rival);

export function canRecruit(g, k) {
  const U = UNITS[k];
  if (g.mil.war && false) return null;
  if (U.need === 'port' && !g.cities.some((c) => c.buildings.port > 0)) return 'Needs a port city';
  if (U.need === 'airport' && !g.cities.some((c) => c.buildings.airport > 0)) return 'Needs an airport';
  const work = sum(g.cities.map((c) => c.bands[1] + c.bands[2] + c.bands[3]));
  if (personnel(g) + U.men > work * 0.05) return 'Not enough eligible citizens (5% of working-age population max)';
  return null;
}
export function recruit(g, k, CL) {
  const why = canRecruit(g, k); if (why) return why;
  const c = cost(k, CL); if (g.treasury < c) return `Needs $${c}M`;
  g.treasury -= c; g.mil.u[k] += 1; return null;
}
export function disband(g, k) { if (g.mil.u[k] < 1) return 'None to disband'; g.mil.u[k] -= 1; return null; }
export function toggle(g, key) { g.mil[key] = !g.mil[key]; return null; }

function endWar(g, ctx, result, text) {
  const m = g.mil, w = m.war, c = g.world.c[w.foe], k = COUNTRIES[w.foe];
  m.wars.unshift({ foe: w.foe, result, months: Math.round(w.months), t: g.tick, dead: Math.round(w.dead) });
  if (m.wars.length > 6) m.wars.length = 6;
  g.effects = g.effects.filter((e) => e.id !== 'war');
  c.deal = 'none'; m.war = null; m.mobil = false; m.cd = 12;
  ctx.logEv(g, text, result === 'won' ? 'good' : 'bad');
  return k;
}
export function declareWar(g, ctx, foeId, goal = 'province') {
  const foe = foeId || rivalId(), m = g.mil;
  if (m.war) return 'Already at war';
  if (!foe) return 'No enemy';
  beginWar(g, ctx, foe, true, GOALS[goal] ? goal : 'province');
  return null;
}
function beginWar(g, ctx, foe, byUs, goal = 'province') {
  const m = g.mil, c = g.world.c[foe];
  m.war = { foe, f: 0, months: 0, dead: 0, byUs, cd: 0, goal, supply: 75 };
  c.deal = 'embargo'; c.rel = Math.min(c.rel, -60); m.support = byUs ? (foe === rivalId() ? 45 : 38) : 75;
  if (byUs && foe !== rivalId()) { for (const id of Object.keys(COUNTRIES)) if (id !== foe) g.world.c[id].rel = Math.max(-100, g.world.c[id].rel - 6); g.threat = Math.min(95, g.threat + 6); }
  g.effects.push({ id: 'war', label: 'War', months: 9999, total: 9999, mods: { outputMult: 0.93, tradeMult: 0.8 }, kind: 'bad' });
  g.threat = Math.min(95, g.threat + 15);
  ctx.logEv(g, byUs ? `⚔️ Aurelia declares war on ${COUNTRIES[foe].name}.` : `⚔️ ${COUNTRIES[foe].name} invades across the border! Aurelia is at war.`, 'bad');
}
export function ceasefire(g, ctx, CL) {
  const m = g.mil, w = m.war; if (!w) return 'Not at war';
  if (w.cd > 0) return `Talks stalled. Try again in ${Math.ceil(w.cd)} months.`;
  const c = Math.round(60 * Math.max(0.85, CL)); if (g.treasury < c) return `Needs $${c}M`;
  g.treasury -= c;
  const p = clamp(0.4 + w.f / 250 + (50 - m.support) * -0.002, 0.15, 0.85);
  if (ctx.rnd() < p) { endWar(g, ctx, 'draw', `🕊️ A ceasefire with ${COUNTRIES[w.foe].name} holds after ${Math.round(w.months)} months of war.`); g.world.c[w.foe].rel = -25; return null; }
  w.cd = 3; ctx.logEv(g, `${COUNTRIES[w.foe].name} rejects the ceasefire offer.`, 'warn'); return 'Rejected. Try again in 3 months.';
}

export function milTick(g, dt, ctx) {
  const m = g.mil, em = (r) => 1 - Math.pow(1 - r, dt);
  produceTick(g, dt, ctx);
  const readyT = clamp(25 + 55 * g.budget.defense - (m.conscript ? 0 : 0) + (m.mobil ? 20 : 0) + (m.war ? 10 : 0), 15, 100);
  m.ready += (readyT - m.ready) * em(0.08);
  m.cd = Math.max(0, m.cd - dt);
  if (m.conscript) g.approval = clamp(g.approval - 0.12 * dt, 0, 100);
  if (m.mobil) g.approval = clamp(g.approval - 0.1 * dt, 0, 100);
  const foe = m.war?.foe || rivalId(); if (!foe) return;
  const c = g.world.c[foe];
  if (!m.war) {
    if (g.tick < 36 || m.cd > 0) return;
    const Q = foeStrength(g, foe), P = g.defense;
    if (P < Q * 0.85 && c.deal !== 'ally') c.rel = Math.max(-80, c.rel - 1.0 * dt); // a weak neighbour invites bullying
    const held = PROVINCES.filter((x) => x.nation === foe && g.territory.annexed.includes(x.id)).length;
    const p = 0.03 * dt * (1 + 0.6 * held) * clamp((-c.rel - 25) / 30, 0, 1) * clamp(1.5 - P / Q, 0, 1) * clamp((g.threat - 25) / 25, 0.3, 1.5);
    if (ctx.rnd() < p) beginWar(g, ctx, foe, false);
    return;
  }
  const w = m.war, Q = foeStrength(g, foe) * (1 + 0.1 * (w.months > 24 ? 0.5 : 0));
  w.supply = clamp((w.supply ?? 75) - (GOALS[w.goal] || GOALS.province).drain * dt, 0, 100);
  const P = (g.defense + allyPower(g)) * (0.65 + 0.35 * w.supply / 100);
  w.months += dt; w.cd = Math.max(0, w.cd - dt);
  w.f = clamp(w.f + (18 * Math.log(P / Q) + 3.2 * gauss(ctx.rnd) / Math.sqrt(Math.max(dt, 0.25))) * dt * 0.8, -100, 100);
  // attrition
  const ratio = clamp(Q / P, 0.3, 2.2);
  // whole units only: the expected loss is split into a certain part and a chance of one more
  const lose = (n, exp) => { if (n <= 0 || exp <= 0) return n; const w = Math.floor(exp); return Math.max(0, n - w - (ctx.rnd() < exp - w ? 1 : 0)); };
  for (const k of UIDS) m.u[k] = lose(Math.round(m.u[k]), m.u[k] * 0.012 * ratio * dt);
  for (const k of EIDS) m.eq[k] = lose(Math.round(m.eq[k]), m.eq[k] * 0.014 * ratio * dt * (k === 'drone' || k === 'missile' ? 2.5 : 1));
  const dead = personnel(g) * 0.004 * ratio * dt + 80 * dt;
  w.dead += dead; m.casualties += dead;
  const city = g.cities[Math.floor(ctx.rnd() * g.cities.length)];
  for (let i = 1; i <= 3; i++) city.bands[i] = Math.max(0, city.bands[i] - (dead / 3));
  m.support = clamp(m.support + (w.f / 100) * 2.5 * dt - 0.6 * dt - dead / 40000, 5, 100);
  g.approval = clamp(g.approval + ((m.support - 50) / 50) * 0.5 * dt - 0.25 * dt, 0, 100);
  if (m.support <= 8 && w.months > 12 && Math.abs(w.f) < 70) { endWar(g, ctx, 'draw', `🕊️ War weariness forces an armistice with ${COUNTRIES[foe].name} after ${Math.round(w.months)} months.`); c.rel = -30; return; }
  const G = GOALS[w.goal] || GOALS.province;
  if (w.f >= G.win) {
    const reps = Math.round((150 + ctx.rnd() * 250) * Math.max(0.85, ctx.CL) * G.rep);
    g.treasury += reps; g.approval = clamp(g.approval + 10, 0, 100); g.threat = Math.max(10, g.threat - 25);
    endWar(g, ctx, 'won', `🏆 Victory over ${COUNTRIES[foe].name}! They pay $${reps}M in reparations. The nation celebrates.`);
    for (let i = 0; i < G.land; i++) ctx.annex?.(foe);
    c.rel = -10;
  } else if (w.f <= -70) {
    const pay = Math.round(Math.max(200, g.treasury * 0.25));
    g.treasury -= pay; g.approval = clamp(g.approval - 12, 0, 100);
    const frontier = [...g.cities].sort((a, b) => b.x - a.x)[0];
    for (let i = 0; i < frontier.bands.length; i++) frontier.bands[i] *= 0.7;
    for (const k of Object.keys(frontier.buildings)) frontier.buildings[k] = Math.floor(frontier.buildings[k] * 0.6);
    g.threat = Math.min(95, g.threat + 10);
    endWar(g, ctx, 'lost', `💥 Defeat. ${COUNTRIES[foe].name} imposes a $${pay}M indemnity and ${frontier.name} is ravaged.`);
    ctx.retake?.(foe);
    c.rel = -55;
  }
}

// ---------------------------------------------------------------- arsenal
export const plants = (g, id) => g.cities.reduce((a, c) => a + (c.buildings[id] || 0), 0);
export const eqCost = (k, CL, war) => Math.round(EQUIP[k].cost * Math.max(0.85, CL) * (war ? WAR_MARKUP : IMPORT_MARKUP));
export const eqLocalCost = (k, CL) => Math.round(EQUIP[k].cost * Math.max(0.85, CL) * LOCAL_SHARE * 10) / 10;
export function canBuyEq(g, k) {
  const E = EQUIP[k];
  if (E.tech && !g.techs[E.tech]) return `Needs ${TECHS[E.tech]?.name || E.tech}`;
  if (E.need === 'port' && !g.cities.some((c) => c.buildings.port > 0)) return 'Needs a port city';
  if (E.need === 'airport' && !g.cities.some((c) => c.buildings.airport > 0)) return 'Needs an airport';
  if (E.max && (g.mil.eq[k] || 0) >= E.max) return `At most ${E.max}`;
  const work = sum(g.cities.map((c) => c.bands[1] + c.bands[2] + c.bands[3]));
  if (personnel(g) + E.men > work * 0.05) return 'Not enough eligible citizens (5% of working-age population max)';
  return null;
}
export function buyEq(g, k, CL) {
  const why = canBuyEq(g, k); if (why) return why;
  const c = eqCost(k, CL, !!g.mil.war); if (g.treasury < c) return `Needs $${c}M`;
  g.treasury -= c; g.mil.eq[k] += 1; return null;
}
export function sellEq(g, k, CL) {
  if ((g.mil.eq[k] || 0) < 1) return 'None to sell';
  const made = plants(g, EQUIP[k].maker) > 0;
  g.treasury += Math.round(EQUIP[k].cost * Math.max(0.85, CL) * (made ? 0.8 : 0.5)); g.mil.eq[k] -= 1; return null;
}
export function setLine(g, k, patch) {
  const L = g.mil.lines[k]; if (!L) return 'Unknown';
  if (patch.target !== undefined) L.target = Math.max(0, Math.min(200, Math.round(patch.target)));
  if (patch.on !== undefined) L.on = !!patch.on;
  return null;
}
export const lineCap = (g, k) => plants(g, EQUIP[k].maker) * EQUIP[k].rate;
export const lineActive = (g, k) => { const L = g.mil?.lines?.[k]; return !!(L && L.on && lineCap(g, k) > 0 && (g.mil.eq[k] || 0) < L.target && !(EQUIP[k].tech && !g.techs[EQUIP[k].tech]) && !(EQUIP[k].max && g.mil.eq[k] >= EQUIP[k].max)); };
// planned material demand of running lines (added to the supply-chain demand)
export function armsDemand(g, F) {
  if (!g.mil) return;
  for (const k of EIDS) if (lineActive(g, k)) for (const f in EQUIP[k].mats) if (F[f]) F[f].demand += lineCap(g, k) * EQUIP[k].mats[f];
}
export const lineFactor = (g, k) => Math.min(1, ...Object.keys(EQUIP[k].mats).map((f) => g.R?.fuel?.[f]?.factor ?? 1));
function produceTick(g, dt, ctx) {
  const m = g.mil; if (!m.lines) return;
  for (const k of EIDS) {
    if (!lineActive(g, k)) continue;
    const E = EQUIP[k], mf = lineFactor(g, k);
    let n = Math.min(lineCap(g, k) * dt * mf, Math.max(0, m.lines[k].target - m.eq[k]) - m.prog[k]);
    if (n <= 0) continue;
    const price = eqLocalCost(k, ctx.CL || 1) * n;
    if (g.treasury < price) continue;
    g.treasury -= price; m.prog[k] += n;
    while (m.prog[k] >= 1) {
      if (canBuyEq(g, k)) { m.prog[k] = 0; break; } // no crews, port or room: the line idles
      m.prog[k] -= 1; m.eq[k] += 1;
      if (E.max || E.cost >= 80) ctx.logEv?.(g, `${E.icon} A new ${E.name.toLowerCase().replace(/s$/, '')} leaves the yard.`, 'good');
    }
  }
}

// buy or sell several at once; stops at the first thing that blocks it
export function buyEqN(g, k, n, CL) {
  let done = 0, why = null;
  for (let i = 0; i < n; i++) { why = buyEq(g, k, CL); if (why) break; done++; }
  return done === 0 ? why : null;
}
export function sellEqN(g, k, n, CL) {
  let done = 0, why = null;
  for (let i = 0; i < n; i++) { why = sellEq(g, k, CL); if (why) break; done++; }
  return done === 0 ? why : null;
}
