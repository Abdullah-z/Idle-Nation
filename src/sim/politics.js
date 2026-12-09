// Human Development Index, factions, political capital, reforms and elections. Pure functions on `g`.
import { COUNTRIES, IDS } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const gauss = (rnd) => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());

// ---- Human Development Index (UN method: geometric mean of health, education and income)
export function hdiOf(lifeExp, edu, gdpPc) {
  const h = clamp((lifeExp - 20) / 65, 0, 1), e = clamp(edu, 0, 1);
  const i = clamp(Math.log(Math.max(100, gdpPc) / 100) / Math.log(750), 0, 1);
  return { hdi: Math.cbrt(Math.max(1e-6, h * e * i)), health: h, edu: e, income: i };
}
export const hdiBand = (v) => (v >= 0.8 ? 'Very high' : v >= 0.7 ? 'High' : v >= 0.55 ? 'Medium' : 'Low');
export function hdiNow(g) {
  const s = g.stats;
  return hdiOf(s.lifeExp, 0.6 * s.literacy + 0.4 * s.avgEdu, g.soc?.pcEff > 0 ? g.soc.pcEff : s.gdpPc);
}
const BASE_HDI = { solmar: 0.7, tessaly: 0.78, kharsan: 0.76, norvia: 0.95, brasilda: 0.76, zhangor: 0.8, valtoria: 0.92, isar: 0.82, nambaru: 0.52, kovra: 0.58, tisalo: 0.68, nordhelm: 0.96, veldt: 0.91, aurum: 0.84, varnak: 0.77, zamira: 0.5, ilvane: 0.6, pelagos: 0.78, hesperon: 0.9, arkanth: 0.88, qarun: 0.8, mirador: 0.76, taikoo: 0.93, lorien: 0.89 };
export const countryHdi = (g, id) => Math.min(0.97, (BASE_HDI[id] ?? 0.7) + 0.0015 * (g.tick / 12));
export function hdiRank(g) {
  const mine = g.stats.hdi ?? hdiNow(g).hdi;
  const list = [{ id: 'me', name: 'Aurelia', v: mine }, ...IDS.map((id) => ({ id, name: COUNTRIES[id].name, v: countryHdi(g, id) }))].sort((a, b) => b.v - a.v);
  return { list, rank: list.findIndex((x) => x.id === 'me') + 1, of: list.length };
}

// ---- factions
export const FACTIONS = {
  labor: { name: 'Workers & Unions', icon: '🛠️', w: 0.28, likes: 'Welfare spending, low unemployment, wages' },
  business: { name: 'Business Council', icon: '💼', w: 0.18, likes: 'Low taxes, growth, open markets, stable prices' },
  greens: { name: 'Greens', icon: '🌿', w: 0.12, likes: 'Clean power, low pollution' },
  nats: { name: 'Nationalists', icon: '🦁', w: 0.2, likes: 'Strong defense, tariffs, restricted immigration' },
  liberals: { name: 'Reformers', icon: '🕊️', w: 0.22, likes: 'Schools, health, clean government, open borders' },
};
const FIDS = Object.keys(FACTIONS);

