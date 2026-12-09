import React, { useMemo, useRef, useState } from 'react';
import * as E from '../sim/engine.js';
import { ARCH } from '../sim/data.js';
import { MOUNTAINS, LAKES, RIVERS, FORESTS, DESERT, mulberry, inEllipse, terrainAt } from '../sim/geo.js';
import Glyph, { GLYPH_ORDER } from './Glyphs.jsx';
import { fmtN } from './util.js';

export const R = 1.02, W0 = E.COLS * 1.732 + 1, H0 = E.ROWS * 1.5 + 1;
export const hexCenter = (i) => {
  const [x, y] = E.cellXY(i);
  return [x + 0.9, y + 1];
};
export const hexD = (i) => {
  const [cx, cy] = hexCenter(i);
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 180) * (60 * k - 30);
    d += (k ? 'L' : 'M') + (cx + R * Math.cos(a)).toFixed(2) + ' ' + (cy + R * Math.sin(a)).toFixed(2);
  }
  return d + 'Z';
};
export const hue = (i) => `hsl(${(i * 47) % 360} 42% 46%)`;
export const relCol = (r) => (r > 40 ? '#5cc8a1' : r > 5 ? '#9ccf7a' : r > -20 ? '#e8c15a' : r > -50 ? '#e8975a' : '#e46b6b');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
function heat(t) {
  const u = clamp01(t);
  const a = u < 0.5 ? [228, 107, 107] : [232, 180, 90], b = u < 0.5 ? [232, 180, 90] : [79, 169, 122], k = u < 0.5 ? u * 2 : (u - 0.5) * 2;
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
}
const utilColor = (u) => (u < 0.6 ? '#4fa97a' : u < 0.9 ? '#e8b45a' : '#e46b6b');

function metric(layer, c) {
  const d = c.d;
  if (layer === 'power') return { t: d.energyFactor, text: `${Math.round(d.energyFactor * 100)}% pwr` };
  if (layer === 'food') return { t: d.fed, text: `${Math.round(d.fed * 100)}% food` };
  if (layer === 'happy') return { t: c.happiness / 100, text: `${Math.round(c.happiness)} hap` };
  if (layer === 'jobs') return { t: 1 - d.unemp / 0.3, text: `${(d.unemp * 100).toFixed(0)}% unemp` };
  if (layer === 'poll') return { t: 1 - d.pollution / 25, text: `poll ${d.pollution.toFixed(0)}` };
  if (layer === 'house') { const r = d.pop ? d.homeless / d.pop : 0; return { t: 1 - r * 20, text: `${fmtN(d.homeless)} homel.` }; }
  return null;
}

const WORLD_MODES = [['political', 'Countries'], ['blocs', 'Blocs'], ['relations', 'Relations']];
const CITY_LAYERS = [['overview', 'Cities'], ['power', 'Power'], ['food', 'Food'], ['happy', 'Happy'], ['jobs', 'Jobs'], ['poll', 'Air'], ['house', 'Housing']];
const TOGGLES = [
  ['terrain', '⛰️ Terrain'],
  ['routes', '🛣 Routes'],
  ['badges', '🏷 Highway names'],
  ['cities', '🏙 Cities'],
  ['buildings', '🏭 Buildings & ships'],
  ['hexes', '⬡ Hex grid'],
  ['countries', '🌐 Country names'],
];
const DEFAULT_VIS = { terrain: true, routes: true, badges: true, cities: true, buildings: true, hexes: true, countries: true };
const EVENT_ICON = { quake: '🫨', flood: '🌊', hurricane: '🌀', drought: '☀️', wildfire: '🔥', heatwave: '🌡️', riot: '✊', boom: '📈', shortage: '⚠️', disease: '🩺', strike: '✊', fire: '🔥', minecollapse: '⛏️', dryspell: '💧', pandemic: '🦠', heat: '🌡️', recession: '📉', fuel: '⛽' };

// Map Aurelia's local geo coordinates (x: 200..1460, y: 150..950) onto Aurelia's world-map hexes
const GX0 = 200, GW = 1260, GY0 = 150, GH = 800;
const WX0 = 51.6, WW = 12.8, WY0 = 11.7, WH = 8.1;
const toWorldXY = (gx, gy) => [WX0 + ((gx - GX0) / GW) * WW, WY0 + ((gy - GY0) / GH) * WH];
const toGeoXY = (wx, wy) => ({ x: GX0 + ((wx - WX0) / WW) * GW, y: GY0 + ((wy - WY0) / WH) * GH });

const AURELIA_VIEW = { x: 40, y: 4, w: 38, h: 38 * (H0 / W0) };
const FULL_VIEW = { x: 0, y: 0, w: W0, h: H0 };

// Precompute hex geometry for fast lookup
const HEX_PATH = Array.from({ length: E.COLS * E.ROWS }, (_, i) => hexD(i));
const HEX_CENTERS = Array.from({ length: E.COLS * E.ROWS }, (_, i) => hexCenter(i));

