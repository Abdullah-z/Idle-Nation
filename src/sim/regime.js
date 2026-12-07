import { FUELS } from './data.js';
// Forms of government: republic (the default, see parliament.js), kingdom and one-party planned economy.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const rev = (g) => Math.max(150, g.R?.revenue || 300);

export const GOVS = {
  republic: { name: 'Republic', icon: '🏛️', blurb: 'Parliament, a cabinet and (optionally) elections. Bills need votes.' },
  kingdom: { name: 'Kingdom', icon: '👑', blurb: 'You are the monarch. Rule by decree, but four noble houses hold the land and the swords. Keep them loyal, secure an heir, and keep the crown legitimate.' },
  socialist: { name: 'Planned state', icon: '☭', blurb: 'One-party state with five-year plans. The state sets quotas for steel, chemicals and more. Meet them and you thrive; fall short and you face purges, black markets and a restless party.' },
};
export const isRepublic = (g) => !g.gov || g.gov === 'republic';

// ---------------------------------------------------------------- kingdom
const TRAITS = {
  wise: { n: 'Wise', legit: 4, loyal: 0.4, d: 'steadies the realm' },
  warlike: { n: 'Warlike', legit: 0, loyal: 0, d: 'loved by the army, feared by the court' },
  cruel: { n: 'Cruel', legit: -4, loyal: -0.8, d: 'houses grow nervous' },
  frail: { n: 'Frail', legit: -2, loyal: 0, d: 'may die young' },
  charming: { n: 'Charming', legit: 3, loyal: 0.3, d: 'a favourite of the court' },
  grasping: { n: 'Grasping', legit: -1, loyal: -0.4, d: 'taxes the nobles harder' },
};
const TKEYS = Object.keys(TRAITS);
const HOUSES = [
  { id: 'varn', name: 'House Varn', seat: 'the northern marches', power: 26, trait: 'martial' },
  { id: 'alder', name: 'House Aldermere', seat: 'the river lands', power: 28, trait: 'wealthy' },
  { id: 'corv', name: 'House Corvane', seat: 'the coast', power: 24, trait: 'scheming' },
  { id: 'strand', name: 'House Strand', seat: 'the high pastures', power: 22, trait: 'pious' },
];
const NAMES = ['Aurel', 'Cassian', 'Maren', 'Tavian', 'Odile', 'Lucan', 'Isaura', 'Dorian', 'Selene', 'Corin', 'Alaric', 'Mirela'];
const pickName = (rnd) => NAMES[Math.floor(rnd() * NAMES.length)];

function initKingdom(g, rnd) {
  g.reg = {
    gov: 'kingdom', legit: 62, lowLegit: 0, regency: 0, cd: {},
    king: { name: 'Aurel', age: 38, trait: 'wise' },
    heir: { name: 'Maren', age: 9, trait: TKEYS[Math.floor(rnd() * TKEYS.length)] },
    heirDue: 0, dynasty: 1,
    houses: HOUSES.map((h) => ({ ...h, loyal: 55 + Math.round(rnd() * 15), rebel: false, rebelFor: 0, favour: 0 })),
  };
}

export const avgLoyal = (g) => mean(g.reg.houses.map((h) => h.loyal));
export const rebelPower = (g) => g.reg.houses.reduce((a, h) => a + (h.rebel ? h.power : 0), 0);

function succession(g, ctx, why) {
  const r = g.reg, k = r.king;
  logEv(ctx, `👑 King ${k.name} ${why}.`, 'bad');
  if (!r.heir) {
    r.legit = Math.max(0, r.legit - 25);
    for (const h of r.houses) h.loyal = clamp(h.loyal - 18, 0, 100);
    const h = r.houses[Math.floor(ctx.rnd() * r.houses.length)]; h.rebel = true; h.rebelFor = 0;
    logEv(ctx, `⚔ No heir. ${h.name} claims the throne and raises its banners. A new line takes the crown: ${pickName(ctx.rnd)}.`, 'bad');
    r.king = { name: pickName(ctx.rnd), age: 30 + Math.floor(ctx.rnd() * 15), trait: TKEYS[Math.floor(ctx.rnd() * TKEYS.length)] };
    r.dynasty++;
    return;
  }
  const hr = r.heir; r.king = hr; r.heir = null; r.dynasty += 0;
  if (hr.age < 16) {
    r.regency = (16 - hr.age) * 12; r.legit = Math.max(0, r.legit - 12);
    for (const h of r.houses) h.loyal = clamp(h.loyal - 10, 0, 100);
    logEv(ctx, `The crown passes to ${hr.name}, aged ${Math.floor(hr.age)}. A regency governs for ${Math.round(r.regency / 12)} years and the houses circle.`, 'warn');
  } else {
    r.legit = clamp(r.legit - 3 + TRAITS[hr.trait].legit, 0, 100);
    logEv(ctx, `The crown passes to ${hr.name} (${TRAITS[hr.trait].n.toLowerCase()}). The succession is calm.`, 'good');
  }
}

