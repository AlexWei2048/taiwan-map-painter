'use strict';
const assert=require('node:assert/strict');
const core=require('../history-by-election-core.js');
const stats=['electorate','ballots','valid','invalid'];
const cases=[
 ['by:council:2024-06-01:台东县:16','reports/research-handoffs/20261221-lanyu-council-village-intake-proof.json','bd98a86e370a1cf706edf152915d6ed349ac444aec7ca64a382b20be247e043d'],
 ['by:township:2025-02-15:台东县:兰嶼鄉','reports/research-handoffs/20261221-lanyu-village-intake-proof.json','96a5c57821130c2afac77379b9a2370cd09f1455b59a89351cdec48e9b33ae8d']
];
function verify(read,c,id,evidence,hash){
 const m=core.villageReference(id),d=read(m.returns),p=read(evidence);
 assert.ok(c?.id===id&&c.date===m.date&&c.office===m.office&&c.electorate===m.ballot&&c.nature==='by-election');
 assert.equal(d.contestId,id); assert.equal(p.contest,id);
 assert.equal(d.source.sha256,hash);
 assert.equal(p.source?.sha256??p.provenance?.[0]?.sourceSha256,hash);
 if(m.office==='township')assert.equal(d.source.scopeNotice?.sourceSha256,'631274a4b453ad97c77d711f8ddd19446cf0bd47184165176cbe7f97744ff9a1');
 assert.deepEqual(d.ballotOrder,c.candidates.map(({number,name})=>({number,name})));
 assert.deepEqual(d.ballotOrder,p.candidateOrder);
 const shape=read(m.file),original=read(p.referenceGeometry.path);
 assert.equal(p.referenceGeometry.exactElectionDayBoundary,false);
 assert.deepEqual(shape.map(({id,d,box})=>({id,d,box})),original.filter(x=>x.townId==='10014160').map(({id,d,box})=>({id,d,box})));
 const rows=core.villageReferenceRows(d,shape);assert.equal(rows?.length,4);
 assert.deepEqual(d.units.map(x=>x.originalRowReferences[0].id),p.rows.map(x=>x.station));
 d.units.forEach((x,i)=>{const y=p.rows[i];assert.equal(x.villageNameAsPrinted,y.village);assert.equal(x.villageOfficialCode,y.referenceCode);assert.deepEqual(x.ballotVotes,y.votes);assert.deepEqual(x.turnout,y.statistics);assert.deepEqual(Object.keys(x.turnout),stats)});
 c.candidates.forEach((x,i)=>assert.equal(d.units.reduce((z,y)=>z+y.ballotVotes[i],0),x.votes));
 stats.forEach(k=>assert.equal(d.units.reduce((z,y)=>z+y.turnout[k],0),c.turnout[k]));
 return {file:m.returns,units:4,voteCells:16,statisticsFields:16,grain:'official_whole_village',mapRenderable:false,fields:['original_returns','statistics']};
}
function apply(read,by,special){
 for(const [id,p,h] of cases){
  const row=special.find(x=>x.id==='village:'+id);assert.ok(row,id);
  row.verifiedVillageReturns=verify(read,by.contests.find(x=>x.id===id),id,p,h);
  row.state='partial';row.status.votes=row.status.statistics='recorded';
  row.verifiedActualScope={file:p,scope:'official_four_whole_villages',fields:['actual_scope','mapping'],mapRenderable:false};
 }
}
module.exports={apply,verify,cases};
