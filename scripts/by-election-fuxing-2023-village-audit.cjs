'use strict';
const A=require('node:assert/strict'), C=require('../history-by-election-core.js');
const id='by:township:2023-10-21:桃園市:復興區';
const proof='reports/research-handoffs/20261221-fuxing-2023-village-candidate.json';
const ordered=['valid','invalid','ballots','electorate'];
const number=x=>Number.isSafeInteger(x)&&x>=0;
function verify(read,c){
 const m=C.villageReference(id), d=read(m.returns), p=read(proof), maps=read(m.file);
 A.equal(c.id,id); A.equal(p.contest,id); A.equal(d.contestId,id); A.equal(m.date,'2023-10-21');
 A.equal(c.date,m.date); A.equal(c.office,'township'); A.equal(c.electorate,'regional');
 A.equal(d.source.sha256,'40e854e107a4ed8a1265efc465409dd376fd03c1488a680a85b4e725bb3c24f7');
 A.equal(d.source.scopeNotice.sha256,'643ab71b86698eb328a31882303fb76e626b1e1ebb5f12412e27d16ef2709b87');
 A.deepEqual(d.source,{...p.sources.returns,scopeNotice:p.sources.scope});
 A.deepEqual(d.ballotOrder,c.candidates.map(({number,name})=>({number,name})));
 A.deepEqual(p.stations.map(x=>x.number),Array.from({length:11},(_,i)=>String(i+1).padStart(4,'0')));
 A.deepEqual(p.stations.slice(0,2).map(x=>[x.village,x.neighborhoods]),[['三民里','1-10'],['三民里','11-19']]);
 A.ok(p.stations.slice(2).every(x=>x.neighborhoods==='全里'));
 A.equal(new Set(p.stations.map(x=>x.village)).size,10);
 const sourceShapes=read(p.sources.map.file).filter(f=>f.townId==='68000130');
 A.deepEqual(maps,sourceShapes.map(f=>({...f,town:'復興區'})));
 A.equal(C.villageReferenceRows(d,maps)?.length,10);
 const seen=new Set();
 for(const u of d.units){
  const stations=p.stations.filter(s=>s.village===u.villageNameAsPrinted);
  A.ok(stations.length);
  A.deepEqual(u.originalRowReferences,stations.map(q=>({id:Number(q.number),pdfPage:1,officialGazetteScope:q.neighborhoods})));
  const total=Array(7).fill(0);
  for(const q of stations){
   A.ok(!seen.has(q.number));seen.add(q.number);
   const v=q.row;
   A.ok(v.length===7&&v.every(number));
   A.equal(v[0]+v[1]+v[2],v[3]); A.equal(v[3]+v[4],v[5]); A.ok(v[5]<=v[6]);
   v.forEach((x,i)=>{total[i]+=x});
  }
  A.deepEqual(u.ballotVotes,total.slice(0,3));
  A.deepEqual(u.turnout,Object.fromEntries(ordered.map((k,i)=>[k,total[i+3]])));
 }
 A.equal(seen.size,11);
 ordered.forEach(k=>A.equal(d.units.reduce((a,u)=>a+u.turnout[k],0),c.turnout[k]));
 c.candidates.forEach((x,i)=>A.equal(d.units.reduce((a,u)=>a+u.ballotVotes[i],0),x.votes));
 return {file:m.returns,units:10,voteCells:30,statisticsFields:40,grain:'official_whole_village',mapRenderable:false,fields:['original_returns','statistics']};
}
function apply(read,by,special){
 const row=special.find(x=>x.id==='village:'+id);
 A.ok(row);
 row.verifiedVillageReturns=verify(read,by.contests.find(x=>x.id===id));
 row.verifiedActualScope={file:proof,scope:'official_whole_village_and_disjoint_neighborhood_ranges',fields:['actual_scope','mapping'],mapRenderable:false};
 row.state='partial';row.status.votes=row.status.statistics='recorded';
}
module.exports={id,verify,apply};
