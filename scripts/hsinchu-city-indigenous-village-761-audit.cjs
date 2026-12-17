'use strict';
const assert=require('node:assert/strict');
const core=require('../history-village-core.js');
const proofFile='sources/villages/2026-hsinchu-city-indigenous-council-scope-761.json', prefix='sources/history-expansion/research/2026-hsinchu-city-indigenous-council-villages/';
const F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const params={plains:['03','06','平地原住民',108,104,18,8,[1753,879,840,39]],mountain:['02','07','山地原住民',112,108,29,6,[1838,1018,1002,16]]};
const sum=(xs,fn)=>xs.reduce((n,x)=>n+fn(x),0);
function auditBallot(read,ballot,printedFile){
 const [code,d,role,n,singles,combinedVotes,oldCount,totals]=params[ballot];
 const m=read(proofFile),p=m.groups[ballot],s=read(p.file),cid='council:10018:'+d;
 const scoped=read(prefix+code+'10018.json'),stations=read('assets/village-precincts/2026-council-'+ballot+'-10018.json').stations;
 const positive=new Map(stations.filter(s=>s.statistics.registered_voters>0).map(x=>[x.station,x])), geo=new Map();
 assert.equal(positive.size,n);
 for(const t of scoped.depts)for(const v of t.lis){
  let count=0;
  for(const x of v.tboxs){
   const name=x.ScopeLiName.replace(/<\/?span(?: [^>]*)?>/gi,'');
   if(name===v.liName+'（不含'+role+'議員）')continue;
   assert.ok(name===v.liName||name.endsWith(role+'議員異動至本所')&&name.slice(0,-(role+'議員異動至本所').length).split('、').includes(v.liName));
   const key=String(x.tboxNo).padStart(4,'0');
   geo.set(key,[...(geo.get(key)||[]),[t.deptCode,v.liCode,v.liName]]);
   count++;
  }
  assert.equal(count,1);
 }
 assert.deepEqual(core.validate(s),[]);
 assert.deepEqual([s.countyCode,s.office,s.ballot,s.year],['10018','council',ballot,2026]);
 assert.deepEqual([s.units.length,s.units.filter(u=>u.unitType==='village').length,s.units.filter(u=>u.unitType==='combined').length],[n,singles,4]);
 const used=new Set(),included=new Set();
 for(const u of s.units){
  assert.equal(u.contestId,cid);assert.equal(u.sourceGrain,'explicit_station_village_mapping');
  assert.equal(u.boundaryStatus,'missing');assert.equal(u.comparability,'unverified');assert.equal(u.sourceCode,null);assert.ok(!u.referenceMapId);
  const labels=u.printedVillageLabels, codes=u.unitType==='village'?[u.cecVillageId]:u.cecVillageIds;
  assert.equal(labels.length,codes.length);assert.equal(labels.join('、'),u.nameOfficial);assert.equal(u.unitType,labels.length===1?'village':'combined');
  labels.forEach(label=>{const k=u.townOfficial+'|'+label;assert.ok(!included.has(k));included.add(k);});
  const membership=labels.map((l,i)=>[u.cecTownId,codes[i],l]).sort();
  assert.ok(u.stationIds.length>0);
  const raw=u.stationIds.map(id=>{
   assert.ok(!used.has(id));used.add(id);
   assert.deepEqual(geo.get(id)?.slice().sort(),membership);
   const st=positive.get(id);assert.equal(st?.unitId,null);assert.equal(st.townOfficial,u.townOfficial);return st;
  });
  assert.deepEqual(F.map(k=>u.statistics[k]),F.map(k=>sum(raw,x=>x.statistics[k])));
  assert.deepEqual(u.votes,s.candidates.map(c=>[c.id,sum(raw,x=>{const v=x.votes.find(z=>z[0]===c.id);assert.equal(v[1],Number(c.number));return v[2]})]));
 }
 assert.deepEqual([...used].sort(),[...positive.keys()].sort());
 assert.deepEqual(F.map(k=>sum(s.units,x=>x.statistics[k])),totals);
 assert.equal(sum(s.units.filter(u=>u.unitType==='combined'),u=>u.statistics.valid_votes),combinedVotes);
 const old=read(printedFile).units;
 assert.equal(old.length,oldCount);
 for(const u of old){
  assert.ok(F.every(k=>u.statisticsAfter[k]===0));
  assert.ok(u.stationEvidence.every(s=>!used.has(s.station)));
  assert.ok(u.originalMembers.every(n=>!included.has(u.townOfficial+'|'+n)));
 }
 return p;
}
module.exports={auditBallot};
