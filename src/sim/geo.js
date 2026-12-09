// Geography of Aurelia. The world is 1600 x 1040 drawing units; `unit` converts to the
// "map units" that costs and distances are balanced in. Pure data and geometry, no imports.

// x0 < 0: the map continues west, east and south of Aurelia, where the land neighbours lie
export const MAP = { x0: -350, w: 2350, h: 1380, unit: 2 };

export function mulberry(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- coastline: hand-placed points, then roughened by midpoint displacement
const BASE = [
  [230, 260], [330, 190], [470, 150], [600, 170], [700, 120], [840, 150], [960, 110], [1080, 130], [1200, 170],
  [1300, 150], [1400, 230], [1470, 330], [1500, 450], [1480, 560], [1420, 670], [1330, 760], [1240, 830],
  [1150, 900], [1060, 950], [1000, 975], [960, 940], [920, 960], [860, 990], [800, 960], [720, 985], [640, 950],
  [560, 970], [470, 940], [390, 900], [310, 840], [240, 760], [190, 680], [170, 580], [150, 480], [180, 390], [200, 320],
];
function refine(pts, rnd, amount, rounds) {
  let cur = pts;
  for (let r = 0; r < rounds; r++) {
    const out = [];
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i], b = cur[(i + 1) % cur.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
      const d = (rnd() - 0.5) * amount * len;
      out.push(a, [(a[0] + b[0]) / 2 - (dy / len) * d, (a[1] + b[1]) / 2 + (dx / len) * d]);
    }
    cur = out; amount *= 0.7;
  }
  return cur;
}
export const COUNTRY = refine(BASE, mulberry(11), 0.2, 2);

