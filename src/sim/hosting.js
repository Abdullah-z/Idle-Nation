// Bidding for and hosting world events: football and cricket world cups, the Olympics and the Expo.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);

export const GAMES = {
  cricket: { name: 'Cricket World Cup', icon: '🏏', venues: 4, airports: 1, beds: 15000, prep: 36, fee: 40, prepCost: 260, revenue: 320, live: 1.5, boost: 1.5, rep: 7, approve: 5, cool: 60, gdpPc: 2800, desc: 'Six weeks of matches. The cheapest way to get the world to visit.' },
  fifa: { name: 'FIFA World Cup', icon: '⚽', venues: 6, airports: 1, beds: 30000, prep: 60, fee: 80, prepCost: 700, revenue: 900, live: 1.2, boost: 1.9, rep: 12, approve: 7, cool: 96, gdpPc: 4000, desc: 'The biggest single sporting event. Needs a national stadium and several grounds.' },
  expo: { name: 'World Expo', icon: '🎡', convention: 1, airports: 1, beds: 40000, prep: 48, fee: 100, prepCost: 1300, revenue: 1400, live: 6, boost: 1.5, rep: 14, approve: 6, cool: 96, gdpPc: 6000, desc: 'Six months of pavilions and trade deals. Needs an expo and convention centre.' },
  olympics: { name: 'Olympic Games', icon: '🏅', venues: 9, airports: 1, metro: 1, beds: 60000, prep: 84, fee: 150, prepCost: 2600, revenue: 2400, live: 1, boost: 2.6, rep: 20, approve: 10, cool: 120, gdpPc: 8000, desc: 'The summit of prestige. Needs a stadium, many venues, a metro, an airport and tens of thousands of beds.' },
};
export const GIDS = Object.keys(GAMES);

export function initHost(g) { g.host = { st: {}, cool: {}, boost: 1, legacy: 0, hist: [] }; for (const k of GIDS) { g.host.st[k] = { state: 'idle', left: 0 }; g.host.cool[k] = 0; } }
export function repairHost(g) {
  if (!g.host) return initHost(g);
  const h = g.host; h.st = h.st || {}; h.cool = h.cool || {}; h.hist = h.hist || []; h.boost ??= 1; h.legacy ??= 0;
  for (const k of GIDS) { h.st[k] = h.st[k] || { state: 'idle', left: 0 }; h.cool[k] ??= 0; }
}

export const venues = (g) => sum(g.cities.map((c) => (c.buildings.stadium || 0) * 3 + (c.buildings.sports || 0)));
export const count = (g, k) => sum(g.cities.map((c) => c.buildings[k] || 0));
export function reqs(g, id) {
  const G = GAMES[id], out = [];
  if (G.venues) out.push({ label: 'Sports venues (stadium = 3, sports complex = 1)', have: venues(g), need: G.venues });
  if (G.convention) out.push({ label: 'Expo & convention centre', have: count(g, 'convention'), need: G.convention });
  if (G.metro) out.push({ label: 'Metro system', have: count(g, 'metro'), need: G.metro });
  out.push({ label: 'Airports', have: count(g, 'airport'), need: G.airports });
  out.push({ label: 'Tourist beds', have: Math.round(g.tour?.now?.cap || 0), need: G.beds });
  out.forEach((r) => (r.ok = r.have >= r.need));
  return out;
}
export const metFrac = (g, id) => { const r = reqs(g, id); return r.filter((x) => x.ok).length / r.length; };
export const bidFee = (g, id, CL) => Math.round(GAMES[id].fee * Math.max(0.85, CL));
export const prepCost = (g, id, CL) => Math.round(GAMES[id].prepCost * Math.max(0.85, CL));
export const monthlySpend = (g, CL) => sum(GIDS.map((k) => (g.host.st[k].state === 'prep' ? prepCost(g, k, CL) / GAMES[k].prep : 0)));
export const winChance = (g, id) => {
  const rel = g.world ? sum(Object.values(g.world.c).map((c) => c.rel)) / Math.max(1, Object.keys(g.world.c).length) : 0;
  return clamp(0.25 + (g.tour?.rep || 30) / 220 + rel / 450 + 0.25 * metFrac(g, id) + (g.stats.hdi - 0.6) * 0.3, 0.15, 0.88);
};

