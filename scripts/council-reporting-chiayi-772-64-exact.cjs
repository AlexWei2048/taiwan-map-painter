'use strict';
const A=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const proofPath='sources/history-expansion/research/2026-chiayi-772-64-positive-exact/proof.json',sourceId='20270101-chiayi-772-64-exact',K=['registered_voters','ballots_cast','valid_votes','invalid_votes'],cid='council:10010:07',cn=cid+':001';
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',p))).digest('hex'),sorted=x=>[...x].sort();
function source(read,s,h){
 s=C.chiayi2026OfficialCodesPrior(s)??s;
 const old=C.chiayi2026SixtyFourPrior(s),p=read(proofPath);A.ok(old&&C.checkedChiayi2026SixtyFour(s));A.equal(sha(proofPath),s.chiayi64Extension.proofSHA256);
 for(const [f,v] of Object.entries(p.formalInputs))A.equal(sha(f),v.sha256);
 const raw=read('assets/village-precincts/2026-council-mountain-10010.json').stations,seen=new Set(old.units.flatMap(u=>u.stationIds)),sr=new Map(raw.map(r=>[r.station,r])),q823=read('assets/village-precincts/2026-council-reporting-10010-mountain.json').units,ext=read('assets/village-precincts/2026-council-reporting-10010-mountain-762-772-original.json').units,usedKeys=new Set(),fresh=s.units.filter(x=>x.sourceId===sourceId),totals=Object.fromEntries(K.map(k=>[k,0]));
 A.deepEqual([old.units.length,fresh.length,p.accepted.length,raw.length,ext.length,q823.length],[42,64,64,540,92,148]);A.deepEqual(s.units,[...old.units,...fresh]);
 let stations=0,checks=0;
 for(const q of p.accepted){
  const u=fresh.find(x=>x.id===q.id);A.ok(u);A.deepEqual(u,q.unit);A.equal(u.unitType,'village');A.equal(u.boundaryStatus,'missing');A.equal(u.comparability,'unverified');A.equal(u.referenceMapId,u.sourceCode);A.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');
  const rs=[];for(const z of q.stationProof){
   const r=sr.get(z.station);A.ok(r&&!seen.has(r.station)&&r.unitId===null);seen.add(r.station);stations++;A.deepEqual(r,z.original);A.deepEqual(r.originalLabels,[u.nameOfficial]);A.equal(r.townOfficial,u.townOfficial);A.equal(r.contestId,cid);
   if(r.statistics.registered_voters){A.equal(z.priorScopeStatus,'official_sources_agree');A.ok(z.online.length>0);A.ok(z.online.every(x=>JSON.stringify(x)===JSON.stringify([u.cecTownId,u.cecVillageId,u.nameOfficial])));A.deepEqual([...new Set(z.paper.rows.filter(x=>x.electorateRaw.includes('山地原住民')).map(x=>x.villageRaw))],[u.nameOfficial]);}else A.ok(Object.values(r.statistics).every(v=>v===0)&&r.votes[0][2]===0);
   rs.push(r);
  }
  A.deepEqual(rs.map(r=>r.station),u.stationIds);A.deepEqual(rs.map(r=>r.sourceLocator.row),u.sourceRows);
  for(const k of K){A.equal(rs.reduce((n,x)=>n+x.statistics[k],0),u.statistics[k]);totals[k]+=u.statistics[k];checks++;}
  A.equal(rs.reduce((n,r)=>n+r.votes[0][2],0),u.votes[0][1]);A.equal(q.tv.candidateVotes[cn],u.votes[0][1]);checks++;
  const st=new Set(u.stationIds),overlap=ext.filter(x=>x.stationEvidence.some(e=>st.has(e.station)));A.equal(overlap.length,q.archiveExactKeys.length);
  A.equal(q823.some(x=>x.stationEvidence.some(e=>st.has(e.station))),false);
  for(const a of overlap){A.ok(q.archiveExactKeys.some(([key,id])=>key==='772-original'&&id===a.reportingKey));A.ok(!usedKeys.has(a.reportingKey));usedKeys.add(a.reportingKey);A.deepEqual([a.townOfficial,a.originalMembers,sorted(a.stationEvidence.map(e=>e.station)),a.candidateVotesControlOnly],[u.townOfficial,[u.nameOfficial],sorted(u.stationIds),Object.fromEntries(u.votes)]);for(const k of K)A.equal(a.statisticsAfter[k],u.statistics[k]);}
 }
 A.deepEqual([stations,usedKeys.size,checks],[95,46,320]);A.deepEqual(totals,{registered_voters:3011,ballots_cast:1876,valid_votes:1689,invalid_votes:187});
 const parent=h.contests.find(x=>x.contest_id===cid),candidate=h.candidacies.find(x=>x.candidacy_id===cn);
 for(const k of K)A.equal(raw.reduce((n,r)=>n+r.statistics[k],0),parent[k]);
 A.equal(raw.reduce((n,r)=>n+r.votes[0][2],0),candidate.votes);
 const towns=new Set(raw.map(r=>r.townOfficial));A.equal(towns.size,18);
 for(const t of towns){
  const rr=raw.filter(r=>r.townOfficial===t),m=read('assets/village-elections/2026-mayor-regional/10010.json').units.find(u=>u.townOfficial===t);
  const rows=h.rows.filter(r=>r.level==='town'&&r.candidateId===cn&&[t,m.town].includes(r.town));A.equal(rows.length,1);A.equal(rr.reduce((n,r)=>n+r.votes[0][2],0),rows[0].votes);
  for(const k of K)A.ok(s.units.filter(u=>u.townOfficial===t).reduce((n,u)=>n+u.statistics[k],0)<=rr.reduce((n,r)=>n+r.statistics[k],0));
 }
 return {old,checks,archiveOverlap:usedKeys.size,archiveTotal:ext.length,archiveOnly:ext.length-usedKeys.size};
}
module.exports={source};
