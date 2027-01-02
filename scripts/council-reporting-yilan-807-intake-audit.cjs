'use strict';
const A=require('node:assert/strict'),F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const dir='reports/research-handoffs/20261221-yilan-indigenous-village-proof/';
const oldFile=b=>'assets/village-precincts/2026-council-reporting-10002-'+b+'.json';
const dataFile=b=>'assets/village-elections/2026-council-'+b+'/10002.json';
const acc=(rows,field,keys)=>Object.fromEntries(keys.map(k=>[k,rows.reduce((n,r)=>n+(r[field]?.[k]??0),0)]));
const members=lines=>[...new Set(lines.join('').split(/[、，,]+/u).map(s=>s.trim()).filter(Boolean))].sort();
function auditExisting(read,s,main){
 const proof=read(dir+'reconcile-result.json'), geom=read(dir+'geometry-result.json');
 const expected=s.ballot==='plains'?[123,140,['11'],29]:[109,110,['12','13'],15];
 const ext=read('reports/research-handoffs/20261223-yilan-807-extension/proof.json'), direct=new Map(ext.candidate.filter(x=>x.ballot===s.ballot).map(x=>[x.id,x]));
 A.equal(direct.size,expected[3]);
 A.deepEqual([s.year,s.office,s.countyCode,s.electionDate,s.coverageScope,s.mapRenderable,s.units.length],[2026,'council','10002','2026-11-28','yl807_'+s.ballot+'_verified_partial_villages',false,expected[0]+expected[3]]);
 A.equal(s.acceptance?.researchPR,807);A.equal(s.acceptance.sourceCommit,'7f5df6a0cc62024431deef97d450a46dfbc3d7c8');A.equal(s.acceptance.partialCoverage,true);
 const rawFile=read('sources/villages/2026-council-reporting-control-919-920.json');
 const old=new Map(read(oldFile(s.ballot)).units.map(x=>[x.reportingKey,x]));
 const selected=new Map(proof.matched.filter(x=>x.ballot===s.ballot).map(x=>[x.reportingKey,x]));
 const safe=new Set(geom.safeMapIds), refs={}, used=new Set(), usedRows=new Set();
 const table=new Map(read('assets/village-elections/2026-council-regional/10002.json').units.map(x=>[JSON.stringify([x.townOfficial,x.nameOfficial]),x]));
 let checks=0;
 A.equal(selected.size,expected[0]);A.equal(s.scopedReference?.electionDayLegalBoundary,false);
 for(const u of s.units){
  if(u.sourceId==='807-direct-20261223'){
   const r=direct.get(u.id);A.ok(r&&!usedRows.has(u.id));usedRows.add(u.id);
   const cid=Object.keys(r.votes)[0].split(':').slice(0,-1).join(':');
   A.deepEqual([u.id,u.countyCode,u.contestId,u.townOfficial,u.nameOfficial,u.sourceCode,u.unitType,u.boundaryStatus],[r.id,'10002',cid,r.town,r.name,null,'village','missing']);
   const t=table.get(JSON.stringify([r.town,r.name]));A.ok(t);A.deepEqual([u.townCode,u.name,u.town],[t.townCode,t.name,t.town]);
   const raw=rawFile.contests.find(x=>x.contestId===cid);
   const source=raw.rows.filter(q=>q.town===r.town&&JSON.stringify(members(q.lines))===JSON.stringify([r.name]));
   A.equal(source.length,r.stations.length);
   for(const q of source){const z=r.stations.find(x=>x.station===q.station);A.ok(z);A.deepEqual([q.rows,q.votes,q.statistics],[z.rows,z.votes,z.statistics]);const key=cid+':'+q.station;A.ok(!used.has(key));used.add(key);}
   A.deepEqual(acc(source,'statistics',F),u.statistics);A.deepEqual(acc(source,'votes',u.votes.map(x=>x[0])),Object.fromEntries(u.votes));A.deepEqual(r.stats,u.statistics);A.deepEqual(r.votes,Object.fromEntries(u.votes));
   if(r.mapSafe){A.ok(ext.safeMapIds.includes(r.refCode));refs[u.id]=[r.refCode,u.name];}
   checks+=F.length+u.votes.length;continue;
  }
  const r=selected.get(u.sourceReportingKey), ar=old.get(u.sourceReportingKey);A.ok(r&&ar&&!usedRows.has(r.reportingKey));usedRows.add(r.reportingKey);
  A.deepEqual([u.id,u.countyCode,u.contestId,u.townOfficial,u.nameOfficial,u.sourceCode,u.unitType,u.boundaryStatus],[[s.electionDate,r.contest,r.town,r.name].join(':'),'10002',r.contest,r.town,r.name,null,'village','missing']);
  const t=table.get(JSON.stringify([r.town,r.name]));A.ok(t);A.deepEqual([u.townCode,u.name,u.town],[t.townCode,t.name,t.town]);
  A.deepEqual(ar.originalMembers,[r.name]);A.equal(ar.townOfficial,r.town);A.equal(ar.contestId,r.contest);A.equal(ar.scopeType,'original_single_village_reporting_unit');
  A.deepEqual(u.statistics,ar.statisticsAfter);A.deepEqual(u.statistics,r.stats);
  A.deepEqual(u.votes,r.votes.map(([c,v])=>[c,v]));A.deepEqual(Object.fromEntries(u.votes),ar.candidateVotesControlOnly);
  A.deepEqual(u.candidateSource.rows,Object.fromEntries(r.votes.map(([c,v,row])=>[c,row])));
  const raw=rawFile.contests.find(x=>x.contestId===u.contestId);
  const source=raw.rows.filter(q=>q.town===r.town&&JSON.stringify(members(q.lines))===JSON.stringify([r.name]));
  A.ok(source.length>0);A.deepEqual(source.map(x=>x.station).sort(),ar.stationEvidence.map(x=>x.station).sort());
  for(const x of source){const id=u.contestId+':'+x.station;A.ok(!used.has(id));used.add(id);}
  A.deepEqual(acc(source,'statistics',F),u.statistics);
  A.deepEqual(acc(source,'votes',u.votes.map(x=>x[0])),Object.fromEntries(u.votes));
  if(safe.has(r.refCode))refs[u.id]=[r.refCode,u.name];
  checks+=F.length+u.votes.length;
 }
 A.deepEqual(s.scopedReference.unitCodes,refs);A.equal(Object.keys(refs).length,expected[1]);
 for(const dix of expected[2]){
  const cid='council:10002:'+dix,c=main.contests.find(x=>x.contest_id===cid),raw=rawFile.contests.find(x=>x.contestId===cid),roster=main.candidacies.filter(x=>x.contest_id===cid),ids=roster.map(x=>x.candidacy_id);
  const st=acc(raw.rows,'statistics',F),votes=acc(raw.rows,'votes',ids);
  A.deepEqual(st,Object.fromEntries(F.map(k=>[k,c[k]])));A.deepEqual(votes,Object.fromEntries(roster.map(x=>[x.candidacy_id,x.votes])));
  A.deepEqual(s.candidates.filter(x=>x.contestId===cid).map(x=>[x.id,x.number]).sort(),roster.map(x=>[x.candidacy_id,x.ballot_number]).sort());
  for(const town of new Set(raw.rows.map(x=>x.town))){
   const rows=raw.rows.filter(x=>x.town===town), local=s.units.filter(x=>x.contestId===cid&&x.townOfficial===town);
   const included=rows.filter(x=>used.has(cid+':'+x.station)), residual=rows.filter(x=>!used.has(cid+':'+x.station));
   const countyTown=local[0]?.town??localTown(read,town);
   const official=main.rows.filter(x=>x.level==='town'&&ids.includes(x.candidateId)&&[town,countyTown].includes(x.town));
   A.equal(official.length,ids.length);
   const localVotes=Object.fromEntries(ids.map(id=>[id,local.reduce((a,x)=>a+(new Map(x.votes).get(id)??0),0)]));
   A.deepEqual(localVotes,acc(included,'votes',ids));A.deepEqual(acc(local,'statistics',F),acc(included,'statistics',F));
   const rest=acc(residual,'votes',ids);for(const x of official)A.equal(localVotes[x.candidateId]+rest[x.candidateId],x.votes);
   checks+=F.length+ids.length;
  }
  checks+=F.length+ids.length;
 }
 if(s.acceptance.parentChecks!==undefined)A.equal(s.acceptance.parentChecks,checks);
 return {checks,issues:[]};
}
function localTown(read,town){
 const p=read('assets/village-elections/2026-council-regional/10002.json');
 return p.units.find(u=>u.townOfficial===town)?.town;
}
const whole=require('./council-reporting-hcyl-whole-groups.cjs');
const extra={plains:require('./council-reporting-yilan-66-exact.cjs'),mountain:require('./council-reporting-yilan-75-exact.cjs')};
function audit(read,s,main){const adopted=require('./council-reporting-changhua-yilan-20270101-whole-groups.cjs').check(read,s,main),fresh=extra[s.ballot].check(read,adopted.base,main),{base,groups}=whole.check(read,fresh.base,main);const old=auditExisting(read,base,main);return {checks:old.checks+groups.reduce((n,u)=>n+u.votes.length+4,0)+(fresh.checks||0)+adopted.checks,issues:old.issues};}
module.exports={audit,dataFile,oldFile};
