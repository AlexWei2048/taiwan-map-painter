'use strict';
const A=require('node:assert/strict');
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const S=v=>[...v].sort();
const dataFile=b=>'assets/village-elections/2026-council-'+b+'/10017.json';
const proof='sources/villages/keelung-2026-indigenous/keelung-762-screen.json';
const oldPaths=b=>['','-expanded','-762-772-original'].map(x=>'assets/village-precincts/2026-council-reporting-10017-'+b+x+'.json');
function auditPrior(read,s,h){
 const b=s.ballot, spec={plains:['08',22,974,2,73,493,155],mountain:['09',6,24,4,75,224,180]}[b];A.ok(spec);
 const [district,num,valid,can,heldNum,heldVotes,archives]=spec,p=read(proof),z=p.ballots[b],cid='council:10017:'+district;
 A.deepEqual([s.countyCode,s.office,s.year,s.electionDate,s.mapRenderable,s.coverageScope,s.units.length],['10017','council',2026,'2026-11-28',false,'kl762_'+b+'_verified_disjoint_whole_villages',num]);
 A.deepEqual(s.acceptance,{researchPR:762,sourceCommit:'016fbc0a315bfd18a35b18cfde44288d57087d35',sourceEvidence:proof});A.equal(p.fixedHead,s.acceptance.sourceCommit);
 const raw=read('assets/village-precincts/2026-council-'+b+'-10017.json'),stations=new Map(raw.stations.filter(x=>x.contestId===cid).map(x=>[x.station,x])),old=oldPaths(b).flatMap(read).flatMap(x=>x.units);
 A.deepEqual([raw.source.four.sha256,p.workbookSha256,stations.size,z.exactStations,old.length,z.strict.length,z.unresolved.length,z.unresolved.reduce((a,x)=>a+x.valid,0)],[p.workbookSha256,'3501be01e534a674af312f87d65c20806d9d2ca1ecb9fc673da39a245a060a03',288,288,archives,num,heldNum,heldVotes]);
 const parent=h.contests.find(x=>x.contest_id===cid),roster=h.candidacies.filter(x=>x.contest_id===cid),held=new Set(z.unresolved.map(x=>x.station)),used=new Set(),seen=new Set();
 const towns=new Map(read('assets/village-elections/2026-mayor-regional/10017.json').units.map(x=>[x.townOfficial,x]));
 A.equal(roster.length,can);A.equal(s.candidates.length,can);
 for(const c of roster){
  const v=s.candidates.find(r=>r.id===c.candidacy_id);A.deepEqual([v.candidacyRef,v.number,v.name,v.party,v.gender,v.officialElected],[c.candidacy_id,c.ballot_number,c.candidate_name,c.party_name,c.gender,c.elected_official]);
  A.equal([...stations.values()].reduce((n,x)=>n+x.votes.find(y=>y[0]===c.candidacy_id)[2],0),c.votes);
 }
 for(const k of K)A.equal([...stations.values()].reduce((n,x)=>n+x.statistics[k],0),parent[k]);
 for(const k of z.unresolved){const st=stations.get(k.station);A.ok(st&&st.townOfficial===k.town&&st.statistics.valid_votes===k.valid);}
 for(const u of s.units){
  const t=towns.get(u.townOfficial),r=z.strict.find(x=>x.town===u.townOfficial&&x.members.length===1&&x.members[0].name===u.nameOfficial);
  A.ok(t&&r?.sameOfficialScope&&r.status==='complete_for_observed_eligible_precincts_in_town'&&!seen.has(u.id));seen.add(u.id);
  A.deepEqual([u.contestId,u.unitType,u.sourceCode,u.boundaryStatus,u.town,u.townCode,u.cecTownId],[cid,'village',null,'missing',t.town,t.townCode,t.cecTownId]);
  A.ok(!old.some(x=>x.contestId===cid&&(x.townOfficial===u.townOfficial&&x.originalMembers.includes(u.nameOfficial)||x.stationEvidence.some(e=>u.stationIds.includes(e.station)))));
  A.deepEqual(S(u.stationIds),S(r.stationNumbers));A.deepEqual(u.statistics,r.statistics);A.deepEqual(Object.fromEntries(u.votes),r.candidateVotes);
  const rs=u.stationIds.map(k=>{const v=stations.get(k);A.ok(v&&v.unitId===null&&!used.has(k)&&!held.has(k)&&v.townOfficial===u.townOfficial&&v.originalVillageLabel===u.nameOfficial);used.add(k);return v;});
  A.deepEqual(u.stationEvidence.map(e=>[e.id,e.sourcePR,e.originalWorkbookSha256,e.workbookRows]),rs.map(s=>[s.station,762,p.workbookSha256,[s.sourceLocator.row,...s.sourceLocator.continuationRows]]));
  A.deepEqual(u.sourceRows,rs.map(s=>s.sourceLocator.row));
  for(const k of K)A.equal(rs.reduce((n,s)=>n+s.statistics[k],0),u.statistics[k]);
  for(const [id,v] of u.votes)A.equal(rs.reduce((n,s)=>n+s.votes.find(y=>y[0]===id)[2],0),v);
 }
 A.deepEqual([seen.size,s.units.reduce((n,u)=>n+u.statistics.valid_votes,0)],[num,valid]);return {checks:K.length+can,issues:[]};
}



