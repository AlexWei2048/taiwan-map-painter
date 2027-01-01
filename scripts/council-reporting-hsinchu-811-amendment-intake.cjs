'use strict';
const A=require('node:assert/strict'),F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const proofPath='sources/villages/2026-hsinchu-indigenous-amendment-811/replayed-villages.json';
const oldPath='sources/villages/hsinchu-county-2026-mountain/workbook-scope-proof.json';
const amended=['0250','0251','0252','0257','0258'];
const SHA='58e106edcabbdc937ccab5bb60cc96c42b36c7a4112a18943ab080f4ca966f1d';
const key=(c,ss)=>c+':'+[...ss].sort().join(',');
const name=r=>'2026-11-28:'+r.contestId+':'+r.town+':'+r.members[0];
function auditPrior(read,s,parent){
 const P=read(proofPath),b=s.ballot,pl=b==='plains';
 A.deepEqual([P.date,P.countyCode,P.amendment.scopeCountyTown,P.amendment.sha256,P.amendment.amendedStations],['2026-11-28','10004','新竹縣新埔鎮',SHA,amended]);
 A.equal(s.coverageScope,'hc811_'+b+'_verified_partial_villages');A.equal(s.coverage.status,'partial');A.equal(s.mapRenderable,false);
 const rows=P.rows.filter(x=>x.electorate===b),adopt=rows.filter(x=>x.state==='candidate_formal_village'),preserved=rows.filter(x=>x.state==='already_formal'),held=rows.filter(x=>x.state==='preserve_archive_combined');
 A.deepEqual([adopt.length,preserved.length,held.length,s.units.length],pl?[3,0,1,5]:[8,10,1,20]);
 const raw=read('assets/village-precincts/2026-council-'+b+'-10004.json').stations;
 const stations=new Map(raw.map(x=>[key(x.contestId,[x.station]),x]));A.equal(stations.size,492);
 const used=new Set(),eligible=new Set(adopt.map(name)),oldIds=new Set(preserved.map(name));
 A.deepEqual(s.acceptance.retainedPriorFormalIds.slice().sort(),[...oldIds].sort());
 const stores=(pl?['plains-811-original']:['mountain-811-original','mountain-777-original']).flatMap(k=>read('assets/village-precincts/2026-council-reporting-10004-'+k+'.json').units);
 let replay=0,cells=0;
 for(const r of rows){
  const ids=r.stations.map(x=>x.station),rv=r.candidateVotes,rvKeys=Object.keys(rv).sort(),st=key(r.contestId,ids);
  A.ok(!ids.some(x=>amended.includes(x))&&r.town!=='新埔鎮'&&r.officialAmendmentAltersScope===false);
  A.equal(r.statistics.valid_votes+r.statistics.invalid_votes,r.statistics.ballots_cast);
  const tally=Object.fromEntries(F.map(x=>[x,0])),votes=Object.fromEntries(rvKeys.map(x=>[x,0])),scopes=new Set();
  for(const p of r.stations){
   const k=key(r.contestId,[p.station]),t=stations.get(k);A.ok(t&&!used.has(k));used.add(k);
   A.equal(t.townOfficial,r.town);A.deepEqual(t.statistics,p.statistics);
   const by=Object.fromEntries(t.votes.map(x=>[x[0],x[2]]));A.deepEqual(by,p.candidateVotes);A.deepEqual(Object.keys(by).sort(),rvKeys);
   for(const e of p.officialPublishedVillageScopes){A.ok(r.members.includes(e.liName));scopes.add(e.liName)}
   for(const k of F)tally[k]+=t.statistics[k];for(const k of rvKeys)votes[k]+=by[k];
  }
  A.deepEqual([...scopes].sort(),r.members.slice().sort());A.deepEqual(tally,r.statistics);A.deepEqual(votes,rv);
  const found=stores.filter(j=>key(j.contestId,j.stationEvidence.map(e=>e.station))===st);
  if(r.state==='already_formal'){A.equal(found.length,0);continue}
  A.equal(found.length,1);A.deepEqual(found[0].statisticsAfter,r.statistics);A.deepEqual(found[0].candidateVotesControlOnly,rv);A.deepEqual(found[0].originalMembers.slice().sort(),r.members.slice().sort());
  if(r.state==='preserve_archive_combined'){A.ok(r.members.length>1&&!s.units.some(u=>u.contestId===r.contestId&&(u.stationIds.some(n=>ids.includes(n))||u.townOfficial===r.town&&r.members.includes(u.nameOfficial))));continue;}
  A.ok(eligible.has(name(r)));const u=s.units.find(u=>u.id===name(r));A.ok(u);
  A.deepEqual([u.contestId,u.townOfficial,u.nameOfficial,u.unitType,u.sourceCode],[r.contestId,r.town,r.members[0],'village',null]);
  A.deepEqual(u.stationIds,ids);A.deepEqual(u.statistics,r.statistics);A.deepEqual(Object.fromEntries(u.votes),rv);
  A.equal(s.scopedReference.unitCodes[u.id][0],r.referenceMapIds[0]);
  replay+=u.statistics.valid_votes;cells+=u.votes.length;
 }
 A.deepEqual([replay,cells,used.size],pl?[3,6,4]:[1147,26,33]);
 const xinpu=checkXinpu(read,s,raw);
 A.deepEqual(s.units.map(u=>u.id).sort(),[...eligible,...oldIds,...xinpu].sort());
 for(const [contest,town] of [...new Set(rows.map(u=>JSON.stringify([u.contestId,u.town])))].map(x=>JSON.parse(x))){
  for(const st of raw.filter(z=>z.contestId===contest&&z.townOfficial===town&&z.statistics.registered_voters>0))A.ok(used.has(key(st.contestId,[st.station])));
 }
 if(!pl){const old={...s,coverageScope:'hc777_ten_disjoint_source_villages',units:s.units.filter(x=>oldIds.has(x.id)),acceptance:{researchPR:777,sourceCommit:s.acceptance.sourceCommit,sourceEvidence:oldPath}};
  return require('./council-reporting-hsinchu-777-intake-audit.cjs').audit(read,old,parent);
 }
 const cid='council:10004:12',po=parent.contests.find(c=>c.contest_id===cid);
 A.equal(po.valid_votes,1284);
 for(const k of F)A.equal(raw.reduce((n,x)=>n+x.statistics[k],0),po[k]);
 for(const c of parent.candidacies.filter(x=>x.contest_id===cid)){
  A.equal(raw.reduce((n,x)=>n+x.votes.find(v=>v[0]===c.candidacy_id)[2],0),c.votes);
  const f=s.candidates.find(x=>x.id===c.candidacy_id);A.deepEqual([f.number,f.name,f.party,f.gender,f.officialElected],[String(c.ballot_number),c.candidate_name,c.party_name,c.gender,c.elected_official]);
 }
 return {checks:6,issues:[]};
}
const xinpuPath='sources/villages/2026-hsinchu-indigenous-amendment-811/xinpu-replayed-villages.json';
const expanded=b=>'assets/village-precincts/2026-council-reporting-10004-'+b+'-expanded.json';
function checkXinpu(read,s,raw){
 const q=read(xinpuPath),b=s.ballot;
 A.deepEqual([q.countyCode,q.electionDate,q.sources.correctionSha256,q.sources.initialPhysicalPages],['10004','2026-11-28',SHA,[23,24]]);
 const r=q.rows.filter(x=>x.ballot===b), archive=read(expanded(b)).units;
 A.equal(r.length,2);const out=[];
 const spec=b==='plains'?{'文山里':['10004030003',40,8,['0251','0252','0253','0254'],'0250','0252'],'下寮里':['10004030012',20,8,['0257','0258','0259'],null,null]}:{'文山里':['10004030003',40,8,['0250','0251','0252','0253','0254'],null,null],'下寮里':['10004030012',20,13,['0258','0259'],'0257','0258']};
 for(const x of r){
  const want=spec[x.village],st=Object.keys(x.stationNeighborhoods).sort(),to=x.sameVillageTransfer?.to??null,from=x.sameVillageTransfer?.from??null;
  A.equal(x.town,'新埔鎮');A.equal(x.contestId,b==='plains'?'council:10004:12':'council:10004:13');
  A.deepEqual([x.code,x.participatingNeighborhoodCount,x.statistics.valid_votes,st,from,to],want);
  A.deepEqual(Object.values(x.stationNeighborhoods).flat().sort((a,b)=>a-b),Array.from({length:want[1]},(_,i)=>i+1));
  const all=raw.filter(z=>z.townOfficial===x.town&&z.originalVillageLabel===x.village);
  const valid=all.filter(z=>st.includes(z.station)),outgoing=all.filter(z=>!st.includes(z.station));
  A.equal(valid.length,st.length);A.ok(valid.every(z=>z.contestId===x.contestId));
  A.deepEqual(outgoing.map(z=>z.station),from?[from]:[]);A.ok(outgoing.every(z=>F.every(k=>z.statistics[k]===0)));
  for(const k of F)A.equal(valid.reduce((n,z)=>n+z.statistics[k],0),x.statistics[k]);
  for(const [id,n] of Object.entries(x.votes))A.equal(valid.reduce((v,z)=>v+z.votes.find(c=>c[0]===id)[2],0),n);
  A.equal(Object.values(x.votes).reduce((n,v)=>n+v,0),x.statistics.valid_votes);
  const earlier=archive.filter(z=>z.townOfficial===x.town&&z.originalMembers.includes(x.village));A.equal(earlier.length,1);
  A.deepEqual([earlier[0].reportingKey,earlier[0].originalMembers,earlier[0].statisticsAfter,earlier[0].candidateVotesControlOnly],[x.archiveKey,[x.village],x.statistics,x.votes]);
  A.deepEqual(earlier[0].stationEvidence.map(e=>e.station).sort(),[...st,...(from?[from]:[])].sort());
  const id='2026-11-28:'+x.contestId+':'+x.town+':'+x.village,u=s.units.find(z=>z.id===id);A.ok(u);
  A.deepEqual([u.statistics,Object.fromEntries(u.votes),u.stationIds.slice().sort(),s.scopedReference.unitCodes[id][0]],[x.statistics,x.votes,st,x.code]);out.push(id);
 }
 return out;
}

