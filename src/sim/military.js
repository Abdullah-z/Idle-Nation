// Armed forces, readiness, and wars with the rival neighbour.
import { COUNTRIES } from './world.js';
import { PROVINCES } from './geo.js';
import { GOALS } from './campaign.js';
import { TECHS } from './data.js';
import { aiPower, theatreProfile, coalitions, isAlive, reachOf, takeCells, regionDist } from './atlas.js';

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

export function initMil(g) { g.mil = { eq: {}, lines: {}, prog: {}, u: { inf: 0, arm: 0, navy: 0, air: 0 }, ready: 60, conscript: false, mobil: false, war: null, wars: [], cd: 0, support: 60, casualties: 0, proc: { rate: 0, fund: 0, focus: 'balanced', spent: 0, log: [] } }; repairMil(g); }
export function repairMil(g) {
  if (!g.mil) return initMil(g);
  const m = g.mil; m.eq = m.eq || {}; m.lines = m.lines || {}; m.prog = m.prog || {}; for (const k of EIDS) { m.eq[k] ??= 0; m.lines[k] = { on: false, target: 0, ...(m.lines[k] || {}) }; m.prog[k] ??= 0; }
  m.u = { inf: 0, arm: 0, navy: 0, air: 0, ...(m.u || {}) };
  if (m.war) { const w = m.war; w.air ??= 0; w.sea ??= 0; w.ero = { air: 1, sea: 1, land: 1, ...(w.ero || {}) }; w.caps ??= 0; w.eDead ??= 0; w.goal = 'war'; w.pressure ??= 0; w.enemies = w.enemies || [w.foe]; w.allies = w.allies || []; w.orders = { air: 'superiority', sea: 'control', land: 'attack', ...(w.orders || {}) }; w.alloc = { air: 25, sea: 20, land: 55, ...(w.alloc || {}) }; }
  for (const k in m.u) m.u[k] = Math.round(m.u[k]); for (const k in m.eq) m.eq[k] = Math.round(m.eq[k]); // older saves may hold fractions
  m.proc = { rate: 0, fund: 0, focus: 'balanced', spent: 0, log: [], ...(m.proc || {}) };
  m.wars = m.wars || []; m.ready ??= 60; m.cd ??= 0; m.support ??= 60; m.casualties ??= 0;
}

export const cost = (k, CL) => Math.round(UNITS[k].cost * Math.max(0.85, CL));
export const personnel = (g) => sum(UIDS.map((k) => g.mil.u[k] * UNITS[k].men)) + sum(EIDS.map((k) => (g.mil.eq?.[k] || 0) * EQUIP[k].men));
export const rawPower = (g) => sum(UIDS.map((k) => g.mil.u[k] * UNITS[k].power)) + sum(EIDS.map((k) => (g.mil.eq?.[k] || 0) * EQUIP[k].power));
export const upkeep = (g, CL) => (sum(UIDS.map((k) => g.mil.u[k] * UNITS[k].up)) + sum(EIDS.map((k) => (g.mil.eq?.[k] || 0) * EQUIP[k].up))) * Math.max(0.85, CL) * (g.mil.conscript ? 0.75 : 1) * (g.mil.mobil ? 1.5 : 1) * (g.mil.war ? 1.8 : 1);
// extra defense power the forces add on top of the base budget and bases
export const powerBonus = (g) => rawPower(g) * 0.55 * (0.5 + 0.5 * g.mil.ready / 100) * (1 + 0.06 * (g.eraIdx || 0)) * (g.mil.mobil ? 1.2 : 1);
export const foeStrength = (g, id) => (g.atlas ? aiPower(g, id) : 25 + 4.8 * Math.sqrt(Math.max(1, g.world.c[id].gdp)) + g.world.c[id].stab / 6);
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