export const ISLANDS = [
  [[1490, 880], [1540, 865], [1575, 900], [1550, 935], [1500, 925]],
  [[30, 1155], [80, 1135], [125, 1165], [100, 1200], [50, 1195]],
  [[1540, 1040], [1580, 1030], [1605, 1055], [1570, 1075]],
  [[580, 26], [680, 14], [770, 32], [755, 68], [650, 74]],
  [[1020, 24], [1110, 12], [1190, 32], [1172, 66], [1070, 72]],
];
// lands across the water that can be won in a war
export const TERRITORIES = [
  { id: 0, name: 'Cormorant Isle', arch: 'resort', pop: 60000 }, { id: 1, name: 'Saltmarsh Cay', arch: 'resort', pop: 50000 }, { id: 2, name: 'Pearl Reef', arch: 'resort', pop: 40000 },
  { id: 3, name: 'The Northern Marches', arch: 'agri', pop: 180000 }, { id: 4, name: 'Highmoor Isle', arch: 'alpine', pop: 150000 },
].map((t) => ({ ...t, poly: ISLANDS[t.id], cx: ISLANDS[t.id].reduce((s, p) => s + p[0], 0) / ISLANDS[t.id].length, cy: ISLANDS[t.id].reduce((s, p) => s + p[1], 0) / ISLANDS[t.id].length }));
// ---- land neighbours: Solmar to the west, Tessaly to the east, Valtoria to the south.
// Outlines overlap the home coast; the renderer clips them to the outside of Aurelia, so the shared stretch becomes a land border.
export const NEIGHBOURS = {
  solmar: { name: 'Solmar', color: '#4d6b3a', border: '#c9d98a', capital: { name: 'Solmar City', x: -270, y: 540 }, labelPos: { x: -110, y: 260 },
    poly: [[-350, 60], [-120, 40], [60, 110], [170, 200], [260, 300], [300, 420], [290, 600], [270, 760], [160, 840], [110, 1020], [-100, 1060], [-350, 1020]] },
  tessaly: { name: 'Tessaly', color: '#5b5646', border: '#e0a27a', capital: { name: 'Tessal', x: 1870, y: 420 }, labelPos: { x: 1780, y: 260 },
    poly: [[1500, 120], [1380, 230], [1390, 400], [1380, 560], [1340, 700], [1380, 760], [1500, 750], [1700, 760], [1900, 740], [2000, 500], [1960, 200], [1800, 60], [1620, 60]] },
  valtoria: { name: 'Valtoria', color: '#4b5b63', border: '#9ec5e8', capital: { name: 'Valtor', x: 760, y: 1180 }, labelPos: { x: 760, y: 1055 },
    poly: [[160, 840], [260, 780], [420, 860], [640, 930], [840, 960], [900, 1025], [1080, 1050], [1260, 1010], [1420, 950], [1460, 1030], [1340, 1180], [1100, 1265], [760, 1285], [440, 1255], [200, 1170], [110, 1020]] },
};
// provinces are vertical strips of a neighbour, nearest the border first; the capital strip cannot be taken
export const PROVINCES = [
  { id: 5, nation: 'solmar', name: 'Marrow Vale', arch: 'agri', pop: 220000, strip: [-40, 400], cx: 60, cy: 560 },
  { id: 6, nation: 'solmar', name: 'Goldfield', arch: 'agri', pop: 260000, strip: [-220, -40], cx: -130, cy: 520 },
  { id: 7, nation: 'tessaly', name: 'Eastern March', arch: 'industrial', pop: 300000, strip: [1300, 1620], cx: 1570, cy: 450 },
  { id: 8, nation: 'tessaly', name: 'Ironfold', arch: 'industrial', pop: 340000, strip: [1620, 1800], cx: 1710, cy: 420 },
];
// towns, roads and terrain of the neighbours; a town of a province is hidden once we own the province
export const NB_TOWNS = {
  solmar: [
    { n: 'Marrow', x: 60, y: 560, p: 5 }, { n: 'Oldmill', x: 20, y: 420, p: 5 }, { n: 'Dunreach', x: 80, y: 700, p: 5 },
    { n: 'Goldfield', x: -130, y: 520, p: 6 }, { n: 'Sundry', x: -120, y: 340, p: 6 }, { n: 'Harrowgate', x: -150, y: 720, p: 6 },
    { n: 'Solmar City', x: -270, y: 540, cap: 1 }, { n: 'Ashby', x: -250, y: 370 }, { n: 'Weir', x: -240, y: 730 },
  ],
  tessaly: [
    { n: 'Eastern March', x: 1570, y: 450, p: 7 }, { n: 'Fort Veyn', x: 1540, y: 320, p: 7 }, { n: 'Kell', x: 1560, y: 620, p: 7 },
    { n: 'Ironfold', x: 1710, y: 420, p: 8 }, { n: 'Mill Crag', x: 1680, y: 280, p: 8 }, { n: 'Slagport', x: 1740, y: 590, p: 8 },
    { n: 'Tessal', x: 1870, y: 420, cap: 1 }, { n: 'Vargrad', x: 1900, y: 250 }, { n: 'Hollin', x: 1860, y: 610 },
  ],
  valtoria: [
    { n: 'Valtor', x: 760, y: 1180, cap: 1 }, { n: 'Maris', x: 420, y: 1100 }, { n: 'Oakhaven', x: 560, y: 1030 },
    { n: 'Brineport', x: 1160, y: 1120 }, { n: 'Caelum', x: 980, y: 1190 }, { n: 'Westgate', x: 240, y: 1030 },
  ],
};
export const NB_ROADS = {
  solmar: [[0, 1], [0, 2], [0, 3], [3, 4], [3, 5], [3, 6], [6, 7], [6, 8], [4, 7], [5, 8]],
  tessaly: [[0, 1], [0, 2], [0, 3], [3, 4], [3, 5], [3, 6], [6, 7], [6, 8], [4, 7], [5, 8]],
  valtoria: [[0, 2], [0, 4], [0, 1], [1, 5], [1, 2], [4, 3], [2, 4]],
};
export const NB_FEATURES = {
  solmar: { fields: [{ cx: -40, cy: 360, rx: 110, ry: 60 }, { cx: -20, cy: 700, rx: 120, ry: 55 }, { cx: -250, cy: 560, rx: 70, ry: 90 }], forests: [{ cx: -170, cy: 150, rx: 120, ry: 60 }, { cx: -200, cy: 900, rx: 130, ry: 60 }] },
  tessaly: { mountains: [{ cx: 1700, cy: 330, rx: 90, ry: 50 }, { cx: 1800, cy: 640, rx: 110, ry: 55 }, { cx: 1900, cy: 330, rx: 60, ry: 60 }], forests: [{ cx: 1620, cy: 700, rx: 90, ry: 50 }] },
  valtoria: { fields: [{ cx: 480, cy: 1140, rx: 140, ry: 65 }, { cx: 980, cy: 1140, rx: 130, ry: 60 }, { cx: 740, cy: 1030, rx: 100, ry: 45 }], forests: [{ cx: 290, cy: 1110, rx: 90, ry: 55 }, { cx: 1260, cy: 1090, rx: 95, ry: 50 }] },
};
TERRITORIES.push(...PROVINCES.map((p) => ({ ...p, land: true, poly: NEIGHBOURS[p.nation].poly })));
export const ANNEXED = new Set();