// Precompute geographical features (Aurelia's rivers, lakes, mountains, forests, desert + world terrain)
const WORLD_TERRAIN = (() => {
  const rnd = mulberry(2024);
  const rxS = WW / GW, ryS = WH / GH;
  const o0 = E.initialOwner();
  const landClip = [];
  for (let i = 0; i < o0.length; i++) if (o0[i] >= 0) landClip.push(HEX_PATH[i]);

  const isLandAt = (wx, wy) => {
    const c = nearestHexAt(wx, wy);
    return c >= 0 && o0[c] >= 0;
  };
  const isAureliaLandAt = (wx, wy) => {
    const c = nearestHexAt(wx, wy);
    if (c < 0 || o0[c] !== 0) return false;
    const cL = nearestHexAt(wx - 0.28, wy), cR = nearestHexAt(wx + 0.28, wy), cT = nearestHexAt(wx, wy - 0.28);
    return cL >= 0 && o0[cL] === 0 && cR >= 0 && o0[cR] === 0 && cT >= 0 && o0[cT] === 0;
  };
  const isForeignLandAt = (wx, wy) => {
    const c = nearestHexAt(wx, wy);
    return c >= 0 && o0[c] > 0;
  };

  // Build natural rivers that flow from inland source points to the nearest sea hex
  const riverToSea = (startWx, startWy) => {
    const start = nearestHexAt(startWx, startWy);
    if (start < 0 || o0[start] < 0) return null;
    const prev = new Int16Array(o0.length).fill(-1);
    const seen = new Uint8Array(o0.length);
    const q = [start];
    seen[start] = 1;
    let seaCell = -1;
    for (let qi = 0; qi < q.length; qi++) {
      const u = q[qi];
      for (const v of E.neighbours(u)) {
        if (seen[v]) continue;
        seen[v] = 1;
        prev[v] = u;
        if (o0[v] < 0) { seaCell = v; break; }
        q.push(v);
      }
      if (seaCell >= 0) break;
    }
    if (seaCell < 0) return null;
    const path = [];
    for (let cur = seaCell; cur >= 0; cur = prev[cur]) path.push(cur);
    path.reverse();
    if (path.length < 3) return null;
    const pts = path.map((c, idx) => {
      const [cx, cy] = HEX_CENTERS[c];
      if (idx === 0 || idx === path.length - 1) return [cx, cy];
      return [cx + (rnd() - 0.5) * 0.45, cy + (rnd() - 0.5) * 0.45];
    });
    return pts.map(([wx, wy], idx) => `${idx === 0 ? 'M' : 'L'}${wx.toFixed(2)},${wy.toFixed(2)}`).join('');
  };

  const deserts = DESERT.map((d) => {
    const [cx, cy] = toWorldXY(d.cx, d.cy);
    return { cx, cy, rx: d.rx * rxS * 1.2, ry: d.ry * ryS * 1.2 };
  });
  const lakes = LAKES.map((l) => {
    const [cx, cy] = toWorldXY(l.cx, l.cy);
    return { cx, cy, rx: l.rx * rxS, ry: l.ry * ryS, rot: l.rot || 0 };
  });
  const rivers = [];
  const riverSources = [
    [59.5, 16.5], // Aurel River -> north coast
    [54.5, 16.0], // Verdan River -> north coast
    [22.0, 11.2], // Norvia / Nordhelm
    [25.5, 15.0], // Hesperon
    [47.5, 22.5], // Solmar
    [70.5, 19.5], // Tessaly
    [56.5, 25.5], // Valtoria
    [91.5, 13.2], // Veldt / Varnak
    [96.5, 18.0], // Zhangor
    [13.0, 35.0], // Mirador / Brasilda
    [22.5, 39.0], // Brasilda
    [70.5, 34.5], // Kovra / Ilvane
  ];
  for (const [sx, sy] of riverSources) {
    const d = riverToSea(sx, sy);
    if (d) rivers.push(d);
  }

  const pineA = [], pineB = [];
  const pine = (x, y, s) => `M${x.toFixed(2)},${(y - s * 1.3).toFixed(2)}l${(s * 0.7).toFixed(2)},${(s * 1.75).toFixed(2)}h${(-s * 1.4).toFixed(2)}z`;
  for (const f of FORESTS) {
    const n = Math.round(f.rx * f.ry * 0.0045);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r2 = Math.sqrt(rnd());
      const gx = f.cx + Math.cos(a) * r2 * f.rx, gy = f.cy + Math.sin(a) * r2 * f.ry;
      if (LAKES.some((l) => inEllipse(l, gx, gy, 1.1))) continue;
      const [wx, wy] = toWorldXY(gx, gy);
      if (!isAureliaLandAt(wx, wy)) continue;
      (rnd() < 0.5 ? pineA : pineB).push(pine(wx, wy, 0.11 + rnd() * 0.08));
    }
  }
  const peaks = [];
  for (const m of MOUNTAINS) {
    const n = Math.max(6, Math.round(m.peaks * 0.45));
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r2 = Math.sqrt(rnd()), rot = ((m.rot || 0) * Math.PI) / 180;
      const u = Math.cos(a) * r2 * m.rx, v = Math.sin(a) * r2 * m.ry;
      const gx = m.cx + u * Math.cos(rot) - v * Math.sin(rot), gy = m.cy + u * Math.sin(rot) + v * Math.cos(rot);
      const [wx, wy] = toWorldXY(gx, gy);
      if (!isAureliaLandAt(wx, wy)) continue;
      peaks.push({ x: wx, y: wy, h: 0.34 + rnd() * 0.26, volcanic: m.volcanic });
    }
  }

  // Foreign continents: deserts, lakes, rivers, forest clusters, mountain ranges
  const foreignDeserts = [
    { cx: 62, cy: 30.5, rx: 3.4, ry: 2.0 }, // Kharsan
    { cx: 84.5, cy: 43, rx: 3.5, ry: 2.0 }, // Aurum
    { cx: 77.5, cy: 39.5, rx: 3.0, ry: 1.8 }, // Qarun
    { cx: 65, cy: 42, rx: 2.8, ry: 1.7 }, // Zamira
  ];
  for (const d of foreignDeserts) deserts.push(d);

  const foreignLakes = [
    { cx: 28.5, cy: 8.5, rx: 0.9, ry: 0.55, rot: 12 },   // Nordhelm
    { cx: 22.0, cy: 16.5, rx: 0.75, ry: 0.45, rot: -8 }, // Hesperon
    { cx: 46.5, cy: 21.5, rx: 0.8, ry: 0.45, rot: 15 },  // Solmar
    { cx: 56.5, cy: 26.0, rx: 0.85, ry: 0.5, rot: -5 },  // Valtoria
    { cx: 94.5, cy: 19.0, rx: 1.0, ry: 0.6, rot: 10 },   // Zhangor
    { cx: 92.0, cy: 9.0, rx: 0.8, ry: 0.45, rot: -12 },  // Varnak
    { cx: 21.5, cy: 38.5, rx: 1.05, ry: 0.6, rot: 6 },   // Brasilda
    { cx: 64.5, cy: 41.2, rx: 0.75, ry: 0.42, rot: 0 },  // Zamira
  ];
  for (const l of foreignLakes) lakes.push(l);

  const foreignRivers = [];
  for (const pts of foreignRivers) {
    rivers.push(pts.map(([wx, wy], idx) => `${idx === 0 ? 'M' : 'L'}${wx.toFixed(2)},${wy.toFixed(2)}`).join(''));
  }

  const foreignForests = [
    { cx: 14.5, cy: 7.5, rx: 3.2, ry: 2.0 },  // Norvia
    { cx: 31.0, cy: 9.5, rx: 3.0, ry: 1.9 },  // Nordhelm
    { cx: 9.8, cy: 14.2, rx: 2.4, ry: 1.6 },  // Lorien
    { cx: 24.0, cy: 18.0, rx: 2.8, ry: 1.7 }, // Hesperon
    { cx: 45.5, cy: 23.2, rx: 2.6, ry: 1.8 }, // Solmar
    { cx: 68.5, cy: 23.2, rx: 2.3, ry: 1.5 }, // Tessaly
    { cx: 54.0, cy: 25.0, rx: 2.5, ry: 1.5 }, // Valtoria
    { cx: 95.0, cy: 8.5, rx: 3.4, ry: 2.0 },  // Varnak
    { cx: 82.5, cy: 13.5, rx: 2.5, ry: 1.6 }, // Veldt
    { cx: 93.5, cy: 22.0, rx: 3.6, ry: 2.1 }, // Zhangor
    { cx: 22.5, cy: 39.8, rx: 4.5, ry: 2.4 }, // Brasilda jungle
    { cx: 31.5, cy: 34.8, rx: 2.2, ry: 1.5 }, // Nambaru
    { cx: 102.2, cy: 42.2, rx: 1.6, ry: 1.1 },// Pelagos
  ];
  for (const f of foreignForests) {
    const n = Math.round(f.rx * f.ry * 2.4);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r2 = Math.sqrt(rnd());
      const wx = f.cx + Math.cos(a) * r2 * f.rx, wy = f.cy + Math.sin(a) * r2 * f.ry;
      if (!isForeignLandAt(wx, wy)) continue;
      (rnd() < 0.5 ? pineA : pineB).push(pine(wx, wy, 0.11 + rnd() * 0.08));
    }
  }

  const foreignMtns = [
    { cx: 22.0, cy: 11.2, rx: 3.0, ry: 1.5, peaks: 12 }, // NW range
    { cx: 11.2, cy: 35.0, rx: 2.6, ry: 1.5, peaks: 10 }, // Mirador range
    { cx: 70.5, cy: 19.5, rx: 2.8, ry: 1.6, peaks: 11 }, // Tessaly highlands
    { cx: 91.5, cy: 13.2, rx: 3.2, ry: 1.8, peaks: 14 }, // Varnak/Zhangor range
    { cx: 97.5, cy: 17.5, rx: 2.5, ry: 1.5, peaks: 10 }, // Zhangor east
    { cx: 70.2, cy: 34.0, rx: 2.2, ry: 1.3, peaks: 9 },  // Kovra mountains
    { cx: 47.0, cy: 4.5, rx: 1.5, ry: 0.9, peaks: 5 },   // Isar peak
  ];
  for (const m of foreignMtns) {
    for (let i = 0; i < m.peaks; i++) {
      const a = rnd() * Math.PI * 2, r2 = Math.sqrt(rnd());
      const wx = m.cx + Math.cos(a) * r2 * m.rx, wy = m.cy + Math.sin(a) * r2 * m.ry;
      if (!isLandAt(wx, wy)) continue;
      peaks.push({ x: wx, y: wy, h: 0.32 + rnd() * 0.24, volcanic: false });
    }
  }
  peaks.sort((a, b) => a.y - b.y);
  const body = [], shade = [], snow = [], lava = [];
  for (const p of peaks) {
    const w = p.h * 0.95;
    body.push(`M${(p.x - w).toFixed(2)},${p.y.toFixed(2)}L${p.x.toFixed(2)},${(p.y - p.h).toFixed(2)}L${(p.x + w).toFixed(2)},${p.y.toFixed(2)}Z`);
    shade.push(`M${p.x.toFixed(2)},${(p.y - p.h).toFixed(2)}L${(p.x + w).toFixed(2)},${p.y.toFixed(2)}L${(p.x + w * 0.1).toFixed(2)},${p.y.toFixed(2)}Z`);
    if (!p.volcanic) snow.push(`M${p.x.toFixed(2)},${(p.y - p.h).toFixed(2)}L${(p.x + w * 0.3).toFixed(2)},${(p.y - p.h * 0.62).toFixed(2)}L${(p.x - w * 0.3).toFixed(2)},${(p.y - p.h * 0.62).toFixed(2)}Z`);
    else lava.push([p.x, p.y - p.h + 0.05]);
  }
  return { landClip: landClip.join(''), deserts, lakes, rivers, pineA: pineA.join(''), pineB: pineB.join(''), body: body.join(''), shade: shade.join(''), snow: snow.join(''), lava };
})();