function kingdomTick(g, dt, ctx) {
  const r = g.reg, k = r.king, rnd = ctx.rnd;
  for (const key in r.cd) r.cd[key] = Math.max(0, r.cd[key] - dt);
  k.age += dt / 12; if (r.heir) r.heir.age += dt / 12;
  if (r.regency > 0) r.regency = Math.max(0, r.regency - dt);
  // birth of an heir
  if (r.heirDue > 0) {
    r.heirDue -= dt;
    if (r.heirDue <= 0 && !r.heir) { r.heir = { name: pickName(rnd), age: 0, trait: TKEYS[Math.floor(rnd() * TKEYS.length)] }; r.legit = Math.min(100, r.legit + 6); logEv(ctx, `👑 An heir is born: ${r.heir.name}, ${TRAITS[r.heir.trait].n.toLowerCase()}. The realm celebrates.`, 'good'); r.heirDue = 0; }
  }
  // death of the king
  const old = Math.max(0, k.age - 58) * 0.0016 + (k.trait === 'frail' ? 0.0012 : 0.0002);
  if (rnd() < old * dt) { succession(g, ctx, k.age > 60 ? 'dies of old age' : 'dies suddenly'); return; }
  // the houses
  const ruler = TRAITS[k.trait], regPen = r.regency > 0 ? 0.6 : 0;
  const tax = g.taxRate || 0.22;
  for (const h of r.houses) {
    const drift = (r.legit - 50) / 30 + ruler.loyal - (tax - 0.22) * 25 - h.power * 0.025 - regPen + (g.mil?.war ? 0.1 : 0) + (h.favour > 0 ? 0.5 : 0);
    h.loyal = clamp(h.loyal + drift * dt + (rnd() - 0.5) * 1.4 * dt, 0, 100);
    h.favour = Math.max(0, h.favour - dt);
    if (!h.rebel && h.loyal < 20 && rnd() < (0.05 + (20 - h.loyal) * 0.01) * dt) {
      h.rebel = true; h.rebelFor = 0; r.legit = Math.max(0, r.legit - 4);
      logEv(ctx, `⚔ ${h.name} of ${h.seat} rises in revolt. Their lands stop paying tax. Crush or appease them.`, 'bad');
    }
    if (h.rebel && h.loyal > 50) { h.rebel = false; h.rebelFor = 0; logEv(ctx, `${h.name} lays down its arms and returns to the fold.`, 'good'); }
    if (h.rebel) { h.rebelFor += dt; g.approval = Math.max(0, g.approval - 0.05 * dt * h.power / 25); }
  }
  // legitimacy
  const target = 22 + 0.34 * avgLoyal(g) + 0.2 * g.approval + (r.heir ? 6 : -7) + ruler.legit - (r.regency > 0 ? 8 : 0) - 0.5 * rebelPower(g) + (g.status === 'running' && (g.stats?.hdi || 0) > 0.8 ? 3 : 0);
  r.legit = clamp(r.legit + (target - r.legit) * 0.07 * dt, 0, 100);
  r.lowLegit = r.legit < 12 ? r.lowLegit + dt : Math.max(0, r.lowLegit - dt);
  const rp = rebelPower(g), longest = Math.max(0, ...r.houses.map((h) => (h.rebel ? h.rebelFor : 0)));
  if (r.lowLegit >= 6) { g.status = 'lost'; g.lostReason = 'Deposed. With no legitimacy left, the court and the army turned on the crown.'; }
  else if (rp >= 45 && longest >= 8) { g.status = 'lost'; g.lostReason = `Overthrown. The rebel houses hold ${Math.round(rp)}% of the realm's strength and marched on the palace.`; }
}

// ------------------------------------------------------------------ plan
export const PLAN_GOODS = ['cement', 'steel', 'chemicals', 'textiles', 'chips', 'machinery'];
export const PLAN_LEVELS = [
  { id: 'modest', name: 'Modest', grow: 0.15, reward: 2 },
  { id: 'standard', name: 'Standard', grow: 0.45, reward: 4 },
  { id: 'ambitious', name: 'Ambitious', grow: 1.0, reward: 8 },
];
const PLAN_MONTHS = 60;

