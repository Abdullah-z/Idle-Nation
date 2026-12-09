// The living world: a hex-grid atlas of 25 countries on several continents, and an AI that
// makes them trade, form blocs, go to war, annex each other and collapse. Aurelia's own
// wars (military.js) draw their foes and coalitions from here.
import { COUNTRIES, IDS } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = (rnd) => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());

export const COLS = 64, ROWS = 34;
export const ATLAS_IDS = ['aurelia', ...IDS];
export const aName = (id) => (id === 'aurelia' ? 'Aurelia' : COUNTRIES[id].name);
export const aIcon = (id) => (id === 'aurelia' ? '🌍' : COUNTRIES[id].icon);

// ---- fixed geography (same world in every game)
const CONTS = [
  { cx: 12, cy: 8, rx: 10, ry: 6.5 },    // north-west continent
  { cx: 33.5, cy: 15, rx: 10.5, ry: 8 }, // central continent (Aurelia)
  { cx: 53.5, cy: 11, rx: 8.5, ry: 8.5 },// eastern continent
  { cx: 12, cy: 25, rx: 9.5, ry: 6 },    // south-west continent
  { cx: 43, cy: 28, rx: 10, ry: 4.5 },   // southern continent
  { cx: 27, cy: 3, rx: 2.4, ry: 1.5 }, { cx: 24.5, cy: 29, rx: 2.3, ry: 1.8 }, { cx: 59, cy: 28, rx: 2.6, ry: 2 },
  { cx: 31, cy: 31, rx: 2.2, ry: 1.5 }, { cx: 60, cy: 21, rx: 1.9, ry: 1.7 },
];
// [col,row,size weight]
const SEEDS = {
  norvia: [8, 5, 1], nordhelm: [17, 6, 1], hesperon: [13, 11, 1.2], lorien: [5, 10, 0.8],
  solmar: [26, 13, 1], aurelia: [33, 10, 1.3], tessaly: [41, 13, 1.1], valtoria: [33, 17, 1], kharsan: [35, 21, 1],
  zhangor: [53, 14, 1.5], varnak: [52, 5, 1.6], veldt: [48, 9, 1],
  brasilda: [12, 27, 1.4], mirador: [7, 22, 1.1], nambaru: [17, 22, 0.8],
  zamira: [37, 28, 1.1], qarun: [45, 26, 0.9], aurum: [50, 29, 0.9], kovra: [40, 23, 0.8], ilvane: [43, 30, 0.7],
  tisalo: [24, 29, 1], isar: [27, 3, 1], pelagos: [59, 28, 1], arkanth: [31, 31, 1], taikoo: [60, 21, 1],
};
// [regime, aggression 0..1, military factor]
const PROFILE = {
  aurelia: ['democracy', 0, 1], solmar: ['democracy', 0.1, 1], tessaly: ['autocracy', 0.6, 1.2], kharsan: ['monarchy', 0.5, 1.1], norvia: ['democracy', 0.08, 1],
  brasilda: ['democracy', 0.3, 1], zhangor: ['socialist', 0.55, 1.4], valtoria: ['democracy', 0.15, 0.9], nambaru: ['democracy', 0.15, 0.8], kovra: ['junta', 0.5, 0.9],
  tisalo: ['democracy', 0.05, 0.7], nordhelm: ['democracy', 0.1, 1], veldt: ['democracy', 0.3, 1.1], aurum: ['monarchy', 0.3, 1], isar: ['democracy', 0.1, 0.8],
  varnak: ['autocracy', 0.8, 1.6], zamira: ['junta', 0.45, 0.9], ilvane: ['junta', 0.3, 0.9], pelagos: ['democracy', 0.05, 0.7], hesperon: ['democracy', 0.3, 1.2],
  arkanth: ['democracy', 0.35, 1.1], qarun: ['monarchy', 0.3, 1], mirador: ['democracy', 0.35, 1], taikoo: ['democracy', 0.1, 1.1], lorien: ['democracy', 0.05, 0.8],
};
export const REGIME_NAME = { democracy: 'Democracy', monarchy: 'Monarchy', autocracy: 'Autocracy', socialist: 'One-party state', junta: 'Military junta' };
const FIXED = new Set(['solmar', 'tessaly', 'valtoria']); // Aurelia's land neighbours keep their borders (the local map depends on them)
const BLOCS0 = [
  { id: 'north', name: 'Concord of the North', color: '#6aa6e8', members: ['norvia', 'nordhelm', 'hesperon', 'lorien', 'valtoria'] },
  { id: 'east', name: 'Eastern Accord', color: '#e46b6b', members: ['zhangor', 'varnak', 'kovra'] },
  { id: 'south', name: 'Southern League', color: '#e8c15a', members: ['brasilda', 'mirador', 'nambaru', 'zamira'] },
  { id: 'gulf', name: 'Sun Council', color: '#e8975a', members: ['kharsan', 'aurum', 'qarun'] },
  { id: 'sea', name: 'Sea Compact', color: '#5cc8a1', members: ['arkanth', 'pelagos', 'isar', 'tisalo', 'taikoo'] },
];

