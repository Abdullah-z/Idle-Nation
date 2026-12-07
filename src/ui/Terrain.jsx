import React, { memo } from 'react';
import { NB_TOWNS, NB_ROADS, NB_FEATURES, MAP, NEIGHBOURS, PROVINCES, COUNTRY, MOUNTAINS, LAKES, RIVERS, FORESTS, DESERT, FARMS, ISLANDS, TERRITORIES, LABELS, mulberry, inEllipse, insideCountry } from '../sim/geo.js';
import { START_CITIES } from '../sim/data.js';

// Catmull-Rom spline through points, as an SVG path
export function smooth(pts, closed) {
  const n = pts.length, f = (v) => v.toFixed(1);
  const get = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}
export const LAND_D = smooth(COUNTRY, true);
export const NB_D = Object.fromEntries(Object.values(NEIGHBOURS).map((n) => [n.name, smooth(n.poly, true)]));
const OUTSIDE_D = `M${MAP.x0 - 400},-400H${MAP.x0 + MAP.w + 400}V${MAP.h + 400}H${MAP.x0 - 400}Z ${LAND_D}`;

function blob(e, rnd, wob = 0.12, n = 14) {
  const a = ((e.rot || 0) * Math.PI) / 180, pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, r = 1 + (rnd() - 0.5) * wob * 2;
    const u = Math.cos(t) * e.rx * r, v = Math.sin(t) * e.ry * r;
    pts.push([e.cx + u * Math.cos(a) - v * Math.sin(a), e.cy + u * Math.sin(a) + v * Math.cos(a)]);
  }
  return smooth(pts, true);
}
const inEll = (e, rnd) => {
  const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()), rot = ((e.rot || 0) * Math.PI) / 180;
  const u = Math.cos(a) * r * e.rx, v = Math.sin(a) * r * e.ry;
  return [e.cx + u * Math.cos(rot) - v * Math.sin(rot), e.cy + u * Math.sin(rot) + v * Math.cos(rot)];
};

