// Parliament seats, coalitions, legislative votes and the cabinet.
import { FACTIONS, REFORMS, supportOf } from './politics.js';
import { COUNTRIES } from './world.js';
import { GOALS } from './campaign.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const FIDS = Object.keys(FACTIONS);
export const TOTAL = 100;

export const POSTS = {
  finance: { name: 'Finance Minister', icon: '💰', effect: 'Competence lifts tax collection (±2%) and lowers interest.' },
  defense: { name: 'Defense Minister', icon: '🛡️', effect: 'Competence boosts military power (±8%) and cuts upkeep.' },
  interior: { name: 'Interior Minister', icon: '🚔', effect: 'Competence lowers crime and corruption.' },
  foreign: { name: 'Foreign Minister', icon: '🌐', effect: 'Competence cuts the cost of deals and improves relations.' },
};
export const PIDS = Object.keys(POSTS);
const TRAITS = {
  technocrat: { name: 'Technocrat', comp: 16, loyal: -10, integ: 0, note: 'Brilliant, but owes nobody anything.' },
  loyalist: { name: 'Party loyalist', comp: -10, loyal: 24, integ: 0, note: 'Reliable and obedient, rarely brilliant.' },
  fixer: { name: 'Fixer', comp: 6, loyal: 4, integ: -30, note: 'Gets things done. Asks no questions about money.' },
  idealist: { name: 'Idealist', comp: -4, loyal: -4, integ: 26, note: 'Incorruptible, but stubborn.' },
  veteran: { name: 'Veteran', comp: 8, loyal: 8, integ: 4, note: 'Decades of experience.' },
};
const FIRST = ['Amara', 'Tobias', 'Selene', 'Marcus', 'Ilya', 'Noor', 'Daria', 'Felix', 'Rania', 'Oskar', 'Lena', 'Kaito', 'Mira', 'Soren', 'Yusuf', 'Anika', 'Bruno', 'Cleo', 'Dmitri', 'Elena'];
const LAST = ['Valdez', 'Okafor', 'Lindqvist', 'Hartmann', 'Reyes', 'Nakamura', 'Petrov', 'Haddad', 'Moreau', 'Silva', 'Brandt', 'Kowalski', 'Mensah', 'Ferrari', 'Aziz', 'Novak', 'Costa', 'Ivanova', 'Roth', 'Tanaka'];
const FAC_FOR = { finance: ['business', 'liberals', 'labor'], defense: ['nats', 'liberals', 'business'], interior: ['nats', 'labor', 'liberals'], foreign: ['liberals', 'business', 'nats'] };

function candidate(g, post, rnd, fac) {
  const keys = Object.keys(TRAITS), tk = keys[Math.floor(rnd() * keys.length)], T = TRAITS[tk];
  const f = fac || FAC_FOR[post][Math.floor(rnd() * 3)];
  return {
    id: g.parl.nextId++, name: `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`, faction: f, trait: tk,
    comp: clamp(Math.round(48 + rnd() * 32 + T.comp), 20, 98), integ: clamp(Math.round(45 + rnd() * 40 + T.integ), 8, 98), loyal: clamp(Math.round(50 + rnd() * 20 + T.loyal), 15, 95), scandal: 0, months: 0,
  };
}
const refill = (g, post, rnd) => { g.parl.pool[post] = g.parl.pool[post] || []; while (g.parl.pool[post].length < 3) g.parl.pool[post].push(candidate(g, post, rnd)); };

function seatsFor(g, v, coal) {
  const w = {};
  for (const f of FIDS) w[f] = FACTIONS[f].w * Math.pow(0.25 + supportOf(g.pol.mood[f]), 1.5) * (coal.includes(f) ? 0.6 + v : 1.4 - v);
  const t = sum(Object.values(w)), raw = FIDS.map((f) => [f, (w[f] / t) * TOTAL]);
  const out = {}; let used = 0;
  for (const [f, r] of raw) { out[f] = Math.floor(r); used += out[f]; }
  raw.sort((a, b) => (b[1] % 1) - (a[1] % 1));
  for (let i = 0; used < TOTAL; i++, used++) out[raw[i % raw.length][0]]++;
  return out;
}