// ---- features (ellipses are {cx, cy, rx, ry, rot degrees})
export const MOUNTAINS = [
  { id: 'aurel', name: 'Aurel Highlands', cx: 1180, cy: 250, rx: 170, ry: 70, rot: -20, peaks: 40 },
  { id: 'spine', name: 'Spine Range', cx: 620, cy: 330, rx: 150, ry: 55, rot: 15, peaks: 30 },
  { id: 'cinder', name: 'Cinder Hills', cx: 1350, cy: 560, rx: 80, ry: 60, rot: 0, peaks: 14, volcanic: true },
];
export const LAKES = [
  { name: 'Lake Serene', cx: 300, cy: 400, rx: 55, ry: 32, rot: -10 },
  { name: 'Mirror Lake', cx: 920, cy: 360, rx: 70, ry: 38, rot: 8 },
  { name: 'Kaldera Lake', cx: 1010, cy: 250, rx: 45, ry: 28, rot: 0 },
  { name: 'Ironwater', cx: 470, cy: 780, rx: 42, ry: 26, rot: 20 },
];
export const RIVERS = [
  { name: 'Aurel River', pts: [[1200, 250], [1150, 300], [1110, 345], [1050, 400], [980, 430], [900, 470], [830, 500], [790, 540], [740, 600], [690, 680], [670, 760], [740, 840], [840, 900], [935, 955]] },
  { name: 'Verdan River', pts: [[620, 340], [560, 380], [480, 420], [400, 455], [340, 500], [260, 560], [200, 620], [170, 650]] },
  { name: 'Silver Run', pts: [[1250, 230], [1320, 260], [1400, 300], [1460, 330], [1510, 360]] },
];
export const FORESTS = [
  { name: 'North Woods', cx: 760, cy: 250, rx: 110, ry: 60 },
  { name: 'Greenwood', cx: 260, cy: 640, rx: 110, ry: 90 },
  { name: 'Southern Pines', cx: 900, cy: 720, rx: 120, ry: 80 },
  { name: 'East Forest', cx: 1380, cy: 430, rx: 90, ry: 60 },
  { cx: 520, cy: 540, rx: 70, ry: 45 },
];
export const DESERT = [{ name: 'The Ashlands', cx: 1300, cy: 710, rx: 130, ry: 80 }];
export const FARMS = [{ cx: 380, cy: 530, rx: 130, ry: 60 }];
export const LABELS = [
  { t: 'AUREL HIGHLANDS', x: 1180, y: 150, rot: -14, k: 'range' }, { t: 'SPINE RANGE', x: 620, y: 245, rot: 10, k: 'range' },
  { t: 'CINDER HILLS', x: 1350, y: 505, rot: 0, k: 'range' }, { t: 'Aurel River', x: 905, y: 502, rot: -20, k: 'water' },
  { t: 'Verdan River', x: 470, y: 450, rot: -22, k: 'water' }, { t: 'Lake Serene', x: 300, y: 368, rot: 0, k: 'water' },
  { t: 'Mirror Lake', x: 920, y: 322, rot: 0, k: 'water' }, { t: 'North Woods', x: 760, y: 205, rot: 0, k: 'wood' },
  { t: 'Greenwood', x: 255, y: 560, rot: 0, k: 'wood' }, { t: 'Southern Pines', x: 900, y: 650, rot: 0, k: 'wood' },
  { t: 'THE ASHLANDS', x: 1300, y: 780, rot: 0, k: 'land' }, { t: 'MERIDIAN SEA', x: 900, y: 1345, rot: 0, k: 'sea' },
  { t: 'NORTHERN OCEAN', x: 800, y: 70, rot: 0, k: 'sea' },
];