export const THEATRES = { air: { name: 'Air war', icon: '✈️' }, sea: { name: 'Sea war', icon: '🌊' }, land: { name: 'Land war', icon: '🪖' } };
export const ORDERS = {
  air: {
    superiority: { name: 'Air superiority', desc: 'Hunt enemy aircraft. The fastest way to win control of the sky.' },
    strike: { name: 'Strategic strikes', desc: 'Half your air power bombs their industry and roads: their strength erodes over time, but control of the sky comes slower.' },
    support: { name: 'Close air support', desc: 'Aircraft fight beside the army: bonus land strength, slower air control.' },
  },
  sea: {
    control: { name: 'Sea control', desc: 'Fight for the sea lanes. Needed to invade overseas and to keep our ports open.' },
    blockade: { name: 'Blockade', desc: 'Strangle their ports. Pressure on them builds when we hold the sea; control comes slower.' },
    escort: { name: 'Convoy escort', desc: 'Protect our own supply and trade. Supply drains slower; less pressure on them.' },
  },
  land: {
    attack: { name: 'Offensive', desc: 'Push the front forward. Faster gains, heavier losses.' },
    defend: { name: 'Defensive', desc: 'Dig in. Stronger line, slower gains, fewer losses.' },
  },
};
const sup = (w) => 0.65 + 0.35 * (w?.supply ?? 75) / 100;
export const isOverseas = (g, foe) => reachOf(g, foe) === 'sea';
// our strength in each theatre: branch forces plus a share of the flexible pool (base defence, drones, missiles)
export function theatreStrength(g) {
  const m = g.mil, u = m.u, e = m.eq, w = m.war;
  const f = 0.55 * (0.5 + 0.5 * m.ready / 100) * (1 + 0.06 * (g.eraIdx || 0)) * (m.mobil ? 1.2 : 1);
  const air = f * (u.air * 10 + e.jet * 3 + e.sam * 1.5 + e.carrier * 12), sea = f * (u.navy * 8 + e.destroyer * 5 + e.sub * 4 + e.carrier * 28), land = f * (u.inf * 2 + u.arm * 6 + e.tank);
  const flex = Math.max(10, g.defense - powerBonus(g)) + f * (e.missile * 0.6 + e.drone * 0.8);
  const al = w?.alloc || { air: 25, sea: 20, land: 55 }, tot = Math.max(1, al.air + al.sea + al.land);
  const o = w?.orders || { air: 'superiority', sea: 'control', land: 'attack' };
  let A = air + flex * al.air / tot, S = sea + flex * al.sea / tot, L = land + flex * al.land / tot, strike = 0;
  if (o.air === 'strike') { strike = A * 0.5; A *= 0.5; } else if (o.air === 'support') { L += A * 0.45 * 0.8; A *= 0.55; }
  // allies bring a share of their own strength, split by what their forces look like
  const ally = { air: 0, sea: 0, land: 0 };
  for (const id of w?.allies || []) { const p = aiPower(g, id) * 0.35, pr = theatreProfile(g, id); for (const t of ['air', 'sea', 'land']) ally[t] += p * pr[t]; }
  const k = w ? sup(w) : 1;
  return { air: (A + ally.air) * k, sea: (S + ally.sea) * k, land: (L + ally.land) * k, strike, ally };
}
export function enemyStrength(g, w) {
  const out = { air: 0, sea: 0, land: 0 };
  w.enemies.forEach((id, i) => { const p = aiPower(g, id) * (i === 0 ? 1 : 0.7) * (1 + (w.months > 24 ? 0.05 : 0)), pr = theatreProfile(g, id); for (const t of ['air', 'sea', 'land']) out[t] += p * pr[t]; });
  const red = 1 - clamp(0.01 * (w.pressure || 0), 0, 0.4);
  for (const t in out) out[t] *= red * (w.ero?.[t] ?? 1);
  return out;
}
export function setOrder(g, th, ord) { const w = g.mil.war; if (!w) return 'Not at war'; if (!ORDERS[th]?.[ord]) return 'Unknown order'; w.orders[th] = ord; return null; }
export function setAlloc(g, th, v) { const w = g.mil.war; if (!w) return 'Not at war'; w.alloc[th] = clamp(Math.round(v), 0, 100); return null; }

