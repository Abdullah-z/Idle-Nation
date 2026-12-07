// World commodity prices and a breakdown of every trade flow (for tables and Sankey charts).
import { FUELS, CONST } from './data.js';
import { COUNTRIES, IDS, demandShare } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const gauss = (rnd) => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());

// beta = how strongly the world business cycle moves the price; vol = monthly noise
export const COMMODITIES = {
  oil: { name: 'Oil', icon: '🛢️', color: '#c9955a', beta: 2.6, vol: 0.05 },
  gas: { name: 'Natural gas', icon: '🔥', color: '#6aa6e8', beta: 2.0, vol: 0.05 },
  coal: { name: 'Coal', icon: '⚫', color: '#9aa3ad', beta: 1.6, vol: 0.035 },
  uranium: { name: 'Uranium', icon: '☢️', color: '#9be37a', beta: 0.6, vol: 0.025 },
  ore: { name: 'Iron ore', icon: '⛏️', color: '#b5654a', beta: 2.4, vol: 0.04 },
  cement: { name: 'Cement', icon: '🧱', color: '#b8b09a', beta: 1.0, vol: 0.02 },
  minerals: { name: 'Rare minerals', icon: '💎', color: '#7fd0d6', beta: 1.8, vol: 0.05 },
  timber: { name: 'Timber', icon: '🪵', color: '#8f7a4e', beta: 1.3, vol: 0.03 },
  copper: { name: 'Copper', icon: '🟠', color: '#d08a4f', beta: 2.2, vol: 0.045 },
  steel: { name: 'Steel', icon: '🔩', color: '#8fa3b8', beta: 1.8, vol: 0.03 },
  chemicals: { name: 'Chemicals', icon: '🧪', color: '#b58be0', beta: 1.5, vol: 0.03 },
  textiles: { name: 'Textiles', icon: '🧵', color: '#e08bb5', beta: 0.9, vol: 0.02 },
  chips: { name: 'Microchips', icon: '🔲', color: '#5fd0a0', beta: 1.6, vol: 0.06 },
  machinery: { name: 'Machinery', icon: '⚙️', color: '#e0b05f', beta: 1.4, vol: 0.02 },
  food: { name: 'Food', icon: '🌾', color: '#7bc96f', beta: 0.8, vol: 0.04 },
  goods: { name: 'Manufactures', icon: '🏭', color: '#e8805a', beta: 1.2, vol: 0.012 },
};
export const CIDS = Object.keys(COMMODITIES);

export function initTrade(g) {
  g.trade = { lp: {}, px: {}, hist: {}, flow: [], tick: 0 };
  for (const k of CIDS) { g.trade.lp[k] = 0; g.trade.px[k] = 1; g.trade.hist[k] = []; }
  g.trade.bal = [];
}
export function repairTrade(g) {
  if (!g.trade) return initTrade(g);
  const t = g.trade; t.lp = t.lp || {}; t.px = t.px || {}; t.hist = t.hist || {}; t.bal = t.bal || [];
  for (const k of CIDS) { t.lp[k] ??= 0; t.px[k] ??= 1; t.hist[k] = t.hist[k] || []; }
  if (g.foodExport === undefined) g.foodExport = true;
}
export function tradeTick(g, dt, ctx) {
  const t = g.trade, wc = g.world?.cycle || 0;
  const monthEdge = Math.floor(g.tick + 1e-9) > Math.floor(g.tick - dt + 1e-9);
  for (const k of CIDS) {
    const C = COMMODITIES[k];
    t.lp[k] += (-0.05 * t.lp[k] + C.beta * 0.05 * wc) * dt + C.vol * gauss(ctx.rnd) * Math.sqrt(dt);
    t.lp[k] = clamp(t.lp[k], -0.6, 0.75);
    t.px[k] = Math.exp(t.lp[k]);
    if (monthEdge) { t.hist[k].push(+t.px[k].toFixed(3)); if (t.hist[k].length > 120) t.hist[k].shift(); }
  }
  // occasional supply shocks
  if (ctx.rnd() < 0.006 * dt * 4) {
    const k = CIDS[Math.floor(ctx.rnd() * CIDS.length)], up = ctx.rnd() < 0.5, C = COMMODITIES[k];
    t.lp[k] = clamp(t.lp[k] + (up ? 0.28 : -0.25), -0.6, 0.75);
    ctx.logEv(g, `${C.icon} World ${C.name.toLowerCase()} prices ${up ? 'jump' : 'slump'} on ${up ? 'supply worries' : 'a glut'}.`, (up ? 'warn' : 'info'));
  }
  if (monthEdge && g.R) {
    t.bal.push(+(((g.R.exportsTotal || 0) - (g.R.importCost || 0))).toFixed(1)); if (t.bal.length > 120) t.bal.shift();
  }
}

