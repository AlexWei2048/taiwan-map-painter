'use strict';
const A=require('node:assert/strict');
const proof='reports/research-handoffs/20261221-wuqiu-heping-scope-evidence.json';
const fixtures=[
 ['wuqiu','by:township:2023-09-16:金门县:烏坵鄉',2,2],
 ['heping','by:township:2020-08-22:台中市:和平區',17,8]
];
function apply(read,by,special){
 const p=read(proof);
 for(const [key,id,stations,villages] of fixtures){
  const e=p[key], row=special.find(x=>x.id==='village:'+id), c=by.contests.find(x=>x.id===id);
  A.equal(e.contestId,id);A.equal(e.returnsGrain,'township-only');
  A.ok(row && c && c.office==='township' && c.nature==='by-election' && c.date===id.split(':')[2]);
  A.equal(e.stations.length,stations);
  A.deepEqual(e.stations.map(x=>x[0]),Array.from({length:stations},(_,i)=>String(i+1).padStart(4,'0')));
  const groups=new Map();
  for(const [,name,range] of e.stations){
   A.match(name,/[村里]$/);const covered=groups.get(name)||new Set();
   A.ok(!covered.has('*'));
   if(range==='全村'||range==='全里'){A.equal(covered.size,0);covered.add('*');}
   else for(const part of range.split('，')){
    A.match(part,/^[1-9][0-9]*-[1-9][0-9]*$/);
    const [lo,hi]=part.split('-').map(Number);A.ok(lo<=hi&&hi<200);
    for(let i=lo;i<=hi;i++){A.ok(!covered.has(i));covered.add(i);}
   }
   groups.set(name,covered);
  }
  A.equal(groups.size,villages);
  if(key==='wuqiu'){
   A.deepEqual([...groups.keys()],['大坵村','小坵村']);
   A.deepEqual(e.townControl,[...c.candidates.map(r=>r.votes),...['electorate','ballots','valid','invalid'].map(k=>c.turnout[k])]);
   A.equal(e.scannedNoticeSha256,'5ad6774d2abeaef3230b78d3eeb3b509a5430aa006c75f907d22aff661b2fd28');
  } else {
   const q=read(e.source);A.equal(q.contestId,id); A.equal(q.precinctAssignment.sha256,e.originalSha256);
   A.deepEqual(e.stations,q.precinctAssignment.rows.map(x=>[x.precinct,x.village,x.neighborhoods]));
  }
  A.ok(!row.verifiedVillageReturns && !row.verifiedActualScope);
  row.verifiedActualScope={file:proof,scope:'official_village_and_neighborhood_assignments_only',fields:['actual_scope','mapping'],mapRenderable:false};
  row.state='partial';
 }
}
module.exports={apply,fixtures};