const imul = Math.imul;
const hash = (x, y) => { let h = imul(x, 374761393) ^ imul(y, 668265263) ^ 0x5bd1e995; h = imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const sm = (t) => t * t * (3 - 2 * t);
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * sm(xf) + (c - a) * sm(yf) + (a - b - c + d) * sm(xf) * sm(yf);
}
export const cellXY = (i) => { const c = i % COLS, r = Math.floor(i / COLS); return [(c + (r & 1) * 0.5) * 1.732, r * 1.5]; };
export function neighbours(i) {
  const c = i % COLS, r = Math.floor(i / COLS), odd = r & 1, out = [];
  for (const [dc, dr] of [[1, 0], [-1, 0], [odd ? 1 : 0, -1], [odd ? 0 : -1, -1], [odd ? 1 : 0, 1], [odd ? 0 : -1, 1]]) {
    const cc = c + dc, rr = r + dr; if (cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS) out.push(rr * COLS + cc);
  }
  return out;
}
let GEO = null;
function geo() {
  if (GEO) return GEO;
  const N = COLS * ROWS, land = new Uint8Array(N);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    let best = -9;
    for (const k of CONTS) { const dx = (c + (r & 1) * 0.5 - k.cx) / k.rx, dy = (r - k.cy) / k.ry; best = Math.max(best, 1 - (dx * dx + dy * dy)); }
    if (best + (vnoise(c * 0.33, r * 0.33) - 0.5) * 0.85 - 0.06 + (vnoise(c * 0.9 + 40, r * 0.9) - 0.5) * 0.3 > 0) land[r * COLS + c] = 1;
  }
  const ids = Object.keys(SEEDS), cap = {};
  for (const id of ids) { const [c, r] = SEEDS[id]; const i = r * COLS + c; cap[id] = i; land[i] = 1; for (const n of neighbours(i)) land[n] = 1; }
  // land components; keep only the ones that hold a seed
  const comp = new Int16Array(N).fill(-1); let nc = 0;
  for (let i = 0; i < N; i++) if (land[i] && comp[i] < 0) { const st = [i]; comp[i] = nc; while (st.length) { const x = st.pop(); for (const n of neighbours(x)) if (land[n] && comp[n] < 0) { comp[n] = nc; st.push(n); } } nc++; }
  const seedComp = {}; for (const id of ids) seedComp[id] = comp[cap[id]];
  const owner0 = new Int8Array(N).fill(-1);
  for (let i = 0; i < N; i++) {
    if (!land[i]) continue;
    const [x, y] = cellXY(i); let bi = -1, bd = 1e9;
    for (const id of ids) {
      if (seedComp[id] !== comp[i]) continue;
      const [sx, sy] = cellXY(cap[id]); const d = Math.hypot(x - sx, y - sy) / SEEDS[id][2];
      if (d < bd) { bd = d; bi = ATLAS_IDS.indexOf(id); }
    }
    owner0[i] = bi;
  }
  const near = {};
  for (const id of ids) { near[id] = []; }
  GEO = { N, owner0, cap, near };
  return GEO;
}
export const initialOwner = () => Array.from(geo().owner0);
export const capitalCell = (id) => geo().cap[id];
const idxOf = (id) => ATLAS_IDS.indexOf(id);

// ---- state
export function initAtlas(g) {
  const A = { v: 1, owner: initialOwner(), a: {}, rel: {}, blocs: BLOCS0.map((b) => ({ ...b, members: b.members.slice() })), wars: [], news: [], acc: 0, mem: null, offer: null, colonies: 0, base: {} };
  for (const id of ATLAS_IDS) A.a[id] = { alive: true, reg: PROFILE[id][0], aggr: PROFILE[id][1], mil: PROFILE[id][2], fail: 0 };
  g.atlas = A;
  for (const id of ATLAS_IDS) A.base[id] = regionsOf(g, id).length;
  seedRel(g, () => 0.5 + 0.0001 * (g.tick || 0));
}
function seedRel(g, rnd) {
  const A = g.atlas, adj = adjacency(g);
  for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) {
    const a = IDS[i], b = IDS[j], k = relKey(a, b);
    if (A.rel[k] != null) continue;
    const same = A.blocs.some((bl) => bl.members.includes(a) && bl.members.includes(b));
    A.rel[k] = (same ? 40 : adj[a]?.has(b) ? -14 : 0) + Math.round((hash(i * 31 + 7, j * 17 + 3) - 0.5) * 24);
  }
}
export function repairAtlas(g) {
  if (!g.atlas || !Array.isArray(g.atlas.owner) || g.atlas.owner.length !== COLS * ROWS) { initAtlas(g); return; }
  const A = g.atlas;
  A.a = A.a || {}; A.rel = A.rel || {}; A.wars = A.wars || []; A.news = A.news || []; A.blocs = A.blocs || BLOCS0.map((b) => ({ ...b, members: b.members.slice() }));
  A.base = A.base || {};
  for (const id of ATLAS_IDS) { A.a[id] = { alive: true, reg: PROFILE[id][0], aggr: PROFILE[id][1], mil: PROFILE[id][2], fail: 0, ...(A.a[id] || {}) }; if (A.base[id] == null) A.base[id] = regionsOf(g, id).length; }
  A.acc ??= 0; A.mem ??= null; A.colonies ??= 0; A.offer ??= null;
  seedRel(g, () => 0.5);
  for (const k in A.rel) if (!Number.isFinite(A.rel[k])) A.rel[k] = 0;
}