// ---- geometry
function inPoly(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export const inProvince = (t, x, y) => inPoly(t.poly, x, y) && (!t.strip || (x >= t.strip[0] && x < t.strip[1]));
export const insideCountry = (x, y) => inPoly(COUNTRY, x, y) || TERRITORIES.some((t) => ANNEXED.has(t.id) && inProvince(t, x, y));
// ---- the hex lattice: cities live on hexes, so land is a limited, countable resource
export const HEX = { s: 110, ox: 40, oy: 36 };
export const hexCenter = (c, r) => ({ x: HEX.ox + c * HEX.s + (r & 1) * HEX.s / 2, y: HEX.oy + r * HEX.s * 0.866 });
export function hexAt(x, y) {
  const r0 = Math.round((y - HEX.oy) / (HEX.s * 0.866)); let best = null;
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    const c0 = Math.round((x - HEX.ox - (r & 1) * HEX.s / 2) / HEX.s);
    for (let c = c0 - 1; c <= c0 + 1; c++) { const p = hexCenter(c, r), d = (p.x - x) ** 2 + (p.y - y) ** 2; if (!best || d < best.d) best = { c, r, x: p.x, y: p.y, d, id: c + ',' + r }; }
  }
  return best;
}
let HEXES = null;
export function allHexes() {
  if (HEXES) return HEXES;
  HEXES = [];
  const r1 = Math.ceil((MAP.h - HEX.oy) / (HEX.s * 0.866)), c0 = Math.floor((MAP.x0 - HEX.ox) / HEX.s), c1 = Math.ceil((MAP.x0 + MAP.w - HEX.ox) / HEX.s);
  for (let r = 0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const p = hexCenter(c, r); if (p.y < MAP.h && p.x > MAP.x0 && p.x < MAP.x0 + MAP.w) HEXES.push({ c, r, id: c + ',' + r, x: p.x, y: p.y }); }
  return HEXES;
}
export const hexCorners = (h) => Array.from({ length: 6 }, (_, k) => { const a = (Math.PI / 180) * (60 * k - 30), R = HEX.s / Math.sqrt(3); return [h.x + R * Math.cos(a), h.y + R * Math.sin(a)]; });
export const inNeighbour = (x, y) => Object.keys(NEIGHBOURS).find((k) => inPoly(NEIGHBOURS[k].poly, x, y) && !inPoly(COUNTRY, x, y)) || null;
export function isCoastal(x, y) {
  const r = 45 * MAP.unit;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    if (!insideCountry(x + Math.cos(ang) * r, y + Math.sin(ang) * r)) return true;
  }
  return false;
}
export function inEllipse(e, x, y, scale = 1) {
  const a = ((e.rot || 0) * Math.PI) / 180, dx = x - e.cx, dy = y - e.cy;
  const u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
  return (u * u) / (e.rx * scale * e.rx * scale) + (v * v) / (e.ry * scale * e.ry * scale) <= 1;
}
export const inLake = (x, y) => LAKES.some((l) => inEllipse(l, x, y));
export function distToRiver(x, y) {
  let best = Infinity;
  for (const r of RIVERS) for (let i = 0; i < r.pts.length - 1; i++) {
    const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1];
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - (ax + t * dx), y - (ay + t * dy)));
  }
  return best;
}
export function forestDensity(x, y, r = 70) {
  let hit = 0, n = 0;
  for (const rad of [0, r * 0.5, r]) for (let k = 0; k < (rad ? 8 : 1); k++) {
    const ang = (k / 8) * Math.PI * 2;
    n++; if (FORESTS.some((f) => inEllipse(f, x + Math.cos(ang) * rad, y + Math.sin(ang) * rad))) hit++;
  }
  return hit / n;
}
export function terrainAt(x, y) {
  const river = distToRiver(x, y);
  return {
    lake: inLake(x, y),
    mountain: MOUNTAINS.some((m) => inEllipse(m, x, y, 1.1)),
    volcanic: MOUNTAINS.some((m) => m.volcanic && inEllipse(m, x, y, 1.5)),
    forest: forestDensity(x, y),
    river,
    nearRiver: river <= 70,
    nearMountain: MOUNTAINS.some((m) => inEllipse(m, x, y, 1.8)),
    nearLake: LAKES.some((l) => inEllipse(l, x, y, 2.4)),
    desert: DESERT.some((d) => inEllipse(d, x, y, 1.1)),
  };
}
const ccw = (a, b, c) => (c[1] - a[1]) * (b[0] - a[0]) > (b[1] - a[1]) * (c[0] - a[0]);
const segHit = (a, b, c, d) => ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
// how much harder is it to build a road or rail between two points?
export function routeTerrain(ax, ay, bx, by) {
  const N = 28;
  let mt = 0, lk = 0;
  for (let i = 0; i <= N; i++) {
    const x = ax + ((bx - ax) * i) / N, y = ay + ((by - ay) * i) / N;
    if (MOUNTAINS.some((m) => inEllipse(m, x, y))) mt++;
    if (inLake(x, y)) lk++;
  }
  let cross = 0;
  for (const r of RIVERS) for (let i = 0; i < r.pts.length - 1; i++) if (segHit([ax, ay], [bx, by], r.pts[i], r.pts[i + 1])) cross++;
  const ms = mt / (N + 1), ls = lk / (N + 1);
  const mult = 1 + 0.9 * ms + 1.2 * ls + 0.07 * cross;
  const notes = [];
  if (ms > 0.05) notes.push(`mountains +${Math.round(0.9 * ms * 100)}%`);
  if (ls > 0) notes.push(`lake +${Math.round(1.2 * ls * 100)}%`);
  if (cross) notes.push(`${cross} river crossing${cross > 1 ? 's' : ''} +${Math.round(0.07 * cross * 100)}%`);
  return { mult, notes };
}
