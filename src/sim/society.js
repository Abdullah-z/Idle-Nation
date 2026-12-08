// Income inequality (Gini), poverty, crime and brain drain.
import { megaEff } from './econ.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);

// standard normal cdf and its inverse
const erf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
export const Phi = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
export function invPhi(p) {
  p = clamp(p, 1e-6, 1 - 1e-6);
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - 0.02425) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
export const giniOfSigma = (s) => 2 * Phi(s / Math.SQRT2) - 1;
export const sigmaOfGini = (G) => Math.SQRT2 * invPhi((G + 1) / 2);

const ARCH_GINI = { tech: 0.42, capital: 0.40, industrial: 0.34, agri: 0.30, port: 0.37, energy: 0.38, resort: 0.40, alpine: 0.38 };
export const povertyLine = (pc) => 1800 + 0.12 * Math.max(0, pc - 3500);

export function initSociety(g) { g.soc = { gini: 0.36, poverty: 0.25, crime: 0.25, minWage: 0.3, prog: 0.3, drain: 0, pcEff: 0, hist: [] }; }
export function repairSociety(g) {
  if (!g.soc) return initSociety(g);
  const s = g.soc; for (const [k, v] of Object.entries({ gini: 0.36, poverty: 0.25, crime: 0.25, minWage: 0.3, prog: 0.3, drain: 0, pcEff: 0 })) if (!Number.isFinite(s[k])) s[k] = v;
  g.budget.interior ??= 1;
}
export const setSocPolicy = (g, k, v) => { if (k === 'minWage' || k === 'prog') g.soc[k] = clamp(v, 0, 1); return null; };
// effect strength of crime relative to a "normal" level
export const crimeX = (g) => clamp((g.soc?.crime ?? 0.3) - 0.3, -0.05, 0.6);

export function societyTick(g, dt, ctx) {
  const S = g.soc, cs = g.cities, em = (r) => 1 - Math.pow(1 - r, dt);
  const pop = Math.max(1, sum(cs.map((c) => c.d.pop || 0)));
  const nat = g.stats?.gdpPc || 3500, line = povertyLine(nat), ubi = ctx.ubi || 0;
  const mw = S.minWage - 0.3, pg = S.prog - 0.3;
  let m = 0, within = 0, pov = 0, crime = 0;
  const rows = [];
  for (const c of cs) {
    const d = c.d; if (!d.pop) continue;
    const w = d.pop / pop, pcc = Math.max(300, (d.gdp * 12 * 1e6) / d.pop);
    const G = clamp((ARCH_GINI[c.arch] ?? 0.36) + 0.35 * ((d.unemp || 0) - 0.08) - 0.12 * (c.edu - 0.45) - 0.12 * pg - 0.06 * (g.budget.welfare - 1) - 0.1 * mw - 4 * ubi, 0.2, 0.68);
    const sg = sigmaOfGini(G), mu = Math.log(pcc) - (sg * sg) / 2;
    const p = Phi((Math.log(line) - mu) / sg);
    const police = 0.17 * clamp(g.budget.interior, 0, 1.8) + 0.06 * Math.min(2, c.buildings.police || 0) - megaEff(g, 'crime', c.id) + (ctx.interior || 0) * 0.12 + (ctx.crimeCut || 0);
    const tgt = clamp(0.09 + 0.7 * p + 0.8 * Math.max(0, (d.unemp || 0) - 0.05) + 1.0 * Math.max(0, G - 0.3) + 0.25 * g.corruption + 0.12 * (c.bands[1] / Math.max(1, d.pop) - 0.17) - police - 0.002 * (c.happiness - 55) + 0.0016 * (c.occ || 0) + 0.06 * clamp((g.stats.gdpPc - 9000) / 25000, 0, 1) + 0.03 * Math.max(0, Math.log10(Math.max(1, d.pop) / 1e6)), 0.06, 0.9);
    c.crime = c.crime == null ? tgt : c.crime + (tgt - c.crime) * em(0.08);
    c.gini = G; c.pov = p;
    m += w * Math.log(pcc); within += w * sg * sg; pov += w * p; crime += w * c.crime;
    rows.push([w, Math.log(pcc)]);
  }
  const between = sum(rows.map(([w, l]) => w * (l - m) * (l - m)));
  S.gini += (giniOfSigma(Math.sqrt(between + within)) - S.gini) * em(0.2);
  S.poverty += (pov - S.poverty) * em(0.2); S.crime = crime;
  S.pcEff = Math.exp(m) * (1 - 0.6 * Math.max(0, S.gini - 0.3));
  const unemp = g.stats?.unemployment || 0;
  S.drain = clamp(2.2 * (S.gini - 0.42) + 1.2 * Math.max(0, S.prog - 0.6) + 0.8 * Math.max(0, S.crime - 0.35) + 0.5 * (unemp - 0.12), 0, 1);
  // brain drain: the educated leave when it is unequal, unsafe or heavily taxed
  if (S.drain > 0) for (const c of cs) c.edu = Math.max(0.1, c.edu - 0.002 * S.drain * dt);
  if (S.crime > 0.4 && ctx.rnd() < 0.03 * dt) ctx.logEv(g, `🚨 A crime wave grips the country: citizens demand order.`, 'warn');
}
