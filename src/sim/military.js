// Armed forces, readiness, and wars with the rival neighbour.
import { COUNTRIES } from './world.js';
import { PROVINCES } from './geo.js';
import { GOALS } from './campaign.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const gauss = (rnd) => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());

export const UNITS = {
  inf: { name: 'Infantry brigade', icon: '🪖', cost: 30, up: 0.6, power: 2, men: 12000, desc: 'Cheap, numerous, holds ground.' },
  arm: { name: 'Armoured division', icon: '🛡️', cost: 90, up: 1.6, power: 6, men: 8000, desc: 'Tanks and mechanised infantry.' },
  navy: { name: 'Naval flotilla', icon: '⚓', cost: 140, up: 2.2, power: 8, men: 5000, need: 'port', desc: 'Needs a port. Guards sea lanes and the coast.' },
  air: { name: 'Fighter wing', icon: '✈️', cost: 180, up: 2.8, power: 10, men: 3000, need: 'airport', desc: 'Needs an airport. Wins the skies.' },
};
export const UIDS = Object.keys(UNITS);

export function initMil(g) { g.mil = { u: { inf: 0, arm: 0, navy: 0, air: 0 }, ready: 60, conscript: false, mobil: false, war: null, wars: [], cd: 0, support: 60, casualties: 0 }; }
export function repairMil(g) {
  if (!g.mil) return initMil(g);
  const m = g.mil; m.u = { inf: 0, arm: 0, navy: 0, air: 0, ...(m.u || {}) }; m.wars = m.wars || []; m.ready ??= 60; m.cd ??= 0; m.support ??= 60; m.casualties ??= 0;
}

export const cost = (k, CL) => Math.round(UNITS[k].cost * Math.max(0.85, CL));
export const personnel = (g) => sum(UIDS.map((k) => g.mil.u[k] * UNITS[k].men));
export const rawPower = (g) => sum(UIDS.map((k) => g.mil.u[k] * UNITS[k].power));
export const upkeep = (g, CL) => sum(UIDS.map((k) => g.mil.u[k] * UNITS[k].up)) * Math.max(0.85, CL) * (g.mil.conscript ? 0.75 : 1) * (g.mil.mobil ? 1.5 : 1) * (g.mil.war ? 1.8 : 1);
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
  for (const k of UIDS) if (m.u[k] > 0) m.u[k] = Math.max(0, m.u[k] - m.u[k] * 0.012 * ratio * dt);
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