export const relKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
export const relOf = (g, a, b) => {
  if (a === 'aurelia') return g.world.c[b]?.rel ?? 0;
  if (b === 'aurelia') return g.world.c[a]?.rel ?? 0;
  return g.atlas.rel[relKey(a, b)] ?? 0;
};
export function regionsOf(g, id) { const o = g.atlas.owner, k = idxOf(id), out = []; for (let i = 0; i < o.length; i++) if (o[i] === k) out.push(i); return out; }
export function adjacency(g) {
  const o = g.atlas.owner, adj = {};
  for (let i = 0; i < o.length; i++) {
    if (o[i] < 0) continue; const a = ATLAS_IDS[o[i]];
    for (const n of neighbours(i)) if (o[n] >= 0 && o[n] !== o[i]) { (adj[a] ||= new Set()).add(ATLAS_IDS[o[n]]); }
  }
  return adj;
}
export const coastal = (g, id) => { const o = g.atlas.owner, k = idxOf(id); for (let i = 0; i < o.length; i++) if (o[i] === k && (neighbours(i).length < 6 || neighbours(i).some((n) => o[n] < 0))) return true; return false; };
export function regionDist(g, a, b) {
  const ca = regionsOf(g, a), cb = regionsOf(g, b); if (!ca.length || !cb.length) return 99;
  let best = 1e9;
  for (const i of ca.length > 60 ? ca.filter((_, x) => x % 3 === 0) : ca) { const [x, y] = cellXY(i); for (const j of cb.length > 60 ? cb.filter((_, x) => x % 3 === 0) : cb) { const [u, v] = cellXY(j); const d = Math.hypot(x - u, y - v); if (d < best) best = d; } }
  return best / 1.732;
}
// how a distant country can reach us: 'land' for neighbours across the border, else 'sea'
export const reachOf = (g, id) => (adjacency(g).aurelia?.has(id) ? 'land' : 'sea');
export const blocOf = (g, id) => g.atlas.blocs.find((b) => b.members.includes(id)) || null;
export const isAlive = (g, id) => id === 'aurelia' || g.atlas.a[id]?.alive;
export const atlasMil = (g, id) => g.atlas.a[id]?.mil ?? 1;

// share of strength each theatre of a country holds (land, air, sea)
export function theatreProfile(g, id) {
  const k = COUNTRIES[id]; let land = 0.55, air = 0.25, sea = 0.2;
  if (k.asset === 'ports') { land = 0.4; air = 0.2; sea = 0.4; } else if (k.asset === 'industry') { land = 0.5; air = 0.32; sea = 0.18; } else if (k.asset === 'tech') { land = 0.4; air = 0.4; sea = 0.2; }
  else if (k.asset === 'oil') { land = 0.6; air = 0.25; sea = 0.15; } else if (k.asset === 'agri' || k.asset === 'minerals') { land = 0.66; air = 0.2; sea = 0.14; }
  if (!coastal(g, id)) { land += sea; sea = 0; } else if (id === 'tessaly') { land += 0.1; sea -= 0.1; }
  return { land, air, sea };
}

// ---- Aurelia's government type colours how others see us (read by worldTick as c.ideo)
const AFF = {
  republic: { democracy: 6, monarchy: 0, autocracy: -5, socialist: -3, junta: -3 },
  kingdom: { democracy: -2, monarchy: 9, autocracy: 3, socialist: -4, junta: 1 },
  socialist: { democracy: -8, monarchy: -4, autocracy: 4, socialist: 12, junta: 5 },
};
function ideology(g, id) {
  const A = g.atlas, base = AFF[g.gov || 'republic'][A.a[id].reg] ?? 0, bl = blocOf(g, id);
  let v = base;
  if (A.mem && bl && bl.id === A.mem) v += 10;
  if (A.mem && bl && bl.id !== A.mem) { const mine = A.blocs.find((b) => b.id === A.mem); if (mine && A.wars.some((w) => (w.att.some((x) => mine.members.includes(x)) && w.def.includes(id)) || (w.def.some((x) => mine.members.includes(x)) && w.att.includes(id)))) v -= 6; }
  return v;
}