export function initParl(g, rnd = Math.random) {
  g.parl = { seats: {}, coalition: [], cabinet: {}, pool: {}, bill: null, cd: {}, nextId: 1, log: [] };
  const byW = FIDS.slice().sort((a, b) => FACTIONS[b].w - FACTIONS[a].w);
  g.parl.coalition = byW.slice(0, 2);
  g.parl.seats = seatsFor(g, 0.55, g.parl.coalition);
  for (const p of PIDS) { refill(g, p, rnd); g.parl.cabinet[p] = g.parl.pool[p].shift(); refill(g, p, rnd); }
}
export function repairParl(g, rnd = Math.random) {
  if (!g.parl || !g.pol) { if (g.pol) initParl(g, rnd); return; }
  const P = g.parl; P.seats = P.seats || seatsFor(g, 0.55, P.coalition || []); P.coalition = P.coalition || []; P.cabinet = P.cabinet || {}; P.pool = P.pool || {}; P.cd = P.cd || {}; P.nextId ??= 1;
  for (const p of PIDS) { refill(g, p, rnd); if (!P.cabinet[p]) P.cabinet[p] = P.pool[p].shift(); refill(g, p, rnd); }
}
export const coalitionSeats = (g) => sum(g.parl.coalition.map((f) => g.parl.seats[f] || 0));
export const hasMajority = (g) => coalitionSeats(g) > TOTAL / 2;
export const projectedSeats = (g, v) => seatsFor(g, v ?? 0.55, g.parl.coalition);

export function onElection(g, v) {
  g.parl.seats = seatsFor(g, v, g.parl.coalition);
  g.parl.log.unshift({ year: g.date.y, seats: { ...g.parl.seats }, coal: [...g.parl.coalition] }); if (g.parl.log.length > 6) g.parl.log.length = 6;
}
export function toggleCoalition(g, f) {
  const P = g.parl, p = g.pol, on = P.coalition.includes(f);
  if (on) { if (P.coalition.length <= 1) return 'You need at least one coalition partner.'; P.coalition = P.coalition.filter((x) => x !== f); p.off[f] -= 15; return null; }
  if (p.mood[f] < -35) return `${FACTIONS[f].name} refuse to join: they are too angry with you.`;
  if (p.pc < 12) return 'Needs 12 political capital.';
  p.pc -= 12; P.coalition.push(f); p.off[f] += 10; return null;
}

// ---- legislative votes
export function stance(g, bill, f) {
  if (bill.kind === 'reform') return clamp(REFORMS[bill.id].fac[f] ?? 0, -45, 45);
  if (bill.kind === 'tax') { const k = (bill.v - g.taxRate) / 0.03; return clamp(k * ({ business: -34, nats: -12, labor: 6, liberals: 4, greens: 2 }[f]), -50, 25); }
  if (bill.kind === 'war') { const hot = g.threat > 60 ? 14 : 0, soft = (bill.foe && bill.foe !== 'tessaly' ? -14 : 0) + (bill.goal === 'total' ? -8 : bill.goal === 'limited' ? 6 : 0); return soft + ({ nats: 38, business: -18, liberals: -34, labor: -14, greens: -30 }[f]) + hot; }
  return 0;
}
export function yesProb(g, bill, f) {
  const inC = g.parl.coalition.includes(f);
  return clamp(0.5 + stance(g, bill, f) / 80 + g.pol.mood[f] / 260 + (inC ? 0.2 : -0.05) + (bill.lobby?.[f] ? 0.3 : 0), 0.03, 0.97);
}
export function projection(g, bill) {
  const rows = FIDS.map((f) => ({ f, seats: g.parl.seats[f] || 0, p: yesProb(g, bill, f), inC: g.parl.coalition.includes(f), lobby: !!bill.lobby?.[f], stance: stance(g, bill, f) }));
  const yes = sum(rows.map((r) => r.seats * r.p));
  return { rows, yes, pass: yes > TOTAL / 2, margin: yes - TOTAL / 2 };
}
const billName = (g, b) => (b.kind === 'reform' ? REFORMS[b.id].name : b.kind === 'tax' ? `Raise income tax to ${Math.round(b.v * 100)}%` : `Declaration of war on ${COUNTRIES[b.foe || 'tessaly'].name} (${GOALS[b.goal || 'province'].name.toLowerCase()})`);
export const nameOf = billName;