// Who buys / sells each item: weight by market size, relations and deals; embargoed partners drop out.
function shares(g, item, exporting) {
  const w = {}; let tot = 0;
  for (const id of IDS) {
    const c = g.world?.c?.[id], k = COUNTRIES[id];
    if (!c || c.deal === 'embargo') { w[id] = 0; continue; }
    let v = demandShare(id) * (1 + c.rel / 250) * (c.deal === 'fta' || c.deal === 'ally' ? 1.35 : 1);
    if (!exporting) {
      const strong = { oil: 'oil', gas: 'oil', coal: 'oil', uranium: 'tech', minerals: 'tech', cement: 'industry', veh: 'industry', ore: 'industry', food: 'agri', goods: 'industry', energy: 'oil' }[item];
      if (k.asset === strong) v *= 3.2;
      if (k.asset === 'finance') v *= 0.4;
    } else if (item === 'tourism' || item === 'services') v *= k.asset === 'finance' || k.asset === 'tech' ? 1.4 : 1;
    w[id] = v; tot += v;
  }
  if (tot <= 0) return {};
  for (const id in w) w[id] /= tot;
  return w;
}

// Flat list of trade flows, $M per month
export function tradeFlows(g) {
  const R = g.R || {}, out = { exp: [], imp: [] };
  let manu = 0, tech = 0;
  for (const c of g.cities) {
    const v = ((c.d.goodsShipped || 0) * CONST.goodsPrice * (g.trade?.px.goods || 1)) / 1e6 * (R.goodsPriceMult || 1);
    if (c.arch === 'tech' || (c.buildings.techpark || 0) + (c.buildings.datacenter || 0) > 1) tech += v * 0.5, manu += v * 0.5; else manu += v;
  }
  const gm = manu + tech, scale = gm > 0 ? Math.max(0, (R.exports || 0) - (R.vehExport || 0)) / gm : 0;
  const E = (id, name, color, value) => { if (value > 0.05) out.exp.push({ id, name, color, value, item: id }); };
  E('goods', 'Manufactures', COMMODITIES.goods.color, manu * scale);
  E('techg', 'Tech products', '#a78bfa', tech * scale);
  E('veh', 'Vehicles', '#e0b060', R.vehExport || 0);
  E('food', 'Food', COMMODITIES.food.color, R.foodExports || 0);
  for (const f in FUELS) E(f, COMMODITIES[f]?.name || FUELS[f].name, COMMODITIES[f]?.color || '#999', R.fuel?.[f]?.expIncome || 0);
  E('services', 'Services', '#4fb3e8', R.services || 0);
  E('tourism', 'Tourism', '#f2a65a', R.tourism || 0);
  E('air', 'Transport', '#8ad0f0', R.air || 0);
  const I = (id, name, color, value) => { if (value > 0.05) out.imp.push({ id, name, color, value, item: id }); };
  I('veh', 'Vehicles', '#e0b060', R.vehImport || 0);
  I('food', 'Food', COMMODITIES.food.color, R.foodImportCost || 0);
  I('energy', 'Electricity', '#e8c15a', R.energyImportCost || 0);
  for (const f in FUELS) I(f, COMMODITIES[f]?.name || FUELS[f].name, COMMODITIES[f]?.color || '#999', R.fuel?.[f]?.impCost || 0);
  return out;
}

