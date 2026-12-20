'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),FILE='assets/village-precincts/2026-council-reporting-extension-828-positive.json';
const G='original_printed_reporting_unit_not_legal_village_mapping', F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(ROOT,p))).digest('hex');
const group=u=>JSON.stringify([u.contestId,u.townOfficial,[...u.originalMembers].sort()]);
function audit(read,prior){
 const m=read(FILE),r=read(m.receipt.file);assert.equal(hash(m.receipt.file),m.receipt.sha256);
 for(const k of ['baselineMain','researchPR','researchHead'])assert.equal(m[k],r[k]);
 assert.equal(m.researchPR,828);assert.equal(m.date,'2026-11-28');assert.equal(m.grain,G);
 assert.equal(r.sourceWorkbookSha256,'e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047');
 for(const k of ['newVotes','newVillageMappings','newBoundaries']){assert.equal(m[k],0);assert.equal(r[k],0);}
 assert.deepEqual(m.files.map(f=>f.ballot),['plains','mountain']);
 assert.deepEqual(r.districts.map(d=>d.ballot),['plains','mountain']);
 const villages=read('assets/village-elections/manifest.json').datasets,groups={},sum={};
 const add=(obj,fields)=>{for(const[k,n] of Object.entries(fields))obj[k]=(obj[k]||0)+n;return obj;};
 for(const f of m.files){
  const b=f.ballot,k='67000:'+b,cid=b==='plains'?'council:67000:12':'council:67000:13',d=r.districts.find(x=>x.ballot===b),previous=prior.groups[k];
  assert.equal(f.countyCode,'67000');assert.equal(d.contestId,cid);assert.equal(d.officialStationRows,1563);
  const formalEntries=villages.find(x=>x.id==='2026-council-'+b).counties.filter(x=>x.code==='67000');
  if(formalEntries.length){
   assert.equal(formalEntries.length,1);
   if(b==='mountain'){
    const scoped=require('./council-reporting-tainan-798-mountain-audit.cjs');
    assert.equal(formalEntries[0].file,scoped.dataFile);assert.equal(f.file,scoped.oldFile);
    scoped.audit(read,read(scoped.dataFile),read('assets/history-2026.json'));
   }else{
    assert.equal(b,'plains','formal village shard added; review overlaps first');
    assert.equal(formalEntries[0].file,'assets/village-elections/2026-council-plains/67000.json');
    const handoff=require('./council-reporting-tainan-plains-table-intake-audit.cjs');
    handoff.audit(read,f.file,true);
    handoff.audit(read,'assets/village-precincts/2026-council-reporting-67000-plains-expanded.json',false);
   }
  }
  assert.equal(f.baseFile,previous.file);assert.equal(f.oldRows,previous.rows);
  for(const [p,s] of [[f.baseFile,f.baseSha256],[f.file,f.sha256],[f.controlFile,f.controlSha256]])assert.equal(hash(p),s);
  const old=read(f.baseFile),now=read(f.file);
  assert.deepEqual({...now,units:now.units.slice(0,f.oldRows)},old);
  assert.equal(f.oldRows,old.units.length);assert.equal(f.newRows,now.units.length);
  const additions=now.units.slice(f.oldRows);assert.deepEqual(additions,d.added);
  assert.equal(additions.length,b==='plains'?6:4);assert.equal(f.addedRows,additions.length);
  const used=new Set(old.units.flatMap(u=>u.stationEvidence.map(e=>u.contestId+'|'+e.station))),known=new Set(old.units.map(group)),ids=new Set(old.units.map(u=>u.reportingKey).filter(Boolean));
  const control=read(f.controlFile).stations.filter(s=>s.contestId===cid),district={},districtVotes={};
  assert.equal(control.length,1563);const all=new Map(control.map(s=>[s.station,s]));assert.equal(all.size,control.length);
  for(const s of control){add(district,s.statistics);add(districtVotes,Object.fromEntries(s.votes.map(v=>[v[0],v[2]])));}
  assert.deepEqual(district,d.districtStatistics);assert.deepEqual(districtVotes,d.districtVotes);
  const a={};
  for(const u of additions){
   assert.equal(u.contestId,cid);assert.equal(u.ballot,b);assert.equal(u.countyCode,'67000');assert.equal(u.researchHead,m.researchHead);assert.equal(u.researchPR,828);
   assert.equal(u.scopeStatus,G);assert.equal(u.scopeType,'original_single_village_reporting_unit');assert.equal(u.unitId,null);
   assert.equal(u.mappingNotProposed,true);assert.equal(u.boundaryNotProposed,true);
   assert.deepEqual(u.targetFields,F);assert.equal(u.workbookSha256,r.sourceWorkbookSha256);
   assert.equal(u.priorPartialStatistics,null);assert.equal(u.fullyMappedStatisticsBefore,null);
   assert.equal(u.originalMembers.length,1);assert.equal(u.rawOriginalMembers.length,1);
   const g=group(u);assert.ok(!known.has(g)&&!ids.has(u.reportingKey));known.add(g);ids.add(u.reportingKey);
   const exact=control.filter(s=>s.townOfficial===u.townOfficial&&s.originalVillageLabel===u.rawOriginalMembers[0]).map(s=>s.station).sort();
   assert.deepEqual(exact,u.stationEvidence.map(e=>e.station).sort());assert.ok(exact.length);
   const stats={},votes={};
   for(const e of u.stationEvidence){
    const s=all.get(e.station),sk=cid+'|'+e.station;assert.ok(s&&!used.has(sk));used.add(sk);assert.equal(s.unitId,null);
    assert.deepEqual([e.sheet,e.rows,e.originalLabelLines.join('')],[s.sourceSheet,[s.sourceRow,...s.continuationRows],s.originalVillageLabel]);
    add(stats,s.statistics);add(votes,Object.fromEntries(s.votes.map(v=>[v[0],v[2]])));
   }
   assert.deepEqual(stats,u.statisticsAfter);assert.deepEqual(stats,u.priorReferenceScopeStatistics);
   assert.deepEqual(votes,u.candidateVotesControlOnly);assert.ok(Object.values(stats).every(v=>Number.isSafeInteger(v)&&v>=0));
   assert.equal(Object.values(votes).reduce((n,v)=>n+v,0),stats.valid_votes);assert.equal(stats.valid_votes+stats.invalid_votes,stats.ballots_cast);assert.ok(stats.ballots_cast<=stats.registered_voters&&stats.valid_votes>0);
   add(a,{rows:1,statisticsFields:4,stationRows:exact.length,controls:Object.keys(votes).length,zero:0,combined:0,noPriorPartial:1});
  }
  assert.deepEqual(a,f.counts);add(sum,a);groups[k]={...previous,file:f.file,...Object.fromEntries(Object.entries(a).map(([k,n])=>[k,(previous[k]||0)+n]))};
 }
 assert.deepEqual(sum,m.totals);assert.deepEqual(sum,r.counts);
 assert.deepEqual(sum,{rows:10,statisticsFields:40,stationRows:20,controls:20,zero:0,combined:0,noPriorPartial:10});
 return {file:FILE,groups,...sum};
}
module.exports={audit};
