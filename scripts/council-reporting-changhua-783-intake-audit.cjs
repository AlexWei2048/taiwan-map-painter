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
function audit(read,s,h) {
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
