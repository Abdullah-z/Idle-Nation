// Climate trend, natural disasters, national defences and the reserve fund.
import { terrainAt } from './geo.js';
import { BUILDINGS } from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);

export const DEFENSE = {
  flood: { name: 'Flood barriers', icon: '🌊', cost: [120, 260, 520], desc: 'Levees, drains and pumps. Cuts flood and storm-surge damage.', guards: ['flood', 'storm'] },
  quake: { name: 'Seismic codes', icon: '🏚️', cost: [100, 220, 450], desc: 'Stronger building standards. Cuts earthquake damage.', guards: ['quake'] },
  storm: { name: 'Storm warning network', icon: '🌀', cost: [80, 180, 350], desc: 'Early warnings and shelters. Cuts storm deaths and damage.', guards: ['storm'] },
  fire: { name: 'Wildfire service', icon: '🔥', cost: [60, 140, 280], desc: 'Water bombers and firebreaks. Cuts wildfire damage.', guards: ['fire'] },
  water: { name: 'Water reserves', icon: '💧', cost: [90, 200, 400], desc: 'Reservoirs and irrigation. Cuts drought damage.', guards: ['drought'] },
};
export const KINDS = {
  flood: { name: 'Flood', icon: '🌊', w: 1.0 }, quake: { name: 'Earthquake', icon: '🫨', w: 0.55 }, storm: { name: 'Hurricane', icon: '🌀', w: 0.8 },
  fire: { name: 'Wildfire', icon: '🔥', w: 0.7 }, drought: { name: 'Drought', icon: '☀️', w: 0.8 },
};

export function initClimate(g) { g.climate = { temp: 0, fund: 0, contrib: 0, def: { flood: 0, quake: 0, storm: 0, fire: 0, water: 0 }, recent: [], total: 0, deaths: 0, nextId: 1, cd: 0 }; }
export function repairClimate(g) {
  if (!g.climate) return initClimate(g);
  const c = g.climate; c.def = { flood: 0, quake: 0, storm: 0, fire: 0, water: 0, ...(c.def || {}) }; c.recent = c.recent || []; c.nextId ??= 1; c.total ??= 0; c.deaths ??= 0; c.fund ??= 0; c.contrib ??= 0; c.temp ??= 0; c.cd ??= 0;
}

// how exposed a city is to each hazard (0 = immune, up to ~1.3)
export function hazards(c) {
  const t = terrainAt(c.x, c.y);
  const flood = (t.nearRiver ? 0.55 : 0) + (t.nearLake ? 0.35 : 0) + (c.coastal ? 0.45 : 0);
  const quake = t.volcanic ? 0.95 : t.mountain ? 0.75 : t.nearMountain ? 0.45 : 0;
  const storm = c.coastal ? 0.9 : 0;
  const fire = (t.forest > 0.15 ? clamp(t.forest, 0, 1) * 0.9 : 0) + (t.desert ? 0.35 : 0);
  const drought = c.arch === 'agri' ? 0.95 : t.desert ? 0.75 : !c.coastal && !t.nearRiver ? 0.25 : 0;
  return {
    flood: +Math.min(1.3, flood).toFixed(2),
    quake: +Math.min(1.3, quake).toFixed(2),
    storm: +Math.min(1.3, storm).toFixed(2),
    fire: +Math.min(1.3, fire).toFixed(2),
    drought: +Math.min(1.3, drought).toFixed(2),
  };
}
export const guard = (g, kind) => Object.keys(DEFENSE).reduce((m, k) => (DEFENSE[k].guards.includes(kind) ? m + 0.26 * g.climate.def[k] : m), 0);
export const defCost = (g, k, CL) => { const L = g.climate.def[k]; return L >= 3 ? null : Math.round(DEFENSE[k].cost[L] * Math.max(0.85, CL)); };
export const defUpkeep = (g, CL) => sum(Object.keys(DEFENSE).map((k) => sum(DEFENSE[k].cost.slice(0, g.climate.def[k])) * 0.006)) * Math.max(0.85, CL);
export const riskMult = (g) => 1 + 0.4 * Math.max(0, g.climate.temp);

export function buyDefense(g, k, CL) {
  const cost = defCost(g, k, CL);
  if (cost === null) return 'Already at the top level';
  if (g.treasury < cost) return `Needs $${cost}M`;
  g.treasury -= cost; g.climate.def[k]++;
  return null;
}
export function setContrib(g, v) { g.climate.contrib = clamp(v, 0, 0.04); }

export function sendRelief(g, id) {
  const d = g.climate.recent.find((x) => x.id === id);
  if (!d || d.relief) return 'Nothing to do';
  const cost = Math.round(d.cost * 0.4 + 10);
  if (g.treasury < cost) return `Needs $${cost}M`;
  g.treasury -= cost; d.relief = true;
  g.approval = Math.min(100, g.approval + 1.5 + 2 * d.sev);
  const e = g.effects.find((x) => x.disId === id); if (e && e.add) e.add.happy = Math.min(0, e.add.happy * 0.3);
  return null;
}