function endWar(g, ctx, result, text) {
  const m = g.mil, w = m.war, k = COUNTRIES[w.foe];
  m.wars.unshift({ foe: w.foe, result, months: Math.round(w.months), t: g.tick, dead: Math.round(w.dead) });
  if (m.wars.length > 6) m.wars.length = 6;
  g.effects = g.effects.filter((e) => e.id !== 'war');
  for (const id of w.enemies) { const c = g.world.c[id]; if (c.deal === 'embargo') c.deal = 'none'; }
  m.war = null; m.mobil = false; m.cd = 12;
  ctx.logEv(g, text, result === 'won' ? 'good' : 'bad');
  return k;
}
export function declareWar(g, ctx, foeId, goal = 'war', targetCell = null) {
  const foe = foeId || rivalId(), m = g.mil;
  if (m.war) return 'Already at war';
  if (!foe || !COUNTRIES[foe]) return 'No enemy';
  if (!isAlive(g, foe)) return 'That country no longer exists.';
  beginWar(g, ctx, foe, true, 'war', targetCell);
  return null;
}
function beginWar(g, ctx, foe, byUs, goal = 'war', targetCell = null) {
  const m = g.mil, c = g.world.c[foe], co = coalitions(g, foe, byUs, ctx.rnd);
  m.war = { foe, f: 0, months: 0, dead: 0, byUs, cd: 0, goal, targetCell, supply: 75, air: 0, sea: 0, pressure: 0, enemies: co.enemies, allies: co.allies, ero: { air: 1, sea: 1, land: 1 }, caps: 0, capital: false, eDead: 0, orders: { air: 'superiority', sea: 'control', land: 'attack' }, alloc: { air: 25, sea: 20, land: 55 } };
  for (const id of co.enemies) { const e = g.world.c[id]; e.deal = 'embargo'; e.rel = Math.min(e.rel, -60); e.talks = 0; }
  m.support = byUs ? (foe === rivalId() ? 45 : 38) : 75;
  if (byUs && foe !== rivalId()) { for (const id of Object.keys(COUNTRIES)) if (!co.enemies.includes(id)) g.world.c[id].rel = Math.max(-100, g.world.c[id].rel - 6); g.threat = Math.min(95, g.threat + 6); }
  g.effects.push({ id: 'war', label: 'War', months: 9999, total: 9999, mods: { outputMult: 0.95, tradeMult: 0.85 }, kind: 'bad' });
  g.threat = Math.min(95, g.threat + 15);
  const extra = co.enemies.length > 1 ? ` ${co.enemies.slice(1).map((x) => COUNTRIES[x].name).join(', ')} side${co.enemies.length > 2 ? '' : 's'} with them.` : '';
  const help = co.allies.length ? ` ${co.allies.map((x) => COUNTRIES[x].name).join(', ')} fight${co.allies.length > 1 ? '' : 's'} at our side.` : '';
  ctx.logEv(g, (byUs ? `⚔️ Aurelia declares war on ${COUNTRIES[foe].name}.` : `⚔️ ${COUNTRIES[foe].name} attacks Aurelia! ${isOverseas(g, foe) ? 'Its fleet is at sea.' : 'Troops cross the border!'}`) + extra + help, 'bad');
}
export function ceasefire(g, ctx, CL) {
  const m = g.mil, w = m.war; if (!w) return 'Not at war';
  if (w.cd > 0) return `Talks stalled. Try again in ${Math.ceil(w.cd)} months.`;
  const c = Math.round(60 * Math.max(0.85, CL)); if (g.treasury < c) return `Needs $${c}M`;
  g.treasury -= c;
  const p = clamp(0.4 + warScore(w) / 250 + (50 - m.support) * -0.002, 0.15, 0.85);
  if (ctx.rnd() < p) { endWar(g, ctx, 'draw', `🕊️ A ceasefire with ${COUNTRIES[w.foe].name} holds after ${Math.round(w.months)} months of war.`); g.world.c[w.foe].rel = -25; return null; }
  w.cd = 3; ctx.logEv(g, `${COUNTRIES[w.foe].name} rejects the ceasefire offer.`, 'warn'); return 'Rejected. Try again in 3 months.';
}
export const warScore = (w) => 0.6 * (w.f || 0) + 0.2 * (w.air || 0) + 0.2 * (w.sea || 0);

