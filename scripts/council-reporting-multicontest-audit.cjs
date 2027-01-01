'use strict';
// #919/#920 supplemental multi-contest original-print grain. Never count controls as new precinct returns.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),FILE='assets/village-precincts/2026-council-reporting-extension-919-920.json';
const FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const GRAIN='original_printed_reporting_unit_not_legal_village_mapping',ZIP='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d';
const SPECS={'10008:plains':[824,50],'10008:mountain':[824,23],'10004:plains':[822,175],'10004:mountain':[822,165],'10002:plains':[820,132],'10002:mountain':[820,123],'10014:plains':[820,139],'10014:mountain':[820,139]};
const HEADS={824:'eb72cd32da60cd17ef1122feca5c79a40e50cd4d',822:'1f4c632da1978c1c9abca22facf13bad09da875d',820:'cc5df7dbf21f576e8a5e77b1f1e7f0cfbf636a58'};
const WORKBOOKS={'10008':'66c64f1f3f23817866563ca5498c9b271ece84710772276807a82ba5f0fad42f','10004':'c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd','10002':'e0c5eb10ffea94abf4a61e4c913e2a02ffa509736f3609cdba823b9f90c67579','10014':'6c13e69e43e10e5134ffd435e9a6ca612c752c8ff1c827fd6b03d07feb23d22c'};
const DISTRICTS={'10008:06':496,'10008:07':252,'10008:08':244,'10004:12':492,'10004:13':349,'10004:14':143,'10002:11':436,'10002:12':242,'10002:13':194,'10014:07':91,'10014:08':26,'10014:09':34,'10014:10':42,'10014:11':43,'10014:12':66,'10014:13':37,'10014:14':116,'10014:15':13,'10014:16':4};
const ACCEPTANCE=[{pr:919,head:'0083828b2aa858056cdeda4718e9eaf0b440c21f',run:49231135372,artifact:16724819141,artifactSha256:'d6c022d3b931943eca25b4ce58e90aa3147d157c8afaed1b00e0b9e91b900aac',counties:['10008','10004']},{pr:920,head:'923c5bd36dfbcbcf73b60640c13b520c76b94901',run:49231759089,artifact:16724189339,artifactSha256:'f7f06c861d843792da9fb9000995095642efb21bc579d4737464a8e0dc61fe36',counties:['10002','10014']}];
const CANDIDATES={'10008':'497e82920664d22cea0762d9d355303076a1ea305e3ca61953d3dbd08d839372','10004':'db02704f071da2bcad4f43044a3b3fe32149e7bc7f7a2de57fa3f3312044fccb','10002':'9f332e94a1905dea6b6eae5e3ff6fbbfe04efae82a592696c367d78dae00d8a5','10014':'91c818011e80ed738f11a24e2519b616d60fb86fcee0d4931e8a7853af6db675'};
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,p))).digest('hex');
const sorted=x=>[...x].sort();
const names=x=>x.join('').replace(/^、+|、+$/g,'').split(/[、，,]/).sort();
const key=(cid,t,m)=>JSON.stringify([cid,t,sorted(m)]);
const tally=(m,k,n)=>m.set(k,(m.get(k)||0)+n);
const combine=(a,b)=>{for(const [k,v] of Object.entries(b))a[k]=(a[k]||0)+v;return a};
function check(s,v){assert.deepEqual(sorted(Object.keys(s)),sorted(FIELDS));assert.ok([...Object.values(s),...Object.values(v)].every(n=>Number.isSafeInteger(n)&&n>=0));assert.equal(s.valid_votes+s.invalid_votes,s.ballots_cast);assert.ok(s.ballots_cast<=s.registered_voters);assert.equal(Object.values(v).reduce((a,b)=>a+b,0),s.valid_votes)}
function assertHsinchuSixArchive(read,u,k,overlaps,held){
 const p=read('reports/research-handoffs/20261225-hsinchu-six-original-scopes/proof.json'),b=k.split(':')[1];
 assert.equal(k,'10004:'+b);assert.ok(!held);assert.equal(overlaps.length,1,'additional Hsinchu scope must have one exclusive formal witness');
 const v=overlaps[0],hits=p.rows.filter(r=>r.ballot===b&&r.reportingKey===u.reportingKey);
 assert.equal(hits.length,1,'additional Hsinchu exact reporting key required');const q=hits[0];
 assert.equal(v.sourceId,'20261225-hsinchu-six-original-scopes');
 assert.deepEqual([v.id,v.contestId,v.townOfficial,v.townCode,v.nameOfficial,v.sourceReportingKey,v.originalReportingKey,v.sourceCode,v.unitType,v.sourceGrain],[q.unitId,q.cid,q.town,q.townCode,q.labels.join('、'),q.reportingKey,q.reportingKey,null,q.labels.length===1?'village':'combined',q.sourceGrain]);
 assert.deepEqual([u.contestId,u.townOfficial,sorted(u.originalMembers),u.workbookSha256],[q.cid,q.town,sorted(q.labels),p.sources.workbookSHA256]);
 assert.deepEqual([v.stationIds,v.sourceRows,v.printedVillageLabels,v.statistics,Object.fromEntries(v.votes)],[[q.station],q.bookRows,q.labels,q.stats,q.votes]);
 assert.equal(u.stationEvidence.length,1);
 const e=u.stationEvidence[0];assert.deepEqual([e.station,e.rows??e.excelRows,e.originalLabelLines],[q.station,q.bookRows,q.rawLabelLines]);
 assert.deepEqual([u.statisticsAfter,u.candidateVotesControlOnly],[q.stats,q.votes]);
}
const HC777_FILE='reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json';
const HC777_WITNESSES=Object.freeze({
 '4c6866d926d5b7a0f4b09b7c':['2026-11-28:council:10004:13:竹北市:東平里',['0012','0013']],
 '71a09e1257030b31fd371193':['2026-11-28:council:10004:13:關西鎮:南山里',[]],
 '81144660aeb8d4d1945d33af':['2026-11-28:council:10004:13:關西鎮:西安里',['0264']]
});
function assertHsinchu777Archive(read,u,k,overlaps,held,raw){
 assert.equal(k,'10004:mountain');assert.ok(!held);
 assert.equal(sha(HC777_FILE),'255c916791f2116bf63740cbd33ca3d82653826aafccfc8349d0e6ec8147735d');
 const witness=HC777_WITNESSES[u.reportingKey];assert.ok(witness,'Hsinchu #777 exact original-print key required');
 assert.equal(overlaps.length,1,'Hsinchu #777 one exclusive formal witness');
 const v=overlaps[0],p=read(HC777_FILE);assert.equal(p.sourcePR,777);
 const qs=p.rows.filter(q=>q.unit.id===witness[0]);assert.equal(qs.length,1);const q=qs[0];
 assert.deepEqual(v,q.unit);assert.equal(v.sourceId,'20270101-hsinchu-777-five-scope');
 assert.equal(v.unitType,'village');assert.equal(v.sourceCode,null);assert.equal(v.boundaryStatus,'missing');
 assert.deepEqual([u.contestId,u.townOfficial,u.originalMembers,u.workbookSha256],[v.contestId,v.townOfficial,[v.nameOfficial],p.workbookSHA256]);
 assert.deepEqual([u.statisticsAfter,u.candidateVotesControlOnly],[v.statistics,Object.fromEntries(v.votes)]);
 assert.deepEqual(sorted(q.zeroOutside.map(x=>x.station)),sorted(witness[1]));
 assert.deepEqual(sorted(q.allStations.map(x=>x.station)),sorted(u.stationEvidence.map(x=>x.station)));
 assert.deepEqual(sorted(v.stationIds),sorted(q.allStations.filter(x=>!witness[1].includes(x.station)).map(x=>x.station)));
 assert.equal(new Set(q.allStations.map(x=>x.station)).size,q.allStations.length);
 for(const r of q.allStations){
  const source=raw.get(u.contestId+':'+r.station),ev=u.stationEvidence.find(x=>x.station===r.station),rows=[r.sourceLocator.row,...r.sourceLocator.continuationRows];
  assert.ok(source&&ev);assert.deepEqual([source.town,source.sheet,source.rows,source.lines,source.statistics,source.votes],[u.townOfficial,r.sourceLocator.sheet,rows,r.rawLabelLines,r.stats,r.votes]);
  assert.deepEqual([ev.sheet??ev.worksheet,ev.rows??ev.excelRows,ev.originalLabelLines],[source.sheet,source.rows,source.lines]);
  if(witness[1].includes(r.station)){
   assert.deepEqual(q.zeroOutside.find(x=>x.station===r.station),r);assert.ok([...Object.values(r.stats),...Object.values(r.votes)].every(n=>n===0));
  }else assert.ok(v.stationIds.includes(r.station)&&v.stationEvidence.some(x=>x.id===r.station));
 }
 return u.reportingKey;
}
function audit(read,old){
 const m=read(FILE),base=read('assets/village-elections/manifest.json'),history=read('assets/history-2026.json');
 assert.equal(m.date,'2026-11-28');assert.equal(m.office,'council');assert.equal(m.grain,GRAIN);assert.equal(m.sourceArchive.sha256,ZIP);
 assert.deepEqual(m.acceptance,ACCEPTANCE);assert.equal(m.dependencyReleaseHead,'a49405b6023ac531cd533c229862ff8c9a185885');
 assert.equal(m.receipts.file,'sources/villages/2026-council-reporting-acceptance-919-920.json');assert.equal(sha(m.receipts.file),m.receipts.sha256);
 const receipts=read(m.receipts.file);assert.deepEqual(receipts.acceptance,ACCEPTANCE);assert.equal(receipts.dependencyReleaseHead,m.dependencyReleaseHead);assert.equal(receipts.baselineMain,'0d95edd83047a4998d5fd401f8c6cf4339037c4e');
 for(const [code,digest] of Object.entries(CANDIDATES)){const r=receipts.receipts[code];assert.equal(r.candidateSha256,digest);assert.equal(r.productionWrites,0);assert.equal(r.heldGroups,0);}
 assert.equal(receipts.receipts['10004'].prior811Compared,23);assert.equal(receipts.receipts['10002'].priorConfirmedNotResubmitted,193);assert.equal(receipts.receipts['10002'].priorDifferencesHeld,3);assert.equal(receipts.receipts['10002'].workbookOnlyHeld,32);
 for(const k of ['newVillageVoteCells','newLegalMappings','newExactBoundaries','newPrecinctVoteCells'])assert.equal(m[k],0);
 assert.equal(m.control.file,'sources/villages/2026-council-reporting-control-919-920.json');assert.equal(sha(m.control.file),m.control.sha256);
 assert.equal(m.heldRows,0);
 const controls=read(m.control.file);assert.equal(controls.grain,'raw_source_audit_control_not_new_precinct_returns');assert.deepEqual(controls.sourceArchive,m.sourceArchive);assert.equal(controls.contests.length,19);
 const raw=new Map(),scope=new Map(),mapped=new Map(),source=new Map(),seenGroups=new Set(),seenStations=new Set(),output={};
 const hsinchuLinked=new Map(),hsinchu777Seen=new Set();
 let nrows=0;
 for(const c of controls.contests){
  const k=c.countyCode+':'+c.ballot, spec=SPECS[k];assert.ok(spec&&!source.has(c.contestId));assert.ok(!old.groups[k]);source.set(c.contestId,c);
  assert.match(c.workbookSha256,/^[a-f0-9]{64}$/);if(WORKBOOKS[c.countyCode])assert.equal(c.workbookSha256,WORKBOOKS[c.countyCode]);
  const parent=history.contests.find(p=>p.contest_id===c.contestId&&p.election_id==='2026-council'&&p.electorate===c.ballot);
  assert.ok(parent&&c.contestId.startsWith('council:'+c.countyCode+':'));assert.equal(c.rows.length,DISTRICTS[c.contestId.slice(8)]);assert.ok(Object.hasOwn(DISTRICTS,c.contestId.slice(8)));
  const candidates=history.candidacies.filter(p=>p.contest_id===c.contestId),ids=sorted(candidates.map(p=>p.candidate_id)),st=new Map(),vt=new Map(),towns=new Set();
  for(const row of c.rows){
   assert.equal(row.contestId,c.contestId);assert.equal(row.ballot,c.ballot);assert.match(row.station,/^\d{4}$/);
   const sk=c.contestId+':'+row.station;assert.ok(!raw.has(sk));raw.set(sk,row);nrows++;
   assert.ok(row.town&&row.sheet&&row.rows.length&&row.rows.length===row.lines.length);
   assert.ok(row.rows.every((x,i)=>Number.isSafeInteger(x)&&x>0&&(!i||x===row.rows[i-1]+1)));
   check(row.statistics,row.votes);assert.deepEqual(sorted(Object.keys(row.votes)),ids);
   for(const [f,v] of Object.entries(row.statistics))tally(st,f,v);
   for(const [f,v] of Object.entries(row.votes))tally(vt,f,v);
   towns.add(row.town);
   if(row.lines.join('').replace(/^、+|、+$/g,'')){const members=names(row.lines);assert.ok(members.every(Boolean)&&new Set(members).size===members.length);const g=key(c.contestId,row.town,members);if(!scope.has(g))scope.set(g,new Set());scope.get(g).add(sk)}
  }
  assert.deepEqual(Object.fromEntries(st),Object.fromEntries(FIELDS.map(f=>[f,parent[f]])));
  assert.deepEqual(Object.fromEntries(vt),Object.fromEntries(candidates.map(p=>[p.candidate_id,p.votes])));
  assert.deepEqual(c.parent.statistics,Object.fromEntries(st));assert.deepEqual(c.parent.candidateVotes,Object.fromEntries(vt));assert.equal(c.parent.stations,c.rows.length);assert.equal(c.parent.towns,towns.size);assert.deepEqual(c.parent,receipts.receipts[c.countyCode].parentChecks[c.contestId]);
  const ds=base.datasets.find(d=>d.id==='2026-council-'+c.ballot);assert.ok(ds);
  const county=ds.counties.filter(x=>x.code===c.countyCode);
  const candidateTaitung=c.countyCode==='10014'&&county.length===1;
  if(candidateTaitung){
   const canonical='assets/village-elections/2026-council-'+c.ballot+'/10014.json';
   assert.equal(county[0].file,canonical);assert.equal(county[0].units,139);
   const shard=read(canonical);
   assert.equal(shard.acceptance?.sourceCommit,'65c5692c3902049fa936c4e6ec173a6e0a34f4b8');
   assert.equal(shard.acceptance?.pairedReportingPR,820);
   assert.equal(shard.units.length,139);
  }
  const yilan=c.countyCode==='10002'&&county.length===1;
  if(yilan){const intake=require('./council-reporting-yilan-807-intake-audit.cjs');assert.equal(county[0].file,intake.dataFile(c.ballot));intake.audit(read,read(county[0].file),history);}
  const candidateHsinchu=c.countyCode==='10004'&&county.length===1;
  assert.equal(county.length,Number(c.countyCode==='10008'||candidateHsinchu||candidateTaitung||yilan));
  if(candidateHsinchu){
   assert.equal(county[0].file,'assets/village-elections/2026-council-'+c.ballot+'/10004.json');
   const shard=read(county[0].file);
   if(shard.coverageScope==='hc811_'+c.ballot+'_verified_partial_villages'){
    if(!hsinchuLinked.has(k)){
     require('./council-reporting-hsinchu-811-amendment-intake.cjs').audit(read,shard,history);
     const proof=read('sources/villages/2026-hsinchu-indigenous-amendment-811/xinpu-replayed-villages.json');
     const rows=proof.rows.filter(x=>x.ballot===c.ballot);
     assert.equal(rows.length,2);
     hsinchuLinked.set(k,new Map(rows.map(x=>[x.archiveKey,x])));
    }
   }else{
    assert.equal(c.ballot,'mountain');
    require('./council-reporting-hsinchu-777-intake-audit.cjs').audit(read,shard,history);
   }
  }
  mapped.set(k,county.length?read(county[0].file).units:[]);
 }
 assert.equal(nrows,3320);assert.equal(m.control.stationRows,nrows);
 function unit(u,k,held=false){
  const [code,b]=k.split(':'),c=source.get(u.contestId),[pr]=SPECS[k];assert.ok(c&&c.countyCode===code&&c.ballot===b);
  assert.equal(u.countyCode,code);assert.equal(u.ballot,b);assert.equal(u.contestId,c.contestId);assert.equal(u.electionDate,m.date);assert.equal(u.office,'council');assert.equal(u.nature,'regular');
  assert.equal(u.researchPR,pr);assert.equal(u.researchHead,HEADS[pr]);assert.equal(u.scopeStatus,GRAIN);assert.equal(u.unitId,null);assert.equal(u.fullyMappedStatisticsBefore,null);assert.equal(u.priorPartialStatistics,null);assert.deepEqual(u.oldPartialDifferences,{});
  assert.ok(u.mappingNotProposed&&u.boundaryNotProposed);assert.equal(u.sourceArchiveSha256,ZIP);assert.equal(u.originalWorkbook,c.originalWorkbook);assert.equal(u.workbookSha256,c.workbookSha256);
  assert.ok(u.originalMembers.length&&new Set(u.originalMembers).size===u.originalMembers.length);assert.ok(u.taskId.startsWith('village:2026-council-'+b+':'+code));
  const g=key(u.contestId,u.townOfficial,u.originalMembers);assert.ok(scope.has(g)&&!seenGroups.has(g));seenGroups.add(g);
  const selected=new Set(),st=new Map(),vt=new Map();
  for(const e of u.stationEvidence){
   const sk=u.contestId+':'+e.station;assert.ok(!seenStations.has(sk));seenStations.add(sk);selected.add(sk);
   const row=raw.get(sk);assert.ok(row);assert.equal(row.town,u.townOfficial);assert.equal(row.sheet,e.sheet??e.worksheet);assert.deepEqual(row.rows,e.rows??e.excelRows);assert.deepEqual(row.lines,e.originalLabelLines);assert.deepEqual(names(row.lines),sorted(u.originalMembers));
   for(const [f,v] of Object.entries(row.statistics))tally(st,f,v);
   for(const [f,v] of Object.entries(row.votes))tally(vt,f,v);
  }
  assert.deepEqual(sorted(selected),sorted(scope.get(g)));assert.deepEqual(Object.fromEntries(st),u.statisticsAfter);assert.deepEqual(Object.fromEntries(vt),u.candidateVotesControlOnly);check(u.statisticsAfter,u.candidateVotesControlOnly);
  if(code==='10008')assert.ok(Object.values(u.statisticsAfter).every(n=>n===0));
  const stationIds=new Set(u.stationEvidence.map(e=>e.station));
  const overlaps=mapped.get(k).filter(v=>v.contestId===u.contestId&&((v.stationIds||[]).some(s=>stationIds.has(String(s).padStart(4,'0')))||(v.stationEvidence||[]).some(e=>e.id!=null&&stationIds.has(String(e.id).padStart(4,'0')))||(v.townOfficial===u.townOfficial&&(u.originalMembers.includes(v.nameOfficial)||(v.printedVillageLabels||[]).some(s=>u.originalMembers.includes(s))))));
  const adopted=code==='10014'&&mapped.get(k).length>0;
  if(adopted){
   assert.ok(!held);assert.equal(overlaps.length,1,'Taitung original row must have exactly one formal witness');
   const v=overlaps[0];
   assert.equal(v.sourceReportingKey,u.reportingKey);assert.equal(v.townOfficial,u.townOfficial);
   assert.deepEqual(u.originalMembers,[v.nameOfficial]);assert.equal(v.unitType,'village');
   assert.equal(v.countyCode,'10014');assert.equal(v.sourceCode,null);assert.equal(v.boundaryStatus,'missing');
   assert.deepEqual(v.statistics,u.statisticsAfter);
   assert.deepEqual(Object.fromEntries(v.votes),u.candidateVotesControlOnly);
  }else if(['10002','10004'].includes(code)&&overlaps.some(v=>v.sourceId==='20261224-hcyl-original-combined')){
   // Accept a previous original-print archive overlap only against the fixed
   // independently replayed whole-group witness. No splitting, no name-only
   // correspondence, no other mapped unit may share stations or members.
   const proof=read('reports/research-handoffs/20261224-hsinchu-yilan-whole-groups/proof.json');
   const exact=proof.accepted[k].filter(q=>q.original.reportingKey===u.reportingKey);
   assert.ok(!held);assert.equal(exact.length,1,'whole group exact archive witness');
   assert.equal(overlaps.length,1,'whole group exclusive original scope');
   const q=exact[0],v=overlaps[0];assert.deepEqual(v,q.unit);assert.deepEqual(q.original,u);
   assert.equal(v.unitType,'combined');assert.equal(v.sourceCode,null);
   assert.equal(v.sourceReportingKey,u.reportingKey);
   assert.deepEqual([v.contestId,v.townOfficial],[u.contestId,u.townOfficial]);
   assert.deepEqual(sorted(v.printedVillageLabels),sorted(u.originalMembers));
   assert.deepEqual(sorted(v.stationIds),sorted(stationIds));assert.deepEqual(v.stationIds,[q.raw.station]);
   assert.deepEqual(v.statistics,u.statisticsAfter);assert.deepEqual(Object.fromEntries(v.votes),u.candidateVotesControlOnly);
  }else if(code==='10002'&&mapped.get(k).length){
   // The accepted Yilan set uses original reporting keys, never names alone.
   // Residual printed groups remain archival and cannot add another mapped scope.
   const v=overlaps.filter(x=>x.sourceReportingKey===u.reportingKey);
   assert.ok(v.length<=1&&!held);
   if(v.length){assert.deepEqual(u.originalMembers,[v[0].nameOfficial]);assert.deepEqual(v[0].statistics,u.statisticsAfter);assert.deepEqual(Object.fromEntries(v[0].votes),u.candidateVotesControlOnly);}
   for(const row of overlaps)assert.ok(!(row.stationIds||[]).some(id=>stationIds.has(String(id).padStart(4,'0'))),'Yilan cannot infer poll mapping');
  }else if(hsinchuLinked.get(k)?.has(u.reportingKey)){
   const p=hsinchuLinked.get(k).get(u.reportingKey);
   assert.ok(!held);
   assert.equal(overlaps.length,1,'only the fixed Xinpu original scope may overlap');
   const v=overlaps[0];
   assert.deepEqual([u.contestId,u.townOfficial,u.originalMembers],[p.contestId,p.town,[p.village]]);
   assert.equal(v.nameOfficial,p.village);
   assert.equal(v.sourceId,'hc811-xinpu-verified-scope');
   const stations=Object.keys(p.stationNeighborhoods);
   assert.deepEqual(sorted(v.stationIds),sorted(stations));
   assert.deepEqual(sorted(stationIds),sorted([...stations,...(p.sameVillageTransfer?[p.sameVillageTransfer.from]:[])]));
   assert.deepEqual(u.statisticsAfter,v.statistics);
   assert.deepEqual(u.candidateVotesControlOnly,Object.fromEntries(v.votes));
  }else if(code==='10004'&&overlaps.some(v=>v.sourceId==='776-777-direct-20261223')){
   const proof=read('reports/research-handoffs/20261223-hsinchu-direct-776-777/proof.json').groups.filter(x=>x.ballot===b&&x.archiveExactKeys.includes(u.reportingKey));
   assert.ok(!held);assert.equal(proof.length,1);assert.equal(overlaps.length,1);const q=proof[0],v=overlaps[0];
   assert.deepEqual([v.id,v.townOfficial,v.nameOfficial,v.unitType],[q.id,q.town,q.name,'village']);assert.deepEqual(u.originalMembers,[q.name]);
   assert.deepEqual(sorted(v.stationIds),sorted(stationIds));assert.deepEqual(sorted(v.stationIds),sorted(q.stations.map(x=>x.station)));
   assert.deepEqual(v.statistics,u.statisticsAfter);assert.deepEqual(Object.fromEntries(v.votes),u.candidateVotesControlOnly);assert.deepEqual(v.statistics,q.stats);assert.deepEqual(Object.fromEntries(v.votes),q.votes);
  }else if(code==='10004'&&overlaps.some(v=>v.sourceId==='822-official-notice-20261224')){
   // The official initial notice extension must match the existing original-print
   // archive one-to-one, never merely by a common place name or station.
   const proof=read('reports/research-handoffs/20261224-hsinchu-original-notice/compact-proof.json');
   const exact=proof.rows[b].filter(q=>q.reportingKey===u.reportingKey);
   assert.ok(!held);assert.equal(exact.length,1,'official notice must have one exact archive witness');
   assert.equal(overlaps.length,1,'official notice cannot overlap another formal unit');
   const q=exact[0],v=overlaps[0];
   assert.equal(v.sourceId,'822-official-notice-20261224');
   assert.deepEqual([v.contestId,v.townOfficial,v.nameOfficial,v.unitType,v.sourceReportingKey],[q.contest,q.town,q.name,'village',q.reportingKey]);
   assert.deepEqual([u.contestId,u.townOfficial,u.originalMembers],[q.contest,q.town,[q.name]]);
   assert.deepEqual(sorted(v.stationIds),sorted(stationIds));
   assert.deepEqual(sorted(v.stationIds),sorted(q.sourceRows.map(x=>x.station)));
   assert.deepEqual(v.statistics,u.statisticsAfter);assert.deepEqual(Object.fromEntries(v.votes),u.candidateVotesControlOnly);
   assert.deepEqual(v.statistics,q.statistics);assert.deepEqual(Object.fromEntries(v.votes),q.votes);
  }else if(code==='10004'&&overlaps.some(v=>v.sourceId==='20261225-hsinchu-six-original-scopes')){
   // Every overlapping #946 original row is one of six independently admitted
   // exact keys: no zero-outside controls are present in this archive.
   assertHsinchuSixArchive(read,u,k,overlaps,held);
  }else if(code==='10004'&&overlaps.some(v=>v.sourceId==='20270101-hsinchu-777-five-scope')){
   const key777=assertHsinchu777Archive(read,u,k,overlaps,held,raw);assert.ok(!hsinchu777Seen.has(key777));hsinchu777Seen.add(key777);
  }else if(code==='10008'&&overlaps.some(v=>v.sourceId==='824-direct-zero-20261223')){
   const proof=read('reports/research-handoffs/20261223-nantou-824-direct-zero/proof.json').groups.filter(x=>x.ballot===b&&x.reportingKey===u.reportingKey);
   assert.ok(!held);assert.equal(proof.length,1);assert.equal(overlaps.length,1);const q=proof[0],v=overlaps[0];
   assert.ok(q.scopeVerified&&q.geometryValid&&q.zero);assert.deepEqual([v.contestId,v.townOfficial,v.nameOfficial,v.unitType,v.referenceMapId],[q.contestId,q.town,q.name,'village',q.mapId]);assert.deepEqual(u.originalMembers,[q.name]);
   assert.deepEqual(sorted(v.stationIds),sorted(stationIds));assert.deepEqual(sorted(v.stationIds),sorted(q.stationIds));
   assert.deepEqual(v.statistics,u.statisticsAfter);assert.deepEqual(Object.fromEntries(v.votes),u.candidateVotesControlOnly);assert.deepEqual(v.statistics,q.stats);assert.deepEqual(Object.fromEntries(v.votes),q.votes);
   assert.ok(Object.values(v.statistics).every(n=>n===0)&&v.votes.every(x=>x[1]===0));
  }else assert.equal(overlaps.length>0,held,'mapped scope overlap');
  return {counts:{rows:1,statisticsFields:4,stationRows:selected.size,controls:vt.size,zero:+(u.statisticsAfter.registered_voters===0),combined:+(u.originalMembers.length>1),noPriorPartial:1,samePriorPartial:0},adopted};
 }
 const totals={};
 assert.equal(m.files.length,8);
 for(const f of m.files){
  const k=f.countyCode+':'+f.ballot;assert.ok(SPECS[k]&&!output[k]);assert.equal(f.file,'assets/village-precincts/2026-council-reporting-'+f.countyCode+'-'+f.ballot+'.json');assert.equal(sha(f.file),f.sha256);
  const data=read(f.file);assert.equal(data.countyCode,f.countyCode);assert.equal(data.ballot,f.ballot);assert.equal(data.date,m.date);assert.equal(data.grain,GRAIN);assert.deepEqual(data.sourceArchive,m.sourceArchive);
  const count={};let adopted=0;
  for(const u of data.units){const a=unit(u,k);combine(count,a.counts);adopted+=Number(a.adopted);}
  if(f.countyCode==='10014'&&mapped.get(k).length)assert.equal(adopted,mapped.get(k).length);
  if(hsinchuLinked.has(k)){
   const keys=new Set(data.units.map(u=>u.reportingKey));
   for(const proofKey of hsinchuLinked.get(k).keys())assert.ok(keys.has(proofKey),'missing fixed Xinpu archival witness');
  }
  assert.deepEqual(count,f.counts);output[k]={file:f.file,...count,...(adopted?{adoptedIntoVillage:adopted}:{})};combine(totals,count);
 }
 const mountain=mapped.get('10004:mountain').some(v=>v.sourceId==='20270101-hsinchu-777-five-scope');
 assert.deepEqual(sorted(hsinchu777Seen),mountain?sorted(Object.keys(HC777_WITNESSES)):[]);
 for(const [k,s] of Object.entries(SPECS))assert.equal(output[k].rows,s[1]);
 assert.deepEqual(totals,m.totals);assert.equal(totals.rows,946);assert.equal(totals.statisticsFields,3784);assert.equal(totals.stationRows,1922);assert.equal(totals.zero,127);assert.equal(totals.combined,21);assert.equal(seenGroups.size,946);
 return {file:FILE,grain:GRAIN,groups:output,...totals,heldRows:0,controlStationRows:nrows,priorYilanResearchGroups:193,priorHsinchuResearchGroups:23,priorYilanDifferencesHeld:3,priorYilanWorkbookOnlyHeld:32};
}
module.exports={audit,assertHsinchuSixArchive,assertHsinchu777Archive};

