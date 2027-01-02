'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const old=require('../scripts/council-reporting-unit-audit.cjs').audit(read);
const first=require('../scripts/council-reporting-extension-audit.cjs').audit(read,old);
const prior={groups:{...old.groups,...first.groups}};
const audit=require('../scripts/council-reporting-multicontest-audit.cjs').audit;
test('Multi-contest reporting groups preserve original grain, dependencies and old statistics',()=>{
 const r=audit(read,prior);
 assert.equal(r.rows,946);assert.equal(r.statisticsFields,3784);assert.equal(r.controlStationRows,3320);assert.equal(r.heldRows,0);
 assert.equal(r.priorYilanResearchGroups,193);assert.equal(r.priorHsinchuResearchGroups,23);assert.equal(old.rows,1493);assert.equal(first.rows,370);
 const index=read('reports/village-evaluation.json');
 assert.equal(index.summary.council2026PrintedReportingUnits,2910+8+7+1+10+21+2+6+149+864+573+8);assert.equal(index.summary.council2026PrintedStatisticsFields,11640+32+28+4+40+84+8+24+596+3456+2292+32);
 const added=index.regular.filter(x=>x.year===2026&&x.office==='council'&&['10008','10004','10002','10014'].includes(x.countyCode)&&['plains','mountain'].includes(x.ballot));
 assert.equal(added.length,8);assert.ok(added.every(x=>x.reportingUnitsFile&&x.state==='partial'));
 assert.ok(added.filter(x=>x.countyCode==='10008').every(x=>x.file&&x.status.statistics==='partial'));
 for(const [ballot,units,cells,archiveOnly,linked,singles,whole] of [['plains',177,354,15,171,168,9],['mountain',186,806,7,165,179,7]]){
  const h=added.find(x=>x.countyCode==='10004'&&x.ballot===ballot);
  if(ballot==='mountain'){assert.equal(h.archivedAdditionalWholeGroupsPromoted,1);assert.equal(h.archivedAdditionalWholeGroupSource,'assets/village-precincts/2026-council-reporting-10004-mountain-777-original.json');assert.equal(h.archivedStandaloneRowsPromoted,10);assert.equal(h.archivedAdditionalStandaloneRowsPromoted,3);assert.equal(h.archivedAdditionalStandaloneRowsSource,'reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json');}
  assert.deepEqual([h.file,h.units,h.cells,h.status.statistics,h.reportingArchiveRowsIncludedInFormal,h.reportingArchiveOnlyRows,h.matched,h.combinedReferences,h.exactBoundaries],['assets/village-elections/2026-council-'+ballot+'/10004.json',units,cells,'partial_verified',linked,archiveOnly,singles,whole,0]);
 }
 for(const [b,units,cells,matches,whole,left,archiveLinked] of [['plains',222,222,218,4,9,193],['mountain',209,418,199,10,14,194]]){
  const y=added.find(x=>x.countyCode==='10002'&&x.ballot===b);
  let du=0,dc=0,dw=0,da=0;
  if(b==='mountain'){
   const C=require('../history-village-core.js'),live=read(y.file),shape=read('assets/village-history/2026-11-26-council-canonical/10002.json'),proof=require('../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs').check(read,live,read('assets/history-2026.json'));
   const prior=proof.base,oldMaps=C.shardReferenceMatches(prior,shape),newMaps=C.shardReferenceMatches(live,shape),oldWhole=C.shardCombinedReferences(prior,shape),newWhole=C.shardCombinedReferences(live,shape);
   assert.deepEqual([prior.units.length,prior.units.reduce((n,u)=>n+u.votes.length,0),oldMaps.size,oldWhole.size],[units,cells,matches,whole]);
   assert.deepEqual(newMaps,oldMaps);for(const [id,g] of oldWhole)assert.deepEqual(newWhole.get(id),g);
   du=proof.rows.length;dc=proof.rows.reduce((n,u)=>n+u.votes.length,0);dw=newWhole.size-oldWhole.size;da=proof.archiveRows;
   assert.deepEqual([du,dc,dw,da,proof.checks],[3,6,3,4,78]);
   assert.deepEqual([y.archivedAdditionalWholeGroupsPromoted,y.archivedAdditionalWholeGroupsUnderlyingArchiveRows,y.archivedAdditionalWholeGroupSource],[du,da,'reports/research-handoffs/20270101-yilan-807-three-whole-groups/proof.json']);
   assert.equal(y.reportingUnitRows,left+archiveLinked);
  }
  assert.deepEqual([y.file,y.units,y.cells,y.matched,y.combinedReferences,y.exactBoundaries,y.status.statistics,y.reportingArchiveOnlyRows,y.reportingArchiveRowsIncludedInFormal,y.reportingArchiveStatisticsAlreadyPublished],['assets/village-elections/2026-council-'+b+'/10002.json',units+du,cells+dc,matches,whole+dw,0,'partial_verified',left-da,archiveLinked+da,4*archiveLinked+4*du]);
 }

 for(const ballot of ['plains','mountain']){
  const result=r.groups['10014:'+ballot];
  assert.equal(result.adoptedIntoVillage,139);
  const t=added.find(x=>x.countyCode==='10014'&&x.ballot===ballot);
  assert.equal(t.file,'assets/village-elections/2026-council-'+ballot+'/10014.json');
  assert.deepEqual([t.units,t.cells,t.matched,t.exactBoundaries,t.reportingArchiveOnlyRows,t.reportingArchiveRowsIncludedInFormal,t.reportingArchiveStatisticsAlreadyPublished],[139,ballot==='plains'?457:342,139,0,0,139,556]);
 }
});
test('Reject incomplete printed groups, false legal assignment, duplicated contest and changed count',()=>{
 const file='assets/village-precincts/2026-council-reporting-10002-plains.json',control='sources/villages/2026-council-reporting-control-919-920.json';
 for(const [target,mutate] of [['assets/village-elections/2026-council-plains/10014.json',x=>x.units[0].sourceReportingKey='bad'],[file,x=>x.units[0].stationEvidence.pop()],[file,x=>x.units[0].unitId='fabricated'],[control,x=>x.contests[1]=x.contests[0]],[file,x=>x.units[0].statisticsAfter.valid_votes++]]){
  assert.throws(()=>audit(p=>{const o=read(p);if(p===target)mutate(o);return o},prior));
 }
});