function build() {
  const rnd = mulberry(2024);
  const avoid = START_CITIES.map((c) => [c.x, c.y]);
  const clear = (x, y, r = 60) => !avoid.some(([ax, ay]) => Math.hypot(ax - x, ay - y) < r);
  const onLand = (x, y) => insideCountry(x, y) && !LAKES.some((l) => inEllipse(l, x, y, 1.1));

  // forests: pine triangles in two greens
  const pineA = [], pineB = [];
  const pine = (x, y, s) => `M${x.toFixed(1)},${(y - s * 1.35).toFixed(1)}l${(s * 0.72).toFixed(1)},${(s * 1.8).toFixed(1)}h${(-s * 1.44).toFixed(1)}z`;
  for (const f of FORESTS) {
    const n = Math.round(f.rx * f.ry * 0.012);
    for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) {
      const [x, y] = inEll(f, rnd);
      if (!onLand(x, y) || !clear(x, y)) continue;
      (rnd() < 0.5 ? pineA : pineB).push(pine(x, y, 6 + rnd() * 5)); i++;
    }
  }
  // mountains: body, shaded side, snow cap
  const peaks = [];
  for (const m of MOUNTAINS) for (let i = 0; i < m.peaks; i++) { const [x, y] = inEll(m, rnd); peaks.push({ x, y, h: 22 + rnd() * 26, volcanic: m.volcanic }); }
  peaks.sort((a, b) => a.y - b.y);
  const body = [], shade = [], snow = [], lava = [];
  for (const p of peaks) {
    const w = p.h * 0.95;
    body.push(`M${p.x - w},${p.y}L${p.x},${p.y - p.h}L${p.x + w},${p.y}Z`);
    shade.push(`M${p.x},${p.y - p.h}L${p.x + w},${p.y}L${p.x + w * 0.1},${p.y}Z`);
    if (!p.volcanic) snow.push(`M${p.x},${p.y - p.h}L${p.x + w * 0.3},${p.y - p.h * 0.62}L${p.x - w * 0.3},${p.y - p.h * 0.62}Z`);
    else lava.push([p.x, p.y - p.h + 3]);
  }
  // farmland patches
  const fieldCols = [[], [], []];
  for (const f of FARMS) for (let gx = f.cx - f.rx; gx < f.cx + f.rx; gx += 26) for (let gy = f.cy - f.ry; gy < f.cy + f.ry; gy += 20) {
    if (!inEllipse(f, gx + 11, gy + 8) || !clear(gx + 11, gy + 8, 52) || !onLand(gx, gy)) continue;
    fieldCols[Math.floor(rnd() * 3)].push(`M${gx.toFixed(1)},${gy.toFixed(1)}h22v16h-22z`);
  }
  const lakes = LAKES.map((l) => blob(l, rnd, 0.1));
  const rivers = RIVERS.map((r) => smooth(r.pts, false));
  const nb = {};
  const r2 = mulberry(77);
  for (const [id, f] of Object.entries(NB_FEATURES)) {
    const fields = [[], [], []], pine = [], peaks = [], snow = [];
    for (const e of f.fields || []) for (let gx = e.cx - e.rx; gx < e.cx + e.rx; gx += 26) for (let gy = e.cy - e.ry; gy < e.cy + e.ry; gy += 20) if (inEllipse(e, gx + 11, gy + 8)) fields[Math.floor(r2() * 3)].push(`M${gx.toFixed(1)},${gy.toFixed(1)}h22v16h-22z`);
    for (const e of f.forests || []) for (let i = 0; i < 70; i++) { const a = r2() * 6.283, d = Math.sqrt(r2()), x = e.cx + Math.cos(a) * d * e.rx, y = e.cy + Math.sin(a) * d * e.ry, h = 9 + r2() * 6; pine.push(`M${x.toFixed(1)},${(y - h).toFixed(1)}l${(h * 0.45).toFixed(1)},${h.toFixed(1)}h${(-h * 0.9).toFixed(1)}z`); }
    for (const e of f.mountains || []) for (let i = 0; i < 26; i++) { const a = r2() * 6.283, d = Math.sqrt(r2()), x = e.cx + Math.cos(a) * d * e.rx, y = e.cy + Math.sin(a) * d * e.ry, h = 16 + r2() * 20, w = h * 0.95; peaks.push(`M${(x - w).toFixed(1)},${y.toFixed(1)}L${x.toFixed(1)},${(y - h).toFixed(1)}L${(x + w).toFixed(1)},${y.toFixed(1)}Z`); snow.push(`M${x.toFixed(1)},${(y - h).toFixed(1)}l${(w * 0.3).toFixed(1)},${(h * 0.38).toFixed(1)}h${(-w * 0.6).toFixed(1)}z`); }
    nb[id] = { fields: fields.map((c) => c.join('')), pine: pine.join(''), peaks: peaks.join(''), snow: snow.join('') };
  }
  const islands = ISLANDS.map((pts) => smooth(pts, true));
  return { nb, pineA: pineA.join(''), pineB: pineB.join(''), body: body.join(''), shade: shade.join(''), snow: snow.join(''), lava, fields: fieldCols.map((c) => c.join('')), lakes, rivers, islands };
}
const T = build();

