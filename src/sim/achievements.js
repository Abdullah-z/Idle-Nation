// Achievements and the legacy score. Pure functions of the game state, checked monthly.
const sum = (a) => a.reduce((x, y) => x + y, 0);

export const ACHS = [
  { id: 'pop1m', icon: '👥', name: 'A Million Souls', desc: 'Reach a population of 1 million.', t: (g) => g.stats.pop >= 1e6 },
  { id: 'pop5m', icon: '🏙️', name: 'Crowded House', desc: 'Reach a population of 5 million.', t: (g) => g.stats.pop >= 5e6 },
  { id: 'rich', icon: '💰', name: 'Comfortable', desc: 'GDP per person above $20,000.', t: (g) => g.stats.gdpPc >= 20000 },
  { id: 'hdi8', icon: '🎓', name: 'Very High Development', desc: 'HDI of 0.80 or more.', t: (g) => g.stats.hdi >= 0.8 },
  { id: 'hdi9', icon: '🏅', name: 'Nordic Dreams', desc: 'HDI of 0.90 or more.', t: (g) => g.stats.hdi >= 0.9 },
  { id: 'equal', icon: '⚖️', name: 'A Fair Share', desc: 'Gini below 0.32 with a GDP per person over $8,000.', t: (g) => g.soc && g.soc.gini < 0.32 && g.stats.gdpPc > 8000 },
  { id: 'safe', icon: '🛡️', name: 'Walk at Night', desc: 'Crime index below 15 for the whole country (after year 5).', t: (g) => g.soc && g.tick > 60 && g.soc.crime < 0.15 },
  { id: 'cash', icon: '🏦', name: 'Rainy Day Fund', desc: 'Hold $10bn in the treasury.', t: (g) => g.treasury >= 10000 },
  { id: 'term2', icon: '🗳️', name: 'Second Term', desc: 'Win a re-election.', t: (g) => g.pol.term >= 2 },
  { id: 'term3', icon: '🏛️', name: 'Dynasty', desc: 'Win three elections in a row.', t: (g) => g.pol.term >= 4 },
  { id: 'majority', icon: '🤝', name: 'Governing Majority', desc: 'Lead a coalition with 60+ of 100 seats.', t: (g) => g.parl && sum(g.parl.coalition.map((f) => g.parl.seats[f] || 0)) >= 60 },
  { id: 'reforms5', icon: '📜', name: 'Reformer', desc: 'Enact five reforms.', t: (g) => Object.keys(g.pol.reforms).length >= 5 },
  { id: 'clean', icon: '🧼', name: 'Mr Clean', desc: 'Corruption below 8%.', t: (g) => g.corruption < 0.08 && g.tick > 24 },
  { id: 'host', icon: '🏟️', name: 'Host Nation', desc: 'Host any major sporting event or expo.', t: (g) => (g.host?.hist?.length || 0) >= 1 },
  { id: 'host3', icon: '🎆', name: 'World Stage', desc: 'Host three major events.', t: (g) => (g.host?.hist?.length || 0) >= 3 },
  { id: 'victory', icon: '⚔️', name: 'Victorious', desc: 'Win a war.', t: (g) => (g.ach.warsWon || 0) >= 1 },
  { id: 'annex', icon: '🗺️', name: 'Manifest Destiny', desc: 'Annex foreign territory.', t: (g) => (g.territory?.annexed?.length || 0) >= 1 },
  { id: 'peace', icon: '🕊️', name: 'Armed Peace', desc: 'Reach year 15 without ever being at war, with a real army.', t: (g) => g.tick >= 180 && !(g.mil.wars.length || g.mil.war) && sum(Object.values(g.mil.u)) >= 6 },
  { id: 'cities8', icon: '🏘️', name: 'Urban Planner', desc: 'Govern 8 cities.', t: (g) => g.cities.length >= 8 },
  { id: 'era', icon: '🔬', name: 'Next Age', desc: 'Reach the second era.', t: (g) => g.eraIdx >= 1 },
  { id: 'era3', icon: '🚀', name: 'Frontier', desc: 'Reach the third era.', t: (g) => g.eraIdx >= 2 },
  { id: 'storm', icon: '🌪️', name: 'Weathered', desc: 'Survive 5 natural disasters.', t: (g) => (g.ach.disasters || 0) >= 5 },
  { id: 'scandal', icon: '🕵️', name: 'Clean Sweep', desc: 'Fire a minister in the middle of a scandal.', t: (g) => !!g.ach.fireScandal },
  { id: 'aaa', icon: '🏦', name: 'Gold Standard', desc: 'Earn an AAA credit rating.', t: (g) => g.debt?.tier === 6 },
  { id: 'debtfree', icon: '🧾', name: 'Debt Free', desc: 'Pay off all bonds after having borrowed over a year of revenue.', t: (g) => g.debt && g.debt.issued > 12 * Math.max(200, g.R.revenue) && g.debt.bonds < 1 && !g.debt.imf },
  { id: 'imf', icon: '🏛️', name: 'Bailed Out', desc: 'Complete an IMF programme.', t: (g) => !!g.debt && g.debt.imfUsed > 0 && !g.debt.imf },
  { id: 'sat', icon: '🛰️', name: 'Eyes in the Sky', desc: 'Launch a satellite constellation.', t: (g) => !!g.space?.p?.sat?.done },
  { id: 'moon', icon: '🌕', name: 'One Small Step', desc: 'Complete the lunar mission.', t: (g) => !!g.space?.p?.moon?.done },
  { id: 'mars', icon: '🪐', name: 'Red Flag', desc: 'Found a colony on Mars.', t: (g) => !!g.space?.p?.mars?.done },
  { id: 'noconf', icon: '🎭', name: 'Survivor', desc: 'Survive a vote of no confidence.', t: (g) => !!g.ach.survivedNoConf },
  { id: 'impeach', icon: '⚖️', name: 'Not Guilty', desc: 'Survive an impeachment trial.', t: (g) => !!g.ach.survivedImpeach },
];
export const AIDS = ACHS.map((a) => a.id);