export const REFORMS = {
  pension: { name: 'Raise the retirement age', pc: 30, cost: 0, eff: { pension: -0.18 }, fac: { labor: -30, liberals: -5, business: 12 }, desc: 'Pension bill falls 18%. Unions are furious.' },
  flex: { name: 'Labour flexibility act', pc: 25, cost: 0, eff: { outNat: 0.015 }, fac: { labor: -28, business: 20 }, desc: 'Easier hiring and firing. National output +1.5%.' },
  mwage: { name: 'Minimum wage & workers’ rights', pc: 20, cost: 0, eff: { happyNat: 2, outNat: -0.005 }, fac: { labor: 28, business: -16 }, desc: 'Happiness +2 nationwide, output −0.5%.' },
  privat: { name: 'Privatise state firms', pc: 25, cost: -1, eff: { outNat: 0.01 }, fac: { labor: -20, business: 15, nats: -8 }, desc: 'Raises cash now (about 2% of annual GDP) and output +1%.' },
  green: { name: 'Green new deal', pc: 25, cost: 400, eff: { poll: -0.2, happyNat: 0.5 }, fac: { greens: 32, business: -10 }, desc: 'Pollution −20%. Costs $400M up front.' },
  press: { name: 'Press freedom act', pc: 20, cost: 0, eff: { corrupt: -0.05 }, fac: { liberals: 22, nats: -10 }, desc: 'A free press exposes graft. Corruption −5 points.' },
  border: { name: 'Border security act', pc: 20, cost: 0, eff: { immigMult: -0.5, threat: -3 }, fac: { nats: 28, liberals: -22, business: -5 }, desc: 'Immigration halved, threat −3.' },
  ubi: { name: 'Universal basic income', pc: 35, cost: 0, eff: { happyNat: 4, ubi: 0.012 }, fac: { labor: 22, liberals: 8, business: -18 }, desc: 'Costs 1.2% of GDP a month. Happiness +4.' },
  fueltax: { name: 'Fuel tax', pc: 25, cost: 0, eff: { oilUse: 0.12 }, fac: { greens: 18, business: -10, nats: -8, labor: -6 }, desc: 'Dearer petrol: oil use −12%. Drivers and hauliers grumble.' },
  transitsub: { name: 'Public transport subsidy', pc: 20, cost: 300, eff: { oilUse: 0.08, happyNat: 0.5 }, fac: { greens: 18, labor: 10, business: -5 }, desc: 'Cheap fares: oil use −8%, happiness +0.5. Costs $300M.' },
  evsub: { name: 'Electric car subsidy', pc: 25, cost: 500, eff: { oilUse: 0.1, poll: -0.08 }, fac: { greens: 14, business: 6, labor: -4 }, desc: 'Oil use −10%, pollution −8%. Costs $500M.' },
  carbontax: { name: 'Carbon tax', pc: 30, cost: 0, eff: { poll: -0.15, oilUse: 0.06, outNat: -0.004 }, fac: { greens: 26, business: -18, nats: -6 }, desc: 'Pollution −15%, oil use −6%, output −0.4%.' },
  rdcredit: { name: 'R&D tax credit', pc: 20, cost: 0, eff: { rpPct: 0.08 }, fac: { business: 14, liberals: 6, labor: -4 }, desc: 'Research points +8%.' },
  apprentice: { name: 'Apprenticeship scheme', pc: 20, cost: 250, eff: { eduT: 0.04, outNat: 0.004 }, fac: { labor: 12, business: 8 }, desc: 'Education target +0.04, output +0.4%. Costs $250M.' },
  uhc: { name: 'Universal healthcare', pc: 35, cost: 800, eff: { healthT: 0.06, happyNat: 1.5 }, fac: { labor: 18, liberals: 14, business: -14 }, desc: 'Health target +0.06, happiness +1.5. Costs $800M.' },
  antitrust: { name: 'Anti-trust law', pc: 25, cost: 0, eff: { corrupt: -0.03, outNat: -0.004 }, fac: { liberals: 12, labor: 8, business: -14 }, desc: 'Breaks up cartels: corruption −3 points, output −0.4%.' },
  sez: { name: 'Special economic zones', pc: 25, cost: 0, eff: { outNat: 0.012, corrupt: 0.02 }, fac: { business: 18, labor: -10, greens: -8 }, desc: 'Tax-free export zones: output +1.2%, corruption +2 points.' },
  conscript: { name: 'Conscription', pc: 20, cost: 0, eff: { defense: 12, happyNat: -1 }, fac: { nats: 22, liberals: -18, labor: -6 }, desc: 'Defense power +12, happiness −1.' },
  policing: { name: 'Community policing', pc: 20, cost: 200, eff: { crime: 0.04 }, fac: { liberals: 8, nats: 8, labor: 6 }, desc: 'Crime −4 points. Costs $200M.' },
  freeuni: { name: 'Free university', pc: 25, cost: 600, eff: { happyNat: 1.5, outNat: 0.008 }, fac: { liberals: 20, labor: 10 }, desc: 'Skills lift output +0.8%. Costs $600M.' },
};
export const reformEff = (g, key) => {
  if (!g.pol) return 0;
  let v = 0;
  for (const id in g.pol.reforms) if (g.pol.reforms[id]) v += REFORMS[id]?.eff?.[key] || 0;
  return v;
};

export function initPolitics(g) {
  g.pol = { pc: 30, term: 1, next: 48, reforms: {}, off: { labor: 0, business: 0, greens: 0, nats: 0, liberals: 0 }, mood: { labor: 0, business: 0, greens: 0, nats: 0, liberals: 0 }, low: { labor: 0, business: 0, greens: 0, nats: 0, liberals: 0 }, cd: 0, results: [], warned: 0 };
}
export function repairPolitics(g) {
  if (!g.pol) { initPolitics(g); g.pol.next = Math.ceil(g.tick / 12) * 12 + 36; return; }
  const p = g.pol, d = { pc: 30, term: 1, next: g.tick + 36, cd: 0, warned: 0 };
  for (const k in d) if (!Number.isFinite(p[k])) p[k] = d[k];
  p.reforms = p.reforms || {}; p.results = p.results || [];
  for (const key of ['off', 'mood', 'low']) { p[key] = p[key] || {}; for (const f of FIDS) if (!Number.isFinite(p[key][f])) p[key][f] = 0; }
}