function nearestHexAt(wx, wy) {
  let best = -1, bd = 1e9;
  for (let i = 0; i < HEX_CENTERS.length; i++) {
    const [cx, cy] = HEX_CENTERS[i];
    const d = (cx - wx) ** 2 + (cy - wy) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return bd <= R * R * 1.1 ? best : -1;
}

const Boat = ({ x, y, bx, by, delay, sc }) => (
  <g transform={`translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${(sc * 0.045).toFixed(4)})`} style={{ pointerEvents: 'none' }}>
    <g className="boat" style={{ '--bx': `${bx}px`, '--by': `${by}px`, animationDelay: `${delay}s` }}>
      <path d="M-9,2H9L6,7H-6Z" fill="#e8eef5" /><path d="M0,-9V1L7,1Z" fill="#e8b45a" /><path d="M-1,-9V1L-7,1Z" fill="#c9553d" />
    </g>
  </g>
);

export function WorldMap({ g, sel, onSel, selCity, selLink, onCity, onLink, placing, onPlace, pickingTarget, preTarget, onPickTarget, onBackground }) {
  const A = g.atlas;
  const [mode, setMode] = useState('political');
  const [cityLayer, setCityLayer] = useState('overview');
  const [vis, setVis] = useState(() => {
    try { return { ...DEFAULT_VIS, ...JSON.parse(localStorage.getItem('idle-nation-map-vis') || '{}') }; }
    catch { return DEFAULT_VIS; }
  });
  const toggleVis = (k) => setVis((v) => {
    const next = { ...v, [k]: !v[k] };
    try { localStorage.setItem('idle-nation-map-vis', JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });
  const [vb, setVb] = useState(AURELIA_VIEW);
  const [hover, setHover] = useState(null);
  const [hoverHex, setHoverHex] = useState(-1);
  const drag = useRef(null), svg = useRef(null), wrap = useRef(null), moved = useRef(false);

  const key = A.owner.join('');
  const { byCountry, aureliaCells } = useMemo(() => {
    const out = {}, au = [];
    A.owner.forEach((o, i) => {
      if (o === 0) au.push(i);
      if (o >= 0) {
        (out[o] ||= { d: '', n: 0, sx: 0, sy: 0 });
        out[o].d += HEX_PATH[i];
        out[o].n++;
        const [x, y] = E.cellXY(i);
        out[o].sx += x;
        out[o].sy += y;
      }
    });
    return { byCountry: out, aureliaCells: au };
  }, [key]);

  // Assign every city and founding project a unique Aurelia hex (one city per hexagon)
  const { cityCell, projCell, usedCells } = useMemo(() => {
    const used = new Map();
    const cc = {}, pc = {};
    const auSet = new Set(aureliaCells);
    const isCoastalHex = (i) => E.neighbours(i).length < 6 || E.neighbours(i).some((n) => A.owner[n] < 0);

    const claim = (preferred, wx, wy, tag, needCoast = false) => {
      if (preferred != null && auSet.has(preferred) && !used.has(preferred) && (!needCoast || isCoastalHex(preferred))) {
        used.set(preferred, tag);
        return preferred;
      }
      let best = -1, bd = 1e9;
      for (const i of aureliaCells) {
        if (used.has(i) || (needCoast && !isCoastalHex(i))) continue;
        const [cx, cy] = HEX_CENTERS[i];
        const d = (cx - wx) ** 2 + (cy - wy) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0 && needCoast) return claim(preferred, wx, wy, tag, false);
      if (best >= 0) used.set(best, tag);
      return best;
    };

    for (const c of g.cities) {
      const [wx, wy] = toWorldXY(c.x, c.y);
      const needCoast = c.arch === 'port' || c.arch === 'resort' || (c.buildings?.port || 0) > 0;
      cc[c.id] = claim(c.cell, wx, wy, c.id, needCoast);
    }
    for (const p of g.projects) {
      if (p.kind !== 'city') continue;
      const [wx, wy] = toWorldXY(p.site.x, p.site.y);
      const needCoast = p.site.arch === 'port' || p.site.arch === 'resort';
      pc[p.id] = claim(p.site.cell, wx, wy, 'proj:' + p.id, needCoast);
    }
    return { cityCell: cc, projCell: pc, usedCells: used };
  }, [g.cities, g.projects, aureliaCells]);

  const warring = new Set();
  A.wars.forEach((w) => [...w.att, ...w.def].forEach((x) => warring.add(x)));
  if (g.mil.war) { warring.add('aurelia'); (g.mil.war.enemies || [g.mil.war.foe]).filter(Boolean).forEach((x) => warring.add(x)); }

  const blocColor = (id) => (id === 'aurelia' ? (A.mem ? A.blocs.find((b) => b.id === A.mem)?.color : '#d9b45a') : E.blocOf(g, id)?.color || '#5b6572');
  const fill = (id, idx) => {
    if (!A.a[id].alive && id !== 'aurelia') return '#444';
    if (mode === 'blocs') return blocColor(id);
    if (mode === 'relations') return id === 'aurelia' ? '#d9b45a' : relCol(g.world.c[id].rel);
    return id === 'aurelia' ? '#2c4b34' : hue(idx);
  };

  const clampVb = (x, y, w) => {
    const nw = Math.max(10, Math.min(W0, w));
    const nh = nw * (H0 / W0);
    return {
      w: nw,
      h: nh,
      x: Math.max(-4, Math.min(W0 - nw + 4, x)),
      y: Math.max(-3, Math.min(H0 - nh + 3, y)),
    };
  };

  const zoom = (k, cx, cy) => setVb((v) => {
    const nw = Math.max(10, Math.min(W0, v.w * k));
    const px = cx ?? v.x + v.w / 2;
    const py = cy ?? v.y + v.h / 2;
    return clampVb(px - (px - v.x) * (nw / v.w), py - (py - v.y) * (nw / v.h), nw);
  });

  const toWorld = (e) => {
    const r = svg.current.getBoundingClientRect();
    return [vb.x + ((e.clientX - r.left) / r.width) * vb.w, vb.y + ((e.clientY - r.top) / r.height) * vb.h];
  };

  const down = (e) => { drag.current = { sx: e.clientX, sy: e.clientY, vb }; moved.current = false; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e) => {
    if (!drag.current) {
      const [wx, wy] = toWorld(e);
      setHoverHex(nearestHexAt(wx, wy));
    }
    const d = drag.current;
    if (!d) return;
    const r = svg.current.getBoundingClientRect();
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved.current = true;
    setVb(clampVb(d.vb.x - (dx / r.width) * d.vb.w, d.vb.y - (dy / r.height) * d.vb.h, d.vb.w));
  };
  const up = () => { drag.current = null; };
  const wheel = (e) => { e.preventDefault?.(); const [x, y] = toWorld(e); zoom(e.deltaY > 0 ? 1.16 : 0.86, x, y); };

  const guard = (fn) => (e) => { e.stopPropagation(); if (!moved.current) fn(e); };

  const labels = Object.entries(byCountry).map(([o, v]) => ({ id: E.ATLAS_IDS[+o], x: v.sx / v.n + 0.9, y: v.sy / v.n + 1, n: v.n }));
  const byId = Object.fromEntries(g.cities.map((c) => [c.id, c]));
  const cityPos = Object.fromEntries(g.cities.map((c) => {
    const cell = cityCell[c.id];
    return [c.id, cell >= 0 ? HEX_CENTERS[cell] : toWorldXY(c.x, c.y)];
  }));
  const sc = vb.w / 42;
  const showCities = vis.cities && vb.w < 82;
  const showCityNames = vis.cities && vb.w < 58;
  const showSprites = vis.buildings && vb.w < 28;
  const seen = {};
  const cityProjects = (id) => g.projects.filter((p) => p.kind === 'building' && p.cityId === id && p.state !== 'paused');

  const Badge = ({ x, y, l, isSel }) => {
    const code = E.routeCode(l), fs = 0.34 * sc, w = (code.length * 0.21 + 0.32) * sc, h = 0.48 * sc;
    const bFill = l.type === 'air' ? '#6d4fd1' : l.type === 'rail' ? '#1b2530' : '#2b64b8';
    return (
      <g className="rbadge" transform={`translate(${x},${y})`}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={l.type === 'road' ? 0.1 * sc : h / 2} fill={bFill} stroke={isSel ? '#fff' : '#e9f0f8'} strokeWidth={0.045 * sc} />
        <text y={fs * 0.36} textAnchor="middle" fontSize={fs} fill="#fff" fontWeight="700">{code}</text>
      </g>
    );
  };

  const seaDirForCell = (cell) => {
    if (cell < 0) return [0, -1];
    const [cx, cy] = HEX_CENTERS[cell];
    const seaNbs = E.neighbours(cell).filter((n) => A.owner[n] < 0);
    if (!seaNbs.length) return [0, -1];
    const [nx, ny] = HEX_CENTERS[seaNbs[0]];
    const len = Math.hypot(nx - cx, ny - cy) || 1;
    return [(nx - cx) / len, (ny - cy) / len];
  };

  const focusCity = (c) => {
    const [wx, wy] = cityPos[c.id];
    const nw = 18;
    setVb(clampVb(wx - nw / 2, wy - (nw * (H0 / W0)) / 2, nw));
  };

  const placeAtHex = (cell) => {
    if (cell < 0) return;
    const [cx, cy] = HEX_CENTERS[cell];
    const geo = toGeoXY(cx, cy);
    onPlace?.({ x: geo.x, y: geo.y, cell });
  };

  const foreignCities = useMemo(() => {
    const out = [];
    for (let i = 0; i < A.owner.length; i++) {
      if (!(A.owner[i] > 0)) continue;
      const c = E.enemyCityAt(g, i);
      if (c) out.push({ cell: i, foe: E.ATLAS_IDS[A.owner[i]], ...c });
    }
    return out;
  }, [key, g.cities.length]);

  const warTargets = useMemo(() => {
    const enemies = g.mil?.war ? g.mil.war.enemies : (pickingTarget || preTarget != null ? E.IDS.filter((id) => g.atlas.a[id]?.alive) : null);
    if (!enemies) return new Map();
    return new Map(E.targetableCells(g, enemies).map((t) => [t.cell, t]));
  }, [g.mil?.war, pickingTarget, preTarget, key, g.cities.length]);

  const hexTerrainLabel = (cell) => {
    const [cx, cy] = HEX_CENTERS[cell];
    const geo = toGeoXY(cx, cy);
    const coastal = E.neighbours(cell).length < 6 || E.neighbours(cell).some((n) => A.owner[n] < 0);
    const t = terrainAt(geo.x, geo.y);
    const parts = [coastal ? 'coastal' : 'inland'];
    if (t.mountain) parts.push('mountains');
    if (t.nearRiver) parts.push('river');
    if (t.nearLake && !t.nearRiver) parts.push('lake');
    if (t.forest > 0.25) parts.push('forest');
    if (t.desert) parts.push('desert');
    return parts.join(', ');
  };

  const auFill = fill('aurelia', 0);
  const hoverStatus = hoverHex >= 0 ? (placing ? (() => {
    const o = A.owner[hoverHex];
    if (o !== 0) return { ok: false, text: o > 0 ? `${E.aName(E.ATLAS_IDS[o])} territory` : 'Open sea' };
    const occ = usedCells.get(hoverHex);
    if (occ) return { ok: false, text: occ.startsWith('proj:') ? 'City being founded here' : `Occupied by ${byId[occ]?.name || 'a city'}` };
    return { ok: true, text: `Free plot · ${hexTerrainLabel(hoverHex)}` };
  })() : pickingTarget ? (() => {
    const t = warTargets.get(hoverHex);
    if (!t) return { ok: false, text: 'Not a reachable enemy hex' };
    return { ok: true, text: t.city ? `🎯 ${t.city.name} (${E.aName(t.foe)})` : `🎯 Empty plot (${E.aName(t.foe)})` };
  })() : null) : null;

  return (
    <div className="mapwrap" ref={wrap}>
      <svg
        ref={svg}
        viewBox={`${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`}
        className={'map' + (placing || pickingTarget ? ' placing' : '')}
        style={{ background: '#0c2030' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={() => { up(); setHover(null); setHoverHex(-1); }}
        onWheel={wheel}
        onClick={(e) => {
          if (moved.current) return;
          if (placing) {
            const [wx, wy] = toWorld(e);
            const cell = nearestHexAt(wx, wy);
            if (cell >= 0) placeAtHex(cell);
            else onPlace?.({ x: 0, y: 0, cell: -1 });
            return;
          }
          if (pickingTarget) {
            const [wx, wy] = toWorld(e);
            const cell = nearestHexAt(wx, wy);
            if (cell >= 0) onPickTarget?.(cell);
            return;
          }
          onBackground?.();
        }}
      >
        <defs>
          <radialGradient id="haze"><stop offset="0" stopColor="#7b828c" stopOpacity=".65" /><stop offset="1" stopColor="#7b828c" stopOpacity="0" /></radialGradient>
          <radialGradient id="wsand"><stop offset="0" stopColor="#c9a86a" stopOpacity=".55" /><stop offset="1" stopColor="#c9a86a" stopOpacity="0" /></radialGradient>
          <clipPath id="worldland"><path d={WORLD_TERRAIN.landClip} /></clipPath>
        </defs>

        {/* Non-Aurelia countries */}
        {Object.entries(byCountry).map(([o, v]) => {
          const id = E.ATLAS_IDS[+o];
          if (id === 'aurelia') return null;
          const isSel = sel === id, isWar = warring.has(id);
          return (
            <path
              key={o}
              d={v.d}
              fill={fill(id, +o)}
              stroke={isSel ? '#fff' : isWar ? '#e46b6b' : 'rgba(0,0,0,.35)'}
              strokeWidth={(isSel || isWar ? 0.24 : 0.08) * Math.max(0.5, sc)}
              strokeLinejoin="round"
              onClick={guard((e) => {
                if (placing) {
                  const [wx, wy] = toWorld(e);
                  const cell = nearestHexAt(wx, wy);
                  if (cell >= 0) placeAtHex(cell);
                  return;
                }
                if (pickingTarget) {
                  const [wx, wy] = toWorld(e);
                  const cell = nearestHexAt(wx, wy);
                  if (cell >= 0) onPickTarget?.(cell);
                  return;
                }
                onSel?.(id);
              })}
              style={{ cursor: placing || pickingTarget ? 'crosshair' : 'pointer' }}
            />
          );
        })}

        {/* Foreign capitals & regional cities */}
        {vis.cities && vb.w < 72 && foreignCities.map((fc) => {
          if (!fc.cap && vb.w >= 46 && !warring.has(fc.foe)) return null;
          if (g.mil?.war && warTargets.has(fc.cell)) return null; // rendered by warTargets layer below
          const [fx, fy] = HEX_CENTERS[fc.cell];
          const isWar = warring.has(fc.foe);
          return (
            <g key={'fc' + fc.cell} style={{ pointerEvents: 'none' }} opacity={fc.cap ? 0.92 : 0.78}>
              {fc.cap
                ? <rect x={fx - 0.22 * sc} y={fy - 0.22 * sc} width={0.44 * sc} height={0.44 * sc} rx={0.08 * sc} fill={isWar ? '#e46b6b' : '#e9e2cf'} stroke="#08111a" strokeWidth={0.07 * sc} />
                : <circle cx={fx} cy={fy} r={0.18 * sc} fill={isWar ? '#e46b6b' : '#cfd8e3'} stroke="#08111a" strokeWidth={0.05 * sc} />}
              {showCityNames && (
                <text x={fx} y={fy + (fc.cap ? 0.62 : 0.54) * sc} textAnchor="middle" fontSize={(fc.cap ? 0.36 : 0.31) * sc} fill={isWar ? '#f2b0b0' : '#dce5ef'} stroke="#08111a" strokeWidth={0.1 * sc} paintOrder="stroke">
                  {fc.cap ? '★ ' : ''}{fc.name}
                </text>
              )}
            </g>
          );
        })}

        {/* Reachable enemy target hexes & target marker during war or pre-war target picking */}
        {(g.mil?.war || pickingTarget || preTarget != null) && Array.from(warTargets.values()).map((t) => {
          const activeTarget = g.mil?.war ? g.mil.war.targetCell : preTarget;
          const isTarget = activeTarget === t.cell;
          const isHov = pickingTarget && hoverHex === t.cell;
          const [tx, ty] = HEX_CENTERS[t.cell];
          if (!pickingTarget && !isTarget && !(g.mil?.war && t.city)) return null;
          return (
            <g key={'wt' + t.cell} style={{ pointerEvents: pickingTarget ? 'auto' : 'none', cursor: pickingTarget ? 'crosshair' : 'default' }}
              onClick={pickingTarget ? guard(() => onPickTarget?.(t.cell)) : undefined}>
              {(pickingTarget || isTarget) && (
                <path
                  d={HEX_PATH[t.cell]}
                  fill={isTarget ? '#e46b6b' : isHov ? '#e8b45a' : '#e46b6b'}
                  fillOpacity={isTarget ? 0.35 : isHov ? 0.45 : 0.14}
                  stroke={isTarget ? '#fff' : '#e46b6b'}
                  strokeWidth={(isTarget || isHov ? 0.14 : 0.06) * Math.max(0.55, sc)}
                />
              )}
              {t.city && showCities && (
                <>
                  <circle cx={tx} cy={ty} r={0.22 * sc} fill="#2a1a1c" stroke="#e46b6b" strokeWidth={0.05 * sc} />
                  {showCityNames && <text x={tx} y={ty + 0.65 * sc} textAnchor="middle" fontSize={0.36 * sc} fill="#f2b0b0" stroke="#08111a" strokeWidth={0.1 * sc} paintOrder="stroke">{t.city.name}</text>}
                </>
              )}
              {isTarget && <text x={tx} y={ty + 0.16 * sc} textAnchor="middle" fontSize={0.7 * sc}>🎯</text>}
            </g>
          );
        })}

        {/* Aurelia: one hexagon = land plot for one city */}
        {!vis.hexes && !placing && byCountry[0] && (
          <path d={byCountry[0].d} fill={auFill} stroke="#9fd3a8" strokeWidth={0.14 * Math.max(0.5, sc)} strokeLinejoin="round" />
        )}
        {(vis.hexes || placing) && aureliaCells.map((i) => {
          const occ = usedCells.get(i);
          const isSelCityHex = selCity && cityCell[selCity] === i;
          const isHover = placing && hoverHex === i;
          const free = !occ;
          return (
            <path
              key={'au' + i}
              d={HEX_PATH[i]}
              fill={isHover ? (free ? '#5cc8a1' : '#e46b6b') : occ ? '#35593f' : auFill}
              fillOpacity={isHover ? 0.45 : placing && free ? 0.92 : 1}
              stroke={isSelCityHex ? '#fff' : isHover ? (free ? '#5cc8a1' : '#e46b6b') : placing && free ? '#6ee7b7' : '#4a7a56'}
              strokeWidth={(isSelCityHex || isHover ? 0.14 : 0.06) * Math.max(0.55, sc)}
              strokeLinejoin="round"
              onClick={guard(() => {
                if (placing) { placeAtHex(i); return; }
                if (occ && !occ.startsWith('proj:')) onCity?.(occ);
              })}
              style={{ cursor: placing ? 'crosshair' : occ && !occ.startsWith('proj:') ? 'pointer' : 'default' }}
            />
          );
        })}

        {/* Highlight hovered non-Aurelia/sea hex while placing */}
        {placing && hoverHex >= 0 && A.owner[hoverHex] !== 0 && (
          <path d={HEX_PATH[hoverHex]} fill="#e46b6b" fillOpacity=".3" stroke="#e46b6b" strokeWidth={0.12 * Math.max(0.55, sc)} style={{ pointerEvents: 'none' }} />
        )}

        {/* Geographical features: desert, lakes, rivers, forests, mountains */}
        {vis.terrain && (
          <g style={{ pointerEvents: 'none' }} opacity={vb.w > 85 ? 0.55 : 0.92}>
            <g clipPath="url(#worldland)">
              {WORLD_TERRAIN.deserts.map((d, i) => <ellipse key={'ds' + i} cx={d.cx} cy={d.cy} rx={d.rx} ry={d.ry} fill="url(#wsand)" />)}
              {WORLD_TERRAIN.lakes.map((l, i) => <ellipse key={'lk' + i} cx={l.cx} cy={l.cy} rx={l.rx} ry={l.ry} transform={`rotate(${l.rot} ${l.cx} ${l.cy})`} fill="#2c6a96" stroke="#5fb0e6" strokeOpacity=".55" strokeWidth="0.06" />)}
              {WORLD_TERRAIN.rivers.map((d, i) => (
                <g key={'rv' + i}>
                  <path d={d} fill="none" stroke="#1f5b87" strokeWidth="0.16" strokeLinecap="round" strokeLinejoin="round" />
                  <path d={d} fill="none" stroke="#5fb0e6" strokeWidth="0.08" strokeLinecap="round" strokeLinejoin="round" />
                </g>
              ))}
            </g>
            <path d={WORLD_TERRAIN.pineA} fill="#1b4628" opacity=".9" />
            <path d={WORLD_TERRAIN.pineB} fill="#265d33" opacity=".9" />
            <path d={WORLD_TERRAIN.body} fill="#6d6559" />
            <path d={WORLD_TERRAIN.shade} fill="#4b453d" />
            <path d={WORLD_TERRAIN.snow} fill="#eef3f7" />
            {WORLD_TERRAIN.lava.map(([x, y], i) => <circle key={'lv' + i} cx={x} cy={y} r="0.05" fill="#ff7a3d" className="glow" />)}
          </g>
        )}

        {/* Country labels */}
        {vis.countries && labels.map((l) => {
          if (l.id === 'aurelia' && showCities) return null;
          return (
            <g key={l.id} style={{ pointerEvents: 'none' }}>
              <text x={l.x} y={l.y + 0.5} textAnchor="middle" fontSize={(l.n > 12 ? 2.1 : 1.5) * Math.min(1.2, Math.max(0.55, sc))}>{E.aIcon(l.id)}</text>
              {vb.w < 75 && (
                <text x={l.x} y={l.y + 2.4 * Math.min(1.1, Math.max(0.55, sc))} textAnchor="middle" fontSize={1.15 * Math.min(1.1, Math.max(0.55, sc))} fill="#eef3f9" stroke="#08111a" strokeWidth={0.24 * Math.max(0.5, sc)} paintOrder="stroke">
                  {E.aName(l.id)}
                </text>
              )}
            </g>
          );
        })}

        {/* Aurelia's transport links */}
        {vis.routes && vb.w < 82 && g.links.map((l) => {
          const p1 = cityPos[l.a], p2 = cityPos[l.b];
          if (!p1 || !p2) return null;
          const keyL = [l.a, l.b].sort().join('|'), idx = (seen[keyL] = (seen[keyL] ?? -1) + 1);
          const dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
          const off = idx * 0.25 * sc;
          const x1 = p1[0] + nx * off, y1 = p1[1] + ny * off, x2 = p2[0] + nx * off, y2 = p2[1] + ny * off;
          const air = l.type === 'air', rail = l.type === 'rail', isSel = selLink === l.id;
          const u = l.cap ? l.load / l.cap : 0;
          const w = (rail ? 0.08 : 0.1) * sc;
          if (air) {
            const mx = (x1 + x2) / 2 + nx * 0.2 * len * (idx % 2 ? -1 : 1);
            const my = (y1 + y2) / 2 + ny * 0.2 * len * (idx % 2 ? -1 : 1);
            const d = `M${x1},${y1}Q${mx},${my} ${x2},${y2}`;
            return (
              <g key={l.id} className="linkg" onClick={guard(() => onLink?.(l.id))}>
                <path d={d} stroke="transparent" strokeWidth={0.55 * sc} fill="none" />
                <path d={d} stroke={isSel ? '#fff' : '#a78bfa'} strokeWidth={0.075 * sc} strokeDasharray={`${0.14 * sc} ${0.2 * sc}`} strokeLinecap="round" fill="none" opacity=".9" />
                {vis.badges && <Badge x={0.25 * x1 + 0.5 * mx + 0.25 * x2} y={0.25 * y1 + 0.5 * my + 0.25 * y2} l={l} isSel={isSel} />}
                <g><path d="M9,0L-5,-6L-2,0L-5,6Z" fill="#fff" transform={`scale(${(0.03 * sc).toFixed(4)})`} /><animateMotion dur={`${8 + len * 0.6}s`} repeatCount="indefinite" rotate="auto" path={d} /></g>
              </g>
            );
          }
          return (
            <g key={l.id} className="linkg" onClick={guard(() => onLink?.(l.id))}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={0.55 * sc} />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0b1016" strokeOpacity=".75" strokeWidth={w + 0.08 * sc} strokeLinecap="round" />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={isSel ? '#fff' : utilColor(u)} strokeWidth={w} strokeDasharray={l.cond < 0.7 ? `${0.18 * sc} ${0.14 * sc}` : undefined} strokeLinecap="round" />
              {rail && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0d1218" strokeWidth={w * 0.55} strokeDasharray={`${0.06 * sc} ${0.14 * sc}`} />}
              {u > 0.04 && l.cond >= 0.7 && (
                <line className={rail ? 'traffic rail' : 'traffic'} style={{ '--dur': `${(2.6 - 1.8 * clamp01(u)).toFixed(2)}s` }} x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke={rail ? '#d6f0ff' : '#ffffff'} strokeOpacity=".9" strokeWidth={w * 0.48} strokeLinecap="round" strokeDasharray={rail ? `${0.2 * sc} ${0.3 * sc}` : `0.01 ${0.42 * sc}`} />
              )}
              {vis.badges && <Badge x={x1 + (x2 - x1) * (rail ? 0.7 : 0.3)} y={y1 + (y2 - y1) * (rail ? 0.7 : 0.3)} l={l} isSel={isSel} />}
              {vis.badges && u > 0.04 && idx === 0 && (
                <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 0.24 * sc} fontSize={0.34 * sc} fill="#d6e0ec" stroke="#08111a" strokeWidth={0.1 * sc} paintOrder="stroke" textAnchor="middle" style={{ pointerEvents: 'none' }}>{Math.round(u * 100)}%</text>
              )}
            </g>
          );
        })}

        {/* Ships near working ports */}
        {vis.buildings && showCities && g.cities.filter((c) => c.buildings.port > 0).map((c) => {
          const [wx, wy] = cityPos[c.id];
          const [dx, dy] = seaDirForCell(cityCell[c.id]);
          const bx = wx + dx * 1.45, by = wy + dy * 1.45;
          const tx = -dy * 12, ty = dx * 12, n = Math.min(3, 1 + c.buildings.port);
          return Array.from({ length: n }, (_, i) => (
            <Boat key={c.id + i} x={bx + dx * i * 0.45} y={by + dy * i * 0.45} bx={tx} by={ty} delay={-i * 3.1} sc={sc} />
          ));
        })}

        {/* Founding cities */}
        {showCities && g.projects.filter((p) => p.kind === 'city').map((p) => {
          const cell = projCell[p.id];
          const [wx, wy] = cell >= 0 ? HEX_CENTERS[cell] : toWorldXY(p.site.x, p.site.y);
          return (
            <g key={p.id} opacity=".9" style={{ pointerEvents: 'none' }}>
              <circle cx={wx} cy={wy} r={0.42 * sc} fill="#0b1016" fillOpacity=".45" stroke={ARCH[p.site.arch].color} strokeWidth={0.06 * sc} strokeDasharray={`${0.12 * sc} ${0.1 * sc}`} />
              <text x={wx} y={wy + 0.14 * sc} textAnchor="middle" fontSize={0.34 * sc} fill="#dfe7f0">{Math.round((p.spent / p.cost) * 100)}%</text>
              {showCityNames && <text x={wx} y={wy + 0.9 * sc} textAnchor="middle" fontSize={0.42 * sc} fill="#eef3f9" stroke="#08111a" strokeWidth={0.12 * sc} paintOrder="stroke">{p.site.name}</text>}
            </g>
          );
        })}

        {/* Aurelia's cities */}
        {showCities && g.cities.map((c) => {
          const [wx, wy] = cityPos[c.id];
          const A2 = ARCH[c.arch], d = c.d;
          const r = (0.32 + Math.sqrt(d.pop / 1e5) * 0.085) * sc;
          const m = metric(cityLayer, c), cFill = m ? heat(m.t) : A2.color;
          const dark = d.energyFactor < 0.97;
          const trouble = dark || d.fed < 0.97 || d.unemp > 0.15 || (d.pop && d.homeless / d.pop > 0.01);
          const items = showSprites ? GLYPH_ORDER.filter((k) => c.buildings[k] > 0) : [];
          const gs = Math.max(0.28, Math.min(0.62, 0.52 * sc)), ring1 = r + gs * 0.9, perRing = 9;
          const outer = items.length ? (items.length > perRing ? ring1 + gs * 1.15 : ring1) + gs * 0.5 : r;
          const projs = cityProjects(c.id), evs = g.effects.filter((e) => e.cityId === c.id);
          return (
            <g
              key={c.id}
              className="city"
              onClick={guard(() => onCity?.(c.id))}
              onDoubleClick={(e) => { e.stopPropagation(); focusCity(c); }}
              onMouseMove={(e) => { const rr = wrap.current.getBoundingClientRect(); setHover({ id: c.id, x: e.clientX - rr.left, y: e.clientY - rr.top }); }}
              onMouseLeave={() => setHover(null)}
            >
              <circle cx={wx} cy={wy} r={outer + 0.18 * sc} fill="transparent" />
              {vis.buildings && d.pollution > 6 && <circle cx={wx} cy={wy} r={r * 2.8} fill="url(#haze)" opacity={clamp01(d.pollution / 24)} style={{ pointerEvents: 'none' }} />}
              {trouble && <circle cx={wx} cy={wy} r={r + 0.16 * sc} className="pulse" strokeWidth={0.07 * sc} />}
              {selCity === c.id && <circle cx={wx} cy={wy} r={r + 0.12 * sc} fill="none" stroke="#fff" strokeWidth={0.07 * sc} />}
              <circle cx={wx} cy={wy} r={r} fill={cFill} fillOpacity={dark ? 0.65 : 0.95} stroke="#0b1016" strokeWidth={0.07 * sc} />
              <text x={wx} y={wy + r * 0.35} textAnchor="middle" fontSize={r * 1.05} style={{ pointerEvents: 'none' }}>{A2.icon}</text>
              {dark && <text x={wx + r * 0.7} y={wy - r * 0.5} fontSize={r * 0.9} className="flash" style={{ pointerEvents: 'none' }}>⚡</text>}
              {d.airport && !showSprites && <text x={wx - r * 1.05} y={wy - r * 0.5} fontSize={r * 0.75} style={{ pointerEvents: 'none' }}>✈</text>}
              {projs.length > 0 && <text x={wx - r - 0.12 * sc} y={wy - r * 0.55} textAnchor="end" fontSize={Math.max(0.32 * sc, r * 0.68)} style={{ pointerEvents: 'none' }}>🏗️<tspan fontSize={Math.max(0.26 * sc, r * 0.52)} fill="#e6edf5"> {projs.length}</tspan></text>}
              {evs.map((e, i) => (
                <text key={i} x={wx + r + 0.15 * sc + i * 0.5 * sc} y={wy - r} fontSize={0.48 * sc} style={{ pointerEvents: 'none' }}>{EVENT_ICON[e.id] || '⚠️'}</text>
              ))}
              {items.map((k, i) => {
                const inner = items.length > perRing ? i < perRing : true;
                const cnt = inner ? Math.min(items.length, perRing) : items.length - perRing;
                const idx2 = inner ? i : i - perRing;
                const ang = -Math.PI / 2 + ((idx2 + (inner ? 0 : 0.5)) / cnt) * Math.PI * 2;
                const rad = inner ? ring1 : ring1 + gs * 1.15;
                return <Glyph key={k} type={k} x={wx + Math.cos(ang) * rad} y={wy + Math.sin(ang) * rad} s={gs} n={c.buildings[k]} />;
              })}
              {showCityNames && (
                <>
                  <text x={wx} y={wy + outer + 0.45 * sc} textAnchor="middle" fontSize={0.48 * sc} fontWeight="600" fill="#eef3f9" stroke="#08111a" strokeWidth={0.14 * sc} paintOrder="stroke" style={{ pointerEvents: 'none' }}>{c.name}</text>
                  <text x={wx} y={wy + outer + 0.92 * sc} textAnchor="middle" fontSize={0.36 * sc} fill="#a9b8ca" stroke="#08111a" strokeWidth={0.11 * sc} paintOrder="stroke" style={{ pointerEvents: 'none' }}>{m ? m.text : fmtN(d.pop)}</text>
                </>
              )}
            </g>
          );
        })}

        {/* Hover hex label during placement or target picking */}
        {(placing || pickingTarget) && hoverHex >= 0 && hoverStatus && (
          <text
            x={HEX_CENTERS[hoverHex][0]}
            y={HEX_CENTERS[hoverHex][1] - 1.15}
            textAnchor="middle"
            fontSize={0.62 * Math.max(0.6, sc)}
            fontWeight="600"
            fill={hoverStatus.ok ? '#8fe0c2' : '#f2a0a0'}
            stroke="#08111a"
            strokeWidth={0.18 * Math.max(0.6, sc)}
            paintOrder="stroke"
            style={{ pointerEvents: 'none' }}
          >
            {hoverStatus.text}
          </text>
        )}
      </svg>

      {/* Top-left layer pills, visibility toggles & active effects */}
      <div className="mapcontrols">
        <div className="maplayers">
          {WORLD_MODES.map(([id, l]) => <button key={id} className={'lay' + (mode === id ? ' on' : '')} onClick={() => setMode(id)}>{l}</button>)}
          <span style={{ width: 4 }} />
          {CITY_LAYERS.map(([id, l]) => <button key={id} className={'lay' + (cityLayer === id ? ' on' : '')} onClick={() => setCityLayer(id)}>{l}</button>)}
        </div>
        <div className="maplayers">
          {TOGGLES.map(([k, l]) => (
            <button key={k} className={'lay tog' + (vis[k] ? ' on' : '')} onClick={() => toggleVis(k)} title={`Show/hide ${l.replace(/^[^\s]+\s/, '').toLowerCase()}`}>{l}</button>
          ))}
        </div>
        <div className="mapeffects">
          {g.effects.map((e, i) => (
            <span key={i} className={'chip ' + e.kind}>{EVENT_ICON[e.id] || '⚠️'} {e.label}{e.cityId && byId[e.cityId] ? ` · ${byId[e.cityId].name}` : ''} · {Math.ceil(e.months)}m</span>
          ))}
        </div>
      </div>

      {/* Top-right zoom & view presets */}
      <div className="mapzoom">
        <button onClick={() => zoom(0.7)} title="Zoom in" aria-label="Zoom in">+</button>
        <button onClick={() => zoom(1.4)} title="Zoom out" aria-label="Zoom out">−</button>
        <button onClick={() => setVb(AURELIA_VIEW)} title="Focus on Aurelia" aria-label="Focus on Aurelia">⌖</button>
        <button onClick={() => setVb(FULL_VIEW)} title="Show whole world" aria-label="Show whole world">🌍</button>
      </div>

      {/* Minimap */}
      <svg
        className="minimap"
        viewBox={`0 0 ${W0} ${H0}`}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const cx = ((e.clientX - r.left) / r.width) * W0;
          const cy = ((e.clientY - r.top) / r.height) * H0;
          setVb((v) => clampVb(cx - v.w / 2, cy - v.h / 2, v.w));
        }}
      >
        <rect width={W0} height={H0} fill="#0a1a2a" />
        {Object.entries(byCountry).map(([o, v]) => {
          const id = E.ATLAS_IDS[+o];
          return <path key={o} d={v.d} fill={id === 'aurelia' ? '#5cc8a1' : warring.has(id) ? '#c94c4c' : '#3a4b5c'} />;
        })}
        {g.cities.map((c) => {
          const [wx, wy] = cityPos[c.id];
          return <circle key={'mc' + c.id} cx={wx} cy={wy} r="0.65" fill="#fff" stroke="#0a1a2a" strokeWidth="0.2" />;
        })}
        <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="#ffffff" fillOpacity=".1" stroke="#fff" strokeWidth="0.4" />
      </svg>

      {/* City hover tooltip or hex terrain inspect */}
      {hover && byId[hover.id] ? (() => {
        const c = byId[hover.id], d = c.d;
        return (
          <div className="maptip" style={{ left: Math.min(hover.x + 16, 9999), top: hover.y + 16 }}>
            <b>{ARCH[c.arch].icon} {c.name}</b><span className="muted"> · {E.tierOf(d.pop)}</span>
            <div>{fmtN(d.pop)} people · happiness {Math.round(c.happiness)}</div>
            <div className={d.energyFactor < 0.97 ? 'neg' : ''}>power {Math.round(d.energyFactor * 100)}% · food {Math.round(d.fed * 100)}%</div>
            <div>{(d.unemp * 100).toFixed(1)}% jobless · pollution {d.pollution.toFixed(0)}</div>
            <div className="muted small">Click for details · double-click to zoom</div>
          </div>
        );
      })() : (!placing && !pickingTarget && hoverHex >= 0 && A.owner[hoverHex] === 0 && !usedCells.get(hoverHex)) ? (
        <div className="maptip" style={{ left: 12, bottom: 34, top: 'auto', pointerEvents: 'none' }}>
          <b>⬡ Free Aurelia plot</b>
          <div className="muted small">{hexTerrainLabel(hoverHex)}</div>
        </div>
      ) : null}

      {placing && <div className="placebanner">Pick a free hexagon for the new city ({E.freeHexes(g)} of {E.ownedHexes(g)} hexes free). Press Esc to cancel.</div>}
      {pickingTarget && <div className="placebanner" style={{ background: '#e46b6b', color: '#fff' }}>Click a highlighted enemy hex to target it for capture. Press Esc to cancel.</div>}

      <div className="maplegend">
        {mode === 'blocs'
          ? A.blocs.map((b) => <span key={b.id}><i style={{ background: b.color }} /> {b.name}</span>)
          : mode === 'relations'
            ? (<><span><i style={{ background: '#5cc8a1' }} /> friendly</span><span><i style={{ background: '#e8c15a' }} /> cool</span><span><i style={{ background: '#e46b6b' }} /> hostile</span><span className="muted">Red outline: at war</span></>)
            : (<><span><i style={{ background: '#4fa97a' }} /> link &lt;60%</span><span><i style={{ background: '#e8b45a' }} /> 60–90%</span><span><i style={{ background: '#e46b6b' }} /> saturated</span><span><i style={{ background: '#a78bfa' }} /> air</span><span className="muted">Each hexagon holds 1 city · ⌖ Aurelia · 🌍 World</span></>)}
      </div>
    </div>
  );
}

export default WorldMap;
