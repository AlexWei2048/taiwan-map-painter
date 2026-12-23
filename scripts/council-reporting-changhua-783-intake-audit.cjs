'use strict';
const A=require('node:assert/strict'),K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const base='sources/villages/changhua-2026-indigenous-candidate/';
const spec={plains:['09',192,2,695,4,489],mountain:['10',265,8,1120,5,501]};
const dataFile=b=>'assets/village-elections/2026-council-'+b+'/10007.json';
const oldFile=b=>'assets/village-precincts/2026-council-reporting-10007-'+b+'-783-glyph-expanded.json';
const supplement='sources/villages/changhua-2026-indigenous-covered-cells-followup/covered-addenda.json';
const witness={plains:[['二林鎮','華崙里','1013',52,53],['伸港鄉','溪底村','0470',15,16],['鹿港鎮','東崎里','0310',89,90]],mountain:[['彰化市','福山里','0178',251,252]]};
function rows(r,b){
 const extra=r(supplement)[b],expect=witness[b];
 A.equal(extra.length,expect.length);
 for(const [t,v,n,a,z] of expect){
  const match=extra.find(u=>u.town===t&&u.village===v),p=match?.coveredCells;
  A.equal(p?.length,1);
  A.deepEqual([p[0].town,p[0].village,p[0].station,p[0].anchorRow,p[0].coveredRow],[t,v,n,a,z]);
  A.ok(p[0].ballotText.includes(b==='plains'?'平地原住民':'山地原住民')&&match.stations.includes(n));
 }
 return [...Array.from({length:spec[b][4]},(_,i)=>r(base+b+'-'+(i+1)+'.json')).flat(),...extra];
}
const pairs=o=>Object.entries(o).sort(([a],[b])=>a.localeCompare(b));
const key=(t,n)=>t+'|'+n;
function auditPrior(read,s,h) {
 const b=s.ballot,[d,n,num,valid,,,]=spec[b],cid='council:10007:'+d;
 A.equal(s.supplementalEvidence,supplement);
 const source=rows(read,b),stationFile=read('assets/village-precincts/2026-council-'+b+'.json');
 const controls=stationFile.stations.filter(z=>z.countyCode==='10007'&&z.contestId===cid);
 const by=new Map(controls.map(z=>[z.station,z])), roster=h.candidacies.filter(c=>c.contest_id===cid),parent=h.contests.find(z=>z.contest_id===cid);
 const proven=new Map(source.map(x=>[key(x.town,x.village),x])),used=new Set(),seen=new Set(),features=new Set();
 A.deepEqual([s.countyCode,s.electionDate,s.office,s.mapRenderable,s.coverageScope,s.candidates.length,roster.length,s.units.length,proven.size,by.size,controls.length],['10007','2026-11-28','council',false,'ch783_'+b+'_verified_whole_villages_from_archive',num,num,n,n,1087,1087]);
 A.deepEqual(s.acceptance,{researchPR:783,sourceCommit:'edef440e629fae524a5ecfd80d02a526f4b1b07e',sourceEvidence:base+'summary.json'});
 for(const c of roster){
  const z=s.candidates.find(x=>x.id===c.candidacy_id);
  A.deepEqual([z.contestId,z.candidacyRef,z.number,z.name,z.party,z.gender,z.officialElected],[cid,c.candidacy_id,c.ballot_number,c.candidate_name,c.party_name,c.gender,c.elected_official]);
  A.equal(controls.reduce((n,r)=>n+r.votes.find(v=>v[0]===c.candidacy_id)[2],0),c.votes);
 }
 for(const k of K)A.equal(controls.reduce((n,r)=>n+r.statistics[k],0),parent[k]);
 for(const u of s.units){
  const id=key(u.townOfficial,u.nameOfficial),z=proven.get(id),f=s.scopedReference.unitCodes[u.id];
  A.ok(z&&!seen.has(id)&&f&&!features.has(f[0]));seen.add(id);features.add(f[0]);
  A.deepEqual([u.unitType,u.countyCode,u.contestId,u.districtCode,u.sourceCode,u.boundaryStatus,f[0]],['village','10007',cid,d,null,'missing',z.code]);
  A.deepEqual(u.stationIds,z.stations);A.deepEqual(u.sourceRows,z.workbookRows.flat());
  const matched=u.stationIds.map((k,i)=>{
   const source=by.get(k);A.ok(source&&!used.has(k));used.add(k);
   A.deepEqual([source.townOfficial,[source.sourceRow,...source.continuationRows]],[u.townOfficial,z.workbookRows[i]]);
   return source;
  });
  for(const k of K)A.equal(matched.reduce((p,i)=>p+i.statistics[k],0),z.statistics[k]);
  A.deepEqual(u.statistics,z.statistics);
  A.deepEqual(pairs(Object.fromEntries(u.votes)),pairs(z.votes));
  for(const [id,value] of u.votes)A.equal(matched.reduce((p,i)=>p+i.votes.find(v=>v[0]===id)[2],0),value);
 }
 A.equal(s.units.reduce((n,r)=>n+r.statistics.valid_votes,0),valid);
 return {checks:K.length+num,issues:[]};
}

