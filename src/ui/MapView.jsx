import React, { useEffect, useRef, useState } from 'react';
import { ARCH } from '../sim/data.js';
import { MAP, NEIGHBOURS, insideCountry } from '../sim/geo.js';
import * as E from '../sim/engine.js';
import { fmtN } from './util.js';
import TerrainLayer, { LAND_D, NB_D } from './Terrain.jsx';
import Glyph, { GLYPH_ORDER } from './Glyphs.jsx';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = (v) => clamp(v, 0, 1);
const utilColor = (u) => (u < 0.6 ? '#4fa97a' : u < 0.9 ? '#e8b45a' : '#e46b6b');
const heat = (t) => { // 0 = bad (red), 0.5 = amber, 1 = good (green)
  const lo = t < 0.5, a = lo ? [228, 107, 107] : [232, 180, 90], b = lo ? [232, 180, 90] : [79, 169, 122], u = lo ? t * 2 : (t - 0.5) * 2;
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * u)).join(',')})`;
};
const LAYERS = [['overview', 'Overview'], ['power', 'Power'], ['food', 'Food'], ['happy', 'Happiness'], ['jobs', 'Jobs'], ['pollution', 'Pollution'], ['housing', 'Housing']];
const LAYER_HELP = { power: 'Share of power demand met', food: 'Share of food demand met', happy: 'Citizen happiness', jobs: 'Unemployment', pollution: 'Air pollution', housing: 'Homeless share of population' };
function metric(layer, c) {
  const d = c.d;
  if (layer === 'power') return { t: clamp01((d.energyFactor - 0.6) / 0.4), text: `${Math.round(d.energyFactor * 100)}% powered` };
  if (layer === 'food') return { t: clamp01((d.fed - 0.7) / 0.3), text: `${Math.round(d.fed * 100)}% fed` };
  if (layer === 'happy') return { t: clamp01((c.happiness - 20) / 60), text: `happiness ${Math.round(c.happiness)}` };
  if (layer === 'jobs') return { t: clamp01(1 - d.unemp / 0.25), text: `${(d.unemp * 100).toFixed(1)}% jobless` };
  if (layer === 'pollution') return { t: clamp01(1 - d.pollution / 20), text: `pollution ${d.pollution.toFixed(0)}` };
  if (layer === 'housing') { const s = d.pop ? d.homeless / d.pop : 0; return { t: clamp01(1 - s / 0.05), text: `${(s * 100).toFixed(1)}% homeless` }; }
  return null;
}
const EVENT_ICON = { drought: '🏜️', strike: '✊', fire: '🔥', minecollapse: '⛏️', dryspell: '💧', pandemic: '🦠', heat: '🌡️', recession: '📉', boom: '📈', fuel: '⛽' };

function seaAngle(c) {
  for (const rad of [70, 110, 150, 200]) for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2;
    if (!insideCountry(c.x + Math.cos(ang) * rad, c.y + Math.sin(ang) * rad)) return ang;
  }
  return Math.PI / 2;
}
const Boat = ({ x, y, bx, by, delay, sc }) => (
  <g transform={`translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${sc})`}>
    <g className="boat" style={{ '--bx': `${bx}px`, '--by': `${by}px`, animationDelay: `${delay}s` }}>
      <path d="M-9,2H9L6,7H-6Z" fill="#e8eef5" /><path d="M0,-9V1L7,1Z" fill="#e8b45a" /><path d="M-1,-9V1L-7,1Z" fill="#c9553d" />
    </g>
  </g>
);

export default function MapView({ g, selCity, selLink, onCity, onLink, placing, onPlace, onBackground }) {
  const wrap = useRef(null), svg = useRef(null), geo = useRef({}), moved = useRef(false), drag = useRef(null), pointers = useRef(new Map()), pinch = useRef(0);
  const [aspect, setAspect] = useState(MAP.w / MAP.h);
  const [view, setView] = useState({ cx: MAP.x0 + MAP.w / 2, cy: MAP.h / 2, z: 1 });
  const [layer, setLayer] = useState('overview');
  const [hover, setHover] = useState(null);
  const [cursor, setCursor] = useState(null);

  // ---- view geometry: the viewBox always matches the container aspect so there is no letterboxing
  const baseW = Math.max(MAP.w, MAP.h * aspect);
  const vw = baseW / view.z, vh = vw / aspect, PAD = 140;
  const fit = (x0, w, total, o = 0) => (w >= total + 2 * PAD ? o + (total - w) / 2 : clamp(x0, o - PAD, o + total + PAD - w));
  const x0 = fit(view.cx - vw / 2, vw, MAP.w, MAP.x0), y0 = fit(view.cy - vh / 2, vh, MAP.h);
  geo.current = { x0, y0, vw, vh, z: view.z, baseW, aspect, cx: x0 + vw / 2, cy: y0 + vh / 2 };
  const ls = clamp(1 / view.z, 0.1, 1); // labels keep a constant size on screen
  const rs = Math.pow(view.z, -0.6); // discs and roads grow slowly with zoom
  const sprites = view.z >= 1.35;

  const zoomAt = (factor, clientX, clientY) => {
    const gm = geo.current, r = svg.current.getBoundingClientRect();
    const px = (clientX - r.left) / r.width, py = (clientY - r.top) / r.height;
    const wx = gm.x0 + px * gm.vw, wy = gm.y0 + py * gm.vh;
    const nz = clamp(gm.z * factor, 1, 9), nvw = gm.baseW / nz, nvh = nvw / gm.aspect;
    const nx0 = wx - px * nvw, ny0 = wy - py * nvh;
    geo.current = { ...gm, z: nz, vw: nvw, vh: nvh, x0: nx0, y0: ny0, cx: nx0 + nvw / 2, cy: ny0 + nvh / 2 };
    setView({ cx: nx0 + nvw / 2, cy: ny0 + nvh / 2, z: nz });
  };
  const zoomCenter = (f) => { const r = svg.current.getBoundingClientRect(); zoomAt(f, r.left + r.width / 2, r.top + r.height / 2); };

  useEffect(() => {
    const el = svg.current, wr = wrap.current;
    const ro = new ResizeObserver(() => { const r = wr.getBoundingClientRect(); if (r.width && r.height) setAspect(r.width / r.height); });
    ro.observe(wr);
    const onWheel = (e) => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY); };
    el.addEventListener('wheel', onWheel, { passive: false });
    const onMove = (e) => {
      const P = pointers.current;
      if (!P.has(e.pointerId)) return;
      P.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (P.size >= 2) {
        const [a, b] = [...P.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch.current) zoomAt(d / pinch.current, (a.x + b.x) / 2, (a.y + b.y) / 2);
        pinch.current = d; moved.current = true; return;
      }
      const st = drag.current;
      if (!st) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!moved.current && Math.abs(dx) + Math.abs(dy) < 6) return;
      moved.current = true;
      const r = el.getBoundingClientRect(), gm = geo.current;
      setView({ cx: st.cx - (dx / r.width) * gm.vw, cy: st.cy - (dy / r.height) * gm.vh, z: gm.z });
    };
    const onUp = (e) => {
      pointers.current.delete(e.pointerId); pinch.current = 0;
      if (pointers.current.size === 0) { drag.current = null; setTimeout(() => { moved.current = false; }, 0); }
    };
    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    return () => { ro.disconnect(); el.removeEventListener('wheel', onWheel); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) { drag.current = { x: e.clientX, y: e.clientY, cx: geo.current.cx, cy: geo.current.cy }; moved.current = false; } else { pinch.current = 0; drag.current = null; }
  };
  const toWorld = (e) => { const r = svg.current.getBoundingClientRect(), gm = geo.current; return { x: Math.round(gm.x0 + ((e.clientX - r.left) / r.width) * gm.vw), y: Math.round(gm.y0 + ((e.clientY - r.top) / r.height) * gm.vh) }; };

  const Badge = ({ x, y, l, sel }) => {
    const code = E.routeCode(l), fs = 13 * ls, w = (code.length * 7.6 + 10) * ls, h = 18 * ls;
    const fill = l.type === 'air' ? '#6d4fd1' : l.type === 'rail' ? '#1b2530' : '#2b64b8';
    return (
      <g className="rbadge" transform={`translate(${x},${y})`}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={l.type === 'road' ? 4 * ls : h / 2} fill={fill} stroke={sel ? '#fff' : '#e9f0f8'} strokeWidth={1.6 * ls} />
        <text y={fs * 0.36} textAnchor="middle" fontSize={fs} fill="#fff" fontWeight="700">{code}</text>
      </g>
    );
  };
  const guard = (fn) => (e) => { if (moved.current) return; e.stopPropagation(); fn(e); };
  const focus = (c) => { setView({ cx: c.x, cy: c.y, z: Math.max(3, view.z) }); };

  const byId = Object.fromEntries(g.cities.map((c) => [c.id, c]));
  const hoverInfo = placing && cursor ? E.siteInfo(g, cursor.x, cursor.y) : null;
  const seen = {};
  const cityProjects = (id) => g.projects.filter((p) => p.kind === 'building' && p.cityId === id && p.state !== 'paused');

  return (
    <div className="mapwrap" ref={wrap}>
      <svg
        ref={svg} viewBox={`${x0.toFixed(1)} ${y0.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`}
        className={'map' + (placing ? ' placing' : '')} style={{ '--ts': ls }}
        onPointerDown={onDown}
        onMouseMove={(e) => placing && setCursor(toWorld(e))}
        onMouseLeave={() => { setCursor(null); setHover(null); }}
        onClick={(e) => { if (moved.current) return; if (placing) onPlace(toWorld(e)); else onBackground(); }}
      >
        <defs>
          <radialGradient id="haze"><stop offset="0" stopColor="#7b828c" stopOpacity=".7" /><stop offset="1" stopColor="#7b828c" stopOpacity="0" /></radialGradient>
        </defs>
        <TerrainLayer annexed={g.territory?.annexed || []} />

        {/* transport links */}
        {g.links.map((l) => {
          const a = byId[l.a], b = byId[l.b];
          if (!a || !b) return null;
          const key = [l.a, l.b].sort().join('|'), idx = (seen[key] = (seen[key] ?? -1) + 1);
          const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
          const off = idx * 14 * rs, x1 = a.x + nx * off, y1 = a.y + ny * off, x2 = b.x + nx * off, y2 = b.y + ny * off;
          const air = l.type === 'air', rail = l.type === 'rail', sel = selLink === l.id;
          const u = l.cap ? l.load / l.cap : 0, w = (rail ? 3 + l.level * 1.2 : 3.5 + l.level * 1.8) * rs;
          if (air) {
            const mx = (x1 + x2) / 2 + nx * 0.2 * len * (idx % 2 ? -1 : 1), my = (y1 + y2) / 2 + ny * 0.2 * len * (idx % 2 ? -1 : 1);
            const d = `M${x1},${y1}Q${mx},${my} ${x2},${y2}`;
            return (
              <g key={l.id} className="linkg" onClick={guard(() => onLink(l.id))}>
                <path d={d} stroke="transparent" strokeWidth={26 * rs} fill="none" />
                <path d={d} stroke={sel ? '#fff' : '#a78bfa'} strokeWidth={3 * rs} strokeDasharray={`${4 * rs} ${9 * rs}`} strokeLinecap="round" fill="none" opacity=".85" />
                <Badge x={0.25 * x1 + 0.5 * mx + 0.25 * x2} y={0.25 * y1 + 0.5 * my + 0.25 * y2} l={l} sel={sel} />
                <g><path d="M9,0L-5,-6L-2,0L-5,6Z" fill="#fff" transform={`scale(${rs * 1.1})`} /><animateMotion dur={`${10 + (len / 80)}s`} repeatCount="indefinite" rotate="auto" path={d} /></g>
              </g>
            );
          }
          return (
            <g key={l.id} className="linkg" onClick={guard(() => onLink(l.id))}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={26 * rs} />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0b1016" strokeOpacity=".75" strokeWidth={w + 4 * rs} strokeLinecap="round" />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={sel ? '#fff' : utilColor(u)} strokeOpacity={sel ? 1 : 0.9} strokeWidth={w} strokeDasharray={l.cond < 0.7 ? `${10 * rs} ${8 * rs}` : undefined} strokeLinecap="round" />
              {rail && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0d1218" strokeWidth={w * 0.55} strokeDasharray={`${2 * rs} ${6 * rs}`} />}
              {u > 0.04 && l.cond >= 0.7 && (
                <line className={rail ? 'traffic rail' : 'traffic'} style={{ '--dur': `${(2.6 - 1.8 * clamp01(u)).toFixed(2)}s` }} x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke={rail ? '#d6f0ff' : '#ffffff'} strokeOpacity=".9" strokeWidth={w * 0.5} strokeLinecap="round" strokeDasharray={rail ? '10 14' : '0.1 18.9'} />
              )}
              <Badge x={x1 + (x2 - x1) * (rail ? 0.7 : 0.3)} y={y1 + (y2 - y1) * (rail ? 0.7 : 0.3)} l={l} sel={sel} />
              {u > 0.04 && idx === 0 && <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 10 * rs} className="linklabel" fontSize={17 * ls} textAnchor="middle">{Math.round(u * 100)}%</text>}
            </g>
          );
        })}

        {/* ships near working ports */}
        {g.cities.filter((c) => c.buildings.port > 0).map((c) => {
          const ang = seaAngle(c), bx = c.x + Math.cos(ang) * 150, by = c.y + Math.sin(ang) * 150;
          const tx = -Math.sin(ang) * 60, ty = Math.cos(ang) * 60, n = Math.min(3, 1 + c.buildings.port);
          return Array.from({ length: n }, (_, i) => (
            <Boat key={c.id + i} x={bx + Math.cos(ang) * i * 34} y={by + Math.sin(ang) * i * 34} bx={tx} by={ty} delay={-i * 3.1} sc={rs * 1.1} />
          ));
        })}

        {/* founding sites */}
        {g.projects.filter((p) => p.kind === 'city').map((p) => (
          <g key={p.id} opacity=".85">
            <circle cx={p.site.x} cy={p.site.y} r={26 * rs} fill="#0b1016" fillOpacity=".4" stroke={ARCH[p.site.arch].color} strokeWidth={3 * rs} strokeDasharray="8 7" />
            <text x={p.site.x} y={p.site.y + 6 * ls} textAnchor="middle" fontSize={18 * ls} fill="#dfe7f0">{Math.round((p.spent / p.cost) * 100)}%</text>
            <text x={p.site.x} y={p.site.y + 50 * rs} textAnchor="middle" className="cityname" fontSize={20 * ls}>{p.site.name}</text>
          </g>
        ))}

        {/* cities */}
        {g.cities.map((c) => {
          const A = ARCH[c.arch], d = c.d, r = (14 + Math.sqrt(d.pop / 1e5) * 4.4) * rs;
          const m = metric(layer, c), fill = m ? heat(m.t) : A.color;
          const dark = d.energyFactor < 0.97, trouble = dark || d.fed < 0.97 || d.unemp > 0.15 || (d.pop && d.homeless / d.pop > 0.01);
          const items = sprites ? GLYPH_ORDER.filter((k) => c.buildings[k] > 0) : [];
          const gs = clamp(30 * Math.pow(view.z, -0.65), 6, 30), ring1 = r + gs * 0.95, perRing = 9;
          const outer = items.length ? (items.length > perRing ? ring1 + gs * 1.15 : ring1) + gs * 0.55 : r;
          const projs = cityProjects(c.id), evs = g.effects.filter((e) => e.cityId === c.id);
          return (
            <g key={c.id} className="city" onClick={guard(() => onCity(c.id))} onDoubleClick={() => focus(c)}
              onMouseMove={(e) => { const rr = wrap.current.getBoundingClientRect(); setHover({ id: c.id, x: e.clientX - rr.left, y: e.clientY - rr.top }); }}
              onMouseLeave={() => setHover(null)}>
              <circle cx={c.x} cy={c.y} r={outer + 6} fill="transparent" />
              {d.pollution > 6 && <circle cx={c.x} cy={c.y} r={r * 3.2} fill="url(#haze)" opacity={clamp01(d.pollution / 24)} style={{ pointerEvents: 'none' }} />}
              {trouble && <circle cx={c.x} cy={c.y} r={r + 9 * rs} className="pulse" strokeWidth={3 * rs} />}
              {selCity === c.id && <circle cx={c.x} cy={c.y} r={r + 7 * rs} fill="none" stroke="#fff" strokeWidth={3 * rs} />}
              <circle cx={c.x} cy={c.y} r={r} fill={fill} fillOpacity={dark ? 0.6 : 0.95} stroke="#0b1016" strokeWidth={3.5 * rs} />
              <text x={c.x} y={c.y + r * 0.36} textAnchor="middle" fontSize={r * 1.05} style={{ pointerEvents: 'none' }}>{A.icon}</text>
              {dark && <text x={c.x + r * 0.7} y={c.y - r * 0.5} fontSize={r * 0.95} className="flash" style={{ pointerEvents: 'none' }}>⚡</text>}
              {d.airport && !sprites && <text x={c.x - r * 1.0} y={c.y - r * 0.55} fontSize={r * 0.75} style={{ pointerEvents: 'none' }}>✈</text>}
              {projs.length > 0 && <text x={c.x - r - 6 * rs} y={c.y - r * 0.6} textAnchor="end" fontSize={Math.max(14, r * 0.7)} style={{ pointerEvents: 'none' }}>🏗️<tspan fontSize={Math.max(11, r * 0.5)} fill="#e6edf5"> {projs.length}</tspan></text>}
              {evs.map((e, i) => (<g key={i} style={{ pointerEvents: 'none' }}><circle cx={c.x + r + 4 * rs + i * 26 * rs} cy={c.y - r - 2 * rs} r={13 * rs} fill="#0b1016" fillOpacity=".8" className="evpulse" /><text x={c.x + r + 4 * rs + i * 26 * rs} y={c.y - r + 4 * rs} textAnchor="middle" fontSize={15 * rs}>{EVENT_ICON[e.id] || '⚠️'}</text></g>))}

              {items.map((k, i) => {
                const inner = items.length > perRing ? i < perRing : true, cnt = inner ? Math.min(items.length, perRing) : items.length - perRing, idx = inner ? i : i - perRing;
                const ang = -Math.PI / 2 + ((idx + (inner ? 0 : 0.5)) / cnt) * Math.PI * 2, rad = inner ? ring1 : ring1 + gs * 1.15;
                return <Glyph key={k} type={k} x={c.x + Math.cos(ang) * rad} y={c.y + Math.sin(ang) * rad} s={gs} n={c.buildings[k]} />;
              })}

              <text x={c.x} y={c.y + outer + 20 * ls} textAnchor="middle" className="cityname" fontSize={24 * ls}>{c.name}</text>
              <text x={c.x} y={c.y + outer + 20 * ls + 19 * ls} textAnchor="middle" className="citypop" fontSize={18 * ls}>{m ? m.text : fmtN(d.pop)}</text>
            </g>
          );
        })}

        {placing && cursor && (
          <g style={{ pointerEvents: 'none' }}>
            <circle cx={cursor.x} cy={cursor.y} r={26 * rs} fill={hoverInfo?.ok ? '#5cc8a1' : '#e46b6b'} fillOpacity=".25" stroke={hoverInfo?.ok ? '#5cc8a1' : '#e46b6b'} strokeWidth={3 * rs} strokeDasharray="8 6" />
            <text x={cursor.x} y={cursor.y - 38 * rs} textAnchor="middle" className="cityname" fontSize={22 * ls}>{hoverInfo?.ok ? E.terrainText(hoverInfo) : hoverInfo?.why}</text>
          </g>
        )}
      </svg>

      {/* overlays */}
      <div className="maplayers">
        {LAYERS.map(([id, l]) => (<button key={id} className={'lay' + (layer === id ? ' on' : '')} onClick={() => setLayer(id)}>{l}</button>))}
      </div>
      <div className="mapeffects">
        {g.effects.map((e, i) => (<span key={i} className={'chip ' + e.kind}>{EVENT_ICON[e.id] || '⚠️'} {e.label}{e.cityId && byId[e.cityId] ? ` · ${byId[e.cityId].name}` : ''} · {Math.ceil(e.months)}m</span>))}
      </div>
      <div className="mapzoom">
        <button onClick={() => zoomCenter(1.5)} title="Zoom in" aria-label="Zoom in">+</button>
        <button onClick={() => zoomCenter(1 / 1.5)} title="Zoom out" aria-label="Zoom out">−</button>
        <button onClick={() => setView({ cx: MAP.x0 + MAP.w / 2, cy: MAP.h / 2, z: 1 })} title="Show the whole continent" aria-label="Reset view">⌂</button>
      </div>
      <svg className="minimap" viewBox={`${MAP.x0} 0 ${MAP.w} ${MAP.h}`} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setView((v) => ({ ...v, cx: MAP.x0 + ((e.clientX - r.left) / r.width) * MAP.w, cy: ((e.clientY - r.top) / r.height) * MAP.h })); }}>
        <rect x={MAP.x0} width={MAP.w} height={MAP.h} fill="#0a1a2a" />{Object.values(NEIGHBOURS).map((n) => (<path key={n.name} d={NB_D[n.name]} fill={n.color} />))}<path d={LAND_D} fill="#2d4733" stroke="#6f9a74" strokeWidth="6" />
        {g.cities.map((c) => (<circle key={c.id} cx={c.x} cy={c.y} r="16" fill={ARCH[c.arch].color} />))}
        <rect x={x0} y={y0} width={vw} height={vh} fill="#ffffff" fillOpacity=".08" stroke="#fff" strokeWidth="8" />
      </svg>
      {hover && byId[hover.id] && (() => {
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
      })()}
      {placing && <div className="placebanner">Click the map to choose a site for the new city. Press Esc to cancel.</div>}
      <div className="maplegend">
        {layer === 'overview'
          ? (<><span><i style={{ background: '#4fa97a' }} /> link &lt;60%</span><span><i style={{ background: '#e8b45a' }} /> 60–90%</span><span><i style={{ background: '#e46b6b' }} /> saturated</span><span><i style={{ background: '#a78bfa' }} /> air route</span><span className="muted">Scroll to zoom, drag to pan. Zoom in to see buildings.</span></>)
          : (<><span><i className="heatbar" /> bad → good</span><span className="muted">{LAYER_HELP[layer]}</span></>)}
      </div>
    </div>
  );
}
