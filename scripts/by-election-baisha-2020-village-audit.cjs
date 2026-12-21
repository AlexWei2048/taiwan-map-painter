'use strict';
const A=require('node:assert/strict'),C=require('../history-by-election-core.js');
const id='by:council:2020-09-05:澎湖县:3';
const proof='reports/research-handoffs/20261221-baisha-2020-village-proof.json';
const fields=['electorate','ballots','valid','invalid'];
function verify(read,c){
 const m=C.villageReference(id),p=read(proof),d=read(m.returns),f=read(m.file);
 A.equal(c?.id,id);A.equal(c.date,m.date);A.equal(c.office,'council');A.equal(c.electorate,'regional');A.equal(c.nature,'by-election');
 A.equal(p.contest,id);A.equal(d.contestId,id);A.deepEqual(p.source,d.source);A.equal(c.result_source,p.source.candidateRoster.url);A.equal(c.town_scope_source,p.source.scopeNotice.url);
 A.equal(p.referenceGeometry.exactElectionDayBoundary,false);
 A.deepEqual(f.map(({town,...x})=>x),read(p.referenceGeometry.path).filter(x=>x.townId==='10016030').map(({town,...x})=>x));
 A.deepEqual(d.ballotOrder,c.candidates.map(({number,name})=>({number,name})));
 A.equal(C.villageReferenceRows(d,f)?.length,15);
 A.deepEqual(p.rawRows.map(r=>r[0]),Array.from({length:16},(_,i)=>i+1));
 const used=[];
 for(const u of d.units){
  const rows=p.rawRows.filter(r=>r[1]===u.villageNameAsPrinted);
  A.equal(rows.length,u.villageNameAsPrinted==='赤崁村'?2:1);
  for(const [n,v,a,b,d,elect,cast,valid,invalid] of rows){
   A.ok([a,b,d,elect,cast,valid,invalid].every(k=>Number.isSafeInteger(k)&&k>=0));
   A.equal(a+b+d,valid);A.equal(valid+invalid,cast);A.ok(cast<=elect);used.push(n);
  }
  const sum=i=>rows.reduce((a,r)=>a+r[i],0);
  A.deepEqual(u.originalRowReferences,rows.map(([id])=>({id,pdfPage:1})));
  A.deepEqual(u.ballotVotes,[2,3,4].map(sum));
  A.deepEqual(u.turnout,Object.fromEntries(fields.map((k,i)=>[k,sum(5+i)])));
 }
 A.deepEqual(used.sort((a,b)=>a-b),p.rawRows.map(r=>r[0]));
 const town=c.town_results.find(t=>t.name==='白沙鄉');A.equal(c.town_results.length,1);
 c.candidates.forEach((a,i)=>{A.equal(d.units.reduce((s,u)=>s+u.ballotVotes[i],0),a.votes);A.equal(town.candidates[i].votes,a.votes);});
 fields.forEach(k=>{A.equal(d.units.reduce((s,u)=>s+u.turnout[k],0),c.turnout[k]);A.equal(town.turnout[k],c.turnout[k]);});
 return {file:m.returns,units:15,voteCells:45,statisticsFields:60,grain:'official_whole_village',mapRenderable:false,fields:['original_returns','statistics']};
}
function apply(read,by,special){
 const row=special.find(r=>r.id==='village:'+id);A.ok(row);
 row.verifiedVillageReturns=verify(read,by.contests.find(c=>c.id===id));
 row.state='partial';row.status.votes=row.status.statistics='recorded';
}
module.exports={id,verify,apply};