function strike(g, ctx, kind, city) {
  const cl = g.climate, K = KINDS[kind], CL = ctx.CL;
  let sev = clamp(0.25 + ctx.rnd() * 0.75 * (kind === 'quake' ? 1.1 : 1) + 0.05 * Math.max(0, cl.temp), 0.2, 1.2);
  sev *= 1 - clamp(guard(g, kind), 0, 0.78);
  const pop = sum(city.bands);
  let deaths = 0, lost = [];
  if (kind !== 'drought') {
    deaths = Math.round(pop * 0.0006 * sev * sev * (kind === 'quake' ? 3 : kind === 'storm' ? 1.2 : 1) * (1 - 0.5 * clamp(guard(g, kind) > 0 ? 0.5 : 0, 0, 1)));
    for (let i = 0; i < city.bands.length; i++) city.bands[i] = Math.max(0, city.bands[i] - deaths * (city.bands[i] / Math.max(1, pop)));
    const keys = Object.keys(city.buildings).filter((k) => city.buildings[k] > 0 && !BUILDINGS[k]?.unique && !BUILDINGS[k]?.mega);
    const n = Math.min(keys.length, Math.floor(sev * 2.4 * ctx.rnd()));
    for (let i = 0; i < n; i++) { const k = keys[Math.floor(ctx.rnd() * keys.length)]; if (city.buildings[k] > 0) { city.buildings[k]--; lost.push(BUILDINGS[k].name); } }
    if (kind === 'flood' || kind === 'quake' || kind === 'storm') for (const l of g.links) if ((l.a === city.id || l.b === city.id) && ctx.rnd() < 0.6 * sev) l.cond = Math.max(0.25, l.cond - 0.3 * sev);
  }
  const cost = Math.round(sev * (15 + (pop / 1e6) * 70) * Math.max(0.85, CL) * (kind === 'drought' ? 0.5 : 1));
  const fromFund = Math.min(cl.fund, cost); cl.fund -= fromFund; g.treasury -= cost - fromFund;
  cl.total += cost; cl.deaths += deaths;
  const months = Math.round(3 + sev * 7), id = cl.nextId++;
  const mods = kind === 'drought' ? { foodMult: 1 - 0.5 * sev } : { goodsMult: 1 - 0.4 * sev, outputMult: 1 - 0.18 * sev, foodMult: 1 - 0.25 * sev };
  g.effects.push({ id: 'dis' + id, disId: id, label: `${K.name} · ${city.name}`, months, total: months, mods, add: { happy: -9 * sev }, cityId: city.id, kind: 'bad' });
  g.approval = Math.max(0, g.approval - 2.5 * sev);
  cl.recent.unshift({ id, kind, cityId: city.id, city: city.name, sev: +sev.toFixed(2), cost, fromFund, deaths, lost: lost.length, relief: false, t: g.tick });
  if (cl.recent.length > 8) cl.recent.length = 8;
  const size = sev > 0.8 ? 'Devastating' : sev > 0.5 ? 'Severe' : 'Moderate';
  ctx.logEv(g, `${K.icon} ${size} ${K.name.toLowerCase()} hits ${city.name}.${deaths ? ` ${deaths.toLocaleString('en-US')} dead.` : ''}${lost.length ? ` Lost: ${lost.slice(0, 3).join(', ')}${lost.length > 3 ? '…' : ''}.` : ''} Rebuilding costs $${cost}M${fromFund ? ` ($${Math.round(fromFund)}M from the reserve fund)` : ''}.`, 'bad');
}

export function disastersTick(g, dt, ctx) {
  const cl = g.climate, R = g.R || {};
  const avgPoll = g.stats?.pollution || 0;
  cl.temp += dt * (0.0012 + 0.00012 * avgPoll);
  cl.fund += (R.fundContrib || 0) * dt;
  cl.cd = Math.max(0, (cl.cd || 0) - dt);
  if (g.tick < 18 || cl.cd > 0) return; // quiet first 1.5 years + cooldown between disasters
  const climMult = riskMult(g);
  const base = 0.015 * dt;
  for (const kind in KINDS) {
    const mult = kind === 'quake' ? 1 : climMult; // warming drives weather/climate hazards, not earthquakes
    if (ctx.rnd() > base * KINDS[kind].w * mult) continue;
    const cs = g.cities
      .map((c) => {
        const hz = hazards(c)[kind];
        const busy = g.effects.some((e) => e.cityId === c.id && e.disId);
        return { c, w: hz > 0 && !busy ? hz * (0.4 + Math.sqrt(sum(c.bands) / 1e6)) : 0 };
      })
      .filter((x) => x.w > 0);
    const totalW = sum(cs.map((x) => x.w));
    if (totalW <= 0) continue;
    let r = ctx.rnd() * totalW, pick = cs[0];
    for (const x of cs) { r -= x.w; if (r <= 0) { pick = x; break; } }
    if (g.effects.some((e) => e.disId && e.label?.startsWith(KINDS[kind].name))) continue;
    strike(g, ctx, kind, pick.c);
    cl.cd = 6; // at least 6 months before the next major disaster
    break;
  }
}