const directPath='reports/research-handoffs/20261223-hsinchu-direct-776-777/proof.json';
function directExtension(read,s,parent){
 const p=read(directPath),b=s.ballot,rows=p.groups.filter(x=>x.ballot===b), direct=s.units.filter(x=>x.sourceId==='776-777-direct-20261223');
 A.equal(p.sourceWorkbook.workbookSha256,'c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd');
 A.equal(direct.length,b==='plains'?89:84);A.equal(rows.length,direct.length);A.equal(s.acceptance.directExtensionUnits,direct.length);
 const old=s.units.filter(x=>x.sourceId!=='776-777-direct-20261223'),prior=auditPrior(read,{...s,units:old},parent);
 const raw=read('assets/village-precincts/2026-council-'+b+'-10004.json').stations,archive=read(expanded(b)).units,by=new Map(raw.map(x=>[x.contestId+':'+x.station,x])),used=new Set(old.flatMap(u=>u.stationIds.map(z=>u.contestId+':'+z))),ids=new Set(old.map(u=>u.id));
 let checks=prior.checks;
 for(const q of rows){
  const u=direct.find(z=>z.id===q.id);A.ok(u&&!ids.has(u.id));ids.add(u.id);A.equal(q.sameVersionGeometrySafe,true);
  A.deepEqual([u.countyCode,u.contestId,u.townOfficial,u.nameOfficial,u.unitType,u.sourceCode,u.sourceReportingKey],['10004','council:10004:'+q.district,q.town,q.name,'village',null,q.archiveExactKeys[0]]);
  A.deepEqual(u.statistics,q.stats);A.deepEqual(Object.fromEntries(u.votes),q.votes);A.deepEqual(u.stationIds,q.stations.map(z=>z.station));
  A.equal(q.archiveExactKeys.length,1);A.equal(q.archiveOtherKeys.length,0);
  const a=archive.find(z=>z.reportingKey===u.sourceReportingKey);A.ok(a);A.deepEqual([a.originalMembers,a.statisticsAfter,a.candidateVotesControlOnly,a.stationEvidence.map(z=>z.station).sort()],[[q.name],q.stats,q.votes,u.stationIds.slice().sort()]);
  for(const t of q.stations){
   const k=u.contestId+':'+t.station,z=by.get(k);A.ok(z&&!used.has(k));used.add(k);A.deepEqual([z.townOfficial,z.originalLabels,z.statistics,Object.fromEntries(z.votes.map(v=>[v[0],v[2]])),[z.sourceLocator.row,...z.sourceLocator.continuationRows]],[q.town,t.members,t.statistics,t.votes,t.rows]);
   A.equal(t.members.join('、'),q.name);
   if(t.statistics.registered_voters>0){const scope=q.scopeEvidence[t.station];A.ok(scope?.length&&scope.every(e=>e.name===q.name&&e.scope===q.name));}
   checks+=F.length+u.votes.length;
  }
  A.deepEqual(s.scopedReference.unitCodes[u.id],[q.refCode,q.displayName]);
  A.equal(u.townCode,q.formalTownCode);
  for(const k of F)A.equal(q.stations.reduce((n,z)=>n+z.statistics[k],0),u.statistics[k]);
  for(const [id,v] of u.votes)A.equal(q.stations.reduce((n,z)=>n+z.votes[id],0),v);
  checks+=F.length+u.votes.length;
 }
 return {checks,issues:[]};
}

