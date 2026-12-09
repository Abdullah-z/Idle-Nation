// Extra advisor alerts: tourism, capacity upgrades, social services, growth levers and more.
import { growthDrivers } from './econ.js';
import { GIDS, GAMES, metFrac, reqs, bidFee, winChance } from './hosting.js';
import { PROVINCES } from './geo.js';
import { PROGRAMS, SIDS, isDone, unlocked } from './space.js';
import { debtGDP, rating, bondYield, imfAvailable, marketOpen, interest } from './debt.js';
import { rivalId, isOverseas, foeStrength, canRecruit, cost as milCost, rawPower, EQUIP, canBuyEq, eqCost, plants as armsPlants } from './military.js';
import { COUNTRIES } from './world.js';
import { planProgress, planPace } from './regime.js';
import { DEFENSE, hazards, defCost, KINDS, riskMult } from './disasters.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);

const BUILDINGS_NAME = (H, d) => (H.B[d]?.name || d).toLowerCase();
export function extraAdvice(g, add, H) {
  const { fmtM, canQueue, cost, B, upCost, cityById } = H;
  if (g.reg && (g.gov === 'kingdom' || g.gov === 'socialist')) {
    const r = g.reg, R = Math.max(150, g.R?.revenue || 300);
    if (g.gov === 'kingdom') {
      for (const h of r.houses) {
        if (h.rebel) add('interior', 'critical', 'rebel:' + h.id, `${h.name} is in revolt and ${Math.round(h.power)}% of the realm no longer pays tax. Crush them, or buy them off.`, { label: `Crush ${h.name} (${fmtM(R * (0.8 + h.power / 20))})`, type: 'regime', op: 'crush', arg: h.id });
        else if (h.loyal < 32) add('interior', 'warn', 'loyal:' + h.id, `${h.name} is losing patience (loyalty ${Math.round(h.loyal)}). A grant of lands would calm them, at a price.`, { label: `Grant lands to ${h.name} (${fmtM(R * 1.5)})`, type: 'regime', op: 'grant', arg: h.id });
      }
      const ids = Object.keys(g.world?.c || {});
      if (!r.heir && !r.heirDue && ids.length) add('interior', r.king.age > 50 ? 'critical' : 'warn', 'heir', `The crown has no heir. If the king dies, the houses fight over the throne. A royal marriage secures the line and improves relations abroad.`, { label: `Arrange a marriage (${fmtM(R * 1.2)})`, type: 'regime', op: 'marry', arg: ids.sort((a, b) => g.world.c[b].rel - g.world.c[a].rel)[0] });
      if (r.legit < 40) add('interior', r.legit < 22 ? 'critical' : 'warn', 'legit', `Legitimacy is only ${Math.round(r.legit)}. Below 12 for six months and you are deposed. Feasts, loyal houses and an heir lift it.`, r.cd.feast > 0 ? null : { label: `Hold a feast (${fmtM(R * 0.6)})`, type: 'regime', op: 'feast' });
    } else {
      const pr = planProgress(g), pace = planPace(g);
      if (pr && pr.total < pace - 0.12 && pr.timeFrac > 0.25) add('finance', pr.total < pace - 0.3 ? 'critical' : 'warn', 'plan', `Plan ${r.plan.no} is behind: ${Math.round(pr.total * 100)}% of target against a pace line of ${Math.round(pace * 100)}%. Build plants for the laggards on the Industry tab.`);
      if (r.black > 40) add('interior', r.black > 65 ? 'critical' : 'warn', 'black', `The black market is at ${Math.round(r.black)}. It is eating tax revenue. Fix the shortages, raise the police level, or send the militia.`, r.cd.raid > 0 ? null : { label: `Militia raids (${fmtM(R * 0.5)})`, type: 'regime', op: 'raid' });
      const P = r.party, low = [['hard', 'The hardliners'], ['reform', 'The reformers'], ['army', 'The army']].filter(([k]) => P[k] < 28).sort((a, b) => P[a[0]] - P[b[0]])[0];
      if (low) add('interior', P[low[0]] < 18 ? 'critical' : 'warn', 'party:' + low[0], `${low[1]} are turning on you (mood ${Math.round(P[low[0]])}). Below 15 for five months and the politburo removes you.`, low[0] === 'army' ? { label: `Reward the army (${fmtM(R * 1.2)})`, type: 'regime', op: 'army' } : low[0] === 'hard' ? { label: 'Purge cadres', type: 'regime', op: 'purge' } : { label: 'Cultural thaw', type: 'regime', op: 'thaw' });
    }
  }
  H.rivalId = rivalId; H.isOverseas = isOverseas; H.foeStrength = foeStrength; H.canRecruit = canRecruit; H.milCost = milCost; H.rawPower = rawPower; H.debtGDP = debtGDP; H.debtRating = rating; H.bondYield = bondYield; H.imfAvailable = imfAvailable; H.marketOpen = marketOpen; H.debtInterest = interest; H.SPACE = PROGRAMS; H.SPACE_IDS = SIDS; H.spaceDone = isDone; H.spaceUnlocked = unlocked; H.COUNTRIES = COUNTRIES; H.PROVINCES = PROVINCES;
  Object.assign(H, { GIDS, GAMES, metFrac, reqs, bidFee, winChance });
  H.DEFENSE = DEFENSE; H.hazards = hazards; H.defCost = defCost; H.KINDS = KINDS; H.riskMult = riskMult;
  const cs = g.cities, R = g.R, s = g.stats;
  const queuedB = (id, c) => g.projects.some((p) => p.kind === 'building' && p.defId === id && p.cityId === c.id);
  const build = (defId, c, label) => ({ label: label || `Build ${B[defId].name.toLowerCase()} in ${c.name} (${fmtM(cost(defId))})`, type: 'building', defId, cityId: c.id });
  const can = (defId, c) => !canQueue(defId, c.id) && !queuedB(defId, c);

  // ---------- tourism
  const T = g.tour;
  if (T) {
    const n = T.now;
    const worst = cs.slice().sort((a, b) => (b.d.tour?.turned || 0) - (a.d.tour?.turned || 0))[0];
    if (worst && worst.d.tour.turned > 8000) {
      const id = ['beachresort', 'skiresort', 'hotel'].find((k) => (k !== 'hotel' || true) && can(k, worst) && (k === 'hotel' || (worst.arch === (k === 'beachresort' ? 'resort' : 'alpine')))) || (can('hotel', worst) ? 'hotel' : null);
      if (id) add('tourism', 'warn', 'beds:' + worst.id, `${worst.name} is turning away about ${Math.round(worst.d.tour.turned / 1000)}k visitors a month for lack of beds. Every extra visitor is worth about $${Math.round(n.spend * 0.42)} to the treasury.`, build(id, worst));
    }
    for (const c of cs.filter((x) => x.d.airport && x.d.airUtil > 0.85 && (x.up?.airport || 0) < 3 && !g.projects.some((p) => p.kind === 'upgrade' && p.cityId === x.id && p.what === 'airport'))) {
      add('transport', 'warn', 'airup:' + c.id, `${c.name} airport runs at ${Math.round(c.d.airUtil * 100)}% of capacity. Past 100% it turns away travellers and tourism income stalls.`, { label: `Upgrade airport (${fmtM(upCost(c, 'airport'))})`, type: 'upgrade', cityId: c.id, what: 'airport' });
    }
    for (const c of cs.filter((x) => (x.buildings.port || 0) > 0 && x.d.portUtil > 0.85 && (x.up?.port || 0) < 3 && !g.projects.some((p) => p.kind === 'upgrade' && p.cityId === x.id && p.what === 'port'))) {
      add('transport', 'warn', 'portup:' + c.id, `${c.name}'s port is ${Math.round(c.d.portUtil * 100)}% full. Goods and fuel exports queue up and revenue is lost.`, { label: `Upgrade port (${fmtM(upCost(c, 'port'))})`, type: 'upgrade', cityId: c.id, what: 'port' });
    }
    const draw = cs.filter((c) => !c.d.airport && c.d.tour?.appeal >= 1.8 && c.d.pop >= 300000 && can('airport', c)).sort((a, b) => b.d.tour.appeal - a.d.tour.appeal)[0];
    if (draw) add('tourism', 'info', 'tair:' + draw.id, `${draw.name} is a natural destination (appeal ${draw.d.tour.appeal.toFixed(1)}) but has no airport. Airports roughly double the visitors a city can draw.`, build('airport', draw));
    const coast = cs.filter((c) => c.coastal && c.arch !== 'industrial' && !(c.buildings.beachresort > 0) && c.d.pop >= 300000 && can('beachresort', c))[0];
    if (coast && g.treasury > cost('beachresort') * 1.5) add('tourism', 'info', 'beach:' + coast.id, `${coast.name} has the coast for a beach resort: a big draw and 45k beds.`, build('beachresort', coast));
    const mtn = cs.find((c) => !(c.buildings.skiresort > 0) && c.d.pop >= 300000 && can('skiresort', c));
    if (mtn && g.treasury > cost('skiresort') * 1.5) add('tourism', 'info', 'ski:' + mtn.id, `${mtn.name} sits near mountains and could run a ski resort.`, build('skiresort', mtn));
    if (T.rep < 30 && n.appeal > 3 && T.cd <= 0) add('tourism', 'info', 'promo', `The country's tourist reputation is only ${Math.round(T.rep)}/100. A promotion campaign lifts it for a modest price.`, { label: 'Run campaign', type: 'promote' });
    if (g.threat > 62) add('tourism', 'warn', 'tsafe', `Border tension (threat ${Math.round(g.threat)}) is scaring visitors away. Reduce tensions or boost defense.`);
    if (!cs.some((c) => c.arch === 'resort' || c.arch === 'alpine') && n.visitors < 150000 && g.treasury > 900 && g.tick > 12) add('tourism', 'info', 'newresort', 'Tourism is small. Found a beach or mountain resort city (click an empty spot on the map) to build a real tourist industry.');
  }

  // ---------- society
  const S = g.soc;
  if (S && g.tick > 6) {
    const hot = cs.filter((c) => (c.crime || 0) > 0.34 && c.d.pop > 100000).sort((a, b) => b.crime - a.crime)[0];
    if (hot) add('interior', 'warn', 'crime:' + hot.id, `Crime in ${hot.name} is ${Math.round(hot.crime * 100)} (poverty ${Math.round((hot.pov || 0) * 100)}%, unemployment ${Math.round((hot.d.unemp || 0) * 100)}%). It cuts tax income, tourism and happiness there. Police help; jobs and welfare fix the cause.`, can('police', hot) ? build('police', hot) : undefined);
    if (g.space && g.eraIdx >= 2 && g.treasury > 10 * Math.max(1, R.revenue) && !Object.values(g.space.p).some((p) => !p.done && p.active)) {
      const nxt = H.SPACE_IDS.find((id) => !H.spaceDone(g, id) && H.spaceUnlocked(g, id));
      if (nxt) add('science', 'info', 'space:' + nxt, `Your treasury holds ${Math.round(g.treasury / Math.max(1, R.revenue))} months of revenue. A ${H.SPACE[nxt].name.toLowerCase()} would put it to work and earn prestige.`, { label: `Start: ${H.SPACE[nxt].name}`, type: 'space', id: nxt });
    }
    if (g.debt) {
      const D = H.debtGDP(g), r = H.debtRating(g);
      if (g.debt.tier <= 1 && !g.debt.imf) add('finance', 'critical', 'rating', `Credit rating ${r.id}: debt is ${Math.round(D * 100)}% of GDP and new bonds cost ${(H.bondYield(g) * 100).toFixed(1)}%. Cut the deficit now${H.imfAvailable(g) ? ' or ask the IMF for help' : ''}.`, H.imfAvailable(g) ? { label: 'Request an IMF programme', type: 'imf' } : undefined);
      else if (g.debt.bonds > 0.5 * r.cap * Math.max(1, g.stats.gdpAnnual) && g.debt.tier <= 3) add('finance', 'warn', 'debthigh', `Debt is ${Math.round(D * 100)}% of GDP, half of what a ${r.id} country can sustain. Interest costs ${fmtM(H.debtInterest(g))} a month.`);
      if (g.treasury < 0.8 * R.revenue && g.treasury > 0 && H.marketOpen(g) && !g.debt.auto) add('finance', 'warn', 'borrow', 'The treasury is nearly empty and automatic borrowing is off. Issue bonds before you hit overdraft rates.', { label: 'Issue 3 months of revenue in bonds', type: 'bonds', n: 3 });
    }
    if (R.balance < -8 && g.tick > 6) {
      const run = g.treasury / Math.max(1, -R.balance);
      add('finance', run < 18 ? 'critical' : 'warn', 'deficit', `The budget runs a deficit of ${fmtM(-R.balance)} a month and the treasury lasts about ${Math.round(run)} months. Raise income tax (needs a parliament vote), trim a ministry budget, or pause new buildings.`, g.taxRate < 0.3 ? { label: 'Propose +1 point income tax', type: 'taxup' } : undefined);
    }
    if (g.parl) {
      if (g.parl.motion) add('interior', 'critical', 'motion', `${g.parl.motion.kind === 'noconf' ? 'A vote of no confidence' : g.parl.motion.kind === 'impeach' ? 'Impeachment proceedings' : 'A coup plot'} is coming in ${Math.ceil(g.parl.motion.left)} months.${g.parl.motion.rally ? ' You have already responded.' : ' Spend political capital to respond in the Parliament tab.'}`);
      if (g.parl.bill) add('interior', 'warn', 'bill', `A bill is waiting: ${g.parl.bill.kind === 'reform' ? 'reform' : g.parl.bill.kind === 'tax' ? 'tax rise' : 'war resolution'}. Lobby your partners and hold the vote in the Parliament tab.`);
      for (const [post, m] of Object.entries(g.parl.cabinet)) if (m && m.scandal > 0) add('interior', 'bad', 'scandal:' + m.id, `${m.name} (${post}) is in a corruption scandal. Firing costs less goodwill now.`, { label: 'Fire minister', type: 'fire', post });
      if (!g.parl.coalition.some((f) => g.parl.seats[f] > 0) || !(g.parl.coalition.reduce((a, f) => a + g.parl.seats[f], 0) > 50)) add('interior', 'warn', 'minority', 'Your coalition has no majority in parliament. Reforms will struggle to pass; invite another party.');
    }
    if (S.crime > 0.32 && g.budget.interior < 1.2) add('interior', 'warn', 'policebudget', `National crime is ${Math.round(S.crime * 100)}. The police budget is only ${Math.round(g.budget.interior * 100)}%.`, { label: 'Raise police budget to 130%', type: 'budget', key: 'interior', v: 1.3 });
    if (S.poverty > 0.2) add('interior', 'warn', 'poverty', `${Math.round(S.poverty * 100)}% of citizens live below the poverty line. The poorest region is ${cs.slice().sort((a, b) => (b.pov || 0) - (a.pov || 0))[0].name}.`);
    if (S.gini > 0.45) add('interior', 'warn', 'gini', `Inequality is very high (Gini ${S.gini.toFixed(2)}). Expect strikes, populism and brain drain. Raise the minimum wage, make taxes more progressive or fund welfare.`);
    if (S.drain > 0.25) add('education', 'warn', 'drain', `Brain drain: ${Math.round(S.drain * 100)}% pressure on the educated to leave. Address inequality, crime or a punishing tax rate.`);
  }

  // ---------- hosting
  if (g.host && g.tick > 24) {
    for (const id of H.GIDS) {
      const st = g.host.st[id], G = H.GAMES[id];
      if (st.state === 'prep' && H.metFrac(g, id) < 1) {
        const sev = st.left < 14 ? 'critical' : 'warn';
        const queuedN = (defId) => g.projects.filter((p) => p.kind === 'building' && p.defId === defId).length;
        const pick = (defs) => { // first buildable option, in the biggest city that can take it and has none queued
          for (const d of defs) { const c = [...g.cities].sort((a, b) => b.d.pop - a.d.pop).find((x) => !H.canQueue(d, x.id) && !g.projects.some((p) => p.kind === 'building' && p.defId === d && p.cityId === x.id)); if (c) return { d, c }; }
          return null;
        };
        for (const r of H.reqs(g, id).filter((x) => !x.ok)) {
          const lab = r.label.split(' (')[0], short = r.need - r.have;
          let opts = [], per = 1, have = r.have;
          if (lab.startsWith('Sports venues')) { opts = ['stadium', 'sports']; have += queuedN('stadium') * 3 + queuedN('sports'); }
          else if (lab.startsWith('Metro')) { opts = ['metro']; have += queuedN('metro'); }
          else if (lab.startsWith('Airports')) { opts = ['airport']; have += queuedN('airport'); }
          else if (lab.startsWith('Tourist beds')) { opts = ['hotel']; per = 30000; have += queuedN('hotel') * 30000; }
          else if (lab.startsWith('Expo')) { opts = ['convention']; have += queuedN('convention'); }
          const left = r.need - have, pk = left > 0 ? pick(opts) : null;
          const what = lab === 'Tourist beds' ? `${Math.max(0, Math.round(short / 1000))}k more tourist beds` : `${short} more ${lab.toLowerCase().replace('sports venues', 'sports venue' + (short > 1 ? 's' : '')).replace('airports', 'airport').replace('metro system', 'metro system')}`;
          if (left <= 0) add('tourism', 'info', `hostq:${id}:${lab}`, `The ${G.name}: the ${lab.toLowerCase()} we need is already under construction. Keep the projects funded; it opens in ${Math.ceil(st.left)} months.`);
          else add('tourism', sev, `host:${id}:${lab}`, `The ${G.name} opens in ${Math.ceil(st.left)} months and we still need ${what}.${pk ? '' : ' No city can take one right now; check the requirements or free a project slot.'}`, pk ? { label: `Build ${BUILDINGS_NAME(H, pk.d)} in ${pk.c.name} (${fmtM(H.cost(pk.d))})`, type: 'building', defId: pk.d, cityId: pk.c.id } : null);
        }
      }
    }
    const ready = H.GIDS.find((id) => g.host.st[id].state === 'idle' && g.host.cool[id] <= 0 && g.stats.gdpPc >= H.GAMES[id].gdpPc && H.metFrac(g, id) >= 0.75 && g.treasury > H.bidFee(g, id, H.CL) * 8);
    if (ready) add('tourism', 'info', 'hostbid:' + ready, `We could bid for the ${H.GAMES[ready].name}. ${Math.round(H.winChance(g, ready) * 100)}% chance of winning; it would lift tourism for years.`, { label: `Submit bid (${fmtM(H.bidFee(g, ready, H.CL))})`, type: 'hostbid', id: ready });
  }

  // ---------- military
  const ml = g.mil;
  if (ml) {
    const foe = (g.mil.war?.foe || H.rivalId());
    for (const [id, o] of Object.entries(g.occ || {})) if (o.unrest > 70 && o.garrison < 2) {
      const P = H.PROVINCES.find((p) => p.id === +id);
      add('defense', o.unrest > 85 ? 'critical' : 'warn', 'occ:' + id, `${P.name} is restless (unrest ${Math.round(o.unrest)}). Insurgents attack above 85 and near 100 the province expels us.`, o.garrison < 3 ? { label: `Raise garrison to level ${o.garrison + 1}`, type: 'garrison', prov: +id, v: o.garrison + 1 } : undefined);
    }
    if (ml.war && (ml.war.supply ?? 75) < 30) add('defense', 'warn', 'supply', `Our supply lines are at ${Math.round(ml.war.supply)}%. Strength is down by about a quarter until we resupply.`, { label: 'Resupply', type: 'resupply' });
    if (ml.war) {
      add('defense', 'critical', 'war', `At war with ${H.COUNTRIES[foe].name}. Front ${Math.round(ml.war.f)}, public support ${Math.round(ml.support)}%.${ml.war.f < -20 ? ' We are losing. Consider a ceasefire.' : ''}`, ml.war.f < -10 && ml.war.cd <= 0 ? { label: 'Seek ceasefire', type: 'ceasefire' } : undefined);
      const w = ml.war;
      if (w.air < -30) add('defense', 'warn', 'air', `The enemy owns the sky (air control ${Math.round(w.air)}). Their bombers hit our cities and weaken our land battle by up to 30%. Fighter jets and air-defence batteries from the Arsenal win it back.`, { label: 'Import a fighter jet', type: 'arms', key: 'jet' });
      if (w.sea < -30) add('defense', 'warn', 'sea', `We are losing the sea (control ${Math.round(w.sea)}). Our ports are being choked and supply drains faster. Destroyers and submarines help.`, { label: 'Import a destroyer', type: 'arms', key: 'destroyer' });
      if (H.isOverseas(g, w.foe) && Math.abs(w.sea) <= 10) add('defense', 'info', 'overseas', `${H.COUNTRIES[w.foe].name} is across the sea, so there is no ground war until one side wins the sea. Build the navy and put the sea theatre on control.`);
    } else if (g.atlas?.offer && !g.atlas.mem) {
      add('foreign', 'info', 'blocoffer', `The ${g.atlas.blocs.find((b) => b.id === g.atlas.offer.bloc)?.name} has invited Aurelia to join (${g.atlas.offer.months} months left). Free trade inside, allies in war, enemies shared.`);
    }
    if (!ml.war && foe) {
      const Q = H.foeStrength(g, foe), rel = g.world.c[foe].rel;
      if (rel < -30 && g.defense < Q) add('defense', 'warn', 'milgap', `${H.COUNTRIES[foe].name} is stronger than us (${Math.round(Q)} vs ${Math.round(g.defense)}) and relations are ${Math.round(rel)}. An invasion is possible.`, ml.u.arm < 4 && !H.canRecruit(g, 'arm') ? { label: `Raise an armoured division (${fmtM(H.milCost('arm', H.CL))})`, type: 'recruit', key: 'arm' } : undefined);
    }
    if (R.milUpkeep > 0.14 * R.revenue) add('finance', 'info', 'milcost', `The armed forces cost ${fmtM(R.milUpkeep)} a month, ${Math.round((R.milUpkeep / Math.max(1, R.revenue)) * 100)}% of revenue.`);
    if (ml.ready < 35 && H.rawPower(g) > 10) add('defense', 'info', 'ready', `Readiness is only ${Math.round(ml.ready)}. Units fight poorly without a defense budget behind them.`);
    { // equipment: import now or build the plants to make it
      const foe2 = ml.war?.foe || rivalId(), Q2 = foe2 ? foeStrength(g, foe2) : 0, gap = Q2 - g.defense, CLx = H.CL ?? 1;
      if (foe2 && gap > 0 && (ml.war || g.world.c[foe2].rel < -10)) {
        const kit = ['jet', 'tank', 'drone', 'sam'].filter((k) => !canBuyEq(g, k)).sort((a, b) => eqCost(a, CLx, !!ml.war) / EQUIP[a].power - eqCost(b, CLx, !!ml.war) / EQUIP[b].power)[0];
        if (kit) {
          const E = EQUIP[kit], unit = eqCost(kit, CLx, !!ml.war);
          const cap = E.max ? Math.max(1, E.max - (ml.eq[kit] || 0)) : 100;
          const needed = Math.min(cap, Math.max(1, Math.ceil(gap / E.power)));
          const afford = Math.floor(g.treasury / unit);
          const qty = afford >= 1 ? Math.min(needed, afford) : needed;
          const btnLabel = afford >= 1 && afford < needed
            ? `Import ${qty} of ${needed} ${E.name.toLowerCase()} (${fmtM(qty * unit)})`
            : `Import ${qty} ${E.name.toLowerCase()} (${fmtM(qty * unit)})`;
          add('defense', ml.war ? 'warn' : 'info', 'arms', `Our defense trails ${H.COUNTRIES[foe2].name} by about ${Math.round(gap)} points — roughly ${needed} ${E.name.toLowerCase()} (${E.power} power each) would close the gap. Equipment can be imported now at a premium, or built cheaper at home once we own the plant.${armsPlants(g, E.maker) ? '' : ' Our ' + E.maker.replace(/works|plant/, ' plant') + ' is not built yet.'}`, { label: btnLabel, type: 'arms', key: kit, qty });
        }
      }
    }
  }

  // ---------- climate and disasters
  const cl = g.climate;
  if (cl && g.tick > 8) {
    const worst = [];
    for (const k of Object.keys(H.DEFENSE)) {
      const exp = Math.max(...cs.map((c) => H.hazards(c)[H.DEFENSE[k].guards[0]] * Math.sqrt(sum(c.bands) / 1e6)));
      if (cl.def[k] === 0 && exp > 0.9) worst.push([k, exp]);
    }
    worst.sort((a, b) => b[1] - a[1]);
    if (worst.length && g.treasury > 400) { const k = worst[0][0], D = H.DEFENSE[k]; add('interior', 'info', 'def:' + k, `You have no ${D.name.toLowerCase()} and some cities are exposed. ${D.desc}`, { label: `Buy level 1 (${fmtM(H.defCost(g, k, H.CL))})`, type: 'defense', key: k }); }
    if (cl.fund < 60 && g.R.revenue > 150 && cl.contrib === 0 && g.tick > 20) add('finance', 'info', 'fund', 'You have no disaster reserve. Setting aside 1% of revenue each month means a flood does not hit the treasury directly.', { label: 'Set aside 1%', type: 'fundrate', v: 0.01 });
    const open = cl.recent.find((d) => !d.relief && g.tick - d.t < 6 && d.sev > 0.5);
    if (open) add('interior', 'warn', 'relief:' + open.id, `${open.city} was hit hard by a ${H.KINDS[open.kind].name.toLowerCase()}. Relief convoys will calm the public.`, { label: `Send relief (${fmtM(Math.round(open.cost * 0.4 + 10))})`, type: 'relief', id: open.id });
    if (cl.temp > 0.8) add('interior', 'warn', 'warming', `The country has warmed ${cl.temp.toFixed(1)}°C. Disasters are ${Math.round((H.riskMult(g) - 1) * 100)}% more frequent. Cutting pollution slows this.`);
  }

  // ---------- transport
  const roadJam = g.links.filter((l) => l.type === 'road' && l.util > 0.95 && !g.links.some((x) => x.type === 'rail' && ((x.a === l.a && x.b === l.b) || (x.a === l.b && x.b === l.a)))).sort((a, b) => b.util - a.util)[0];
  if (roadJam && g.treasury > 400) add('transport', 'info', 'railsug:' + roadJam.id, `The highway ${cityById(roadJam.a).name} ↔ ${cityById(roadJam.b).name} is saturated and there is no railway beside it. Rail carries almost twice the load.`, { label: 'Build a railway', type: 'newlink', linkType: 'rail', a: roadJam.a, b: roadJam.b });
  for (const c of cs) if (!g.links.some((l) => l.a === c.id || l.b === c.id) && cs.length > 1) add('transport', 'warn', 'isolated:' + c.id, `${c.name} has no road or rail. It cannot trade food, power or goods with anyone.`);

  // ---------- health and education
  const lowHosp = cs.filter((c) => c.d.hospCov < 0.7 && c.d.pop > 300000).sort((a, b) => a.d.hospCov - b.d.hospCov)[0];
  if (lowHosp && can('clinic', lowHosp)) add('health', 'info', 'clinic:' + lowHosp.id, `${lowHosp.name} has only ${Math.round(lowHosp.d.hospCov * 100)}% health coverage. Clinics are a cheap fix while a hospital is built.`, build('clinic', lowHosp));
  const lowSch = cs.filter((c) => c.d.schoolCov < 0.8 && c.d.pop > 300000).sort((a, b) => a.d.schoolCov - b.d.schoolCov)[0];
  if (lowSch && can('college', lowSch)) add('education', 'info', 'college:' + lowSch.id, `${lowSch.name}: school coverage ${Math.round(lowSch.d.schoolCov * 100)}%. A vocational college adds skills and a little output.`, build('college', lowSch));
  const aged = sum(cs.map((c) => c.bands[4])) / Math.max(1, s.pop);
  if (aged > 0.13) add('finance', 'info', 'ageing', `${Math.round(aged * 100)}% of citizens are over 65. Pensions cost ${fmtM(R.pensions)} a month and will keep rising. Consider the retirement-age reform.`);

  // ---------- growth levers
  if (g.econ) {
    const D = growthDrivers(g), weak = D.parts.filter((p) => p.k !== 'base').map((p) => ({ ...p, r: p.v / p.max })).sort((a, b) => a.r - b.r)[0];
    const tip = { edu: 'raise the education budget and build schools and universities', inst: 'fight corruption: police, a free press and an anti-corruption agency', open: 'sign trade deals and build ports and airports', infra: 'fix blackouts with more power plants and grid upgrades', tech: 'research more technologies', stab: 'keep approval up and inflation low' };
    if (weak && weak.r < 0.4 && g.tick > 6 && D.catchup > 0.004) add('finance', 'info', 'growthweak', `Your weakest growth driver is ${weak.name.toLowerCase()} (${Math.round(weak.r * 100)}%). To catch up faster: ${tip[weak.k]}.`);
  }
  if (g.corruption > 0.38) add('interior', 'warn', 'corrupt', `Corruption is ${Math.round(g.corruption * 100)}%. It cuts tax income, scares investors and slows growth. Police, a free press or an anti-corruption agency help.`);
  const sad = cs.filter((c) => c.happiness < 40 && c.d.pop > 100000).sort((a, b) => a.happiness - b.happiness)[0];
  if (sad) add('interior', 'warn', 'unhappy:' + sad.id, `${sad.name} is unhappy (${Math.round(sad.happiness)}). Check jobs, housing, power cuts and pollution there. Parks, libraries and sports complexes lift spirits cheaply.`, can('park', sad) ? build('park', sad) : undefined);

  // ---------- energy and finance
  if (R.varDerate > 0.05) add('energy', 'info', 'nostorage', `Sun and wind are ${Math.round(R.varShare * 100)}% of generation and about ${Math.round(R.varDerate * 100)}% of it is wasted without storage. Research storage technology or add steady sources.`);
  if (R.fuelImportCost > 0.1 * R.revenue) add('energy', 'warn', 'fuelbill', `Fuel imports cost ${fmtM(R.fuelImportCost)} a month, ${Math.round((R.fuelImportCost / Math.max(1, R.revenue)) * 100)}% of revenue. Mine or drill at home, or build renewables.`);
  if (R.upkeep > 0.16 * R.revenue) add('finance', 'info', 'upkeep', `Upkeep of buildings now takes ${fmtM(R.upkeep)} a month (${Math.round((R.upkeep / Math.max(1, R.revenue)) * 100)}% of revenue). Think twice before adding more costly projects.`);
  const lab = cs.find((c) => c.d.pop >= 600000 && can('lab', c));
  if (lab && g.treasury > 700 && (s.rpRate || 0) < 8) add('science', 'info', 'lab', `Research runs at only ${(s.rpRate || 0).toFixed(1)} points a month. A research laboratory adds 4.`, build('lab', lab));
  if (R.tariff > 0 && g.world && g.world.tariff > 0.2) add('foreign', 'warn', 'tariffs', `Your import tariff of ${Math.round(g.world.tariff * 100)}% is provoking retaliation and chilling relations with partners that have no deal with you.`);
}