// ---- main tick (monthly step inside)
export function atlasTick(g, dt, ctx) {
  const A = g.atlas; A.acc += dt;
  while (A.acc >= 1 - 1e-9) { A.acc -= 1; monthStep(g, ctx); }
}
const news = (g, text, kind = 'info', big = false, ctx) => {
  const A = g.atlas; A.news.unshift({ t: Math.round(g.tick), text, kind }); if (A.news.length > 40) A.news.length = 40;
  if (big) ctx.logEv(g, '🌐 ' + text, kind === 'bad' ? 'warn' : kind);
};
const power = (g, id) => { const c = g.world.c[id]; return (25 + 4.8 * Math.sqrt(Math.max(1, c.gdp)) + c.stab / 6) * atlasMil(g, id) * (0.6 + 0.4 * Math.sqrt(regionsOf(g, id).length / Math.max(1, g.atlas.base[id] || 1))); };
export const aiPower = power;

function monthStep(g, ctx) {
  const A = g.atlas, { rnd } = ctx, W = g.world;
  const live = IDS.filter((id) => A.a[id].alive);
  const adj = adjacency(g);
  // ideology + embargo timers
  for (const id of live) {
    const c = W.c[id]; c.ideo = ideology(g, id);
    if (c.eT > 0) { c.eT -= 1; if (c.eT <= 0 && c.deal === 'embargo') { c.deal = 'none'; news(g, `${aName(id)} lifts its embargo on Aurelia.`, 'good', true, ctx); } }
  }
  // relations between AIs drift to what blocs, borders and ideology suggest
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i], b = live[j], k = relKey(a, b), same = A.blocs.some((bl) => bl.members.includes(a) && bl.members.includes(b));
    const ra = A.a[a].reg, rb = A.a[b].reg, dem = ra === 'democracy' && rb === 'democracy', mixed = (ra === 'democracy') !== (rb === 'democracy');
    const atWar = A.wars.some((w) => (w.att.includes(a) && w.def.includes(b)) || (w.att.includes(b) && w.def.includes(a)));
    const tgt = atWar ? -85 : (same ? 42 : 0) + (adj[a]?.has(b) ? -14 - 12 * Math.max(A.a[a].aggr, A.a[b].aggr) : 0) + (dem ? 8 : 0) - (mixed ? 4 : 0);
    A.rel[k] = clamp((A.rel[k] ?? 0) + (tgt - (A.rel[k] ?? 0)) * 0.04 + gauss(rnd) * 1.4, -100, 100);
  }
  blocs(g, live, ctx);
  warStarts(g, live, adj, ctx);
  warTurns(g, ctx);
  collapses(g, live, ctx);
  aureliaEvents(g, live, ctx);
  // refugees and colonies
  if (A.colonies > 0) { /* income is read in compute() */ }
}

function blocs(g, live, ctx) {
  const A = g.atlas, { rnd } = ctx;
  for (const b of A.blocs) {
    b.members = b.members.filter((id) => A.a[id]?.alive);
    for (const id of b.members.slice()) {
      const avg = b.members.filter((x) => x !== id).reduce((s, x) => s + relOf(g, id, x), 0) / Math.max(1, b.members.length - 1);
      if (avg < -5 && rnd() < 0.05) { b.members = b.members.filter((x) => x !== id); news(g, `${aName(id)} walks out of the ${b.name}.`, 'warn', false, ctx); }
    }
    b.leader = b.members.slice().sort((x, y) => g.world.c[y].gdp - g.world.c[x].gdp)[0] || null;
  }
  // unaligned countries may join a bloc they like
  for (const id of live) {
    if (A.blocs.some((b) => b.members.includes(id)) || rnd() > 0.03) continue;
    let best = null, bv = 28;
    for (const b of A.blocs) { if (!b.members.length) continue; const v = b.members.reduce((s, x) => s + relOf(g, id, x), 0) / b.members.length; if (v > bv) { bv = v; best = b; } }
    if (best) { best.members.push(id); news(g, `${aName(id)} joins the ${best.name}.`, 'info', false, ctx); }
  }
  // a new bloc from two or more unaligned friends
  const free = live.filter((id) => !A.blocs.some((b) => b.members.includes(id)));
  if (free.length >= 2 && rnd() < 0.02) {
    const a = free[Math.floor(rnd() * free.length)], b = free.find((x) => x !== a && relOf(g, a, x) > 25);
    if (b) { const nb = { id: 'b' + Math.round(g.tick), name: `${aName(a)}–${aName(b)} Pact`, color: '#' + ((0x5a8fd0 + Math.floor(rnd() * 0x3000)) & 0xffffff).toString(16).padStart(6, '0'), members: [a, b] }; A.blocs.push(nb); news(g, `${aName(a)} and ${aName(b)} sign a defence pact.`, 'info', false, ctx); }
  }
  A.blocs = A.blocs.filter((b) => b.members.length >= 2 || b.id === A.mem);
  if (A.mem && !A.blocs.some((b) => b.id === A.mem)) A.mem = null;
}