function initSocialist(g) {
  g.reg = {
    gov: 'socialist', black: 8, police: 1, cd: {}, planNo: 1,
    party: { hard: 55, reform: 50, army: 55 }, lowParty: 0,
    plan: null, history: [],
  };
  // a planned state starts with state heavy industry already built in its industrial city
  const c = g.cities.find((x) => x.arch === 'industrial') || g.cities[0];
  if (c) for (const k of ['steelworks', 'chemplant', 'textilemill']) c.buildings[k] = Math.max(1, c.buildings[k] || 0);
}
function newPlan(g, level = 'standard') {
  const r = g.reg, F = g.R?.fuel || {}, L = PLAN_LEVELS.find((l) => l.id === level) || PLAN_LEVELS[1];
  const targets = {};
  const has = (f) => g.cities.some((c) => c.buildings[FUELS[f].plantId || FUELS[f].mineId] > 0);
  for (const f of PLAN_GOODS) {
    const X = F[f]; if (!X || !has(f)) continue;
    const base = Math.max(X.supply, X.demand * 0.6, 1);
    targets[f] = { target: +(base * (1 + L.grow)).toFixed(1), made: 0, n: 0, base: +base.toFixed(1) };
  }
  r.plan = { no: r.planNo, level: L.id, start: g.tick, end: g.tick + PLAN_MONTHS, targets, set: g.tick };
}
export const planProgress = (g) => {
  const p = g.reg.plan; if (!p) return { by: {}, total: 0, timeFrac: 0 };
  const by = {};
  for (const f in p.targets) { const t = p.targets[f]; by[f] = t.n ? (t.made / t.n) / t.target : 0; }
  const vals = Object.values(by);
  return { by, total: vals.length ? mean(vals.map((v) => Math.min(1.25, v))) : 0, timeFrac: clamp((g.tick - p.start) / PLAN_MONTHS, 0, 1) };
};
// What the plan target should look like by now: the line a plan has to follow
export const planPace = (g) => { const p = g.reg.plan; if (!p) return 1; const t = clamp((g.tick - p.start) / PLAN_MONTHS, 0, 1); return 0.55 + 0.45 * t; };

function socialistTick(g, dt, ctx) {
  const r = g.reg, F = g.R?.fuel || {}, rnd = ctx.rnd, P = r.party;
  for (const key in r.cd) r.cd[key] = Math.max(0, r.cd[key] - dt);
  if (!r.plan) newPlan(g, 'standard');
  const p = r.plan;
  // sample production
  for (const f in p.targets) { const X = F[f]; if (X) { const t = p.targets[f]; const recent = g.tick - p.start > 12 ? 0.08 : 0.2; t.made = t.n ? t.made * (1 - recent) + X.supply * recent * 1 : X.supply; t.n = 1; } }
  // shortages feed the black market; the police suppress it
  const goods = ['steel', 'chemicals', 'textiles', 'chips', 'machinery', 'cement'].map((f) => F[f]?.factor ?? 1);
  const shortage = 1 - mean(goods);
  const dBlack = shortage * 30 + (g.corruption - 0.25) * 12 - r.police * 2.2 - 0.6;
  r.black = clamp(r.black + dBlack * dt, 0, 100);
  // the party
  const pr = planProgress(g), onTrack = pr.total >= planPace(g);
  P.hard = clamp(P.hard + ((onTrack ? 0.4 : -0.5) + (r.police - 1) * 0.5 - (g.approval < 35 ? 0.1 : 0)) * dt, 0, 100);
  P.reform = clamp(P.reform + ((r.black < 20 ? 0.3 : -0.4) + ((g.stats?.hdi || 0.6) - 0.65) * 1.2 + ((F.textiles?.factor ?? 1) < 0.9 ? -0.3 : 0.15) - (r.police - 1) * 0.5) * dt, 0, 100);
  P.army = clamp(P.army + ((g.budget?.defense ?? 1) - 1) * 1.2 * dt + (g.mil?.war ? -0.2 : 0.1) * dt - 0.1 * dt, 0, 100);
  const worst = Math.min(P.hard, P.reform, P.army);
  r.lowParty = worst < 15 ? r.lowParty + dt : Math.max(0, r.lowParty - dt * 0.5);
  if (r.lowParty >= 5) {
    const who = P.army === worst ? 'The generals' : P.reform === worst ? 'The reformers' : 'The hardliners';
    g.status = 'lost'; g.lostReason = `Ousted. ${who} took the party and the politburo voted you out.`;
    return;
  }
  // end of plan
  if (g.tick >= p.end - 1e-9) {
    const done = pr.total, L = PLAN_LEVELS.find((l) => l.id === p.level) || PLAN_LEVELS[1];
    r.history.push({ no: p.no, level: p.level, score: done, year: g.date.y });
    if (done >= 1) {
      const bonus = Math.round(rev(g) * L.reward);
      g.treasury += bonus; g.approval = Math.min(100, g.approval + 4); P.hard = clamp(P.hard + 10, 0, 100); P.reform = clamp(P.reform + 5, 0, 100);
      logEv(ctx, `☭ Plan ${p.no} fulfilled at ${Math.round(done * 100)}%. The politburo awards a bonus of $${bonus}M and the party is pleased.`, 'good');
      if (g.ach) g.ach.planDone = (g.ach.planDone || 0) + 1;
    } else if (done >= 0.75) {
      logEv(ctx, `☭ Plan ${p.no} ends at ${Math.round(done * 100)}%. Not a triumph, but the party lets it pass.`, 'info');
    } else {
      P.hard = clamp(P.hard + 8, 0, 100); P.reform = clamp(P.reform - 15, 0, 100);
      g.approval = Math.max(0, g.approval - 7); g.corruption = clamp(g.corruption + 0.04, 0, 1); r.black = clamp(r.black + 10, 0, 100);
      logEv(ctx, `☭ Plan ${p.no} failed at ${Math.round(done * 100)}%. The politburo orders purges of the managers and the black market flourishes.`, 'bad');
    }
    r.planNo++; newPlan(g, p.level);
  }
}