export function draft(g, bill) {
  const P = g.parl; if (!P) return 'Parliament is not sitting.';
  if (P.cd[bill.kind + (bill.id || '')] > 0) return 'Parliament will not take this up again yet.';
  P.bill = { ...bill, lobby: {} };
  return null;
}
export function lobby(g, f) {
  const b = g.parl.bill; if (!b) return 'No bill.';
  if (b.lobby[f]) { delete b.lobby[f]; g.pol.pc += 8; return null; }
  if (g.pol.pc < 8) return 'Needs 8 political capital.';
  g.pol.pc -= 8; b.lobby[f] = true; return null;
}
export function withdrawBill(g) { for (const f in g.parl.bill?.lobby || {}) g.pol.pc += 8; g.parl.bill = null; return null; }
// returns {passed, text}; the caller applies the effect
export function holdVote(g, rnd) {
  const b = g.parl.bill; if (!b) return null;
  const pr = projection(g, b);
  let yes = 0;
  for (const r of pr.rows) yes += Math.round(r.seats * clamp(r.p + (rnd() - 0.5) * 0.12, 0, 1));
  const passed = yes > TOTAL / 2;
  g.parl.bill = null;
  if (!passed) { g.parl.cd[b.kind + (b.id || '')] = 3; g.pol.pc = Math.max(0, g.pol.pc - 6); g.approval = Math.max(0, g.approval - 1); }
  return { passed, yes, bill: b, text: `${passed ? 'PASSED' : 'DEFEATED'}: ${billName(g, b)} (${yes} to ${TOTAL - yes}).` };
}

// ---- cabinet
export const minister = (g, post) => g.parl?.cabinet?.[post] || null;
export const mEff = (g, post) => { const m = minister(g, post); return m ? (m.comp - 60) / 100 : -0.15; }; // -0.4 .. +0.4
export const cabinetCorruption = (g) => sum(PIDS.map((p) => { const m = minister(g, p); return m ? Math.max(0, (50 - m.integ) / 50) * 0.02 : 0; }));
export function appoint(g, post, id) {
  const P = g.parl, i = (P.pool[post] || []).findIndex((c) => c.id === id);
  if (i < 0) return 'Candidate not available';
  if (g.pol.pc < 6) return 'Needs 6 political capital.';
  g.pol.pc -= 6; const c = P.pool[post].splice(i, 1)[0];
  P.cabinet[post] = c; g.pol.off[c.faction] += 6;
  return null;
}
export function fire(g, post, rnd) {
  const P = g.parl, m = P.cabinet[post]; if (!m) return 'Vacant';
  if (g.pol.pc < 8) return 'Needs 8 political capital.';
  g.pol.pc -= 8;
  const inC = P.coalition.includes(m.faction);
  if (m.scandal > 0 && g.ach) g.ach.fireScandal = true;
  g.pol.off[m.faction] -= m.scandal > 0 ? 4 : inC ? 18 : 12;
  if (m.scandal > 0) g.approval = Math.min(100, g.approval + 2);
  P.cabinet[post] = null; refill(g, post, rnd); P.cabinet[post] = P.pool[post].shift(); refill(g, post, rnd);
  return null;
}

export function parlTick(g, dt, ctx) {
  const P = g.parl, { rnd, logEv } = ctx;
  for (const k in P.cd) P.cd[k] = Math.max(0, P.cd[k] - dt);
  for (const post of PIDS) {
    const m = P.cabinet[post]; if (!m) continue;
    m.months += dt;
    m.loyal = clamp(m.loyal + (g.pol.mood[m.faction] > 0 ? 0.5 : -0.9) * dt + (P.coalition.includes(m.faction) ? 0.2 * dt : -0.2 * dt), 0, 100);
    if (m.scandal > 0) { m.scandal -= dt; g.approval = Math.max(0, g.approval - 0.25 * dt); }
    else if (rnd() < ((60 - m.integ) / 60) * 0.006 * dt && m.integ < 60) {
      m.scandal = 8; g.approval = Math.max(0, g.approval - 3.5);
      logEv(g, `🕵️ Scandal: ${POSTS[post].name} ${m.name} is caught taking bribes. Consider firing them.`, 'bad');
    }
    if (m.loyal < 8 && rnd() < 0.05 * dt) {
      logEv(g, `${POSTS[post].name} ${m.name} resigns in protest, taking ${FACTIONS[m.faction].name} support with them.`, 'warn');
      g.pol.off[m.faction] -= 10; P.cabinet[post] = null; refill(g, post, rnd); P.cabinet[post] = P.pool[post].shift(); refill(g, post, rnd);
    }
  }
  crisisTick(g, dt, ctx);
  if (g.parl.bill && g.parl.bill.kind === 'war' && g.mil?.war) g.parl.bill = null;
}

