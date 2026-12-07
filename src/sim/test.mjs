// Headless balance test:  npm run sim
import { newGame, tick, simulate, getAdvisorAlerts, applyAction } from './engine.js';

const fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'k' : n.toFixed(0));
function row(g) {
  const s = g.stats, R = g.R;
  return `${g.date.y}-${String(g.date.m + 1).padStart(2, '0')} pop ${fmt(s.pop)} gdpPc ${s.gdpPc.toFixed(0)} cash ${g.treasury.toFixed(0)} bal ${R.balance.toFixed(0)} rev ${R.revenue.toFixed(0)} exp ${R.expense.toFixed(0)} apr ${g.approval.toFixed(0)} unemp ${(s.unemployment * 100).toFixed(1)}% homeless ${fmt(s.homeless)} load ${(s.gridLoad * 100).toFixed(0)}% fed ${(s.fed * 100).toFixed(0)}% lit ${(s.literacy * 100).toFixed(0)} life ${s.lifeExp.toFixed(1)} era ${g.eraIdx} proj ${g.projects.length} done ${g.completed}`;
}

const mode = process.argv[2] || 'idle';
const months = Number(process.argv[3] || 96);
const g = newGame(42);
console.log('START', row(g));
for (const c of g.cities) console.log('  ', c.name.padEnd(13), 'unemp', (c.d.unemp * 100).toFixed(1) + '%', 'energy', c.d.energyFactor.toFixed(2), 'fed', c.d.fed.toFixed(2), 'hap', c.happiness.toFixed(0), 'gdp', c.d.gdp.toFixed(0));
for (let i = 1; i <= months; i++) {
  if (mode === 'bot' && i % 3 === 0) {
    // naive player: follow the first actionable advisor suggestion
    for (const a of getAdvisorAlerts(g)) if (a.action && g.projects.length < 6) { applyAction(g, a.action); break; }
  }
  tick(g);
  if (i % 12 === 0) console.log(row(g));
  if (g.status !== 'running') { console.log('GAME OVER:', g.lostReason, 'at month', i); break; }
}
for (const c of g.cities) console.log('  ', c.name.padEnd(13), 'pop', fmt(c.d.pop), 'unemp', (c.d.unemp * 100).toFixed(1) + '%', 'energy', c.d.energyFactor.toFixed(2), 'fed', c.d.fed.toFixed(2), 'hap', c.happiness.toFixed(0), 'hlth', c.health.toFixed(2), 'edu', c.edu.toFixed(2));
console.log('links', g.links.map((l) => `${l.id}:${Math.round((l.load / l.cap) * 100)}%`).join(' '));
console.log('last log:', g.log.slice(0, 6).map((l) => l.date + ' ' + l.text).join('\n   '));