// --------------------------------------------------------------- hooks
export function initRegime(g, rnd) {
  if (g.reg && g.reg.gov === g.gov) return;
  if (g.gov === 'kingdom') initKingdom(g, rnd);
  else if (g.gov === 'socialist') initSocialist(g);
}
export const repairRegime = (g, rnd) => { if (!g.gov) g.gov = 'republic'; if (!isRepublic(g) && (!g.reg || g.reg.gov !== g.gov)) initRegime(g, rnd); };

export function regimeTick(g, dt, ctx) {
  if (isRepublic(g) || !g.reg) return;
  const c = { ...ctx, g };
  if (g.gov === 'kingdom') kingdomTick(g, dt, c);
  else socialistTick(g, dt, c);
}
// multiplier on tax revenue
export function taxMult(g) {
  if (isRepublic(g) || !g.reg) return 1;
  if (g.gov === 'kingdom') return (0.94 + 0.1 * avgLoyal(g) / 100) * (1 - 0.7 * rebelPower(g) / 100);
  return 1.08 * (1 - 0.35 * g.reg.black / 100);
}
export function policeCost(g) { return g.gov === 'socialist' && g.reg ? rev(g) * [0, 0.02, 0.05][g.reg.police] : 0; }
// extra production modifiers from the state economy
export function stateMods(g) { return g.gov === 'socialist' ? { goodsMult: 1.08, mineMult: 1.1, serviceMult: 0.94 } : null; }

// ------------------------------------------------------------- actions
function pay(g, cost) { if (g.treasury < cost) return `Needs $${Math.round(cost)}M.`; g.treasury -= cost; return null; }