function TerrainLayerImpl({ annexed = [] }) {
  return (
    <g>
      <defs>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c1f31" /><stop offset="1" stopColor="#0a1a2a" /></linearGradient>
        <linearGradient id="land" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2d4733" /><stop offset="1" stopColor="#25402f" /></linearGradient>
        <radialGradient id="sand"><stop offset="0" stopColor="#c9a86a" stopOpacity=".85" /><stop offset="1" stopColor="#c9a86a" stopOpacity="0" /></radialGradient>
        <radialGradient id="hills"><stop offset="0" stopColor="#6d7f60" stopOpacity=".5" /><stop offset="1" stopColor="#6d7f60" stopOpacity="0" /></radialGradient>
        <radialGradient id="lakeg"><stop offset="0" stopColor="#3d86b8" /><stop offset="1" stopColor="#2c6a96" /></radialGradient>
        <pattern id="waves" width="64" height="32" patternUnits="userSpaceOnUse"><path d="M0,16q16,-9 32,0t32,0" fill="none" stroke="#2a5a7e" strokeOpacity=".22" strokeWidth="1.4" /></pattern>
        <clipPath id="landclip"><path d={LAND_D} /></clipPath>
        <clipPath id="outside"><path d={OUTSIDE_D} clipRule="evenodd" /></clipPath>
        {Object.entries(NEIGHBOURS).map(([id, n]) => (<clipPath key={id} id={'nb-' + id}><path d={NB_D[n.name]} /></clipPath>))}
      </defs>

      <rect x={MAP.x0 - 300} y={-300} width={MAP.w + 600} height={MAP.h + 600} fill="url(#sea)" />
      <rect x={MAP.x0 - 300} y={-300} width={MAP.w + 600} height={MAP.h + 600} fill="url(#waves)" />
      {T.islands.map((d, i) => (<g key={i}><path d={d} fill="#2a5a7e" fillOpacity=".25" stroke="#2a5a7e" strokeOpacity=".3" strokeWidth="16" /><path d={d} fill="#34543b" stroke="#6f9a74" strokeWidth="2" /></g>))}

      {annexed.filter((id) => T.islands[id]).map((id) => (<g key={'an' + id}><path d={T.islands[id]} fill="url(#land)" stroke="#a9c99a" strokeOpacity=".7" strokeWidth="3" /></g>))}
      {TERRITORIES.filter((t) => !t.land).map((t) => (<text key={'tl' + t.id} x={t.cx} y={t.cy + 34} textAnchor="middle" className="tlabel" opacity=".7">{annexed.includes(t.id) ? t.name : t.name + ' (disputed)'}</text>))}

      {/* land neighbours: shallow water halo first */}
      {Object.values(NEIGHBOURS).map((n) => (<g key={'nh' + n.name}>
        <path d={NB_D[n.name]} fill="none" stroke="#1d4f73" strokeOpacity=".16" strokeWidth="64" strokeLinejoin="round" />
        <path d={NB_D[n.name]} fill="none" stroke="#4b9ac4" strokeOpacity=".24" strokeWidth="16" strokeLinejoin="round" />
      </g>))}
      {/* shallow water halo, then land */}
      <path d={LAND_D} fill="none" stroke="#1d4f73" strokeOpacity=".16" strokeWidth="64" strokeLinejoin="round" />
      <path d={LAND_D} fill="none" stroke="#2a6d99" strokeOpacity=".2" strokeWidth="38" strokeLinejoin="round" />
      <path d={LAND_D} fill="none" stroke="#4b9ac4" strokeOpacity=".24" strokeWidth="16" strokeLinejoin="round" />
      {/* neighbour land, clipped to the outside of our country so the shared stretch is a land border */}
      <g clipPath="url(#outside)">
        {Object.entries(NEIGHBOURS).map(([id, n]) => (<g key={'nl' + id}>
          <path d={NB_D[n.name]} fill={n.color} stroke="#a9c99a" strokeOpacity=".4" strokeWidth="3" strokeLinejoin="round" />
          <g clipPath={`url(#nb-${id})`}>
            <path d={T.nb[id].fields[0]} fill="#6f8a3c" opacity=".85" /><path d={T.nb[id].fields[1]} fill="#8a9a48" opacity=".85" /><path d={T.nb[id].fields[2]} fill="#a39a50" opacity=".8" />
            <path d={T.nb[id].pine} fill="#1f4a2c" /><path d={T.nb[id].peaks} fill="#6d6559" /><path d={T.nb[id].snow} fill="#eef3f7" />
            {NB_ROADS[id].map(([a, b], i) => { const A = NB_TOWNS[id][a], B = NB_TOWNS[id][b], gone = (A.p && annexed.includes(A.p)) || (B.p && annexed.includes(B.p)); return gone ? null : <line key={i} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#d9c9a0" strokeOpacity=".55" strokeWidth="3" />; })}
          </g>
          <g clipPath={`url(#nb-${id})`} opacity=".9">
            {PROVINCES.filter((p) => p.nation === id).map((p) => (<g key={p.id}>
              {annexed.includes(p.id) && <rect x={p.strip[0]} y={-100} width={p.strip[1] - p.strip[0]} height={MAP.h + 200} fill="url(#land)" />}
              <line x1={id === 'solmar' ? p.strip[0] : p.strip[1]} y1={0} x2={id === 'solmar' ? p.strip[0] : p.strip[1]} y2={MAP.h} stroke={annexed.includes(p.id) ? '#e8c15a' : n.border} strokeOpacity=".7" strokeWidth="3" strokeDasharray="10 8" />
            </g>))}
          </g>
        </g>))}
      </g>
      <path d={LAND_D} fill="url(#land)" stroke="#a9c99a" strokeOpacity=".5" strokeWidth="3" strokeLinejoin="round" />
      {/* the land frontier itself */}
      {Object.entries(NEIGHBOURS).map(([id, n]) => (<g key={'bd' + id} clipPath={`url(#nb-${id})`}><path d={LAND_D} fill="none" stroke={n.border} strokeWidth="5" strokeDasharray="14 7" strokeOpacity=".9" /></g>))}

      <g clipPath="url(#landclip)">
        {DESERT.map((d, i) => (<ellipse key={i} cx={d.cx} cy={d.cy} rx={d.rx * 1.25} ry={d.ry * 1.25} fill="url(#sand)" />))}
        {MOUNTAINS.map((m, i) => (<ellipse key={i} cx={m.cx} cy={m.cy} rx={m.rx * 1.35} ry={m.ry * 1.6} transform={`rotate(${m.rot || 0} ${m.cx} ${m.cy})`} fill="url(#hills)" />))}
        <path d={T.fields[0]} fill="#4f7a3a" opacity=".9" /><path d={T.fields[1]} fill="#6a8f43" opacity=".9" /><path d={T.fields[2]} fill="#8a9a48" opacity=".85" />
        {T.rivers.map((d, i) => (<g key={i}><path d={d} fill="none" stroke="#1f5b87" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /><path d={d} fill="none" stroke="#5fb0e6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></g>))}
        <path d={T.pineA} fill="#1f4a2c" /><path d={T.pineB} fill="#2b6137" />
      </g>

      {T.lakes.map((d, i) => (<g key={i}><path d={d} fill="#1f5b87" stroke="#a9d4ee" strokeOpacity=".5" strokeWidth="2.5" /><path d={d} fill="url(#lakeg)" transform="translate(0,0)" opacity=".9" /></g>))}

      <path d={T.body} fill="#6d6559" /><path d={T.shade} fill="#4b453d" /><path d={T.snow} fill="#eef3f7" />
      {T.lava.map(([x, y], i) => (<circle key={i} cx={x} cy={y} r="3.2" fill="#ff7a3d" className="glow" />))}

      {Object.entries(NB_TOWNS).map(([id, list]) => (<g key={'nt' + id}>{list.filter((t) => !(t.p && annexed.includes(t.p))).map((t) => (<g key={t.n}><rect x={t.x - (t.cap ? 9 : 6)} y={t.y - (t.cap ? 9 : 6)} width={t.cap ? 18 : 12} height={t.cap ? 18 : 12} fill={t.cap ? NEIGHBOURS[id].border : '#e9e2cf'} stroke="#2b2a24" strokeWidth="2" /><text x={t.x} y={t.y + (t.cap ? 30 : 24)} textAnchor="middle" className="tlabel">{t.n}</text></g>))}</g>))}
      {Object.entries(NEIGHBOURS).map(([id, n]) => (<g key={'nn' + id}>
        <text x={n.capital.x < 0 ? -110 : 1780} y={260} textAnchor="middle" className="tlabel land" style={{ fontSize: 34, letterSpacing: 6, fill: n.border }} opacity=".8">{n.name.toUpperCase()}</text>
        {PROVINCES.filter((p) => p.nation === id).map((p) => (<text key={p.id} x={p.cx} y={140} textAnchor="middle" className="tlabel" opacity=".85">{annexed.includes(p.id) ? p.name : p.name + ' (province)'}</text>))}
      </g>))}
      {LABELS.map((l, i) => (
        <text key={i} x={l.x} y={l.y} transform={`rotate(${l.rot} ${l.x} ${l.y})`} textAnchor="middle" className={'tlabel ' + l.k}>{l.t}</text>
      ))}
    </g>
  );
}
export const TerrainLayer = memo(TerrainLayerImpl, (a, b) => a.annexed.join() === b.annexed.join());
export default TerrainLayer;