const directProof='reports/research-handoffs/20261223-keelung-direct/proof.json';
function auditDirect(read,s,h){
 if(!s.acceptance?.directExtensionUnits)return auditPrior(read,s,h);
 const b=s.ballot, p=read(directProof), rows=p.groups.filter(x=>x.ballot===b), direct=s.units.filter(u=>u.sourceId==='762-direct-20261223'), old=s.units.filter(u=>u.sourceId!=='762-direct-20261223');
 const prev=auditPrior(read,{...s,units:old,acceptance:{researchPR:s.acceptance.researchPR,sourceCommit:s.acceptance.sourceCommit,sourceEvidence:s.acceptance.sourceEvidence}},h);
 A.deepEqual([direct.length,rows.length,s.acceptance.directExtensionUnits],Array(3).fill(b==='plains'?51:53));
 const cid='council:10017:'+(b==='plains'?'08':'09'),raw=read('assets/village-precincts/2026-council-'+b+'-10017.json'),by=new Map(raw.stations.map(z=>[z.station,z])),arch=oldPaths(b).flatMap(read).flatMap(z=>z.units),used=new Set(old.flatMap(u=>u.stationIds)),seen=new Set(old.map(u=>u.id));
 A.equal(p.sourceWorkbook.workbookSha256,'3501be01e534a674af312f87d65c20806d9d2ca1ecb9fc673da39a245a060a03');
 A.equal(p.sourceWorkbook.plainsScopeSHA256,'32e85af8565773827be4fd66458549375cae887fa44c052617c97b9a010b8745');A.equal(p.sourceWorkbook.mountainScopeSHA256,'48514aa170957818ff6e2f08c404cdecab11470162d4de117adfe4f37d1b797c');
 let checks=prev.checks;
 for(const q of rows){
  const u=direct.find(z=>z.id===q.id);A.ok(u&&!seen.has(u.id));seen.add(u.id);
  A.deepEqual([u.countyCode,u.contestId,u.townOfficial,u.nameOfficial,u.unitType,u.sourceCode,u.boundaryStatus],['10017',cid,q.town,q.name,'village',null,'missing']);
  A.equal(q.sameVersionGeometrySafe,true);A.deepEqual(s.scopedReference.unitCodes[u.id],[q.refCode,q.displayName]);A.deepEqual(u.statistics,q.stats);A.deepEqual(Object.fromEntries(u.votes),q.votes);A.deepEqual(u.stationIds,q.stations.map(z=>z.station));
  const a=arch.filter(z=>z.contestId===cid&&z.townOfficial===q.town&&JSON.stringify(z.originalMembers)===JSON.stringify([q.name])&&JSON.stringify(z.stationEvidence.map(x=>x.station).sort())===JSON.stringify([...u.stationIds].sort()));
  A.ok(a.length>=1);for(const z of a){A.deepEqual(z.statisticsAfter,q.stats);A.deepEqual(z.candidateVotesControlOnly,q.votes);}
  A.ok(!arch.some(z=>z.contestId===cid&&!a.includes(z)&&z.stationEvidence.some(e=>u.stationIds.includes(e.station))));
  for(const t of q.stations){const z=by.get(t.station);A.ok(z&&!used.has(t.station)&&z.unitId===null);used.add(t.station);
   A.deepEqual([z.townOfficial,z.statistics,Object.fromEntries(z.votes.map(v=>[v[0],v[2]])),[z.sourceLocator.row,...z.sourceLocator.continuationRows]],[q.town,t.statistics,t.votes,t.rows]);A.deepEqual(t.members,[q.name]);A.deepEqual(z.originalLabels,[q.name]);
   if(t.statistics.registered_voters>0){const e=q.scopeEvidence[t.station];A.ok(e?.length&&e.every(y=>y.name===q.name&&y.scope===q.name));}
   checks+=K.length+u.votes.length;
  }
  for(const k of K)A.equal(q.stations.reduce((n,x)=>n+x.statistics[k],0),u.statistics[k]);for(const [id,v] of u.votes)A.equal(q.stations.reduce((n,x)=>n+x.votes[id],0),v);checks+=K.length+u.votes.length;
 }
 A.deepEqual([seen.size,s.units.reduce((n,u)=>n+u.statistics.valid_votes,0)],b==='plains'?[73,1567]:[59,93]);return {checks,issues:[]};
}