export function bid(g, id, CL) {
  const G = GAMES[id], st = g.host.st[id];
  if (st.state !== 'idle') return 'Already under way';
  if (g.host.cool[id] > 0) return `Not available for ${Math.ceil(g.host.cool[id] / 12)} more years`;
  if (g.stats.gdpPc < G.gdpPc) return `Bidders must be richer: income per person $${G.gdpPc}+`;
  const fee = bidFee(g, id, CL); if (g.treasury < fee) return `Needs $${fee}M`;
  g.treasury -= fee; st.state = 'bidding'; st.left = 6;
  return null;
}
export function withdraw(g, id) {
  const st = g.host.st[id];
  if (st.state !== 'prep' && st.state !== 'bidding') return 'Nothing to withdraw';
  if (st.state === 'prep') { g.tour.rep = Math.max(5, g.tour.rep - 10); g.approval = Math.max(0, g.approval - 3); }
  st.state = 'idle'; g.host.cool[id] = 24; return null;
}

export function hostTick(g, dt, ctx) {
  const h = g.host; let boost = 1;
  for (const id of GIDS) {
    const G = GAMES[id], st = h.st[id];
    h.cool[id] = Math.max(0, h.cool[id] - dt);
    if (st.state === 'bidding') {
      st.left -= dt;
      if (st.left <= 0) {
        if (ctx.rnd() < winChance(g, id)) { st.state = 'prep'; st.left = G.prep; ctx.logEv(g, `${G.icon} Aurelia wins the right to host the ${G.name}! It will take place in ${Math.round(G.prep / 12)} years. Get the venues ready.`, 'good'); g.approval = Math.min(100, g.approval + 3); }
        else { st.state = 'idle'; h.cool[id] = 18; ctx.logEv(g, `${G.icon} Our bid for the ${G.name} was rejected. The bid fee is lost.`, 'warn'); }
      }
    } else if (st.state === 'prep') {
      const before = st.left; st.left -= dt;
      for (const m of [24, 12, 6]) if (before > m && st.left <= m && metFrac(g, id) < 1) ctx.logEv(g, `${G.icon} ${G.name} is ${m} months away and our venues are not ready.`, 'warn');
      if (st.left <= 0) {
        if (metFrac(g, id) >= 1) { st.state = 'live'; st.left = G.live; st.beds = g.tour?.now?.cap || 0; g.approval = Math.min(100, g.approval + G.approve); ctx.logEv(g, `${G.icon} The ${G.name} opens in Aurelia! The world is watching.`, 'good'); }
        else { st.state = 'idle'; h.cool[id] = 36; g.tour.rep = Math.max(5, g.tour.rep - 15); g.approval = Math.max(0, g.approval - 6); ctx.logEv(g, `${G.icon} Aurelia is stripped of the ${G.name}: the venues were not ready. A national humiliation.`, 'bad'); }
      }
    } else if (st.state === 'live') {
      st.left -= dt; boost = Math.max(boost, G.boost);
      if (st.left <= 0) {
        const earn = Math.round(G.revenue * Math.max(0.85, ctx.CL) * clamp(0.6 + 0.4 * (g.tour?.now?.cap || 0) / (G.beds * 1.4), 0.6, 1.4));
        g.treasury += earn; h.legacy += G.rep * 0.2; g.tour.rep = Math.min(100, g.tour.rep + G.rep);
        h.hist.unshift({ id, year: g.date.y, earn, cost: prepCost(g, id, ctx.CL) + bidFee(g, id, ctx.CL) });
        if (h.hist.length > 10) h.hist.length = 10;
        st.state = 'idle'; h.cool[id] = G.cool;
        ctx.logEv(g, `🏆 The ${G.name} ends in triumph. Ticket, TV and sponsorship income: $${earn}M. Tourism reputation soars.`, 'good');
      }
    }
  }
  h.boost = boost;
}