// ---- political crises: no-confidence votes, impeachment, coups
export const MOTIONS = {
  noconf: { name: 'Vote of no confidence', icon: '🎭', cost: 15, act: 'Rally the coalition', text: 'The opposition has tabled a motion. If it carries, you face a snap election.' },
  impeach: { name: 'Impeachment trial', icon: '⚖️', cost: 20, act: 'Lobby senators', text: 'Parliament is trying to remove you. It needs two thirds against you.' },
  coup: { name: 'Coup rumours', icon: '🪖', cost: 20, act: 'Placate the generals', text: 'Officers are plotting. Raise approval, keep the army happy, or buy them off.' },
};
export function respondMotion(g) {
  const m = g.parl.motion; if (!m) return 'Nothing to respond to.';
  if (m.rally) return 'Already done.';
  const c = MOTIONS[m.kind].cost; if (g.pol.pc < c) return `Needs ${c} political capital.`;
  g.pol.pc -= c; m.rally = true; return null;
}
function crisisTick(g, dt, { rnd, logEv }) {
  const P = g.parl, p = g.pol; if (g.tick < 18) return;
  const coal = coalitionSeats(g), units = sum(Object.values(g.mil?.u || {}));
  const M = P.motion;
  if (!M) {
    const scand = PIDS.filter((k) => P.cabinet[k]?.scandal > 0).length;
    if (g.elections !== false && !P.cd.noconf && (coal <= 50 || g.approval < 30) && rnd() < (coal <= 50 ? 0.06 : 0.03) * dt) { P.motion = { kind: 'noconf', left: 3, rally: false }; logEv(g, '🎭 The opposition tables a vote of no confidence. You have three months to shore up your support.', 'bad'); }
    else if (!P.cd.impeach && (scand >= 2 || (g.corruption > 0.35 && g.approval < 30)) && rnd() < 0.05 * dt) { P.motion = { kind: 'impeach', left: 4, rally: false }; logEv(g, '⚖️ Parliament opens impeachment proceedings over corruption.', 'bad'); }
    else if (!P.cd.coup && g.approval < 28 && units >= 4 && ((P.cabinet.defense?.loyal ?? 0) < 45 || g.pol.mood.nats < -15) && rnd() < 0.04 * dt) { P.motion = { kind: 'coup', left: 3, rally: false }; logEv(g, '🪖 Rumours of a coup: senior officers are meeting in secret.', 'bad'); }
    return;
  }
  M.left -= dt; if (M.left > 1e-9) return;
  P.motion = null;
  if (M.kind === 'noconf') {
    const pr = clamp(0.5 + (50 - coal) / 25 - (M.rally ? 0.3 : 0) - (g.approval - 40) / 150, 0.03, 0.9);
    if (rnd() < pr) {
      logEv(g, '🎭 The no-confidence motion carries. Your government falls and a snap election is called.', 'bad');
      p.next = g.tick + 0.25; p.warned12 = 1; p.warned3 = 1; g.approval = Math.max(0, g.approval - 3);
    } else { logEv(g, '🎭 You survive the vote of no confidence.', 'good'); if (g.ach) g.ach.survivedNoConf = true; g.approval = Math.min(100, g.approval + 2); P.cd.noconf = 24; }
  } else if (M.kind === 'impeach') {
    let against = 0; for (const f of FIDS) against += (P.seats[f] || 0) * clamp(0.5 - p.mood[f] / 150 - (P.coalition.includes(f) ? 0.3 : 0), 0, 1);
    against += (rnd() - 0.5) * 8 - (M.rally ? 14 : 0);
    if (against >= 67) { g.status = 'lost'; g.lostReason = `Impeached. ${Math.round(against)} of 100 members voted to remove you from office.`; }
    else { logEv(g, `⚖️ You survive impeachment: only ${Math.round(against)} votes to convict, 67 were needed.`, 'good'); if (g.ach) g.ach.survivedImpeach = true; P.cd.impeach = 36; }
  } else if (M.kind === 'coup') {
    const loyal = P.cabinet.defense?.loyal ?? 20;
    const pr = clamp(0.4 + (30 - g.approval) / 60 - (M.rally ? 0.45 : 0) - loyal / 400, 0.04, 0.9);
    if (rnd() < pr) { g.status = 'lost'; g.lostReason = 'Military coup. Tanks in the capital at dawn: the generals have taken power.'; }
    else { logEv(g, '🪖 The coup plot fizzles out.', 'good'); P.cd.coup = 36; g.approval = Math.min(100, g.approval + 3); }
  }
}
export { TRAITS, COUNTRIES };
