// Sovereign debt: bonds, credit rating, yields, rollover risk, IMF programmes.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const RATINGS = [
  { id: 'CCC', min: 0, spread: 0.12, cap: 0.15, color: '#e46b6b' },
  { id: 'B', min: 35, spread: 0.07, cap: 0.3, color: '#e8805a' },
  { id: 'BB', min: 45, spread: 0.04, cap: 0.45, color: '#e8c15a' },
  { id: 'BBB', min: 55, spread: 0.022, cap: 0.65, color: '#c9d95a' },
  { id: 'A', min: 65, spread: 0.013, cap: 0.85, color: '#8fd36a' },
  { id: 'AA', min: 75, spread: 0.007, cap: 1.1, color: '#5cc8a1' },
  { id: 'AAA', min: 85, spread: 0.003, cap: 1.4, color: '#4fb3e8' },
];
const tierOf = (score) => { let t = 0; RATINGS.forEach((r, i) => { if (score >= r.min) t = i; }); return t; };

export function initDebt(g) { g.debt = { bonds: 0, tier: 3, score: 60, auto: true, imf: null, imfUsed: 0, lastMove: 0, hist: [], peak: 0, issued: 0 }; }
export function repairDebt(g) {
  const d = g.debt = g.debt || {};
  for (const [k, v] of Object.entries({ bonds: 0, tier: 3, score: 60, auto: true, imf: null, imfUsed: 0, lastMove: 0, peak: 0, issued: 0 })) if (d[k] === undefined || d[k] === NaN) d[k] = v;
  d.hist = d.hist || [];
}
const gdpOf = (g) => Math.max(1, g.stats.gdpAnnual || 1);
export const debtGDP = (g) => (g.debt.bonds + (g.debt.imf?.amount || 0) + Math.max(0, -g.treasury)) / gdpOf(g);
export const rating = (g) => RATINGS[g.debt.tier];
export const bondYield = (g) => Math.max(0.01, g.econ?.rate ?? 0.05) + rating(g).spread;
export const capacity = (g) => Math.max(0, rating(g).cap * gdpOf(g) - g.debt.bonds - (g.debt.imf?.amount || 0));
export const marketOpen = (g) => g.debt.tier >= 1 && !(g.econ?.bank?.crisis > 0 && g.debt.tier < 3);
export const interest = (g) => (g.debt.bonds * bondYield(g) + (g.debt.imf ? g.debt.imf.amount * 0.025 : 0)) / 12;
export const unit = (g) => Math.max(200, Math.round(g.R.revenue));

export function issue(g, n) {
  const d = g.debt; if (!marketOpen(g)) return `Markets are closed to ${rating(g).id}-rated debt right now.`;
  const amt = Math.round(unit(g) * n), room = capacity(g);
  if (room < amt * 0.5) return `The market will not lend more: debt is at the ${rating(g).id} ceiling of ${Math.round(rating(g).cap * 100)}% of GDP.`;
  const a = Math.min(amt, room);
  d.bonds += a; d.issued += a; d.peak = Math.max(d.peak, d.bonds); g.treasury += a * 0.995; return null;
}
export function repay(g, n) {
  const d = g.debt, amt = Math.min(Math.round(unit(g) * n), d.bonds);
  if (amt <= 0) return 'No bonds outstanding.';
  if (g.treasury < amt) return 'Not enough cash in the treasury.';
  g.treasury -= amt; d.bonds -= amt; return null;
}
export const toggleAuto = (g) => { g.debt.auto = !g.debt.auto; return null; };
export const imfAvailable = (g) => !g.debt.imf && (g.debt.tier <= 1 || g.treasury < -0.5 * Math.max(500, g.R.revenue * 4)) && g.tick - g.debt.imfUsed > 120;
export function imfProgramme(g, logEv) {
  const d = g.debt; if (!imfAvailable(g)) return d.imf ? 'You are already in a programme.' : 'The IMF will not step in: you are not in crisis, or you used a programme recently.';
  const amt = Math.round(g.R.revenue * 8);
  d.imf = { amount: amt, left: 36 }; d.imfUsed = g.tick; g.treasury += amt; g.taxRate = Math.min(0.4, g.taxRate + 0.02); g.approval = Math.max(0, g.approval - 6);
  d.tier = Math.min(RATINGS.length - 1, d.tier + 1); d.lastMove = g.tick;
  logEv?.(g, `🏛️ IMF programme agreed: $${amt}M in emergency loans. In exchange: income tax up two points, budgets capped at 90% for three years.`, 'warn');
  return null;
}

export function debtTick(g, dt, { logEv }) {
  const d = g.debt, R = g.R, gdp = gdpOf(g), e = g.econ || {};
  const D = debtGDP(g), dr = Math.max(0, (-R.balance * 12) / gdp);
  d.score = 58 - 60 * Math.max(0, D - 0.35) - 500 * Math.max(0, dr - 0.02) - 120 * Math.max(0, (e.infl || 0.03) - 0.06) - (e.bank?.crisis > 0 ? 18 : 0) + 0.25 * (g.approval - 50) + (g.treasury > R.revenue * 3 ? 6 : 0) + (g.status === 'lost' ? 0 : 0) - (d.imf ? 8 : 0);
  d.score = clamp(d.score, 0, 100);
  const target = tierOf(d.score);
  if (g.tick - d.lastMove >= 3 && target !== d.tier) {
    const old = rating(g).id; d.tier += target > d.tier ? 1 : -1; d.lastMove = g.tick;
    const up = target > d.tier - 0 && RATINGS[d.tier].id !== old && target >= d.tier;
    d.hist.unshift({ y: g.date.y, from: old, to: rating(g).id }); if (d.hist.length > 12) d.hist.length = 12;
    const better = RATINGS.findIndex((r) => r.id === rating(g).id) > RATINGS.findIndex((r) => r.id === old);
    logEv(g, `${better ? '📈' : '📉'} Credit rating ${better ? 'upgraded' : 'downgraded'} from ${old} to ${rating(g).id}.`, better ? 'good' : 'bad');
    if (!better && g.econ) { g.econ.lf = Math.max(-1.1, g.econ.lf - 0.06); }
    if (better && g.econ) { g.econ.lf = Math.min(1, g.econ.lf + 0.03); }
  }
  // maturing bonds: rolled over while markets are open, otherwise paid from the treasury
  const mat = d.bonds * (1 - Math.pow(1 - 1 / 96, dt));
  if (mat > 0) { d.bonds -= mat; if (!marketOpen(g)) g.treasury -= mat; else d.bonds += mat; }
  // automatic borrowing keeps the treasury out of overdraft
  if (d.auto && g.treasury < 0 && marketOpen(g)) {
    const need = -g.treasury + 0.5 * R.revenue, a = Math.min(need, capacity(g));
    if (a > 1) { d.bonds += a; d.issued += a; d.peak = Math.max(d.peak, d.bonds); g.treasury += a; if (!d.warned || g.tick - d.warned > 12) { d.warned = g.tick; logEv(g, `💳 Treasury ran dry: the Finance Ministry issued $${Math.round(a)}M in bonds at ${(bondYield(g) * 100).toFixed(1)}%.`, 'warn'); } }
  }
  // IMF programme: austerity, then repayment
  if (d.imf) {
    for (const k of Object.keys(g.budget)) if (g.budget[k] > 0.9) g.budget[k] = 0.9;
    d.imf.left -= dt;
    if (d.imf.left <= 0) { const a = d.imf.amount; d.imf = null; d.bonds += a; logEv(g, 'The IMF programme ends. The loan is refinanced in the bond market and the budget caps are lifted.', 'good'); }
  }
}