test('reject a same-name Xinpu association that lacks the approved station partition',()=>{
 const target='assets/village-elections/2026-council-plains/10004.json';
 assert.throws(()=>audit(p=>{const o=read(p);if(p===target)o.units.find(u=>u.nameOfficial==='文山里').stationIds[0]='0250';return o},prior));
});


test('reject a new Hsinchu original-notice witness whose archive identity or station scope changes',()=>{
 const target='assets/village-elections/2026-council-plains/10004.json';
 for (const mutate of [x=>x.sourceReportingKey='unproved',x=>x.stationIds[0]='0250',x=>x.statistics.valid_votes++]) {
  assert.throws(()=>audit(p=>{const o=read(p);if(p===target)mutate(o.units.find(u=>u.sourceId==='822-official-notice-20261224'));return o},prior));
 }
});

test('Reject a whole-group witness whose original reporting key, station, member or vote differs',()=>{
 for(const target of ['assets/village-elections/2026-council-plains/10004.json','assets/village-elections/2026-council-plains/10002.json']){
  for(const mutate of [x=>x.sourceReportingKey='unproved',x=>x.stationIds[0]='0000',x=>x.printedVillageLabels[0]='虚构村',x=>x.statistics.valid_votes++]){
   assert.throws(()=>audit(p=>{const o=read(p);if(p===target)mutate(o.units.find(u=>u.sourceId==='20261224-hcyl-original-combined'));return o},prior));
  }
 }
});