const noticePath='reports/research-handoffs/20261224-hsinchu-original-notice/compact-proof.json';
const noticeScopePath='reports/research-handoffs/20261224-hsinchu-original-notice/initial-scopes.json';
const noticeGeometryPath='reports/research-handoffs/20261224-hsinchu-original-notice/geometry-proof.json';
const noticeSource='822-official-notice-20261224';
function noticeExtension(read,s,parent){
 const b=s.ballot,proof=read(noticePath),scopes=read(noticeScopePath),geo=read(noticeGeometryPath),rows=proof.rows[b],newRows=s.units.filter(u=>u.sourceId===noticeSource),prior=s.units.filter(u=>u.sourceId!==noticeSource);
 A.deepEqual([proof.initialSha256,proof.correctionSha256,proof.workbookSha256,proof.sourceMapSha256,proof.canonicalSha256],['82fb7f280c961b829e25e199c0c65ce95db3faced2928a3113b4f4ebe63fcfdf',SHA,'c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd','892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d','3d3879a6bf43a6300c26a45478c41883fea994cd8807d50fae422579367dd1f4']);
 A.equal(Object.keys(scopes).length,492);A.equal(geo.records.length,145);A.equal(geo.electionDayLegalBoundary,false);
 A.deepEqual([rows.length,newRows.length,s.acceptance.noticeExtensionUnits,s.units.length],b==='plains'?[73,73,73,167]:[72,72,72,176]);
 const oldResult=directExtension(read,{...s,units:prior},parent);let checks=oldResult.checks;
 const raw=read('assets/village-precincts/2026-council-'+b+'-10004.json').stations,archive=read(expanded(b)).units, by=new Map(raw.map(x=>[x.contestId+':'+x.station,x])),used=new Set(prior.flatMap(u=>u.stationIds.map(z=>u.contestId+':'+z))),ids=new Set(prior.map(u=>u.id)),maps=new Set(prior.map(u=>s.scopedReference.unitCodes[u.id][0])),label=b==='plains'?'平地':'山地';
 A.equal(by.size,492);
 for(const q of rows){
  const id='2026-11-28:'+q.contest+':'+q.town+':'+q.name,u=newRows.find(x=>x.id===id);A.ok(u&&!ids.has(id)&&!maps.has(q.mapCode));ids.add(id);maps.add(q.mapCode);
  const gg=geo.records.find(x=>x.contest===q.contest&&x.town===q.town&&x.village===q.name);
  A.ok(gg&&gg.sourceValid&&gg.renderValid&&gg.projectionDifference<1e-7&&!gg.rawOverlap.length&&!gg.invalidNeighbors.length&&!gg.renderOverlap.length);A.equal(gg.code,q.mapCode);
  A.deepEqual([u.countyCode,u.contestId,u.townOfficial,u.nameOfficial,u.unitType,u.sourceCode,u.sourceReportingKey,u.townCode],['10004',q.contest,q.town,q.name,'village',null,q.reportingKey,q.townCode]);
  A.deepEqual([u.statistics,Object.fromEntries(u.votes),u.stationIds,s.scopedReference.unitCodes[u.id]],[q.statistics,q.votes,q.sourceRows.map(x=>x.station),[q.mapCode,q.mapName]]);
  const a=archive.filter(z=>z.reportingKey===q.reportingKey);A.equal(a.length,1);A.deepEqual([a[0].originalMembers,a[0].statisticsAfter,a[0].candidateVotesControlOnly,a[0].stationEvidence.map(z=>z.station).sort()],[[q.name],q.statistics,q.votes,u.stationIds.slice().sort()]);
  const st=new Map();
  for(const t of q.sourceRows){
   const k=q.contest+':'+t.station,z=by.get(k),n=scopes[t.station];A.ok(z&&n&&!used.has(k)&&!amended.includes(t.station));used.add(k);st.set(t.station,z);
   A.deepEqual([z.townOfficial,z.originalLabels,[z.sourceLocator.row,...z.sourceLocator.continuationRows]],[q.town,[q.name],t.rows]);
   A.deepEqual([n.page,n.ballot,n.town,n.indigenousVillage,n.indigenousNeighbor],[t.noticePage,t.noticeBallot,t.noticeTown,t.noticeVillage,t.noticeNeighbors]);
   if(z.statistics.registered_voters>0)A.ok(n.town===q.town&&n.indigenousVillage===q.name&&n.ballot.includes(label)&&n.indigenousNeighbor);
   checks+=F.length+u.votes.length;
  }
  A.ok(raw.filter(z=>z.contestId===q.contest&&z.statistics.registered_voters>0&&scopes[z.station].town===q.town&&scopes[z.station].ballot.includes(label)&&scopes[z.station].indigenousVillage.split('\n').includes(q.name)).every(z=>st.has(z.station)));
  for(const k of F)A.equal([...st.values()].reduce((n,z)=>n+z.statistics[k],0),u.statistics[k]);
  for(const [key,v] of u.votes)A.equal([...st.values()].reduce((n,z)=>n+z.votes.find(x=>x[0]===key)[2],0),v);
  checks+=F.length+u.votes.length;
 }
 return {checks,issues:[]};
}