export function initAch(g) { g.ach = { done: {}, warsWon: 0, lastWar: -1, disasters: 0, lastDis: '', fireScandal: false, survivedNoConf: false, survivedImpeach: false }; }
export function repairAch(g) {
  if (!g.ach) { initAch(g); return; }
  g.ach.done = g.ach.done || {}; g.ach.warsWon ??= 0; g.ach.lastWar ??= -1; g.ach.disasters ??= 0; g.ach.lastDis ??= '';
}
export function achTick(g, logEv) {
  const A = g.ach, w = g.mil?.wars?.[0];
  if (w && w.t !== A.lastWar) { A.lastWar = w.t; if (w.result === 'won') A.warsWon++; }
  const d = g.climate?.recent?.[0];
  if (d && d.id !== A.lastDis) { A.lastDis = d.id; A.disasters++; }
  if (Math.floor(g.tick * 4) % 4 !== 0) return; // monthly
  for (const a of ACHS) {
    if (A.done[a.id]) continue;
    let ok = false; try { ok = a.t(g); } catch { ok = false; }
    if (ok) { A.done[a.id] = { y: g.date.y }; logEv(g, `🏆 Achievement unlocked: ${a.name}. ${a.desc}`, 'good'); }
  }
}
// Legacy score: how well you left the country. Shown on the Legacy tab and when the term ends.
export function legacy(g) {
  const s = g.stats, yrs = g.tick / 12;
  const parts = [
    ['Prosperity', Math.min(250, s.gdpPc / 100)],
    ['Human development', Math.max(0, (s.hdi - 0.3)) * 400],
    ['Population', Math.min(150, Math.sqrt(s.pop / 1e4))],
    ['Fairness & safety', g.soc ? Math.max(0, (0.5 - g.soc.gini)) * 300 + Math.max(0, 0.4 - g.soc.crime) * 150 : 0],
    ['Time in office', Math.min(200, yrs * 5)],
    ['Fiscal health', g.debt ? Math.max(0, g.debt.tier - 1) * 18 : 0],
    ['Achievements', Object.keys(g.ach?.done || {}).length * 15],
    ['Territory & prestige', (g.territory?.annexed?.length || 0) * 25 + (g.host?.hist?.length || 0) * 20 + (g.space ? Object.entries(g.space.p).reduce((a, [k, p]) => a + (p.done ? { sat: 30, port: 40, moon: 150, mars: 400 }[k] : 0), 0) : 0)],
  ].map(([n, v]) => [n, Math.round(v)]);
  const total = sum(parts.map((p) => p[1]));
  const grade = total > 1500 ? 'S' : total > 1100 ? 'A' : total > 800 ? 'B' : total > 500 ? 'C' : 'D';
  return { parts, total, grade };
}
