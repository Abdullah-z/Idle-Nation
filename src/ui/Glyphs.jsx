import React from 'react';

// Small animated building sprites, drawn in a -12..12 box and scaled by `s`.
export const GLYPH_ORDER = ['coal', 'gasplant', 'nuclear', 'fusion', 'solar', 'wind', 'offshorewind', 'hydro', 'geothermal', 'coalmine', 'oilwell', 'gaswell', 'uraniummine', 'factory', 'techpark', 'farm', 'port', 'airport', 'barracks', 'housing', 'university', 'hospital', 'school'];

const Smoke = ({ x, y, c = '#d3dae3', d = '' }) => <circle className={'smoke ' + d} cx={x} cy={y} r="2.8" fill={c} />;
const Wind = () => (
  <>
    <rect x="-1" y="-1" width="2" height="12" fill="#e8eef5" />
    <g transform="translate(0,-2)"><g className="spin"><circle r="9" fill="none" /><path d="M0,0L0,-10M0,0L8.7,5M0,0L-8.7,5" stroke="#f3f7fb" strokeWidth="2" strokeLinecap="round" /></g></g>
  </>
);

const SHAPES = {
  factory: () => (<><rect x="-10" y="-2" width="20" height="11" fill="#c97b57" stroke="#2a1c14" /><rect x="-8" y="-10" width="4" height="9" fill="#9b5b3f" /><rect x="2" y="-8" width="4" height="7" fill="#9b5b3f" /><Smoke x="-6" y="-12" /><Smoke x="4" y="-10" d="d2" /></>),
  coal: () => (<><rect x="-9" y="1" width="18" height="8" fill="#5b616a" stroke="#1d2126" /><rect x="-5" y="-12" width="4" height="14" fill="#7c838d" /><rect x="2" y="-9" width="4" height="11" fill="#7c838d" /><Smoke x="-3" y="-13" c="#8f96a0" /><Smoke x="4" y="-10" c="#8f96a0" d="d2" /></>),
  gasplant: () => (<><rect x="-9" y="0" width="18" height="9" fill="#6aa6e8" stroke="#1c3550" /><rect x="-2" y="-8" width="4" height="9" fill="#8fb8ea" /><path className="glow" d="M0,-9C-3,-13 0,-13 0,-17C3,-13 2,-11 0,-9Z" fill="#ff9a4d" /></>),
  nuclear: () => (<><path d="M-8,10Q-3,0-4,-9H4Q3,0 8,10Z" fill="#dfe4ea" stroke="#7d8793" /><Smoke x="0" y="-11" c="#f3f6fa" /><Smoke x="2" y="-9" c="#f3f6fa" d="d2" /></>),
  fusion: () => (<><circle r="9" fill="none" stroke="#a78bfa" strokeWidth="3" /><circle className="glow" r="4" fill="#d8ccff" /></>),
  solar: () => (<><path d="M-11,8L-6,-3H-1L-6,8Z" fill="#3b6ea8" stroke="#bcd5f0" strokeWidth=".8" /><path d="M-2,8L3,-3H8L3,8Z" fill="#3b6ea8" stroke="#bcd5f0" strokeWidth=".8" /><path d="M5,8L10,-3H12L8,8Z" fill="#3b6ea8" stroke="#bcd5f0" strokeWidth=".8" /></>),
  wind: Wind,
  offshorewind: () => (<><Wind /><path d="M-12,11q3,-3 6,0t6,0t6,0t6,0" fill="none" stroke="#6bb6ea" strokeWidth="1.6" /></>),
  hydro: () => (<><rect x="-11" y="-6" width="9" height="15" fill="#4f8fe8" opacity=".75" /><path d="M-2,-8H4L8,9H-2Z" fill="#9aa3ad" stroke="#4d5560" /><path d="M5,2V9M8,2V9" stroke="#bfe0ff" strokeWidth="1.4" /></>),
  geothermal: () => (<><rect x="-11" y="5" width="22" height="5" fill="#8a5a3c" /><circle cx="-6" cy="3" r="2" fill="#d9dde3" /><Smoke x="-6" y="0" c="#eef1f5" /><Smoke x="2" y="1" c="#eef1f5" d="d2" /><rect x="-1" y="-2" width="5" height="8" fill="#b9bfc7" /></>),
  farm: () => (<><rect x="-11" y="-1" width="22" height="4" fill="#6a8f43" /><rect x="-11" y="4" width="22" height="4" fill="#8a9a48" /><rect x="-11" y="9" width="22" height="3" fill="#4f7a3a" /><path d="M-9,-9L-4,-12L1,-9V-1H-9Z" fill="#b3523d" /></>),
  coalmine: () => (<><path d="M-11,9L-3,-8L5,9Z" fill="#555b63" /><rect x="-4" y="3" width="6" height="6" fill="#15181c" /><circle cx="7" cy="8" r="2.2" fill="#222" /><rect x="5" y="3" width="6" height="4" fill="#8a8f98" /></>),
  oilwell: () => (<><path d="M-6,10L0,-11L6,10Z" fill="none" stroke="#2b2f36" strokeWidth="2" /><g className="pump"><rect x="-11" y="-3" width="15" height="3" fill="#2b2f36" /></g><rect x="-12" y="10" width="24" height="2" fill="#7a5a36" /></>),
  gaswell: () => (<><path d="M-9,10A9,9 0 0 1 9,10Z" fill="#7aa9d8" stroke="#2c4a6a" /><path className="glow" d="M0,-1C-3,-5 0,-5 0,-10C3,-5 2,-3 0,-1Z" fill="#ff9a4d" /></>),
  uraniummine: () => (<><path d="M-10,10L0,-9L10,10Z" fill="#3a5a2c" stroke="#9be37a" /><circle className="glow" cx="0" cy="3" r="3" fill="#9be37a" /></>),
  port: () => (<><path d="M-9,9V-9H3V-3" fill="none" stroke="#e8b45a" strokeWidth="2.2" /><rect x="3" y="2" width="7" height="5" fill="#c9553d" /><path d="M-12,11q3,-3 6,0t6,0t6,0t6,0" fill="none" stroke="#6bb6ea" strokeWidth="1.6" /></>),
  airport: () => (<><rect x="-12" y="-1.5" width="24" height="3" fill="#3b4048" /><path d="M-9,0H9" stroke="#fff" strokeDasharray="2 3" /><path d="M0,-9L1.6,-3L7,0L1.6,1L0,6L-1.6,1L-7,0L-1.6,-3Z" fill="#e8eef5" transform="translate(0,-4) scale(.8)" /></>),
  techpark: () => (<><rect x="-10" y="-4" width="9" height="13" fill="#7c6bd1" /><rect x="0" y="-9" width="9" height="18" fill="#a78bfa" /><path d="M-8,-1H-3M-8,3H-3M2,-6H7M2,-2H7M2,2H7" stroke="#e9e3ff" strokeWidth="1.2" /></>),
  barracks: () => (<><rect x="-10" y="1" width="20" height="8" fill="#5c7054" stroke="#2c3a28" /><path d="M-6,1V-11" stroke="#d8dde4" strokeWidth="1.4" /><path d="M-6,-11H3L0,-8L3,-5H-6Z" fill="#e46b6b" /></>),
  housing: () => (<><path d="M-11,9V0L-5,-6L1,0V9Z" fill="#d9c7a7" /><path d="M1,9V2L6,-3L11,2V9Z" fill="#c9a98a" /><rect x="-7" y="3" width="3" height="6" fill="#6a4a36" /></>),
  university: () => (<><path d="M-11,-2L0,-10L11,-2Z" fill="#c9cfd8" /><rect x="-9" y="-2" width="18" height="11" fill="#e1e5eb" /><path d="M-5,-1V9M0,-1V9M5,-1V9" stroke="#8b93a0" strokeWidth="1.6" /></>),
  hospital: () => (<><rect x="-10" y="-9" width="20" height="18" fill="#f1f4f8" stroke="#aeb7c2" /><path d="M-2.5,-6V6M-6,0H6" stroke="#e46b6b" strokeWidth="4" /></>),
  school: () => (<><rect x="-10" y="-2" width="20" height="11" fill="#e8b45a" stroke="#7a5a1a" /><path d="M-2,-2V-11H6L3,-8L6,-5H-2" fill="#e46b6b" stroke="none" /></>),
};

export default function Glyph({ type, x, y, s, n = 1 }) {
  const Shape = SHAPES[type];
  if (!Shape) return null;
  return (
    <g transform={`translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${(s / 24).toFixed(3)})`}>
      <circle r="14" fill="#0b1118" opacity=".55" />
      <Shape />
      {n > 1 && <text x="9" y="16" className="gcount" textAnchor="middle">×{n}</text>}
    </g>
  );
}
