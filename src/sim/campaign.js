// Border wars: war aims, supply, occupation of conquered provinces and revanchism.
import { PROVINCES } from './geo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);

export const GOALS = {
  limited: { name: 'Limited war', win: 50, land: 0, rep: 1.8, drain: 4, desc: 'Punish them and make them pay. Easier to win, reparations only, no land.' },
  province: { name: 'Take a province', win: 70, land: 1, rep: 1, drain: 5, desc: 'Fight on until their nearest province falls.' },
  total: { name: 'Total war', win: 85, land: 2, rep: 0.6, drain: 7, desc: 'Break them and take two provinces. Long, hard on supplies, and the occupation is heavy.' },
};
export const WGIDS = Object.keys(GOALS);

export const initCampaign = (g) => { g.occ = {}; };
export const repairCampaign = (g) => { g.occ = g.occ || {}; };
export const heldFrom = (g, foe) => PROVINCES.filter((p) => p.nation === foe && g.territory.annexed.includes(p.id));
export const garrisonCost = (g, CL = 1) => sum(Object.values(g.occ || {}).map((o) => o.garrison)) * 4 * Math.max(0.85, CL);
export const garrisonLevels = (g) => sum(Object.values(g.occ || {}).map((o) => o.garrison));

// a province falls to us: it starts restless and must be pacified
export function onAnnex(g, t, city) {
  g.occ[t.id] = { city: city.id, unrest: 60, assim: 0, garrison: 0, zero: 0, rebel: 0 };
  const c = g.world.c[t.nation];
  if (c) { c.gdp *= 0.88; c.stab = Math.max(10, c.stab - 6); }
}
export function setGarrison(g, provId, lvl) {
  const o = g.occ[provId]; if (!o) return 'Not ours';
  lvl = clamp(lvl, 0, 3);
  const others = garrisonLevels(g) - o.garrison;
  if (lvl > o.garrison && (others + lvl) * 2 > g.mil.u.inf) return `Needs ${(others + lvl) * 2} infantry brigades (2 per garrison level). Recruit more.`;
  o.garrison = lvl; return null;
}
export function resupply(g, CL = 1) {
  const w = g.mil.war; if (!w) return 'Not at war';
  const c = Math.round(110 * Math.max(0.85, CL)); if (g.treasury < c) return `Needs $${c}M`;
  if (w.supply >= 95) return 'Supply lines are already full';
  g.treasury -= c; w.supply = Math.min(100, w.supply + 45); return null;
}

export function campaignTick(g, dt, ctx) {
  const em = (r) => 1 - Math.pow(1 - r, dt), { rnd, logEv } = ctx;
  for (const id of Object.keys(g.occ)) {
    const o = g.occ[id], c = g.cities.find((x) => x.id === o.city);
    if (!c) { delete g.occ[id]; continue; }
    o.assim = clamp(o.assim + (0.009 + 0.012 * c.edu + 0.005 * o.garrison) * dt, 0, 1);
    const held = !!g.mil.war && g.world.c[PROVINCES.find((p) => p.id === +id).nation] && g.mil.war.foe === PROVINCES.find((p) => p.id === +id).nation;
    const tgt = clamp(108 * (1 - o.assim) - 16 * o.garrison - 0.3 * (c.happiness - 50) + (held ? 10 : 0), 0, 100);
    o.unrest += (tgt - o.unrest) * em(0.09);
    c.occ = o.unrest;
    if (o.unrest > 85 && rnd() < 0.12 * dt) {
      o.rebel++; c.bands[1] *= 0.97;
      g.effects.push({ id: 'rebel-' + id, label: 'Insurgency in ' + c.name, months: 3, total: 3, cityId: c.id, mods: { outputMult: 0.9 }, kind: 'bad' });
      g.approval = Math.max(0, g.approval - 1.5);
      logEv(g, `🔥 Insurgents attack in ${c.name}. Garrison troops or better living standards would calm it.`, 'bad');
    }
    o.zero = o.unrest > 96 && o.garrison === 0 ? o.zero + dt : Math.max(0, o.zero - dt);
    if (o.zero >= 3) ctx.lose(+id, `${c.name} rises up and expels our administration.`);
  }
}
export const occupationSum = (g) => Object.values(g.occ || {}).length;