export function regimeAct(g, op, arg, ctx) {
  const r = g.reg; if (!r) return 'Nothing to do here.';
  const R = rev(g), house = (id) => r.houses?.find((h) => h.id === id);
  if (g.gov === 'kingdom') {
    if (op === 'feast') {
      if (r.cd.feast > 0) return 'The court is still recovering from the last feast.';
      const e = pay(g, R * 0.6); if (e) return e;
      r.cd.feast = 12; r.legit = Math.min(100, r.legit + 6); for (const h of r.houses) h.loyal = clamp(h.loyal + 5, 0, 100);
      logEv(ctx, '👑 A great feast and tournament. The court is delighted.', 'good'); return null;
    }
    if (op === 'grant') {
      const h = house(arg); if (!h) return 'Unknown house.'; if (r.cd['g' + arg] > 0) return 'They were favoured recently.';
      const e = pay(g, R * 1.5); if (e) return e;
      r.cd['g' + arg] = 12; h.loyal = clamp(h.loyal + 22, 0, 100); h.favour = 12; h.power += 3;
      for (const o of r.houses) if (o !== h) { o.power = Math.max(8, o.power - 1); o.loyal = clamp(o.loyal - 2, 0, 100); }
      if (h.rebel && h.loyal > 45) { h.rebel = false; logEv(ctx, `${h.name} lays down arms in exchange for new lands.`, 'good'); }
      else logEv(ctx, `${h.name} receives lands and a title. They are pleased; their rivals are not.`, 'info');
      return null;
    }
    if (op === 'crush') {
      const h = house(arg); if (!h) return 'Unknown house.'; if (!h.rebel && h.loyal > 35) return 'They are not in revolt.';
      const e = pay(g, R * (0.8 + h.power / 20)); if (e) return e;
      const strength = (g.defense || 60) / 100 + (r.king.trait === 'warlike' ? 0.25 : 0) - h.power / 60 + (rebelPower(g) > h.power ? -0.15 : 0);
      if (ctx.rnd() < clamp(0.45 + strength * 0.5, 0.15, 0.9)) {
        h.rebel = false; h.rebelFor = 0; h.loyal = 40; h.power = Math.max(8, h.power - 6); r.legit = Math.min(100, r.legit + 4);
        for (const o of r.houses) if (o !== h) { o.loyal = clamp(o.loyal - 4, 0, 100); o.power += 2; }
        logEv(ctx, `⚔ ${h.name} is broken in the field. The other houses take note.`, 'good');
      } else { r.legit = Math.max(0, r.legit - 6); h.loyal = clamp(h.loyal - 5, 0, 100); logEv(ctx, `⚔ The royal army fails against ${h.name}. The crown looks weak.`, 'bad'); }
      return null;
    }
    if (op === 'marry') {
      if (r.heir) return 'There is already an heir.'; if (r.heirDue > 0) return 'A marriage is already under way.';
      const w = ctx.world, c = w?.c?.[arg]; const e = pay(g, R * 1.2); if (e) return e;
      r.heirDue = 10; if (c) c.rel = Math.min(100, c.rel + 25);
      logEv(ctx, `💍 A royal marriage is arranged${ctx.names?.[arg] ? ' with ' + ctx.names[arg] : ''}. An heir is expected within the year.`, 'good'); return null;
    }
    if (op === 'name') { // bless the heir: a small legitimacy boost
      if (!r.heir) return 'No heir.'; if (r.cd.bless > 0) return 'Already done recently.';
      const e = pay(g, R * 0.4); if (e) return e;
      r.cd.bless = 24; r.legit = Math.min(100, r.legit + 3); logEv(ctx, `The heir ${r.heir.name} is presented to the realm.`, 'good'); return null;
    }
  } else if (g.gov === 'socialist') {
    const P = r.party;
    if (op === 'level') {
      const L = PLAN_LEVELS.find((l) => l.id === arg); if (!L) return 'Unknown level.';
      if (g.tick - r.plan.set > 12) return 'The plan is fixed after its first year.';
      newPlan(g, arg); r.plan.start = r.plan.start; return null;
    }
    if (op === 'police') { r.police = clamp(arg, 0, 2); return null; }
    if (op === 'purge') {
      if (r.cd.purge > 0) return 'Too soon after the last purge.';
      r.cd.purge = 18; P.hard = clamp(P.hard + 15, 0, 100); P.reform = clamp(P.reform - 15, 0, 100);
      g.corruption = clamp(g.corruption - 0.03, 0, 1); g.approval = Math.max(0, g.approval - 2); r.black = Math.max(0, r.black - 8);
      logEv(ctx, '☭ A purge of unreliable cadres. Discipline rises, and so does fear.', 'warn'); return null;
    }
    if (op === 'thaw') {
      if (r.cd.thaw > 0) return 'Too soon after the last thaw.';
      r.cd.thaw = 18; P.reform = clamp(P.reform + 15, 0, 100); P.hard = clamp(P.hard - 10, 0, 100); g.approval = Math.min(100, g.approval + 3);
      logEv(ctx, '☭ A cultural thaw. Reformers cheer; hardliners mutter.', 'info'); return null;
    }
    if (op === 'army') {
      if (r.cd.army > 0) return 'The army has just been rewarded.';
      const e = pay(g, R * 1.2); if (e) return e;
      r.cd.army = 12; P.army = clamp(P.army + 18, 0, 100); logEv(ctx, '☭ Pay rises and medals for the generals.', 'info'); return null;
    }
    if (op === 'raid') {
      if (r.cd.raid > 0) return 'The militia is still deployed.';
      const e = pay(g, R * 0.5); if (e) return e;
      r.cd.raid = 6; r.black = Math.max(0, r.black - 20); P.reform = clamp(P.reform - 3, 0, 100); g.approval = Math.max(0, g.approval - 1);
      logEv(ctx, '☭ Militia raids shut down the worst black markets.', 'info'); return null;
    }
  }
  return 'Nothing happened.';
}

// the ctx given to regimeTick is { rnd, logEv }; logEv takes (g, text, kind), so adapt here
function logEv(ctx, text, kind) { ctx.logEv(ctx.g, text, kind); }