function warStarts(g, live, adj, ctx) {
  const A = g.atlas, { rnd } = ctx;
  if (A.wars.length >= 3) return;
  for (const a of live) {
    if (FIXED.has(a)) continue;
    const S = A.a[a]; if (A.wars.some((w) => w.att.includes(a) || w.def.includes(a)) || rnd() > 0.011 * S.aggr * (g.tick > 24 ? 1 : 0.3)) continue;
    const targets = live.filter((b) => b !== a && !FIXED.has(b) && !A.wars.some((w) => w.att.includes(b) || w.def.includes(b)) && !(blocOf(g, a) && blocOf(g, a) === blocOf(g, b)) && (adj[a]?.has(b) || navalReach(g, a, b)));
    let pick = null, pv = 0; const pa = power(g, a);
    for (const b of targets) { const v = Math.max(0, 30 - relOf(g, a, b)) * clamp(pa / power(g, b) - 0.7, 0, 2.5) * (0.4 + rnd()); if (v > pv) { pv = v; pick = b; } }
    if (pick && pv > 14) { startAiWar(g, a, pick, ctx); break; }
  }
}
function navalReach(g, a, b) { return regionDist(g, a, b) < 7 && coastal(g, a); }
function startAiWar(g, a, d, ctx) {
  const A = g.atlas, { rnd } = ctx, W = { a, d, att: [a], def: [d], f: 0, months: 0, t: Math.round(g.tick) };
  for (const [side, main] of [[W.att, a], [W.def, d]]) {
    const b = blocOf(g, main); if (!b) continue;
    for (const m of b.members) if (m !== main && !FIXED.has(m) && !A.wars.some((w) => w.att.includes(m) || w.def.includes(m)) && !W.att.includes(m) && !W.def.includes(m) && rnd() < (side === W.def ? 0.65 : 0.4)) side.push(m);
  }
  A.wars.push(W);
  const extra = (W.att.length + W.def.length > 2);
  news(g, `⚔️ ${aName(a)} attacks ${aName(d)}${extra ? ` (${W.att.length > 1 ? W.att.slice(1).map(aName).join(', ') + ' join the attack; ' : ''}${W.def.length > 1 ? W.def.slice(1).map(aName).join(', ') + ' defend' : ''})` : ''}.`, 'bad', true, ctx);
  for (const id of [...W.att, ...W.def]) g.world.c[id].stab = Math.max(5, g.world.c[id].stab - 4);
  // oil and chip producers at war shake the markets
  const hit = [...W.att, ...W.def].map((id) => COUNTRIES[id].asset);
  if (hit.includes('oil')) g.trade.lp.oil = clamp(g.trade.lp.oil + 0.14, -0.6, 0.75);
  if (hit.includes('tech')) g.trade.lp.chips = clamp(g.trade.lp.chips + 0.18, -0.6, 0.75);
}
function sidePower(g, ids, first) { return ids.reduce((s, id, i) => s + power(g, id) * (i === 0 ? 1 : 0.6), 0) * (first ? 1 : 1.12); }
function warTurns(g, ctx) {
  const A = g.atlas, { rnd } = ctx;
  for (const w of A.wars.slice()) {
    w.att = w.att.filter((x) => A.a[x].alive); w.def = w.def.filter((x) => A.a[x].alive);
    if (!w.att.includes(w.a) || !w.def.includes(w.d)) { A.wars = A.wars.filter((x) => x !== w); continue; }
    w.months++;
    const Pa = sidePower(g, w.att, true), Pd = sidePower(g, w.def, false);
    w.f = clamp(w.f + 8 * Math.log(Pa / Pd) + 3.5 * gauss(rnd), -100, 100);
    for (const id of [...w.att, ...w.def]) { const c = g.world.c[id]; c.gdp *= 0.9965; c.stab = Math.max(3, c.stab - 0.35); }
    if (w.f >= 55) finishAiWar(g, w, true, ctx);
    else if (w.f <= -55) finishAiWar(g, w, false, ctx);
    else if (w.months >= 30) { news(g, `🕊️ ${aName(w.a)} and ${aName(w.d)} sign an armistice after ${w.months} months.`, 'info', true, ctx); A.wars = A.wars.filter((x) => x !== w); A.rel[relKey(w.a, w.d)] = -40; }
  }
}
function finishAiWar(g, w, attWon, ctx) {
  const A = g.atlas, win = attWon ? w.a : w.d, lose = attWon ? w.d : w.a, o = A.owner, ki = idxOf(win), kl = idxOf(lose);
  A.wars = A.wars.filter((x) => x !== w);
  A.rel[relKey(w.a, w.d)] = -60;
  const cl = regionsOf(g, lose), cw = regionsOf(g, win);
  const n = Math.round(clamp(3 + 0.2 * cl.length, 3, 16));
  const sorted = cl.map((i) => { const [x, y] = cellXY(i); let d = 1e9; for (const j of cw.length > 80 ? cw.filter((_, q) => q % 2 === 0) : cw) { const [u, v] = cellXY(j); d = Math.min(d, Math.hypot(x - u, y - v)); } return [i, d]; }).sort((p, q) => p[1] - q[1]);
  const take = attWon || rnd0(ctx) < 0.25 ? n : 0;
  let annexed = false;
  if (take >= cl.length - 2 && take > 0) { for (const [i] of sorted) o[i] = ki; A.a[lose].alive = false; annexed = true; }
  else for (let q = 0; q < take; q++) o[sorted[q][0]] = ki;
  if (annexed) {
    g.world.c[win].gdp += 0.35 * g.world.c[lose].gdp; g.world.c[lose].gdp *= 0.4; for (const b of A.blocs) b.members = b.members.filter((x) => x !== lose);
    for (const id of Object.keys(g.world.c)) if (id === lose) { const c = g.world.c[id]; if (c.stake > 0) { c.stake = 0; } }
    news(g, `💥 ${aName(win)} defeats ${aName(lose)} and annexes the whole country.`, 'bad', true, ctx);
    if (g.mil?.war?.enemies?.includes(lose)) g.mil.war.enemies = g.mil.war.enemies.filter((x) => x !== lose);
  } else {
    news(g, `${attWon ? '🏁' : '🛡️'} ${aName(win)} wins its war with ${aName(lose)}${take ? ` and takes ${take} border regions` : ''}.`, attWon ? 'bad' : 'info', true, ctx);
  }
  g.world.c[lose].stab = Math.max(4, g.world.c[lose].stab - 14); g.world.c[lose].gdp *= 0.93;
  g.world.c[win].stab = Math.min(95, g.world.c[win].stab + 4);
  if (attWon && A.a[win].reg === 'autocracy') A.a[win].aggr = Math.min(1, A.a[win].aggr + 0.1);
}
const rnd0 = (ctx) => ctx.rnd();

