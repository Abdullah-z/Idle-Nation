// Space program: late-game money sink that buys prestige, output and launch income.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const PROGRAMS = {
  sat: { name: 'Satellite constellation', icon: '🛰️', era: 2, rev: 6, months: 24, pre: null, blurb: 'Communications, navigation and imagery. Lifts service output by 3% and gives the army better intelligence.' },
  port: { name: 'Spaceport', icon: '🚀', era: 3, rev: 10, months: 30, pre: 'sat', blurb: 'Launch pads on your coast. Earns launch fees of about 1.2% of revenue every month and unlocks bigger missions.' },
  moon: { name: 'Lunar mission', icon: '🌕', era: 3, rev: 24, months: 48, pre: 'port', blurb: 'A crewed landing. Approval +8 and relations with every country improve. Service output +2%.' },
  mars: { name: 'Mars colony', icon: '🪐', era: 4, rev: 60, months: 96, pre: 'moon', blurb: 'The greatest project in human history. Approval +12, a huge legacy bonus and permanent prestige.' },
};
export const SIDS = Object.keys(PROGRAMS);

export const initSpace = (g) => { g.space = { p: {} }; };
export const repairSpace = (g) => { g.space = g.space || { p: {} }; g.space.p = g.space.p || {}; };
export const isDone = (g, id) => g.space?.p?.[id]?.done;
export const unlocked = (g, id) => g.eraIdx >= PROGRAMS[id].era && (!PROGRAMS[id].pre || isDone(g, PROGRAMS[id].pre));
export const progOf = (g, id) => g.space.p[id];
export const monthlySpend = (g, CL = 1) => SIDS.reduce((a, id) => { const p = g.space?.p?.[id]; return a + (p && !p.done && p.active && !p.stalled ? (p.cost / p.months) : 0); }, 0);
export const launchIncome = (g) => (isDone(g, 'port') ? 0.012 * Math.max(0, g.R.tax + g.R.exports + g.R.services) / 1.4 : 0);
export const legacyBonus = (g) => (isDone(g, 'sat') ? 30 : 0) + (isDone(g, 'port') ? 40 : 0) + (isDone(g, 'moon') ? 150 : 0) + (isDone(g, 'mars') ? 400 : 0);

export function start(g, id) {
  const P = PROGRAMS[id]; if (!P) return 'Unknown programme';
  if (!unlocked(g, id)) return P.pre && !isDone(g, P.pre) ? `Needs the ${PROGRAMS[P.pre].name} first.` : `Needs the ${['Developing', 'Emerging', 'Industrial', 'Advanced', 'Superpower'][P.era]} era.`;
  const cur = g.space.p[id];
  if (cur?.done) return 'Already complete.';
  if (cur) { cur.active = true; return null; }
  g.space.p[id] = { cost: Math.round(Math.max(500, g.R.revenue) * P.rev), months: P.months, done: false, active: true, prog: 0, stalled: false, setbacks: 0 };
  return null;
}
export function pause(g, id) { const p = g.space.p[id]; if (p && !p.done) p.active = false; return null; }

export function spaceTick(g, dt, { rnd, logEv, CL }) {
  for (const id of SIDS) {
    const p = g.space.p[id]; if (!p || p.done || !p.active) continue;
    const monthly = (p.cost / p.months);
    p.stalled = g.treasury < monthly * 3;
    if (p.stalled) continue;
    p.prog = clamp(p.prog + dt / p.months, 0, 1);
    if (rnd() < 0.004 * dt && p.prog < 0.97 && p.prog > 0.1) { p.prog = Math.max(0, p.prog - 2 / p.months * 3); p.setbacks++; g.approval = Math.max(0, g.approval - 1); logEv(g, `💥 A test failure sets the ${PROGRAMS[id].name.toLowerCase()} back by a few months.`, 'bad'); }
    if (p.prog >= 1) {
      p.done = true; p.active = false; p.year = g.date.y;
      if (id === 'sat') { g.effects.push({ id: 'space-sat', label: 'Satellite network', months: 1e9, total: 1e9, mods: { serviceMult: 1.03 }, kind: 'good' }); }
      if (id === 'moon') { g.approval = Math.min(100, g.approval + 8); g.effects.push({ id: 'space-moon', label: 'Lunar prestige', months: 1e9, total: 1e9, mods: { serviceMult: 1.02 }, kind: 'good' }); for (const c of Object.values(g.world.c)) c.rel = Math.min(100, c.rel + 8); }
      if (id === 'mars') { g.approval = Math.min(100, g.approval + 12); g.effects.push({ id: 'space-mars', label: 'Mars colony', months: 1e9, total: 1e9, mods: { serviceMult: 1.03 }, add: { happy: 3 }, kind: 'good' }); for (const c of Object.values(g.world.c)) c.rel = Math.min(100, c.rel + 10); if (g.tour) g.tour.rep = Math.min(100, g.tour.rep + 15); }
      logEv(g, `${PROGRAMS[id].icon} ${PROGRAMS[id].name} is complete!`, 'good');
    }
  }
}