function targetMoods(g) {
  const s = g.stats, e = g.econ, w = g.world, b = g.budget, cs = g.cities;
  const fossil = sum(cs.map((c) => (c.buildings.coal || 0) + (c.buildings.gasplant || 0))), clean = sum(cs.map((c) => ['solar', 'wind', 'offshorewind', 'hydro', 'geothermal', 'nuclear', 'fusion'].reduce((a, k) => a + (c.buildings[k] || 0), 0)));
  const ftaN = w ? IDS.filter((id) => ['fta', 'ally'].includes(w.c[id].deal)).length : 0;
  const immig = e.immig;
  return {
    labor: -90 * Math.max(0, (g.soc?.gini ?? 0.36) - 0.38) + 35 * (b.welfare - 1) - 300 * (s.unemployment - 0.09) + 0.9 * (s.avgHappy - 55) - 80 * Math.max(0, g.taxRate - 0.27),
    business: -150 * (g.taxRate - 0.2) - 120 * (e.corpTax - 0.2) + 600 * (e.gr - 0.03) - 150 * Math.max(0, e.infl - 0.05) - 40 * ((w?.tariff ?? 0.1) - 0.1) + 6 * ftaN - (e.bank.crisis > 0 ? 25 : 0),
    greens: 8 - 20 * Math.max(0, (g.soc?.gini ?? 0.36) - 0.45) + 70 * (clean / Math.max(1, clean + fossil) - 0.4) - 1.6 * (s.pollution - 10),
    nats: -80 * Math.max(0, (g.soc?.crime ?? 0.22) - 0.3) + 35 * (b.defense - 1) + 0.5 * clamp(g.defense - g.threat, -40, 40) + 120 * ((w?.tariff ?? 0.1) - 0.1) - 30 * (immig - 1) - 0.4 * Math.max(0, g.threat - 55),
    liberals: 30 * (b.education - 1) + 25 * (b.health - 1) - 150 * (g.corruption - 0.25) + 25 * (immig - 1) + 5 * ftaN + 0.4 * ((g.stats.hdi ?? 0.65) - 0.65) * 100,
  };
}
export const supportOf = (m) => clamp((m + 100) / 200, 0, 1);
export const factionBlend = (g) => (g.pol ? sum(FIDS.map((f) => FACTIONS[f].w * g.pol.mood[f])) : 0);
// approval nudge from the mood of organised groups
export const approvalAdj = (g) => clamp(factionBlend(g) * 0.1, -6, 6);
export const voteShare = (g) => clamp(0.5 + 0.008 * (g.approval - 50) + 0.0005 * factionBlend(g) * 0.5 + (g.pol.term === 0 ? 0.02 : 0), 0.1, 0.9);
export const monthsToElection = (g) => Math.max(0, g.pol.next - g.tick);

