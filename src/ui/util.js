export const fmtN = (n) => {
  const a = Math.abs(n);
  if (a >= 1e12) return (n / 1e12).toFixed(2) + 'T';
  if (a >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return Math.round(n / 1e3) + 'k';
  return Math.round(n) + '';
};
export const fmtM = (m) => {
  const a = Math.abs(m), s = m < 0 ? '-' : '';
  return a >= 1e6 ? `${s}$${(a / 1e6).toFixed(2)}T` : a >= 1000 ? `${s}$${(a / 1000).toFixed(2)}B` : `${s}$${Math.round(a)}M`;
};
export const pct = (v, d = 0) => (v * 100).toFixed(d) + '%';
export const AGE_LABELS = ['0–14', '15–24', '25–44', '45–64', '65+'];
// Power: engine units are kW. Show GW above 1 GW, MW below.
export const fmtP = (kw) => {
  const gw = kw / 1e6;
  if (Math.abs(gw) >= 1) return gw.toFixed(2) + ' GW';
  return Math.round(kw / 1e3) + ' MW';
};
export const fmtU = (n) => (Math.abs(n) >= 100 ? fmtN(n) : String(+n.toFixed(1)));
