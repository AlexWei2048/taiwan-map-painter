'use strict';
// Both raw reporting files and the mapped village table retain their own grain.
// The only admitted overlap is the six original positive-return groups replayed here.
const a=require('node:assert/strict');
const ballot='plains',cid='council:67000:12',keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const f='assets/village-elections/2026-council-plains/67000.json';
const expected={
 '0748':[], '0676':['0673','0674','0675'], '0469':[], '0667':['0668'], '0359':['0360'], '0439':['0440']
};
const names=x=>x.map(n=>n.normalize('NFC')).sort();
const scope=(t,m)=>JSON.stringify([t,names(m)]);
const ordered=x=>[...x].sort();
function audit(read,reportedFile,overlapAllowed){
 const target=read(f),old=read(reportedFile),raw=read('assets/village-precincts/2026-council-plains.json');
 a.deepEqual([target.countyCode,target.ballot,target.electionDate,target.mapRenderable,target.units.length],['67000',ballot,'2026-11-28',false,468]);
 a.equal(target.acceptance.researchPR,798);
 a.deepEqual([old.countyCode,old.ballot,old.date],['67000',ballot,'2026-11-28']);
 const by=new Map(raw.stations.filter(s=>s.contestId===cid&&s.countyCode==='67000').map(s=>[s.station,s]));
 a.equal(by.size,1563);
 const formal=new Map(),stations=new Map(),parts=new Map();
 for(const u of target.units){
  a.equal(u.contestId,cid);const m=u.printedVillageLabels??[u.nameOfficial];const k=scope(u.townOfficial,m);
  a.ok(!formal.has(k));formal.set(k,u);
  for(const s of u.stationIds){a.ok(by.has(s)&&!stations.has(s));stations.set(s,u);}
  for(const n of m){const k=scope(u.townOfficial,[n]),v=parts.get(k)??new Set();v.add(u);parts.set(k,v);}
 }
 let linked=0, unicode=0;const used=new Set();
 for(const r of old.units){
  const k=scope(r.townOfficial,r.originalMembers),u=formal.get(k),ids=r.stationEvidence.map(e=>e.station);
  a.equal(new Set(ids).size,ids.length);
  const overlap=new Set([...ids.map(id=>stations.get(id)).filter(Boolean),...r.originalMembers.flatMap(n=>[...(parts.get(scope(r.townOfficial,[n]))??[])])]);
  if(!overlap.size){a.ok(!u);continue;}
  a.ok(overlapAllowed&&u&&overlap.size===1&&overlap.has(u));
  a.equal(u.stationIds.length,1);const [s]=u.stationIds;
  a.ok(Object.hasOwn(expected,s)&&!used.has(s));used.add(s);
  a.deepEqual(ordered(ids),ordered([s,...expected[s]]));
  for(const z of expected[s]){const row=by.get(z); a.ok(row&&keys.every(k=>row.statistics[k]===0)&&row.votes.every(v=>v[2]===0));}
  const rawRow=by.get(s);a.equal(rawRow.townOfficial,r.townOfficial);
  for(const k of keys){a.equal(rawRow.statistics[k],r.statisticsAfter[k]);a.equal(u.statistics[k],r.statisticsAfter[k]);}
  for(const [id,v] of u.votes){a.equal(v,r.candidateVotesControlOnly[id]);a.equal(v,rawRow.votes.find(x=>x[0]===id)?.[2]);}
  if(s==='0359'){a.equal(u.nameOfficial,'檨林里');a.deepEqual(r.originalMembers,['檨林里']);a.equal(u.nameOfficial.normalize('NFC'),r.originalMembers[0]);unicode++;}
  linked++;
 }
 a.equal(linked,overlapAllowed?6:0);a.equal(unicode,overlapAllowed?1:0);
 return {linked,unicode,statisticsAlreadyPublished:linked*4,allGroups:old.units.length};
}
module.exports={audit};