function collapses(g, live, ctx) {
  const A = g.atlas, { rnd } = ctx;
  for (const id of live) {
    const c = g.world.c[id];
    if (c.stab < 14 && rnd() < 0.1) {
      c.stab = 42; c.gdp *= 0.82; const S = A.a[id];
      const was = S.reg; S.reg = rnd() < 0.5 ? 'junta' : was === 'monarchy' ? 'democracy' : 'autocracy'; S.fail++;
      for (const b of A.blocs) b.members = b.members.filter((x) => x !== id);
      if (c.deal === 'ally') c.deal = 'fta';
      c.rel = clamp(c.rel + (rnd() < 0.5 ? -10 : 10), -100, 100);
      news(g, `🔥 Coup in ${aName(id)}: the ${REGIME_NAME[was].toLowerCase()} falls and a ${REGIME_NAME[S.reg].toLowerCase()} takes over.`, 'warn', true, ctx);
      const commod = { agri: 'food', oil: 'oil', minerals: 'minerals', tech: 'chips' }[COUNTRIES[id].asset];
      if (commod && COUNTRIES[id].gdp > 100) g.trade.lp[commod] = clamp(g.trade.lp[commod] + 0.18, -0.6, 0.75);
      if (FIXED.has(id)) refugees(g, id, ctx);
    }
  }
}
export function refugees(g, id, ctx) {
  const city = [...g.cities].sort((a, b) => (id === 'solmar' ? a.x - b.x : b.x - a.x))[0];
  const n = Math.round(4000 + ctx.rnd() * 9000);
  city.bands[1] += n * 0.6; city.bands[2] += n * 0.4;
  g.approval = clamp(g.approval - 2, 0, 100);
  g.effects.push({ id: 'refugees-' + Math.round(g.tick), label: `Refugees in ${city.name}`, months: 10, total: 10, cityId: city.id, mods: { outputMult: 0.99 }, add: { happy: -3 }, kind: 'bad' });
  news(g, `🧳 ${n.toLocaleString('en-US')} refugees from ${aName(id)} stream into ${city.name}.`, 'warn', true, ctx);
}

