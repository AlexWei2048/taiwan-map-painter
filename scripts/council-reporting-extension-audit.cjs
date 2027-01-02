'use strict';
// #917 supplemental original-print grain. Never count controls as new precinct returns.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),FILE='assets/village-precincts/2026-council-reporting-extension-917.json';
const FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const GRAIN='original_printed_reporting_unit_not_legal_village_mapping',ZIP='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d';
const SPECS={'10010:mountain':[823,148,540],'10005:plains':[833,42,508],'10005:mountain':[833,46,508],'10018:plains':[826,8,359],'10018:mountain':[826,6,359],'10017:plains':[825,53,288],'10017:mountain':[825,68,288]};
const HEADS={823:'cc7b47b86b4a3f87818df37e38064ca3b9d4b950',833:'5e86dcff9758c7c81b2f3499c3416b0a8aec8ea2',826:'bebabcaafeefd4b86f9ee2035fa03e76c598e9b7',825:'8431e88a68bab8533ae165f8d32f0522a1a6231f'};
const WORKBOOKS={'10010':'525171f4c6636334051b5067abd8770bae77013e3e5e77b83a74dcb1dfdd7a8a','10005':'4c414e649bdab676be6db02239af8981d29e27a28e5cc9999d19571f05632858','10018':'b1d18bbd341657c4cae2a9a7109355b1aa04f8b6b0a1b154f37f6522da0ae248','10017':'3501be01e534a674af312f87d65c20806d9d2ca1ecb9fc673da39a245a060a03'};
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,p))).digest('hex');
const sorted=x=>[...x].sort();
const names=x=>x.join('').replace(/^、+|、+$/g,'').split(/[、，,]/).sort();
const key=(cid,t,m)=>JSON.stringify([cid,t,sorted(m)]);
const tally=(m,k,n)=>m.set(k,(m.get(k)||0)+n);
const combine=(a,b)=>{for(const [k,v] of Object.entries(b))a[k]=(a[k]||0)+v;return a};
function check(s,v){assert.deepEqual(sorted(Object.keys(s)),sorted(FIELDS));assert.ok([...Object.values(s),...Object.values(v)].every(n=>Number.isSafeInteger(n)&&n>=0));assert.equal(s.valid_votes+s.invalid_votes,s.ballots_cast);assert.ok(s.ballots_cast<=s.registered_voters);assert.equal(Object.values(v).reduce((a,b)=>a+b,0),s.valid_votes)}
function audit(read,old){
 const m=read(FILE),base=read('assets/village-elections/manifest.json'),history=read('assets/history-2026.json');
 assert.equal(m.date,'2026-11-28');assert.equal(m.office,'council');assert.equal(m.grain,GRAIN);assert.equal(m.sourceArchive.sha256,ZIP);
 assert.deepEqual(m.acceptance,{pr:917,head:'bc3d375c24ad3c70697c8ee62ecb5bb51fb0d7a2',run:49228971863,artifact:16724178295,artifactSha256:'4e8bc96019dba4b12b4807f2963b5ae8cb76e193fba516c1afac56b7d348da54',candidateSha256:'d739b3076c1b1b6ca32d33b4d95888ac334d567fffda35102b7c1d207dd7889b',heldSha256:'97a9cb886948e3fdbff50b2ca3e1096db859418fd13790626d41f71191894462',baselineMain:'0d95edd83047a4998d5fd401f8c6cf4339037c4e'});
 for(const k of ['newVillageVoteCells','newLegalMappings','newExactBoundaries','newPrecinctVoteCells'])assert.equal(m[k],0);
 assert.equal(m.control.file,'sources/villages/2026-council-reporting-control-917.json');assert.equal(sha(m.control.file),m.control.sha256);
 assert.equal(m.held.file,'sources/villages/2026-council-reporting-held-917.json');assert.equal(sha(m.held.file),m.acceptance.heldSha256);assert.equal(m.held.sha256,m.acceptance.heldSha256);
 const controls=read(m.control.file);assert.equal(controls.grain,'raw_source_audit_control_not_new_precinct_returns');assert.deepEqual(controls.sourceArchive,m.sourceArchive);assert.equal(controls.contests.length,7);
 const raw=new Map(),scope=new Map(),mapped=new Map(),source=new Map(),seenGroups=new Set(),seenStations=new Set(),output={};
 let nrows=0;
 for(const c of controls.contests){
  const k=c.countyCode+':'+c.ballot, spec=SPECS[k];assert.ok(spec&&!source.has(k));assert.ok(!old.groups[k]);source.set(k,c);
  assert.match(c.workbookSha256,/^[a-f0-9]{64}$/);if(WORKBOOKS[c.countyCode])assert.equal(c.workbookSha256,WORKBOOKS[c.countyCode]);
  const parent=history.contests.find(p=>p.contest_id===c.contestId&&p.election_id==='2026-council'&&p.electorate===c.ballot);
  assert.ok(parent&&c.contestId.startsWith('council:'+c.countyCode+':'));assert.equal(c.rows.length,spec[2]);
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
  assert.deepEqual(c.parent.statistics,Object.fromEntries(st));assert.deepEqual(c.parent.candidateVotes,Object.fromEntries(vt));assert.equal(c.parent.stations,c.rows.length);assert.equal(c.parent.towns,towns.size);
  const ds=base.datasets.find(d=>d.id==='2026-council-'+c.ballot);assert.ok(ds);
  const county=ds.counties.filter(x=>x.code===c.countyCode);
  if(c.countyCode==='10018'&&county.length){
   // #761 adds positive scopes in a separate village shard. The original-zero
   // rows below still must be disjoint by station and full scoped member name.
   assert.equal(county.length,1);
   assert.equal(county[0].file,'assets/village-elections/2026-council-'+c.ballot+'/10018.json');
   assert.equal(county[0].units,c.ballot==='plains'?116:118);
  }else if(c.countyCode==='10010'){
   assert.equal(county.length,1);
   const spec=require('./council-reporting-chiayi-772-intake-audit.cjs');
   const formal=read(county[0].file);
   // Preserve #917's frozen 42-unit predecessor after authenticating the
   // separately admitted 64 exact positive scopes and its later code-only layer.
   // Keep mapped below on the full current shard to check #917 disjointness.
   let prior=formal;
   if(formal.chiayi64Extension||formal.units.some(u=>u.sourceId==='20270101-chiayi-772-64-exact')){
    const n=require('./council-reporting-chiayi-772-64-exact.cjs').source(read,formal,history);
    prior=n.old;assert.deepEqual([county[0].file,county[0].units,formal.units.length,prior.units.length,n.checks,n.archiveOverlap,n.archiveTotal,n.archiveOnly],[spec.dataFile,106,106,42,320,46,92,46]);
   }else assert.deepEqual([county[0].file,county[0].units],[spec.dataFile,42]);
   assert.equal(prior.units.length,42);spec.audit(read,prior,history);
  }else if(c.countyCode==='10017'){
   assert.equal(county.length,1);
   const spec=require('./council-reporting-keelung-762-intake-audit.cjs');
   // Counts include independently admitted whole-group reporting units; earlier annex rows remain disjoint.
   assert.deepEqual([county[0].file,county[0].units],[spec.dataFile(c.ballot),c.ballot==='plains'?76:64]);
   spec.audit(read,read(county[0].file),history);
  }else assert.equal(county.length,Number(c.countyCode==='10005'));
  mapped.set(k,county.length?read(county[0].file).units:[]);
 }
 assert.equal(nrows,2850);assert.equal(m.control.stationRows,nrows);
 function unit(u,k,held=false){
  const [code,b]=k.split(':'),c=source.get(k),[pr]=SPECS[k];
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
  if(['10005','10018'].includes(code))assert.ok(Object.values(u.statisticsAfter).every(n=>n===0));
  const stationIds=new Set(u.stationEvidence.map(e=>e.station));
  const overlaps=mapped.get(k).filter(v=>v.contestId===u.contestId&&((v.stationIds||[]).some(s=>stationIds.has(s))||(v.townOfficial===u.townOfficial&&(u.originalMembers.includes(v.nameOfficial)||(v.printedVillageLabels||[]).some(s=>u.originalMembers.includes(s)))))).map(v=>v.id);
  if(code==='10010'&&!held&&overlaps.length){
   const v=mapped.get(k).find(x=>x.id===overlaps[0]),proof=read('reports/research-handoffs/20261223-chiayi-823-direct/proof.json').groups.filter(x=>x.ballot===b&&x.reportingKey===u.reportingKey);
   assert.equal(overlaps.length,1);assert.equal(proof.length,1);const q=proof[0];
   assert.equal(v.sourceId,'823-direct-20261223');assert.deepEqual([v.townOfficial,v.nameOfficial,v.unitType],[q.town,q.name,'village']);assert.deepEqual(u.originalMembers,[q.name]);
   assert.deepEqual(sorted(v.stationIds),sorted(stationIds));assert.deepEqual(v.statistics,u.statisticsAfter);assert.deepEqual(Object.fromEntries(v.votes),u.candidateVotesControlOnly);
  }else if(code==='10018'&&!held&&overlaps.length){
   const v=mapped.get(k).find(x=>x.id===overlaps[0]),proof=read('reports/research-handoffs/20261223-hsinchu-city-826-zero/proof.json').groups.filter(x=>x.ballot===b&&x.reportingKey===u.reportingKey);
   assert.equal(overlaps.length,1);assert.equal(proof.length,1);const q=proof[0];
   assert.equal(v.sourceId,'826-direct-zero-20261223');assert.deepEqual([v.townOfficial,v.nameOfficial,v.unitType],[q.town,q.name,'village']);assert.deepEqual(u.originalMembers,[q.name]);
   assert.deepEqual(sorted(v.stationIds),sorted(stationIds));assert.deepEqual(v.statistics,u.statisticsAfter);assert.deepEqual(Object.fromEntries(v.votes),u.candidateVotesControlOnly);assert.ok(Object.values(v.statistics).every(n=>n===0));
  }else if(['10005','10017'].includes(code)&&!held&&overlaps.length){
   const v=mapped.get(k).find(x=>x.id===overlaps[0]);
   const proof=read(code==='10005'?'reports/research-handoffs/20261223-miaoli-833-zero/proof.json':'reports/research-handoffs/20261223-keelung-direct/proof.json').groups.filter(x=>x.ballot===b&&x.archiveExactKeys.includes(u.reportingKey));
   assert.equal(overlaps.length,1);assert.equal(proof.length,1);const q=proof[0];
   assert.equal(v.sourceId,code==='10005'?'833-direct-zero-20261223':'762-direct-20261223');assert.deepEqual([v.id,v.townOfficial,v.nameOfficial,v.unitType],[q.id,q.town,q.name,'village']);assert.deepEqual(u.originalMembers,[q.name]);
   assert.deepEqual(sorted(v.stationIds),sorted(stationIds));assert.deepEqual(v.statistics,u.statisticsAfter);assert.deepEqual(Object.fromEntries(v.votes),u.candidateVotesControlOnly);if(code==='10005')assert.ok(Object.values(v.statistics).every(n=>n===0));
  }else assert.equal(overlaps.length>0,held,'mapped scope overlap');
  return {counts:{rows:1,statisticsFields:4,stationRows:selected.size,controls:vt.size,zero:+(u.statisticsAfter.registered_voters===0),combined:+(u.originalMembers.length>1),noPriorPartial:1,samePriorPartial:0},overlaps};
 }
 const totals={};
 assert.equal(m.files.length,7);
 for(const f of m.files){
  const k=f.countyCode+':'+f.ballot;assert.ok(SPECS[k]&&!output[k]);assert.equal(f.file,'assets/village-precincts/2026-council-reporting-'+f.countyCode+'-'+f.ballot+'.json');assert.equal(sha(f.file),f.sha256);
  const data=read(f.file);assert.equal(data.countyCode,f.countyCode);assert.equal(data.ballot,f.ballot);assert.equal(data.date,m.date);assert.equal(data.grain,GRAIN);assert.deepEqual(data.sourceArchive,m.sourceArchive);
  const count={};for(const u of data.units)combine(count,unit(u,k).counts);
  assert.deepEqual(count,f.counts);output[k]={file:f.file,...count};combine(totals,count);
 }
 const held=read(m.held.file);assert.equal(held.length,1);assert.equal(m.held.rows,1);
 const h=held[0],k=h.unit.countyCode+':'+h.unit.ballot;assert.equal(h.unit.countyCode,'10005');assert.equal(h.reason,'mapped_station_or_label_overlap');
 assert.deepEqual(sorted(unit(h.unit,k,true).overlaps),sorted(h.existingMappedIds));
 for(const [k,s] of Object.entries(SPECS))assert.equal(output[k].rows+Number(k===h.unit.countyCode+':'+h.unit.ballot),s[1]);
 assert.deepEqual(totals,m.totals);assert.equal(totals.rows,370);assert.equal(totals.statisticsFields,1480);assert.equal(seenGroups.size,371);
 return {file:FILE,grain:GRAIN,groups:output,...totals,heldRows:1,controlStationRows:nrows,heldMappedOverlap:{countyCode:h.unit.countyCode,ballot:h.unit.ballot,contestId:h.unit.contestId,townOfficial:h.unit.townOfficial,originalMembers:h.unit.originalMembers,stationIds:h.unit.stationEvidence.map(e=>e.station),existingMappedIds:h.existingMappedIds}};
}
module.exports={audit};


