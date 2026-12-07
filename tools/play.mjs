import * as E from '/home/claude/idle-nation/src/sim/engine.js';
const stages=(process.argv[2]||'0').split(',').map(Number), seeds=+process.argv[3]||8, YEARS=+process.argv[4]||30;
const REF=['mwage','press','freeuni','green','ubi','flex','border','pension','privat'];
const rows=[], agg={};
function play(g){
  let m=0, apprSum=0;
  const cnt={noconf:0,impeach:0,coup:0,insurg:0,scandal:0,lostprov:0};
  for(; m<YEARS*12 && g.status==='running'; m++){
    for(let i=0;i<4;i++) E.tick(g,0.25);
    apprSum+=g.approval;
    // economy / projects via advisors
    if(m%2===0){ let n=0; for(const a of E.getAdvisorAlerts(g)){ if(a.action && n<2 && g.projects.length<5 && g.treasury>400 && !['fire'].includes(a.action.type)){ if(!E.applyAction(g,a.action)) n++; } } }
    // politics
    const P=g.parl, p=g.pol;
    if(P.bill){ if(E.projection(g,P.bill).margin<8) for(const f of Object.keys(P.seats)) if(!P.bill.lobby[f]&&p.pc>25&&E.yesProb(g,P.bill,f)<0.8) E.lobby(g,f); E.holdVote(g); }
    else if(m%6===0 && p.pc>40){ const r=REF.find(x=>!p.reforms[x]); if(r) E.reform(g,r); }
    if(!E.hasMajority(g) && m%3===0 && p.pc>14){ const f=Object.keys(P.seats).filter(x=>!P.coalition.includes(x)).sort((a,b)=>P.seats[b]-P.seats[a])[0]; if(f) E.toggleCoalition(g,f); }
    if(P.motion) E.respondMotion(g);
    for(const post of E.PIDS){ const mm=P.cabinet[post]; if(mm&&mm.scandal>0&&p.pc>10) E.fire(g,post,Math.random); }
    const left=E.monthsToElection(g); if(left<=6&&left>0&&p.pc>25&&E.voteShare(g)<0.58&&m%2===0) E.runCampaign(g,'rally');
    // military: stay stronger than the neighbours
    const Q=Math.max(E.foeStrength(g,'tessaly'),E.foeStrength(g,'solmar')); 
    if(g.defense<Q*1.1 && g.treasury>600 && m%2===0){ const k=m%4===0?'arm':'inf'; E.recruit(g,k,E.costLevel(g)); }
    if(g.mil.war){ if(g.mil.war.supply<40) E.resupplyAct(g); }
    for(const [id,o] of Object.entries(g.occ)) if(o.unrest>60&&o.garrison<2&&g.mil.u.inf>=2*(2+o.garrison)) E.setGarrison(g,+id,2);
    if(g.treasury<0 && g.taxRate<0.26) E.setTaxRate(g,g.taxRate+0.01);
  }
  for(const l of g.log){ if(/no-confidence|no confidence/.test(l.text)&&/tables/.test(l.text))cnt.noconf++; if(/impeachment proceedings/.test(l.text))cnt.impeach++; if(/coup/i.test(l.text)&&/Rumours/.test(l.text))cnt.coup++; if(/Insurgents/.test(l.text))cnt.insurg++; if(/Scandal:/.test(l.text))cnt.scandal++; if(/is lost\./.test(l.text))cnt.lostprov++; }
  return {m,apprAvg:apprSum/Math.max(1,m),cnt};
}
for(const stage of stages) for(let seed=1;seed<=seeds;seed++){
  const g=E.newGame(seed,1,stage); g.autoPause.enabled=false;
  const t=Date.now(); const {m,apprAvg,cnt}=play(g); const s=g.stats, R=g.R;
  rows.push({st:stage,seed,yrs:(m/12).toFixed(1),end:g.status==='running'?'alive':(g.lostReason||'').slice(0,22),terms:g.pol.term-1,pc:Math.round(s.gdpPc),hdi:(s.hdi||0).toFixed(2),gini:g.soc.gini.toFixed(2),crime:g.soc.crime.toFixed(2),cash:Math.round(g.treasury),appr:Math.round(apprAvg),wars:g.mil.wars.map(w=>w.result[0]).join(''),prov:g.territory.annexed.filter(i=>i>=5).length,ach:Object.keys(g.ach.done).length,...cnt,sec:Math.round((Date.now()-t)/1000)});
}
console.table(rows);
const dead=rows.filter(r=>r.end!=='alive'); const why={}; for(const r of dead) why[r.end]=(why[r.end]||0)+1; console.log('survived',rows.length-dead.length,'/',rows.length,why);