export function milTick(g, dt, ctx) {
  const m = g.mil, em = (r) => 1 - Math.pow(1 - r, dt);
  produceTick(g, dt, ctx);
  procTick(g, dt, ctx);
  const readyT = clamp(25 + 55 * g.budget.defense + (m.mobil ? 20 : 0) + (m.war ? 10 : 0), 15, 100);
  m.ready += (readyT - m.ready) * em(0.08);
  m.cd = Math.max(0, m.cd - dt);
  if (m.conscript) g.approval = clamp(g.approval - 0.12 * dt, 0, 100);
  if (m.mobil) g.approval = clamp(g.approval - 0.1 * dt, 0, 100);
  if (!m.war) {
    if (g.tick < 36 || m.cd > 0) return;
    const P = g.defense;
    for (const foe of Object.keys(COUNTRIES)) {
      const c = g.world.c[foe], S = g.atlas?.a[foe]; if (!S?.alive || c.rel > -25) continue;
      const Q = foeStrength(g, foe);
      if (P < Q * 0.85 && c.deal !== 'ally') c.rel = Math.max(-80, c.rel - 0.6 * dt);
      const held = PROVINCES.filter((x) => x.nation === foe && g.territory.annexed.includes(x.id)).length;
      const p = 0.03 * dt * (1 + 0.6 * held) * clamp((-c.rel - 25) / 30, 0, 1) * clamp(1.5 - P / Q, 0, 1) * clamp((g.threat - 25) / 25, 0.3, 1.5) * (S.aggr / 0.6);
      if (p > 0 && ctx.rnd() < p && (reachOf(g, foe) === 'land' || (regionDist(g, foe, 'aurelia') < 9 && S.aggr >= 0.4))) { beginWar(g, ctx, foe, false); return; }
    }
    return;
  }
  const w = m.war, foe = w.foe, c = g.world.c[foe];
  w.enemies = w.enemies.filter((x) => isAlive(g, x));
  if (!w.enemies.includes(foe) && !w.capital) { // the main enemy was annexed by someone else: the war fizzles out
    endWar(g, ctx, 'draw', `🕊️ ${COUNTRIES[foe].name} no longer exists as a state. The war ends.`); return;
  }
  const over = isOverseas(g, foe), a = clamp(w.air / 100, -1, 1), s = clamp(w.sea / 100, -1, 1);
  w.months += dt; w.cd = Math.max(0, w.cd - dt);
  const G = GOALS.war;
  w.supply = clamp((w.supply ?? 75) - G.drain * dt * (1 + 0.8 * Math.max(0, -s) + (a < -0.3 ? 0.2 : 0)) * (w.orders.sea === 'escort' ? 0.6 : 1), 0, 100);
  const S = theatreStrength(g), Q = enemyStrength(g, w), o = w.orders, rt = Math.sqrt(dt);
  // air and sea control
  const ctlStep = (cur, P, Qt, rate) => clamp(cur + (rate * Math.log(Math.max(P, 1) / Math.max(Qt, 0.5)) * dt + 2.5 * gauss(ctx.rnd) * rt) - 0.05 * cur * dt, -100, 100);
  w.air = ctlStep(w.air, S.air * (o.air === 'support' ? 1 : 1), Q.air, o.air === 'superiority' ? 14 : 8);
  w.sea = ctlStep(w.sea, S.sea, Q.sea, o.sea === 'control' ? 14 : 8);
  // pressure from strikes and blockade
  if (o.sea === 'blockade' && s > 0.4) w.pressure += s * dt * 1.1;
  if (o.air === 'strike' && a > 0.4) w.pressure += a * dt * 0.9;
  if (w.pressure > 0) w.pressure = Math.max(0, w.pressure - 0.01 * dt);
  // land front, shaped by the sky and the sea
  const Pl = S.land * (1 + 0.3 * a) * (1 + 0.12 * s) * (o.land === 'defend' ? 1.25 : 1), Ql = Q.land * (1 - 0.3 * a) * (1 - 0.12 * s);
  let d = (o.land === 'defend' ? 7 : 14.4) * Math.log(Math.max(Pl, 1) / Math.max(Ql, 1)) * dt + 2.4 * gauss(ctx.rnd) * rt;
  if (over) { // no ground war across the sea until the water is ours (or theirs)
    if (s > 0.1) d = Math.max(d, -Math.abs(d) * 0.4); else if (s < -0.1) d = Math.min(d, Math.abs(d) * 0.4); else d = 0;
    if (Math.abs(s) <= 0.1) w.f *= 1 - 0.1 * dt;
  }
  w.f = clamp(w.f + d + 0.5 * w.pressure * dt * 0.1, -100, 100);
  // effects of the sky and sea on the home front
  const ef = g.effects.find((e) => e.id === 'war');
  if (ef) { ef.mods.outputMult = 0.95 - 0.07 * Math.max(0, -a - 0.3) / 0.7; ef.mods.tradeMult = 0.85 - 0.3 * Math.max(0, -s - 0.3) / 0.7 + (o.sea === 'escort' ? 0.05 : 0); }
  // attrition by theatre
  const rAir = clamp(Q.air / Math.max(1, S.air), 0.3, 2.2), rSea = clamp(Q.sea / Math.max(1, S.sea), 0.3, 2.2), rLand = clamp(Q.land / Math.max(1, S.land), 0.3, 2.2) * (o.land === 'defend' ? 0.65 : 1.2);
  const lose = (n, exp) => { if (n <= 0 || exp <= 0) return n; const x = Math.floor(exp); return Math.max(0, n - x - (ctx.rnd() < exp - x ? 1 : 0)); };
  const R = { inf: rLand, arm: rLand, navy: rSea, air: rAir }, RE = { tank: rLand, missile: rLand * 2.5, jet: rAir, sam: rAir, drone: rAir * 2.5, destroyer: rSea, sub: rSea, carrier: rSea * 0.5 };
  for (const k of UIDS) m.u[k] = lose(Math.round(m.u[k]), m.u[k] * 0.012 * R[k] * dt);
  for (const k of EIDS) m.eq[k] = lose(Math.round(m.eq[k]), m.eq[k] * 0.014 * RE[k] * dt);
  // the enemy bleeds too: the more we out-fight them in a theatre, the faster their forces erode (they rebuild slowly)
  w.ero = w.ero || { air: 1, sea: 1, land: 1 };
  const Qb = { air: Q.air / (w.ero.air || 1), sea: Q.sea / (w.ero.sea || 1), land: Q.land / (w.ero.land || 1) };
  for (const t of ['air', 'sea', 'land']) { const ours = clamp(S[t] / Math.max(1, Qb[t]), 0.25, 3); w.ero[t] = clamp(w.ero[t] - 0.016 * dt * ours * (t === 'land' && o.land === 'defend' ? 0.6 : 1) + 0.004 * dt, 0.3, 1); }
  w.eDead = (w.eDead || 0) + Qb.land * 3 * dt * clamp(S.land / Math.max(1, Qb.land), 0.3, 3);
  for (const id of w.enemies) { const e = g.world.c[id]; e.gdp *= 1 - 0.002 * dt; e.stab = Math.max(3, e.stab - 0.12 * dt); }
  const dead = personnel(g) * 0.004 * rLand * dt + 80 * dt + (a < -0.3 ? -a * 450 * dt : 0);
  w.dead += dead; m.casualties += dead;
  const city = g.cities[Math.floor(ctx.rnd() * g.cities.length)];
  for (let i = 1; i <= 3; i++) city.bands[i] = Math.max(0, city.bands[i] - (dead / 3));
  const sc = warScore(w);
  m.support = clamp(m.support + (sc / 100) * 2.5 * dt - 0.6 * dt - dead / 40000, 5, 100);
  g.approval = clamp(g.approval + ((m.support - 50) / 50) * 0.5 * dt - 0.25 * dt, 0, 100);
  if (m.support <= 8 && w.months > 12 && Math.abs(w.f) < 70) { endWar(g, ctx, 'draw', `🕊️ War weariness forces an armistice with ${COUNTRIES[foe].name} after ${Math.round(w.months)} months.`); c.rel = -30; return; }
  const landed = PROVINCES.some((x) => x.nation === foe);
  if (w.f >= G.win || w.pressure >= 22 || w.capital || (w.caps || 0) >= Math.max(3, Math.ceil(0.25 * (g.atlas.base[foe] || 8)))) {
    const reps = Math.round((150 + ctx.rnd() * 250) * Math.max(0.85, ctx.CL) * G.rep * (1 + 0.15 * (w.enemies.length - 1)));
    g.treasury += reps; g.approval = clamp(g.approval + 10, 0, 100); g.threat = Math.max(10, g.threat - 25);
    const names = [foe, ...w.enemies.filter((x) => x !== foe)].map((x) => COUNTRIES[x].name);
    const target = w.targetCell;
    endWar(g, ctx, 'won', `🏆 Victory over ${names[0]}${names.length > 1 ? ' and its allies' : ''}! They pay $${reps}M in reparations. The nation celebrates.`);
    if (target != null && g.atlas?.owner?.[target] > 0) ctx.captureHex?.(target, true);
    if (landed) for (let i = 0; i < G.land; i++) ctx.annex?.(foe);
    else if (G.land > 0 && target == null) { const n = takeCells(g, foe, G.land * 3); if (n) ctx.logEv(g, `🗺️ ${n} regions of ${COUNTRIES[foe].name} come under Aurelian control. They pay tribute every month.`, 'good'); }
    for (const id of names.length ? w.enemies : []) g.world.c[id].rel = -10;
  } else if (w.f <= -70) {
    const pay = Math.round(Math.max(200, g.treasury * 0.25));
    g.treasury -= pay; g.approval = clamp(g.approval - 12, 0, 100);
    const frontier = [...g.cities].sort((x, y) => (over ? 0 : y.x - x.x) || (ctx.rnd() - 0.5))[0];
    for (let i = 0; i < frontier.bands.length; i++) frontier.bands[i] *= 0.7;
    for (const k of Object.keys(frontier.buildings)) frontier.buildings[k] = Math.floor(frontier.buildings[k] * 0.6);
    g.threat = Math.min(95, g.threat + 10);
    endWar(g, ctx, 'lost', `💥 Defeat. ${COUNTRIES[foe].name} imposes a $${pay}M indemnity and ${frontier.name} is ravaged.`);
    if (landed) ctx.retake?.(foe);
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


// ---------------------------------------------------------------- procurement fund
// The defence staff spend a monthly allocation on whatever the forces lack most, instead of the player buying kit unit by unit.
export const FOCUS = { balanced: { name: 'Balanced', w: { air: 1, sea: 1, land: 1 } }, air: { name: 'Air power', w: { air: 1.8, sea: 0.7, land: 0.8 } }, sea: { name: 'Navy', w: { air: 0.7, sea: 1.8, land: 0.8 } }, land: { name: 'Army', w: { air: 0.8, sea: 0.7, land: 1.8 } } };
const TIER = { air: ['jet', 'sam', 'drone'], sea: ['destroyer', 'sub', 'carrier'], land: ['tank', 'missile'] };
export function desiredStrength(g) {
  const w = g.mil.war, base = Math.max(g.threat * 1.3, 45), pr = { land: 0.5, air: 0.3, sea: 0.2 }, out = {};
  const Q = w ? enemyStrength(g, w) : null;
  for (const t of ['air', 'sea', 'land']) out[t] = Math.max(base * pr[t], Q ? Q[t] * 1.15 : 0);
  return out;
}
export function procNeeds(g) {
  const S = theatreStrength(g), D = desiredStrength(g), f = FOCUS[g.mil.proc?.focus || 'balanced'].w;
  return ['air', 'sea', 'land'].map((t) => ({ t, have: S[t], want: D[t], gap: D[t] - S[t], score: (D[t] / Math.max(1, S[t])) * f[t] })).sort((a, b) => b.score - a.score);
}
const procPrice = (g, k, CL) => Math.round(EQUIP[k].cost * Math.max(0.85, CL) * (plants(g, EQUIP[k].maker) > 0 ? 0.75 : (g.mil.war ? WAR_MARKUP : IMPORT_MARKUP)));
export function procPick(g, t, CL) {
  return TIER[t].filter((k) => !canBuyEq(g, k)).sort((a, b) => procPrice(g, a, CL) / EQUIP[a].power - procPrice(g, b, CL) / EQUIP[b].power)[0] || null;
}
// total monthly allocation that would close the biggest gaps within about two years
export function procSuggest(g, CL) {
  const needs = procNeeds(g).filter((n) => n.gap > 2); if (!needs.length) return 0;
  let cost = 0; for (const n of needs) { const k = procPick(g, n.t, CL); if (k) cost += (n.gap / EQUIP[k].power) * procPrice(g, k, CL) / 0.55; }
  return Math.max(20, Math.min(600, Math.round(cost / 24 / 10) * 10));
}
export function setProc(g, patch) {
  const P = g.mil.proc;
  if (patch.rate !== undefined) P.rate = Math.max(0, Math.min(1000, Math.round(patch.rate)));
  if (patch.focus && FOCUS[patch.focus]) P.focus = patch.focus;
  if (patch.lump) { const a = Math.min(patch.lump, g.treasury); if (a <= 0) return 'No money in the treasury.'; g.treasury -= a; P.fund += a; }
  return null;
}
function procTick(g, dt, ctx) {
  const P = g.mil.proc; if (!P) return;
  const pay = Math.min(P.rate * dt, Math.max(0, g.treasury)); g.treasury -= pay; P.fund += pay;
  if (P.fund < 5) return;
  for (let n = 0; n < 3; n++) {
    const need = procNeeds(g).find((x) => x.gap > 1.5 && procPick(g, x.t, ctx.CL || 1)); if (!need) break;
    const k = procPick(g, need.t, ctx.CL || 1), price = procPrice(g, k, ctx.CL || 1);
    if (P.fund < price) break;
    P.fund -= price; P.spent += price; g.mil.eq[k] += 1;
    const e = P.log.find((x) => x.k === k && x.t > g.tick - 3); if (e) { e.n++; e.cost += price; } else P.log.unshift({ k, n: 1, cost: price, t: Math.round(g.tick * 10) / 10 });
    if (P.log.length > 8) P.log.length = 8;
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