function aureliaEvents(g, live, ctx) {
  const A = g.atlas, { rnd } = ctx, W = g.world;
  // blocs invite us when relations are good
  if (!A.mem && !A.offer && rnd() < 0.015) {
    const b = A.blocs.filter((x) => x.members.length >= 3).map((x) => [x, x.members.reduce((s, m) => s + W.c[m].rel, 0) / x.members.length]).filter(([, v]) => v > 32).sort((p, q) => q[1] - p[1])[0];
    if (b) { A.offer = { bloc: b[0].id, months: 8 }; news(g, `The ${b[0].name} invites Aurelia to join. See the World map.`, 'good', true, ctx); }
  }
  if (A.offer) { A.offer.months--; if (A.offer.months <= 0) A.offer = null; }
  // a hostile bloc coordinates an embargo
  if (rnd() < 0.02) {
    const bad = A.blocs.filter((b) => b.id !== A.mem && b.members.length >= 2).map((b) => [b, b.members.reduce((s, m) => s + W.c[m].rel, 0) / b.members.length]).filter(([, v]) => v < -28).sort((p, q) => p[1] - q[1])[0];
    if (bad) {
      let n = 0; for (const m of bad[0].members) { const c = W.c[m]; if (c.deal !== 'embargo' && c.rel < -15) { c.deal = 'embargo'; c.eT = 10 + Math.round(rnd() * 8); n++; } }
      if (n) news(g, `The ${bad[0].name} imposes an embargo on Aurelia (${n} members). It lasts about a year.`, 'bad', true, ctx);
    }
  }
  // market shocks from the blocs
  if (rnd() < 0.012) {
    const gulf = A.blocs.find((b) => b.id === 'gulf');
    if (gulf && gulf.members.length >= 2) { g.trade.lp.oil = clamp(g.trade.lp.oil + 0.26, -0.6, 0.75); g.trade.lp.gas = clamp(g.trade.lp.gas + 0.18, -0.6, 0.75); news(g, `The ${gulf.name} cuts oil output. Oil and gas prices jump.`, 'bad', true, ctx); }
  }
  if (rnd() < 0.008 && A.a.taikoo.alive) { g.trade.lp.chips = clamp(g.trade.lp.chips + 0.3, -0.6, 0.75); news(g, 'A fab fire and export curbs in Taikoo cause a microchip shortage. Prices jump.', 'bad', true, ctx); }
  // two blocs at war: the world gets jumpy
  const blocWars = A.wars.filter((w) => w.att.length + w.def.length >= 4).length;
  if (blocWars) g.threat = Math.min(95, g.threat + 1.5 * blocWars);
  // trade booms with peaceful friends
  if (rnd() < 0.01) { const id = live.filter((x) => W.c[x].rel > 30 && W.c[x].deal !== 'embargo')[Math.floor(rnd() * 5)]; if (id) { W.c[id].vidx *= 1.12; news(g, `${aName(id)} signs big public-works contracts. Its markets rally.`, 'info', false, ctx); } }
  // neighbours in crisis send refugees
  for (const id of ['solmar', 'tessaly']) if (W.c[id].stab < 16 && rnd() < 0.07) refugees(g, id, ctx);
}