function auditExisting(read,s,parent){return s.acceptance?.noticeExtensionUnits?noticeExtension(read,s,parent):s.acceptance?.directExtensionUnits?directExtension(read,s,parent):auditPrior(read,s,parent);}

function activeArchiveExisting(read,s,p){
 A.equal(p,expanded(s.ballot));
 const a=read(p),expected=new Set(read(xinpuPath).rows.filter(x=>x.ballot===s.ballot).map(x=>x.archiveKey));if(s.acceptance?.directExtensionUnits){for(const z of read(directPath).groups.filter(x=>x.ballot===s.ballot))for(const k of z.archiveExactKeys)expected.add(k);}if(s.acceptance?.noticeExtensionUnits){for(const z of read(noticePath).rows[s.ballot])expected.add(z.reportingKey);}let linked=0;
 for(const row of a.units){
  const hits=s.units.filter(u=>row.contestId===u.contestId&&(row.stationEvidence?.some(e=>u.stationIds.includes(e.station))||row.townOfficial===u.townOfficial&&row.originalMembers.includes(u.nameOfficial)));
  if(!hits.length){A.ok(!expected.has(row.reportingKey));continue}
  A.equal(hits.length,1);A.ok(expected.has(row.reportingKey));A.deepEqual(row.originalMembers,[hits[0].nameOfficial]);
  A.deepEqual([row.statisticsAfter,row.candidateVotesControlOnly],[hits[0].statistics,Object.fromEntries(hits[0].votes)]);linked++;
 }
 A.equal(linked,2+(s.acceptance?.directExtensionUnits??0)+(s.acceptance?.noticeExtensionUnits??0));A.equal(linked,expected.size);return {linked,archiveOnly:a.units.length-linked};
}
const whole=require('./council-reporting-hcyl-whole-groups.cjs');
function audit(read,s,parent){const {base,groups,additional,new776Checks,new777Checks}=whole.check(read,s,parent);const old=auditExisting(read,base,parent);return {checks:old.checks+[...groups,...additional.filter(u=>u.unitType!=='combined')].reduce((n,u)=>n+u.votes.length+4,0) +new776Checks+new777Checks,issues:old.issues};}
function activeArchive(read,s,p){const {base,groups,additional,newest,new777Archive}=whole.check(read,s);const old=activeArchiveExisting(read,base,p),n=groups.length-newest.length+additional.filter(u=>u.unitType!=='combined').length+new777Archive;return {linked:old.linked+n,archiveOnly:old.archiveOnly-n};}
module.exports={audit,activeArchive};

