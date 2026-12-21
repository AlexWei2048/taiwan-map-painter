'use strict';
const A=require('node:assert/strict'),C=require('../history-by-election-core.js');
const id="by:township:2020-07-11:屏东县:崁頂鄉",proof="reports/research-handoffs/20261221-kanding-2020-whole-village-proof.json",stat=['electorate','ballots','valid','invalid'];
function verify(read,c){
 const m=C.villageReference(id),d=read(m.returns),p=read(proof),f=read(m.file),seen=new Set();
 A.ok(c?.id===id&&c.date===m.date&&c.office==='township'&&c.electorate==='regional'&&c.nature==='by-election');
 A.equal(p.contest,id);A.equal(d.contestId,id);A.deepEqual(d.source,p.source);
 A.equal(p.referenceGeometry.exactElectionDayBoundary,false);
 A.deepEqual(f.map(({town,...x})=>x),read(p.referenceGeometry.path).filter(x=>x.townId==='10013180').map(({town,...x})=>x));
 A.deepEqual(d.ballotOrder,c.candidates.map(({number,name})=>({number,name})));
 A.equal(C.villageReferenceRows(d,f)?.length,8);
 for(const u of d.units){
  const pairs=p.scopeByVillage[u.villageNameAsPrinted];A.ok(pairs?.length);
  const sliced=new Set();
  A.deepEqual(u.originalRowReferences,pairs.map(([id,officialGazetteScope])=>({id,pdfPage:1,officialGazetteScope})));
  const rows=pairs.map(([n,scope])=>{
   A.ok(!seen.has(n));seen.add(n);
   if(scope==='全村')A.equal(pairs.length,1);
   else for(const r of scope.split(',')){
    const [x,y=x]=r.split('-').map(Number);A.ok(x>=1&&y>=x&&y<=50);
    for(let i=x;i<=y;i++){A.ok(!sliced.has(i));sliced.add(i);}
   }
   const a=p.votesAndFourStatsByStation[n];A.equal(a.length,7);A.ok(a.every(k=>Number.isInteger(k)&&k>=0));
   A.equal(a.slice(0,3).reduce((a,b)=>a+b,0),a[3]);A.equal(a[3]+a[4],a[5]);A.ok(a[5]<=a[6]);return a;
  });
  if(sliced.size)A.equal(Math.max(...sliced),sliced.size);
  const add=i=>rows.reduce((n,r)=>n+r[i],0);
  A.deepEqual(u.ballotVotes,[0,1,2].map(add));
  A.deepEqual(u.turnout,Object.fromEntries(stat.map((k,i)=>[k,add([6,5,3,4][i])])));
 }
 A.deepEqual([...seen].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i+1));
 c.candidates.forEach((a,i)=>A.equal(d.units.reduce((n,u)=>n+u.ballotVotes[i],0),a.votes));
 stat.forEach(k=>A.equal(d.units.reduce((n,u)=>n+u.turnout[k],0),c.turnout[k]));
 return {file:m.returns,units:8,voteCells:24,statisticsFields:32,grain:'official_whole_village',mapRenderable:false,fields:['original_returns','statistics']};
}
function apply(read,by,special){
 const row=special.find(x=>x.id==='village:'+id);A.ok(row);
 row.verifiedVillageReturns=verify(read,by.contests.find(c=>c.id===id));
 row.verifiedActualScope={file:proof,scope:'official_whole_village_and_disjoint_neighborhood_ranges',fields:['actual_scope','mapping'],mapRenderable:false};
 row.state='partial';row.status.votes=row.status.statistics='recorded';
}
module.exports={id,verify,apply};