// ---- player actions
export function joinBloc(g, id, CL = 1) {
  const A = g.atlas, b = A.blocs.find((x) => x.id === id); if (!b) return 'No such bloc';
  if (A.mem) return 'Leave your current bloc first.';
  const avg = b.members.reduce((s, m) => s + g.world.c[m].rel, 0) / b.members.length;
  if (avg < 22 && A.offer?.bloc !== id) return `Relations with the ${b.name} average ${Math.round(avg)}. Need 22+ (or an invitation).`;
  if (b.members.some((m) => g.world.c[m].deal === 'embargo')) return 'A member has an embargo on us.';
  if (g.mil?.war && g.mil.war.enemies.some((e) => b.members.includes(e))) return 'You are at war with a member.';
  const cost = Math.round(180 * Math.max(0.85, CL)); if (g.treasury < cost) return `Needs $${cost}M`;
  g.treasury -= cost; A.mem = id; A.offer = null;
  for (const m of b.members) { const c = g.world.c[m]; c.rel = Math.min(100, c.rel + 8); if (c.deal === 'none') c.deal = 'fta'; c.tariff = 0; }
  return null;
}
export function leaveBloc(g) {
  const A = g.atlas, b = A.blocs.find((x) => x.id === A.mem); if (!b) return 'You are not in a bloc.';
  for (const m of b.members) { const c = g.world.c[m]; c.rel = Math.max(-100, c.rel - 10); if (c.deal === 'fta') c.deal = 'none'; }
  A.mem = null; return null;
}
// take border regions from a defeated foe (overseas conquest); returns how many
export function takeCells(g, foe, n) {
  const A = g.atlas, o = A.owner, mine = regionsOf(g, 'aurelia'), theirs = regionsOf(g, foe); if (!theirs.length) return 0;
  const sorted = theirs.map((i) => { const [x, y] = cellXY(i); let d = 1e9; for (const j of mine) { const [u, v] = cellXY(j); d = Math.min(d, Math.hypot(x - u, y - v)); } return [i, d]; }).sort((p, q) => p[1] - q[1]);
  const k = Math.min(n, Math.max(0, theirs.length - 1));
  for (let q = 0; q < k; q++) o[sorted[q][0]] = 0;
  A.colonies += k; return k;
}
const CAP_NAMES = {
  solmar: 'Solmar City', tessaly: 'Tessal', valtoria: 'Valtor', kharsan: 'Kharsan City', norvia: 'Norvik',
  brasilda: 'Brasilda', zhangor: 'Zhangjing', nambaru: 'Nambaru', kovra: 'Kovra', tisalo: 'Tisalo',
  nordhelm: 'Nordhelm', veldt: 'Veldtburg', aurum: 'Aurum', isar: 'Isar Port', varnak: 'Varnak',
  zamira: 'Zamira', ilvane: 'Ilvane', pelagos: 'Pelagos', hesperon: 'Hesperon', arkanth: 'Arkanth',
  qarun: 'Qarun', mirador: 'Mirador', taikoo: 'Taikoo', lorien: 'Lorien',
};
const EXTRA_TOWNS = {
  solmar: ['Marrow', 'Goldfield', 'Ashby', 'Weir'],
  tessaly: ['Eastern March', 'Ironfold', 'Vargrad', 'Hollin'],
  valtoria: ['Maris', 'Brineport', 'Oakhaven', 'Caelum'],
  zhangor: ['Haizhou', 'Fengshan', 'Longmen', 'Qian'],
  brasilda: ['Porto Verde', 'Solis', 'Alvorada'],
  varnak: ['Krasnograd', 'Zelen', 'Sever'],
};
// stable: based on the original map, so capturing a town never makes its name reappear elsewhere
const origCells = (id) => { const k = ATLAS_IDS.indexOf(id), o = geo().owner0, out = []; for (let i = 0; i < o.length; i++) if (o[i] === k) out.push(i); return out; };
export function enemyCityAt(g, cell) {
  const o = g?.atlas?.owner?.[cell];
  if (!(o > 0)) return null;
  const id = ATLAS_IDS[o], k = COUNTRIES[id];
  if (g.cities?.some((c) => c.cell === cell)) return null;
  const coastal = neighbours(cell).length < 6 || neighbours(cell).some((n) => g.atlas.owner[n] < 0);
  const archByAsset = { agri: 'agri', industry: 'industrial', tech: 'tech', finance: 'tech', oil: 'energy', minerals: 'energy', ports: 'port' };
  const arch = coastal && k.asset === 'ports' ? 'port' : archByAsset[k.asset] || 'industrial';
  if (cell === capitalCell(id)) {
    return { name: CAP_NAMES[id] || `${k.name} City`, arch, pop: Math.round(clamp(160000 + k.gdp * 700, 140000, 950000)), cap: true, coastal };
  }
  const list = origCells(id).filter((c) => c !== capitalCell(id));
  const idx = list.indexOf(cell);
  const extras = EXTRA_TOWNS[id];
  if (extras && idx >= 0 && idx < extras.length && (idx % 2 === 0 || list.length <= extras.length * 2)) {
    const ti = Math.floor(idx / (list.length <= extras.length * 2 ? 1 : 2));
    if (ti < extras.length) return { name: extras[ti], arch: coastal ? 'port' : arch, pop: Math.round(clamp(90000 + k.gdp * 260, 80000, 420000)), cap: false, coastal };
  } else if (!extras && list.length >= 6 && hash(cell, 99) < 0.14) {
    return { name: `${k.name} ${idx + 1}`, arch: coastal ? 'port' : arch, pop: Math.round(clamp(80000 + k.gdp * 220, 70000, 350000)), cap: false, coastal };
  }
  return null;
}
export function targetableCells(g, enemies) {
  const A = g.atlas, o = A.owner, mine = regionsOf(g, 'aurelia'), out = [];
  if (!enemies?.length) return out;
  const eSet = new Set(enemies);
  for (let i = 0; i < o.length; i++) {
    if (!(o[i] > 0)) continue;
    const id = ATLAS_IDS[o[i]];
    if (!eSet.has(id)) continue;
    const adjAurelia = neighbours(i).some((n) => o[n] === 0);
    const coastal = neighbours(i).length < 6 || neighbours(i).some((n) => o[n] < 0);
    if (!adjAurelia && !coastal) continue;
    const [x, y] = cellXY(i);
    let d = 1e9;
    for (const j of mine) { const [u, v] = cellXY(j); d = Math.min(d, Math.hypot(x - u, y - v)); }
    out.push({ cell: i, foe: id, adj: adjAurelia, coastal, d, city: enemyCityAt(g, i) });
  }
  return out.sort((a, b) => (b.adj - a.adj) || (a.d - b.d));
}
export const colonyIncome = (g) => (g.atlas ? Math.max(0, regionsOf(g, 'aurelia').length - (g.atlas.base.aurelia || 0)) * 5 : 0);
// when Aurelia fights someone, which countries line up on each side
export function coalitions(g, foe, byUs, rnd) {
  const A = g.atlas, W = g.world, enemies = [foe], allies = [];
  const fb = blocOf(g, foe);
  if (fb) for (const m of fb.members) if (m !== foe && A.a[m].alive && W.c[m].rel < 30 + (byUs ? 10 : -10) && rnd() < (byUs ? 0.55 : 0.35) && !enemies.includes(m)) enemies.push(m);
  for (const m of IDS) if (W.c[m].deal === 'ally' && m !== foe && rnd() < 0.85) allies.push(m);
  const mb = A.blocs.find((b) => b.id === A.mem);
  if (mb) for (const m of mb.members) if (m !== foe && !allies.includes(m) && !enemies.includes(m) && rnd() < (byUs ? 0.4 : 0.7)) allies.push(m);
  return { enemies: enemies.filter((x) => A.a[x].alive), allies };
}