// Whole groups remain original reporting units: never apportion to members.
const groupProof='reports/research-handoffs/20261224-keelung-whole-groups/geometry-proof.json';
const scopeProof='reports/research-handoffs/20261224-keelung-whole-groups/scope-candidate.json';
// A strictly exact code-only extension may be inverted before the older original-returns audit.
const codeProof='sources/history-expansion/research/2026-keelung-indigenous-council-official-code-117/evidence.json';
function legacyCodeView(read,s){
 if(!s.units.some(u=>u.sourceCode!==null||u.sourceCodeEvidence))return s;
 const p=read(codeProof).ballots[s.ballot];A.ok(p);
 // The full scanner wraps the immutable shard with its own exact manifest path.
 // Reject every other wrapper value, and hash only the original raw object.
 if(Object.hasOwn(s,'file')){A.equal(s.file,dataFile(s.ballot));const {file,...raw}=s;s=raw;}
 const gitBlob=x=>{const b=Buffer.from(JSON.stringify(x)+'\n');return require('node:crypto').createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
 A.equal(gitBlob(s),p.newBlob);
 const old=structuredClone(s),rows=new Map(p.rows.map(r=>[r.id,r]));let count=0;
 for(const u of old.units){const r=rows.get(u.id);if(!r){A.equal(u.sourceCode,null);A.equal(u.sourceCodeEvidence,undefined);continue}
  A.deepEqual([u.sourceCode,u.sourceCodeStatus,u.nameOfficial,u.townOfficial,u.cecTownId,u.stationIds,u.votes,u.statistics,u.unitType],[r.code,'official_ris_election_period_corroborated',r.village,r.town,r.cecTownId,r.stationIds,r.votes,r.statistics,'village']);
  A.deepEqual(u.sourceCodeEvidence,{kind:'official_ris_cec_election_period',proofFile:codeProof,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'});
  u.sourceCode=null;u.sourceCodeStatus='not_in_source_pending';delete u.sourceCodeEvidence;count++;
 }
 A.equal(count,p.rows.length);A.equal(gitBlob(old),p.oldBlob);return old;
}
function audit(read,s,h){
 s=legacyCodeView(read,s);
 if(!s.acceptance?.wholeGroupExtensionUnits)return auditDirect(read,s,h);
 const b=s.ballot,groups=s.units.filter(u=>u.sourceId==='762-combined-20261224'),old=s.units.filter(u=>u.sourceId!=='762-combined-20261224'),
  p=read(groupProof), q=read(scopeProof), proof=p.accepted[b], rows=read(oldPaths(b)[2]).units;
 const {wholeGroupExtensionUnits,wholeGroupExtensionEvidence,...priorAcceptance}=s.acceptance;
 const prev=auditDirect(read,{...s,units:old,acceptance:priorAcceptance},h);
 A.equal(wholeGroupExtensionEvidence,groupProof);
 A.deepEqual([groups.length,proof.length,wholeGroupExtensionUnits],Array(3).fill(b==='plains'?3:5));
 A.equal(p.originalWorkbookSHA256,'3501be01e534a674af312f87d65c20806d9d2ca1ecb9fc673da39a245a060a03');
 A.equal(p.sourceSHA256,s.scopedReference.sha256);A.equal(p.electionDayLegalBoundary,false);
 A.deepEqual(q.candidate[b].map(x=>x.reportingKey),proof.map(x=>x.reportingKey));
 const raw=read('assets/village-precincts/2026-council-'+b+'-10017.json'),by=new Map(raw.stations.map(x=>[x.station,x]));
 const used=new Set(old.flatMap(x=>x.stationIds)),memberClaims=new Set(old.map(x=>x.townOfficial+'|'+x.nameOfficial)),ids=new Set();
 let checks=prev.checks;
 for(const a of proof){
  const u=groups.find(x=>x.townOfficial===a.town&&JSON.stringify(S(x.printedVillageLabels))===JSON.stringify(S(a.members))), archive=rows.filter(x=>x.reportingKey===a.reportingKey);
  A.ok(u&&!ids.has(u.id));ids.add(u.id);A.equal(archive.length,1);const r=archive[0];
  A.deepEqual([u.unitType,u.sourceGrain,u.sourceCode,u.boundaryStatus,u.verification],['combined','original_combined_village_reporting_unit',null,'missing','source_and_parent_reconciled']);
  A.deepEqual([S(u.printedVillageLabels),u.stationIds,u.statistics,Object.fromEntries(u.votes)],[S(a.members),a.stations,a.statistics,a.votes]);
  A.deepEqual([r.originalMembers,r.stationEvidence.map(x=>x.station),r.statisticsAfter,r.candidateVotesControlOnly],[a.members,a.stations,a.statistics,a.votes]);
  A.deepEqual(s.wholeGroupReference2026.unitCodes[u.id],u.printedVillageLabels.map(n=>{const i=a.members.indexOf(n);return [a.mapCodes[i],a.mapNames[i],n]}));
  A.ok(a.unionArea>0);for(let i=0;i<a.members.length;i++){const k=a.town+'|'+a.members[i],g=p.geometry[a.mapCodes[i]];A.ok(!memberClaims.has(k)&&g?.sourceValid&&g.renderValid&&g.projectionDifference===0&&!g.rawOverlap.length&&!g.renderOverlap.length&&g.officialVillage===a.members[i]&&g.officialTown===a.town);memberClaims.add(k);}
  A.ok(!oldPaths(b).slice(0,2).flatMap(read).flatMap(x=>x.units).some(x=>x.stationEvidence.some(e=>a.stations.includes(e.station))));
  for(let i=0;i<a.stations.length;i++){const st=a.stations[i],z=by.get(st),v=a.scope[i],e=u.stationEvidence[i];A.ok(z&&!used.has(st)&&z.unitId===null);used.add(st);
   A.deepEqual([z.townOfficial,z.statistics,Object.fromEntries(z.votes.map(x=>[x[0],x[2]])),[z.sourceLocator.row,...z.sourceLocator.continuationRows]],[a.town,v.statistics,v.candidateVotes,a.sourceRows[i]]);
   A.deepEqual(S(v.members.map(x=>x.name)),S(a.members));A.equal(v.scopeState,'combined_villages');A.deepEqual([e.id,e.originalWorkbookSha256,e.workbookRows],[st,p.originalWorkbookSHA256,a.sourceRows[i]]);
   A.deepEqual(z.originalLabels.join('').split('、'),u.printedVillageLabels);
   checks+=K.length+u.votes.length;
  }
  for(const k of K)A.equal(a.scope.reduce((n,x)=>n+x.statistics[k],0),u.statistics[k]);for(const [id,v] of u.votes)A.equal(a.scope.reduce((n,x)=>n+x.candidateVotes[id],0),v);
  checks+=K.length+u.votes.length;
 }
 A.deepEqual([groups.length,groups.reduce((n,u)=>n+u.statistics.valid_votes,0)],b==='plains'?[3,26]:[5,13]);
 return {checks,issues:[]};
}
function archiveOverlap(read,s,file){
 const b=s.ballot;A.equal(file,oldPaths(b)[1]);const archive=read(file).units;
 const form=new Map(s.units.filter(u=>u.sourceId==='762-direct-20261223').map(u=>[u.townOfficial+'|'+u.nameOfficial,u])),linked=new Set();
 const used=new Set(s.units.flatMap(u=>u.stationIds));
 for(const a of archive){
  const u=a.originalMembers.length===1&&form.get(a.townOfficial+'|'+a.originalMembers[0]);
  if(!u){A.ok(!a.stationEvidence.some(e=>used.has(e.station)));continue;}
  A.ok(!linked.has(u.id));linked.add(u.id);A.deepEqual(a.statisticsAfter,u.statistics);A.deepEqual(a.candidateVotesControlOnly,Object.fromEntries(u.votes));A.deepEqual(a.stationEvidence.map(x=>x.station).sort(),[...u.stationIds].sort());
 }
 A.equal(linked.size,s.acceptance?.directExtensionUnits?(b==='plains'?9:24):0);
 return {linked:linked.size,archiveOnly:archive.length-linked.size,statisticsAlreadyPublished:linked.size*4};
}
module.exports={audit,archiveOverlap,dataFile};