const directProof='reports/research-handoffs/20261223-changhua-783-direct/proof.json';
function audit(read,s,h){
 if(!s.acceptance?.directExtensionUnits)return auditPrior(read,s,h);
 const b=s.ballot, rows=read(directProof).groups.filter(x=>x.ballot===b), direct=s.units.filter(u=>u.sourceId==='783-direct-20261223'),old=s.units.filter(u=>u.sourceId!=='783-direct-20261223'), prior=auditPrior(read,{...s,units:old,acceptance:{researchPR:s.acceptance.researchPR,sourceCommit:s.acceptance.sourceCommit,sourceEvidence:s.acceptance.sourceEvidence}},h);
 A.deepEqual([direct.length,rows.length,s.acceptance.directExtensionUnits],Array(3).fill(b==='plains'?213:158));
 const cid='council:10007:'+spec[b][0],raw=read('assets/village-precincts/2026-council-'+b+'.json').stations.filter(x=>x.contestId===cid&&x.countyCode==='10007'),by=new Map(raw.map(z=>[z.station,z])),archive=read(oldFile(b)).units,used=new Set(old.flatMap(u=>u.stationIds)),seen=new Set(old.map(u=>u.id)),p=read(directProof);
 A.equal(p.sourceWorkbook.workbookSha256,'3bf86d6fa07824ed2267536e88fe9e31650b2f91733a5ca3bff3dd2856c5cf10');A.equal(p.sourceWorkbook.noticeOdsSHA256,'4e567864a79e25b04e7861a673e72dc106d3d33bb845298651a7536271f8a8f7');
 let checks=prior.checks;
 for(const q of rows){
  const u=direct.find(z=>z.id===q.id);A.ok(u&&!seen.has(u.id));seen.add(u.id);
  A.deepEqual([u.countyCode,u.contestId,u.townOfficial,u.nameOfficial,u.unitType,u.sourceCode],['10007',cid,q.town,q.name,'village',null]);A.equal(q.sameVersionGeometrySafe,true);A.deepEqual(s.scopedReference.unitCodes[u.id],[q.refCode,q.displayName]);A.deepEqual(u.statistics,q.stats);A.deepEqual(Object.fromEntries(u.votes),q.votes);
  A.deepEqual(u.stationIds,q.stations.map(z=>z.station));A.deepEqual(q.archiveIdentity.members,[q.name]);A.deepEqual(q.archiveIdentity.stations,[...u.stationIds].sort());
  const a=archive.filter(z=>z.contestId===cid&&z.townOfficial===q.town&&JSON.stringify(z.originalMembers)===JSON.stringify([q.name])&&JSON.stringify(z.stationEvidence.map(x=>x.station).sort())===JSON.stringify(q.archiveIdentity.stations));
  A.equal(a.length,1);A.deepEqual(a[0].statisticsAfter,q.stats);A.deepEqual(a[0].candidateVotesControlOnly,q.votes);
  for(const t of q.stations){const z=by.get(t.station);A.ok(z&&!used.has(t.station));used.add(t.station);
   A.deepEqual([z.townOfficial,z.statistics,Object.fromEntries(z.votes.map(v=>[v[0],v[2]])),[z.sourceRow,...z.continuationRows]],[q.town,t.statistics,t.votes,t.rows]);A.deepEqual(t.members,[q.name]);
   if(t.statistics.registered_voters>0){const e=q.scopeEvidence[t.station];A.ok(e?.length&&e.every(s=>s.name===q.name&&s.ballotNote.includes(b==='plains'?'平地原住民':'山地原住民')));}
   checks+=K.length+u.votes.length;
  }
  for(const k of K)A.equal(q.stations.reduce((n,x)=>n+x.statistics[k],0),u.statistics[k]);for(const [id,v] of u.votes)A.equal(q.stations.reduce((n,x)=>n+x.votes[id],0),v);checks+=K.length+u.votes.length;
 }
 return {checks,issues:[]};
}

function archiveOverlap(read,s,printedPath){
 const b=s.ballot;
 A.equal(printedPath,oldFile(b));
 const printed=read(printedPath).units,form=new Map(s.units.map(u=>[key(u.townOfficial,u.nameOfficial),u])),linked=new Set();
 A.equal(printed.length,spec[b][5]);
 const used=new Set(s.units.flatMap(u=>u.stationIds));
 for(const row of printed){
  const id=key(row.townOfficial,row.originalMembers.length===1?row.originalMembers[0]:'');
  const u=form.get(id);
  if(!u){A.ok(!row.stationEvidence.some(e=>used.has(e.station)));continue;}
  A.ok(!linked.has(id));linked.add(id);
  A.deepEqual(u.statistics,row.statisticsAfter);
  A.deepEqual(pairs(Object.fromEntries(u.votes)),pairs(row.candidateVotesControlOnly));
  A.ok(u.stationIds.every(n=>row.stationEvidence.some(e=>e.station===n)));
 }
 A.equal(linked.size,form.size);
 return {linked:linked.size,archiveOnly:printed.length-linked.size,statisticsAlreadyPublished:linked.size*4};
}
module.exports={audit,archiveOverlap,dataFile};

