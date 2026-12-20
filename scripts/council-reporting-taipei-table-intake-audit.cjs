'use strict';
// Taipei only. Preserve printed evidence, proving which rows are already
// accounted for in the formal table. Any unexplained overlap still fails.
const A=require('node:assert/strict'), F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const canon=x=>x.normalize('NFC').replaceAll('糖\ue02d里','糖廍里').trim(), key=(t,m)=>JSON.stringify([canon(t),m.map(canon).sort()]);
const sorted=x=>[...x].sort();
const pairs=x=>Object.entries(x).sort(([a],[b])=>a.localeCompare(b));
function audit(read,ballot,printedFile){
 const suffix={plains:'07',mountain:'08'}[ballot];A.ok(suffix);
 const cid='council:63000:'+suffix, path='assets/village-elections/2026-council-'+ballot+'/63000.json';
 const s=read(path), printed=read(printedFile), control=read('assets/village-precincts/2026-council-'+ballot+'.json');
 A.deepEqual([s.countyCode,s.ballot,s.electionDate,s.mapRenderable],['63000',ballot,'2026-11-28',false]);
 A.deepEqual([printed.countyCode,printed.ballot,printed.date],['63000',ballot,'2026-11-28']);
 const append=read('reports/research-handoffs/20261220-taipei-council-runtime-intake/taipei-printed-zero-missing-statistics.json').rows.filter(x=>x.contestId===cid);
 const by=new Map(control.stations.filter(x=>x.contestId===cid&&x.countyCode==='63000').map(x=>[x.station,x]));
 A.equal(by.size,1790);
 const formal=new Map(s.units.map(u=>[key(u.townOfficial,u.nameOfficial.split('、')),u]));
 const zero=new Map(append.map(u=>[key(u.townOfficial,[u.nameOfficial]),u]));
 A.equal(formal.size,s.units.length);A.equal(zero.size,4);A.equal(printed.units.length,formal.size+zero.size);
 const seen=new Set();let linked=0, archiveOnly=0, noDuplicateStations=new Set();
 for(const old of printed.units){
  const k=key(old.townOfficial,old.originalMembers), actual=formal.get(k), omitted=zero.get(k);
  A.ok(!seen.has(k)&&!!actual!==!!omitted);seen.add(k);
  const witnesses=old.stationEvidence.map(e=>e.station), nonzero=[];
  A.ok(witnesses.length&&new Set(witnesses).size===witnesses.length);
  for(const n of witnesses){
   const row=by.get(n);A.ok(row&&!noDuplicateStations.has(n));noDuplicateStations.add(n);
   if(row.statistics.registered_voters>0)nonzero.push(n);else A.ok(F.every(f=>row.statistics[f]===0));
  }
  if(actual){
   A.equal(actual.contestId,cid);
   for(const f of F)A.equal(actual.statistics[f],old.statisticsAfter[f],k+' '+f);
   A.deepEqual(pairs(Object.fromEntries(actual.votes)),pairs(old.candidateVotesControlOnly));
   A.deepEqual(sorted(actual.stationIds),sorted(nonzero));
   linked++;
  }else{
   A.equal(omitted.statistics,null);A.equal(nonzero.length,0);
   A.ok(F.every(f=>old.statisticsAfter[f]===0));
   A.ok(Object.values(old.candidateVotesControlOnly).every(n=>n===0));
   A.deepEqual(pairs(omitted.printedVotes),pairs(old.candidateVotesControlOnly));
   archiveOnly++;
  }
 }
 A.equal(linked,ballot==='plains'?444:441);A.equal(archiveOnly,4);
 return {linked,archiveOnly,statisticsAlreadyPublished:linked*4};
}
module.exports={audit};