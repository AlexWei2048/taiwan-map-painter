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
function auditDirect(read,s,h){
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

const noticeRoot='reports/research-handoffs/20261224-changhua-combined-notice/';
const noticeSource='783-original-notice-covered-20261224';
function audit(read,s,h){
 const newer=require('./council-reporting-changhua-20270102-sixteen.cjs').check(read,s,h);if(newer.rows.length){const prior=audit(read,newer.base,h);return {checks:prior.checks+newer.checks,issues:prior.issues};}
 s=require("../history-village-core.js").changhua2026OfficialCodesPrior(s)??s;
 const additional=require('./council-reporting-changhua-yilan-20270101-whole-groups.cjs').check(read,s,h);if(additional.rows.length){const old=audit(read,additional.base,h);return {checks:old.checks+additional.checks,issues:old.issues};}
 if(!s.acceptance?.noticeExtensionUnits)return auditDirect(read,s,h);
 const b=s.ballot,cid='council:10007:'+spec[b][0];
 const added=s.units.filter(u=>u.sourceId===noticeSource),old=s.units.filter(u=>u.sourceId!==noticeSource),prior=auditDirect(read,{...s,units:old},h);
 const proof=read(noticeRoot+'geometry-proof.json'),scope=read(noticeRoot+'notice-scope-all.json'),prepared=read(noticeRoot+'scope-candidate.json');
 A.deepEqual([prepared.noticePdf,prepared.noticeOds,proof.sourceSHA256,proof.originalWorkbookSHA256,proof.referenceDate,proof.electionDayLegalBoundary,proof.features],['4b9454fe0eedeae3fa14c6a2534b86031ea3f75ba699230542ef43efe0decaf5','4e567864a79e25b04e7861a673e72dc106d3d33bb845298651a7536271f8a8f7','892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d','3bf86d6fa07824ed2267536e88fe9e31650b2f91733a5ca3bff3dd2856c5cf10','2026-11-26',false,7986]);
 const selected=proof.accepted[b];A.equal(Object.keys(scope).length,1087);A.deepEqual([selected.length,added.length,s.acceptance.noticeExtensionUnits],Array(3).fill(b==='plains'?29:27));A.equal(selected.filter(x=>x.members.length>1).length,b==='plains'?26:25);
 const ctrl=read('assets/village-precincts/2026-council-'+b+'.json').stations.filter(x=>x.countyCode==='10007'&&x.contestId===cid),by=new Map(ctrl.map(u=>[u.station,u])),arch=read(oldFile(b)).units;
 const used=new Set(old.flatMap(u=>u.stationIds)),ids=new Set(old.map(u=>u.id)),membersSeen=new Set(old.map(u=>key(u.townOfficial,u.nameOfficial))),mapSeen=new Set(old.map(u=>s.scopedReference.unitCodes[u.id][0]));
 const same=(x,y)=>A.deepEqual([...x].sort(),[...y].sort());
 let checks=prior.checks;
 for(const q of selected){
  const id='2026-11-28:'+cid+':'+q.town+':'+q.members.join('、'),u=added.find(x=>x.id===id);A.ok(u&&!ids.has(id));ids.add(id);
  A.deepEqual([u.contestId,u.countyCode,u.townOfficial,u.nameOfficial,u.unitType,u.sourceCode,u.boundaryStatus],[cid,'10007',q.town,q.members.join('、'),q.members.length>1?'combined':'village',null,'missing']);
  for(const name of q.members){const k=key(q.town,name);A.ok(!membersSeen.has(k));membersSeen.add(k)}
  const base=prepared.candidate[b].filter(x=>x.town===q.town&&JSON.stringify(x.members)===JSON.stringify(q.members));A.equal(base.length,1);A.deepEqual([base[0].stations,base[0].statistics,base[0].votes],[q.stations,q.statistics,q.votes]);
  const a=arch.filter(x=>x.townOfficial===q.town&&JSON.stringify(x.originalMembers)===JSON.stringify(q.members));A.equal(a.length,1);same(a[0].stationEvidence.map(x=>x.station),q.stations);A.deepEqual([a[0].statisticsAfter,a[0].candidateVotesControlOnly],[q.statistics,q.votes]);
  A.deepEqual([u.stationIds,u.statistics,Object.fromEntries(u.votes)],[q.stations,q.statistics,q.votes]);
  const actual=q.stations.map((n,i)=>{const z=by.get(n),nScope=scope[n];A.ok(z&&nScope&&!used.has(n));used.add(n);A.equal(z.townOfficial,q.town);
   A.deepEqual([z.sourceRow,...z.continuationRows],q.sourceRows[i]);
   if(z.statistics.registered_voters>0){A.equal(nScope.town,q.town);same(nScope[b],q.members);}
   A.deepEqual(nScope,q.scope[i]);return z;});
  A.ok(ctrl.filter(z=>z.statistics.registered_voters>0&&scope[z.station].town===q.town&&scope[z.station][b].some(m=>q.members.includes(m))).every(z=>q.stations.includes(z.station)));
  for(const k of K)A.equal(actual.reduce((n,z)=>n+z.statistics[k],0),u.statistics[k]);
  for(const [id,v] of u.votes)A.equal(actual.reduce((n,z)=>n+z.votes.find(t=>t[0]===id)[2],0),v);
  for(let i=0;i<q.mapCodes.length;i++){const code=q.mapCodes[i],g=proof.geometry[code];A.ok(g&&!mapSeen.has(code));mapSeen.add(code);A.deepEqual([g.officialTown,g.officialVillage],[q.town,q.members[i]]);A.ok(g.sourceValid&&g.renderValid&&g.projectionDifference<1e-7&&!g.rawOverlap.length&&!g.invalidNeighbors.length&&!g.renderOverlap.length)}
  if(q.members.length===1)A.deepEqual(s.scopedReference.unitCodes[u.id],[q.mapCodes[0],q.mapNames[0]]);
  else {A.ok(!s.scopedReference.unitCodes[u.id]);A.deepEqual(u.printedVillageLabels,q.members);A.deepEqual(s.wholeGroupReference2026.unitCodes[u.id],q.mapCodes.map((c,i)=>[c,q.mapNames[i],q.members[i]]));}
  checks+=(actual.length+1)*(K.length+u.votes.length);
 }
 return {checks,issues:[]};
}

function archiveOverlap(read,s,printedPath){
 const newer=require('./council-reporting-changhua-20270102-sixteen.cjs').check(read,s);if(newer.rows.length){const prior=archiveOverlap(read,newer.base,printedPath);return {linked:prior.linked+newer.archiveRows,archiveOnly:prior.archiveOnly-newer.archiveRows,statisticsAlreadyPublished:prior.statisticsAlreadyPublished+newer.archiveRows*4,newlyPromotedArchiveRows:newer.archiveRows,newIndependentOriginalRows:newer.freshRows,newFormalOriginalRows:newer.rows.length};}
 const b=s.ballot;
 A.equal(printedPath,oldFile(b));
 const printed=read(printedPath).units,form=new Map(s.units.map(u=>[key(u.townOfficial,u.nameOfficial),u])),linked=new Set();
 A.equal(printed.length,spec[b][5]);
 const used=new Set(s.units.flatMap(u=>u.stationIds));
 for(const row of printed){
  const id=key(row.townOfficial,row.originalMembers.join('、'));
  const u=form.get(id);
  if(!u){A.ok(!row.stationEvidence.some(e=>used.has(e.station)));continue;}
  A.ok(!linked.has(id));linked.add(id);
  A.deepEqual(u.statistics,row.statisticsAfter);
  A.deepEqual(pairs(Object.fromEntries(u.votes)),pairs(row.candidateVotesControlOnly));
  A.ok(u.stationIds.every(n=>row.stationEvidence.some(e=>e.station===n)));
  if(u.sourceId===noticeSource) A.deepEqual([...u.stationIds].sort(),row.stationEvidence.map(e=>e.station).sort());
 }
 A.equal(linked.size,form.size);
 return {linked:linked.size,archiveOnly:printed.length-linked.size,statisticsAlreadyPublished:linked.size*4};
}
module.exports={audit,archiveOverlap,dataFile};