test('Six new Hsinchu witnesses match only exact #946 archive keys and preserve old controls',()=>{
 const exact=require('../scripts/council-reporting-multicontest-audit.cjs').assertHsinchuSixArchive;
 const proof=read('reports/research-handoffs/20261225-hsinchu-six-original-scopes/proof.json');
 for(const b of ['plains','mountain']){
  const a=read('assets/village-precincts/2026-council-reporting-10004-'+b+'.json'),s=read('assets/village-elections/2026-council-'+b+'/10004.json');
  const rows=proof.rows.filter(r=>r.ballot===b);let checks=0;
  for(const q of rows){const u=a.units.find(x=>x.reportingKey===q.reportingKey),v=s.units.find(x=>x.id===q.unitId);assert.ok(u&&v);exact(read,u,'10004:'+b,[v],false);checks++;
   for(const mutate of [x=>x.sourceReportingKey='wrong',x=>x.stationIds[0]='0000',x=>x.printedVillageLabels.pop(),x=>x.votes[0][1]++,x=>x.sourceRows.pop()]){const z=structuredClone(v);mutate(z);assert.throws(()=>exact(read,u,'10004:'+b,[z],false));}
   const z=structuredClone(u);z.reportingKey='wrong';assert.throws(()=>exact(read,z,'10004:'+b,[v],false));
   assert.throws(()=>exact(read,u,'10004:'+b,[v,v],false));assert.throws(()=>exact(read,u,'10004:'+b,[v],true));
  }
  assert.equal(checks,b==='plains'?4:2);
 }
});

test('Three #777 mountain archival witnesses preserve exact positive stations and true-zero controls',()=>{
 const exact=require('../scripts/council-reporting-multicontest-audit.cjs').assertHsinchu777Archive,proof=read('reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json');
 const a=read('assets/village-precincts/2026-council-reporting-10004-mountain.json'),s=read('assets/village-elections/2026-council-mountain/10004.json');
 const controls=read('sources/villages/2026-council-reporting-control-919-920.json'),raw=new Map(controls.contests.filter(c=>c.contestId==='council:10004:13').flatMap(c=>c.rows.map(r=>[c.contestId+':'+r.station,r])));
 const pins=[['4c6866d926d5b7a0f4b09b7c','東平里',['0012','0013']],['71a09e1257030b31fd371193','南山里',[]],['81144660aeb8d4d1945d33af','西安里',['0264']]];
 for(const [key,name,zeros] of pins){const u=a.units.find(x=>x.reportingKey===key),q=proof.rows.find(x=>x.unit.nameOfficial===name),v=s.units.find(x=>x.id===q.unit.id);assert.ok(u&&v);assert.deepEqual(q.zeroOutside.map(x=>x.station),zeros);assert.equal(exact(read,u,'10004:mountain',[v],false,raw),key);
  for(const mut of [x=>x.sourceCode='fabricated',x=>x.stationIds.push('0000'),x=>x.votes[0][1]++,x=>x.statistics.registered_voters++,x=>x.nameOfficial='wrong']){const m=structuredClone(v);mut(m);assert.throws(()=>exact(read,u,'10004:mountain',[m],false,raw));}
  for(const mut of [x=>x.reportingKey='unproved',x=>x.stationEvidence.pop(),x=>x.statisticsAfter.valid_votes++,x=>x.originalMembers.push('虚构村')]){const m=structuredClone(u);mut(m);assert.throws(()=>exact(read,m,'10004:mountain',[v],false,raw));}
  assert.throws(()=>exact(read,u,'10004:mountain',[v,v],false,raw));assert.throws(()=>exact(read,u,'10004:mountain',[v],true,raw));
  for(const z of zeros){const wrong=new Map(raw),r=structuredClone(wrong.get(u.contestId+':'+z));r.statistics.registered_voters++;wrong.set(u.contestId+':'+z,r);assert.throws(()=>exact(read,u,'10004:mountain',[v],false,wrong));}
 }
});
