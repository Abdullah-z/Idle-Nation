// A quarterly record of how the nation has developed, plus notable milestones.
const MAX = 400;
export function initHistory(g) { g.hist = { pts: [], marks: [], every: 3, last: -99 }; }
export function repairHistory(g) {
  if (!g.hist) return initHistory(g);
  const h = g.hist; h.pts = h.pts || []; h.marks = h.marks || []; h.every ??= 3; h.last ??= -99;
}
export function recordHistory(g) {
  const h = g.hist, s = g.stats, R = g.R;
  if (g.tick - h.last < h.every - 1e-9) return;
  h.last = g.tick;
  h.pts.push({
    t: +g.tick.toFixed(2), pop: Math.round(s.pop), gdp: Math.round(s.gdpAnnual), pc: Math.round(s.gdpPc), hdi: +(s.hdi || 0).toFixed(3), appr: +g.approval.toFixed(1),
    cash: Math.round(g.treasury), rev: Math.round(R.revenue), exp: Math.round(R.expense), ex: Math.round(R.exportsTotal || 0), im: Math.round(R.importCost || 0),
    vis: Math.round(g.tour?.now?.visitors || 0), unemp: +(s.unemployment * 100).toFixed(1), life: +s.lifeExp.toFixed(1), lit: +(s.literacy * 100).toFixed(1),
    gini: +((g.soc?.gini || 0) * 100).toFixed(1), crime: +((g.soc?.crime || 0) * 100).toFixed(1), pov: +((g.soc?.poverty || 0) * 100).toFixed(1), poll: +s.pollution.toFixed(1), temp: +(g.climate?.temp || 0).toFixed(2), def: Math.round(g.defense), idx: Math.round(g.econ?.stock?.idx || 0), infl: +((g.econ?.infl || 0) * 100).toFixed(1), gr: +((g.econ?.gr || 0) * 100).toFixed(1),
  });
  if (h.pts.length > MAX) { h.pts = h.pts.filter((_, i) => i % 2 === 0 || i === h.pts.length - 1); h.every *= 2; }
}
const MARK = /MILESTONE|⚔️|🏆|💥|🕊️|Devastating|Severe|Stock market crash|recession|elected|re-elected|election/i;
export function maybeMark(g, text, kind) {
  if (!g.hist || !MARK.test(text)) return;
  g.hist.marks.unshift({ t: +g.tick.toFixed(2), text: text.slice(0, 140), kind });
  if (g.hist.marks.length > 80) g.hist.marks.length = 80;
}
