'use strict';
// New combined download preserves every old accepted row exactly. Supplemental
// original reporting statistics are a separate grain; station archives are controls only.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),FILE='assets/village-precincts/2026-council-reporting-supplement-20261216.json';
const PREFIX='assets/village-precincts/2026-council-reporting-',GRAIN='original_printed_reporting_unit_not_legal_village_mapping';
const F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const expected={'10008':[824,'1ba18f9161c1d79fe415b3804a513593e1bc8fe4',74], '10004':[822,'19587213c18d345f0facec892ecb34bec49c5a3d',18], '10017':[825,'3fe0759223a18fc639f700c7ea6c5619941a24de',9]};
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,p))).digest('hex');
const names=a=>a.join('').split(/[、，,]/).map(x=>x.trim()).filter(Boolean).sort();
const key=(c,t,m)=>JSON.stringify([c,t,[...m].sort()]);
const sorted=x=>[...x].sort();
function audit(read,prior){
 const m=read(FILE),r=read(m.acceptance.evidence),groups={},counts={},byCounty={},seen=new Set(),newIds=new Map();
 assert.equal(m.baselineMain,'48e10aaff908aae708ac0407ecc4c5e669e784fc');assert.equal(m.grain,GRAIN);assert.equal(m.date,'2026-11-28');assert.equal(m.office,'council');
 assert.equal(m.acceptance.run,49598252047);assert.equal(m.acceptance.artifact,16907232976);
 assert.equal(m.acceptance.replayHead,'fee21d4890ef3d4801c969617314fd98140f9233');
 assert.equal(m.acceptance.evidence,'sources/villages/2026-council-reporting-supplement-20261216-replay.json');
 assert.equal(sha(m.acceptance.evidence),m.acceptance.evidenceSha256);assert.equal(r.baselineMain,m.baselineMain);assert.equal(r.candidateGroups,101);assert.equal(r.originalRowsReplayed,2552);
 assert.equal(m.newVotes,0);assert.equal(m.newVillageMappings,0);assert.equal(m.newBoundaries,0);
 const resultByPR=new Map(r.results.map(x=>[x.pr,x]));
 const add=(x,y)=>{for(const [k,n] of Object.entries(y))x[k]=(x[k]||0)+n;return x};
 for(const f of m.files){
  const c=f.countyCode,b=f.ballot,k=c+':'+b,e=expected[c];assert.ok(e&&['plains','mountain'].includes(b)&&!groups[k]&&prior.groups[k]);
  assert.equal(f.researchPR,e[0]);assert.equal(f.researchHead,e[1]);
  assert.equal(f.baseFile,PREFIX+c+'-'+b+'.json');assert.equal(f.file,PREFIX+c+'-'+b+'-expanded.json');assert.equal(prior.groups[k].file,f.baseFile);
  assert.equal(sha(f.baseFile),f.baseSha256);assert.equal(sha(f.file),f.sha256);
  const old=read(f.baseFile),now=read(f.file),archive=read('assets/village-precincts/2026-council-'+b+'-'+c+'.json');
  assert.equal(archive.noVillageAllocation,true);assert.equal(old.units.length,prior.groups[k].rows);assert.equal(f.oldRows,old.units.length);
  assert.deepEqual({...now,units:old.units},old);assert.deepEqual(now.units.slice(0,f.oldRows),old.units);
  const additions=now.units.slice(f.oldRows);assert.equal(f.addedRows,additions.length);assert.equal(f.newRows,now.units.length);
  const known=new Set(old.units.map(u=>key(u.contestId,u.townOfficial,u.originalMembers))),used=new Set(old.units.flatMap(u=>u.stationEvidence.map(s=>u.contestId+'|'+s.station)));
  const stations=new Map(),scope=new Map();
  for(const s of archive.stations){const sk=s.contestId+'|'+s.station;assert.ok(!stations.has(sk));stations.set(sk,s);const g=key(s.contestId,s.townOfficial,names(s.originalLabels));if(!scope.has(g))scope.set(g,[]);scope.get(g).push(sk);}
  const delta={};
  for(const u of additions){
   assert.equal(u.researchPR,e[0]);assert.equal(u.researchHead,e[1]);assert.equal(u.countyCode,c);assert.equal(u.ballot,b);assert.equal(u.scopeStatus,GRAIN);assert.equal(u.unitId,null);assert.equal(u.mappingNotProposed,true);assert.equal(u.boundaryNotProposed,true);
   const g=key(u.contestId,u.townOfficial,u.originalMembers);assert.ok(!known.has(g)&&scope.has(g));known.add(g);
   const st={},vt={},ids=[];for(const row of u.stationEvidence){
    const sk=u.contestId+'|'+row.station,s=stations.get(sk);assert.ok(s&&!used.has(sk));used.add(sk);ids.push(sk);
    assert.equal(s.unitId,null);assert.equal(s.townOfficial,u.townOfficial);assert.equal(s.sourceLocator.sheet,row.sheet);assert.deepEqual([s.sourceLocator.row,...s.sourceLocator.continuationRows],row.rows);assert.deepEqual(s.originalLabels,row.originalLabelLines);
    add(st,s.statistics);add(vt,Object.fromEntries(s.votes.map(v=>[v[0],v[2]])));
   }
   assert.deepEqual(sorted(ids),sorted(scope.get(g)));assert.deepEqual(st,u.statisticsAfter);assert.deepEqual(vt,u.candidateVotesControlOnly);assert.deepEqual(sorted(Object.keys(st)),sorted(F));assert.ok([...Object.values(st),...Object.values(vt)].every(n=>Number.isSafeInteger(n)&&n>=0));assert.equal(Object.values(vt).reduce((a,b)=>a+b,0),st.valid_votes);assert.equal(st.valid_votes+st.invalid_votes,st.ballots_cast);assert.ok(st.ballots_cast<=st.registered_voters);
   assert.ok(!seen.has(u.reportingKey));seen.add(u.reportingKey);if(!newIds.has(e[0]))newIds.set(e[0],[]);newIds.get(e[0]).push(u.reportingKey);
   if(c!=='10017'){assert.equal(u.priorPartialStatistics,null);assert.ok(Object.values(st).every(n=>n===0));}
   else {const oldSet=new Set(u.priorPartialStationNumbers),extra=new Set(u.additionalStationNumbers),prev={};assert.ok(oldSet.size&&extra.size);assert.ok([...oldSet].every(s=>!extra.has(s)));assert.deepEqual(sorted([...oldSet,...extra].map(s=>u.contestId+'|'+s)),sorted(ids));for(const s of oldSet)add(prev,stations.get(u.contestId+'|'+s).statistics);assert.deepEqual(prev,u.priorPartialStatistics);assert.deepEqual(Object.fromEntries(F.map(f=>[f,st[f]-prev[f]])),u.oldPartialDifferences);}
   add(delta,{rows:1,statisticsFields:4,stationRows:ids.length,controls:Object.keys(vt).length,zero:+(st.registered_voters===0),combined:+(u.originalMembers.length>1),noPriorPartial:+(u.priorPartialStatistics===null),differentPriorPartial:+(u.priorPartialStatistics!==null)});
  }
  assert.ok(delta.rows);groups[k]={...prior.groups[k],file:f.file};for(const [n,v] of Object.entries(delta))groups[k][n]=(groups[k][n]||0)+v;
  add(counts,delta);byCounty[c]=(byCounty[c]||0)+delta.rows;
 }
 for(const [c,[pr,head,n]] of Object.entries(expected)){assert.equal(byCounty[c],n);assert.equal(resultByPR.get(pr).head,head);assert.deepEqual(sorted(newIds.get(pr)),resultByPR.get(pr).reportingKeys);}
 assert.deepEqual(counts,m.totals);assert.equal(counts.rows,101);assert.equal(counts.statisticsFields,404);assert.equal(counts.stationRows,154);assert.equal(counts.noPriorPartial,92);assert.equal(counts.differentPriorPartial,9);
 return {file:FILE,groups,...counts};
}
module.exports={audit};