// ---- per-tick
export function politicsTick(g, dt, ctx) {
  const p = g.pol, { rnd, logEv } = ctx, em = (r) => 1 - Math.pow(1 - r, dt);
  g.stats.hdi = hdiNow(g).hdi;
  const T = targetMoods(g);
  for (const f of FIDS) {
    p.off[f] -= p.off[f] * em(0.02);
    const tgt = clamp(T[f] + p.off[f], -100, 100);
    p.mood[f] += (tgt - p.mood[f]) * em(0.1);
    if (p.mood[f] < -40) p.low[f] += dt; else p.low[f] = Math.max(0, p.low[f] - dt);
    if (p.low[f] >= 4 && rnd() < 0.15 * dt) {
      p.low[f] = 0;
      const txt = { labor: ['General strike', 'Unions walk out. Factories and ports slow for three months.', 0.97], business: ['Capital strike', 'Business leaders freeze investment and send money abroad.', 0.97], greens: ['Climate protests', 'Mass marches block the capital.', 0.98], nats: ['Nationalist rallies', 'Angry crowds fill the squares and clash with police.', 0.985], liberals: ['Reform protests', 'Students and professionals fill the streets.', 0.985] }[f];
      g.effects.push({ id: 'prot-' + f, label: txt[0], months: 3, total: 3, mods: { outputMult: txt[2] }, kind: 'bad' });
      g.approval = Math.max(0, g.approval - 3);
      logEv(g, `${txt[0].toUpperCase()}: ${txt[1]}`, 'bad');
    }
  }
  // political capital
  p.pc = clamp(p.pc + (0.6 + 0.04 * Math.max(0, g.approval - 40)) * dt, 0, 100);
  p.cd = Math.max(0, p.cd - dt);
  // elections
  if (g.elections === false) { p.next = g.tick + 48; return; } // elections off: approval is only a statistic
  const left = p.next - g.tick;
  if (!p.warned12 && left <= 12 && left > 3) { p.warned12 = 1; logEv(g, `Election in ${Math.ceil(left)} months. Polls give you ${Math.round(voteShare(g) * 100)}%.`, 'info'); }
  if (!p.warned3 && left <= 3) { p.warned3 = 1; logEv(g, `Election in ${Math.ceil(left)} months. Polls give you ${Math.round(voteShare(g) * 100)}%. Campaign now if it is close.`, 'info'); }
  if (!p.warned1 && left <= 1 && left > 1e-9) { p.warned1 = 1; logEv(g, `ELECTION NEXT MONTH. Polls give you ${Math.round(voteShare(g) * 100)}% and you need over 50%. Run a rally or handouts on the Politics tab now.`, voteShare(g) < 0.53 ? 'bad' : 'info'); }
  if (left <= 1e-9) {
    const v = clamp(voteShare(g) + gauss(rnd) * 0.02, 0, 1);
    p.results.push({ term: p.term, year: g.date.y, vote: v, won: v > 0.5 });
    if (v > 0.5) {
      ctx.onElection?.(v);
      p.term++; p.next += 48; p.warned12 = 0; p.warned3 = 0; p.warned1 = 0; p.paused1 = 0; p.pc = Math.min(100, p.pc + 25); g.approval = Math.min(100, g.approval + 4);
      logEv(g, `ELECTION WON with ${(v * 100).toFixed(1)}%. A new ${48 / 12}-year term begins. +25 political capital.`, 'good');
    } else {
      g.status = 'lost'; g.lostReason = `Voted out. You won only ${(v * 100).toFixed(1)}% in the election and the opposition took power. Approval of ${Math.round(g.approval)}% is not a vote: you need over 50% of the vote, which takes roughly 50% approval plus a little luck, and lobby moods count too.`;
    }
  }
}

// ---- actions
export function enactReform(g, id, ctx) {
  const r = REFORMS[id], p = g.pol;
  if (p.reforms[id]) return 'Already enacted.';
  if (p.pc < r.pc) return `Needs ${r.pc} political capital (you have ${Math.floor(p.pc)}).`;
  const cost = r.cost > 0 ? Math.round(r.cost * ctx.CL) : 0;
  if (cost > g.treasury) return `Needs ${cost >= 1000 ? '$' + (cost / 1000).toFixed(2) + 'B' : '$' + cost + 'M'}.`;
  g.treasury -= cost; p.pc -= r.pc;
  if (r.cost < 0) g.treasury += Math.round(0.02 * g.stats.gdpAnnual);
  p.reforms[id] = true;
  for (const f in r.fac) p.off[f] += r.fac[f];
  if (r.fac.labor < -20 || r.fac.liberals < -20 || r.fac.nats < -20) g.approval = Math.max(0, g.approval - 2);
  return null;
}
export function repealReform(g, id) {
  const r = REFORMS[id], p = g.pol;
  if (!p.reforms[id]) return 'Not in force.';
  if (p.pc < 10) return 'Needs 10 political capital.';
  p.pc -= 10; delete p.reforms[id];
  for (const f in r.fac) p.off[f] -= r.fac[f] * 0.6;
  return null;
}
export function campaign(g, kind, ctx) {
  const p = g.pol, cost = Math.round((kind === 'rally' ? 50 : 300) * ctx.CL);
  if (p.cd > 0) return 'You have just campaigned. Wait a few months.';
  if (g.treasury < cost) return `Needs ${cost >= 1000 ? '$' + (cost / 1000).toFixed(2) + 'B' : '$' + cost + 'M'}.`;
  g.treasury -= cost; p.cd = 4;
  if (kind === 'rally') g.approval = Math.min(100, g.approval + 3);
  else { g.approval = Math.min(100, g.approval + 7); g.econ.printed += 0.01; }
  return null;
}
export const campaignCost = (g, kind, CL) => Math.round((kind === 'rally' ? 50 : 300) * CL);
