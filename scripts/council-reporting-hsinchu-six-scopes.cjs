'use strict';
// Replay six new source scopes separately, leaving all earlier 811 and HCYL constraints intact.
const A=require('node:assert/strict'), F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const P='reports/research-handoffs/20261225-hsinchu-six-original-scopes/proof.json', SOURCE='20261225-hsinchu-six-original-scopes';
const S='reports/research-handoffs/20261224-hsinchu-original-notice/initial-scopes.json';
const specs={plains:[['0243',254,255],['0263',276,277,278],['0436',457,458],['0261',273]],mountain:[['0243',168,169],['0261',187,188]]};
const sorted=x=>[...x].sort();
const labels=x=>x.originalLabels.join('').split(/[、，,]/).filter(Boolean);
const votes=x=>Object.fromEntries(x.votes.map(v=>[v[0],v[2]]));
const total=rs=>{const o={};for(const r of rs){for(const [k,v] of [...Object.entries(r.statistics),...Object.entries(votes(r))])o[k]=(o[k]||0)+v;}return o};
function check(read,s,parent){
 const additional=s.units.filter(u=>u.sourceId===SOURCE), b=s.ballot;
 if(s.countyCode!=='10004'){A.equal(additional.length,0);return {base:s,additional};}
 // Always require the exact accepted rows on the final Hsinchu shard; no broad source relaxation.
 const p=read(P), rows=p.rows.filter(r=>r.ballot===b);
 A.deepEqual([additional.length,s.acceptance.additionalOriginalScopeRows,s.coverage.additionalOriginalScopeRows],[specs[b].length,specs[b].length,specs[b].length]);
 A.equal(s.acceptance.additionalOriginalScopeEvidence,P);
 A.deepEqual(rows.map(r=>[r.station,...r.bookRows]),specs[b]);
 A.deepEqual([p.sources.workbookSHA256,p.sources.noticeSHA256],['c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd','82fb7f280c961b829e25e199c0c65ce95db3faced2928a3113b4f4ebe63fcfdf']);
 const base=structuredClone(s), ids=new Set(additional.map(u=>u.id));A.equal(ids.size,additional.length);
 base.units=base.units.filter(u=>!ids.has(u.id));delete base.acceptance.additionalOriginalScopeRows;delete base.acceptance.additionalOriginalScopeEvidence;delete base.coverage.additionalOriginalScopeRows;
 // Strip only added pins from old comparison view; map verification is separate.
 for(const id of ids){if(base.scopedReference?.unitCodes)delete base.scopedReference.unitCodes[id];if(base.wholeGroupReference2026?.unitCodes)delete base.wholeGroupReference2026.unitCodes[id];}
 const raw=read('assets/village-precincts/2026-council-'+b+'-10004.json').stations, notice=read(S), archive=read('assets/village-precincts/2026-council-reporting-10004-'+b+'-expanded.json').units;
 const expectedCid='council:10004:'+(b==='plains'?'12':'13'), used=new Set(), key=(cid,st)=>cid+':'+st;
 for(const r of rows){
  const u=additional.find(x=>x.id===r.unitId), hit=raw.filter(x=>x.contestId===r.cid&&x.station===r.station), a=archive.filter(x=>x.reportingKey===r.reportingKey);
  A.equal(r.cid,expectedCid);A.ok(u);A.equal(hit.length,1);A.equal(a.length,1);const x=hit[0], ar=a[0];
  const n=notice[r.station];A.deepEqual(n,r.notice);A.ok(n.ballot.includes(b==='plains'?'平地':'山地'));
  A.deepEqual([u.contestId,u.townOfficial,u.townCode,u.nameOfficial,u.sourceReportingKey,u.originalReportingKey,u.sourceCode,u.unitType,u.sourceGrain],[r.cid,r.town,r.townCode,r.labels.join('、'),r.reportingKey,r.reportingKey,null,r.labels.length===1?'village':'combined',r.sourceGrain]);
  A.deepEqual([u.stationIds,u.sourceRows,u.printedVillageLabels,u.statistics,Object.fromEntries(u.votes)],[[r.station],r.bookRows,r.labels,r.stats,r.votes]);
  A.deepEqual([x.townOfficial,x.originalLabels,[x.sourceLocator.row,...x.sourceLocator.continuationRows],x.statistics,votes(x)],[r.town,r.rawLabelLines,r.bookRows,r.stats,r.votes]);A.deepEqual(labels(x),r.labels);
  A.deepEqual([ar.contestId,ar.townOfficial,sorted(ar.originalMembers),ar.statisticsAfter,ar.candidateVotesControlOnly],[r.cid,r.town,sorted(r.labels),r.stats,r.votes]);
  A.equal(ar.stationEvidence.length,1);A.deepEqual([ar.stationEvidence[0].station,ar.stationEvidence[0].rows,ar.stationEvidence[0].originalLabelLines],[r.station,r.bookRows,r.rawLabelLines]);
  A.equal(ar.workbookSha256,p.sources.workbookSHA256);
  A.ok([...Object.values(r.stats),...Object.values(r.votes)].every(v=>Number.isSafeInteger(v)&&v>=0));
  A.equal(Object.values(r.votes).reduce((n,v)=>n+v,0),r.stats.valid_votes);A.equal(r.stats.valid_votes+r.stats.invalid_votes,r.stats.ballots_cast);A.ok(r.stats.ballots_cast<=r.stats.registered_voters);
  if(r.labels.length===1){
   A.deepEqual([b,r.station,r.labels,r.zeroOutside.map(z=>z.station)],['plains','0261',['北平里'],['0260']]);
   A.match(r.zeroOutside[0].notice.notes,/山地原住民議員票移/);A.doesNotMatch(r.zeroOutside[0].notice.notes,/平地/);
  }else A.deepEqual(sorted(n.indigenousVillage.split('\n')),sorted(r.labels));
  for(const z of [r,...r.zeroOutside]){const k=key(r.cid,z.station);A.ok(!used.has(k));used.add(k);if(z===r)continue;
   const zz=raw.find(t=>t.contestId===r.cid&&t.station===z.station);A.ok(zz);A.deepEqual([zz.statistics,votes(zz),zz.sourceLocator,labels(zz),notice[z.station]],[z.statistics,z.votes,z.sourceLocator,z.labels,z.notice]);A.ok([...Object.values(z.statistics),...Object.values(z.votes)].every(v=>v===0));
   A.equal(base.units.some(t=>t.contestId===r.cid&&t.stationIds.includes(z.station)),z.alreadyFormal);
  }
  A.ok(raw.filter(t=>t.contestId===r.cid&&t.townOfficial===r.town&&labels(t).some(n=>r.labels.includes(n))).every(t=>t.station===r.station||r.zeroOutside.some(z=>z.station===t.station)));
  A.ok(s.units.filter(t=>t.id!==u.id&&t.contestId===r.cid).every(t=>!t.stationIds.includes(r.station)&&(t.townOfficial!==r.town||![t.nameOfficial,...(t.printedVillageLabels||[])].some(n=>r.labels.includes(n)))));
  A.deepEqual(total(raw.filter(t=>t.contestId===r.cid&&t.townOfficial===r.town)),r.townRaw);
  if(parent)A.deepEqual(Object.fromEntries(parent.rows.filter(y=>y.level==='town'&&y.town===u.town&&y.candidateId.startsWith(r.cid+':')).map(y=>[y.candidateId,y.votes])),r.townParentVotes);
 }
 const t=total(raw.filter(x=>x.contestId===expectedCid));A.deepEqual(t,p.parentChecks[expectedCid].countyFormal);
 if(parent){const c=parent.contests.find(x=>x.contest_id===expectedCid);A.ok(c);for(const k of F)A.equal(t[k],c[k]);for(const x of parent.candidacies.filter(x=>x.contest_id===expectedCid))A.equal(t[x.candidacy_id],x.votes);}
 return {base,additional};
}
module.exports={check};