// links between items and partner countries, for the Sankey
export function tradeSankey(g) {
  const fl = tradeFlows(g), nodes = [], links = [];
  const seen = new Set();
  const node = (id, name, col, color) => { if (!seen.has(id)) { seen.add(id); nodes.push({ id, name, col, color }); } };
  const partnerColor = '#6b7a8d';
  for (const e of fl.exp) {
    node('x:' + e.id, e.name, 0, e.color);
    const sh = shares(g, e.item === 'techg' ? 'goods' : e.item, true);
    for (const id in sh) if (sh[id] * e.value > 0.04) { node('p:' + id, COUNTRIES[id].icon + ' ' + COUNTRIES[id].name, 1, partnerColor); links.push({ s: 'x:' + e.id, t: 'p:' + id, v: e.value * sh[id], color: e.color }); }
  }
  return { nodes, links, total: sum(fl.exp.map((e) => e.value)) };
}
export function importSankey(g) {
  const fl = tradeFlows(g), nodes = [], links = [], seen = new Set();
  const node = (id, name, col, color) => { if (!seen.has(id)) { seen.add(id); nodes.push({ id, name, col, color }); } };
  for (const e of fl.imp) {
    const sh = shares(g, e.item, false);
    for (const id in sh) if (sh[id] * e.value > 0.04) { node('p:' + id, COUNTRIES[id].icon + ' ' + COUNTRIES[id].name, 0, '#6b7a8d'); node('m:' + e.id, e.name, 1, e.color); links.push({ s: 'p:' + id, t: 'm:' + e.id, v: e.value * sh[id], color: e.color }); }
  }
  return { nodes, links, total: sum(fl.imp.map((e) => e.value)) };
}

// revenue -> treasury -> spending
export function budgetSankey(g) {
  const R = g.R, nodes = [], links = [];
  const node = (id, name, col, color) => nodes.push({ id, name, col, color });
  const add = (s, t, v, color) => { if (v > 0.5) links.push({ s, t, v, color }); };
  const inc = [['tax', 'Taxes', R.tax, '#5cc8a1'], ['exp', 'Exports', R.exports + R.fuelExports + (R.foodExports || 0), '#e8805a'], ['svc', 'Services & air', R.services + R.air, '#4fb3e8'], ['tour', 'Tourism', R.tourism, '#f2a65a'], ['corp', 'Companies', R.corp, '#a78bfa'], ['inv', 'Investments', (R.swf || 0) + (R.finc || 0), '#e8c15a'], ['tar', 'Tariffs', R.tariff || 0, '#9aa3ad'], ['lau', 'Launch fees', R.spaceRev || 0, '#9b8cff']];
  const pen = R.pensions + (R.ubi || 0), oth = pen + R.importCost + R.upkeep + R.interest + (R.milUpkeep || 0) + (R.fundContrib || 0) + (R.hostSpend || 0) + (R.spaceSpend || 0);
  const exp = [['min', 'Ministries & admin', Math.max(0, R.expense - oth), '#e46b6b'], ['pen', 'Pensions & benefits', pen, '#d98ab0'], ['mil', 'Armed forces', R.milUpkeep || 0, '#c0504d'], ['imp', 'Imports', R.importCost, '#c9955a'], ['upk', 'Upkeep', R.upkeep, '#8a98aa'], ['fnd', 'Disaster fund', R.fundContrib || 0, '#6aa6e8'], ['host', 'Hosting events', R.hostSpend || 0, '#f2a65a'], ['spc', 'Space program', R.spaceSpend || 0, '#9b8cff'], ['int', 'Interest', R.interest, '#b04a4a'], ['prj', 'Building projects', R.projectSpend || 0, '#5b8def']];
  for (const [id, name, v, c] of inc) if (v > 0.5) { node('i:' + id, name, 0, c); add('i:' + id, 'tr', v, c); }
  node('tr', 'Treasury', 1, '#dfe6ee');
  const spend = sum(exp.map((e) => e[2])), earn = sum(inc.map((e) => Math.max(0, e[2])));
  if (spend > earn) { node('i:def', 'Drawn from reserves', 0, '#e46b6b'); add('i:def', 'tr', spend - earn, '#e46b6b'); }
  for (const [id, name, v, c] of exp) if (v > 0.5) { node('o:' + id, name, 2, c); add('tr', 'o:' + id, v, c); }
  if (earn > spend) { node('o:sav', 'Saved', 2, '#5cc8a1'); add('tr', 'o:sav', earn - spend, '#5cc8a1'); }
  return { nodes, links };
}
