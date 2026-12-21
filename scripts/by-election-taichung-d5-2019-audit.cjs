'use strict';
const A=require('node:assert/strict'),C=require('../history-by-election-core');
const id='by:legislative:2019-01-27:台中市:5';
const proof='reports/research-handoffs/20261221-taichung-d5-village-final-replay.json';
const stats=['electorate','ballots','valid','invalid'];
const total=(rows,fn)=>rows.reduce((s,x)=>s+fn(x),0);
function verify(read,c){
 const m=C.villageReference(id),d=read(m.returns),p=read(proof),v=p.verification,f=read(m.file);
 A.equal(c.id,id); A.equal(p.contestId,id); A.equal(d.contestId,id);
 A.deepEqual(d.ballotOrder,c.candidates.map(({number,name})=>({number,name})));
 A.deepEqual(d.source,p.source);
 A.equal(v.stations,224);A.equal(v.matched_stations,224);A.equal(v.gazette_entry_count,224);
 A.deepEqual(v.villages_by_town,{'北屯區':42,'北區':36});
 A.deepEqual(v.returned_label_corrections,[39,40,41,42,43].map(i=>[i,'?子里','廍子里']));
 A.equal(p.reference.exactElectionDayBoundary,false);
 A.deepEqual(d.source.scopeAmendment.venueOnly,[154,155,167,168,196]);
 A.equal(C.villageReferenceRows(d,f)?.length,78);
 A.equal(p.reference.shapeSha256,m.sha256);
 const base=new Map(read(p.reference.source).map(x=>[x.id,x]));
 const prior=new Map(read(p.reference.beforeElectionReference).map(x=>[x.id,x]));
 for(const x of f){
  const b=base.get(x.id),o=prior.get(x.id);
  A.deepEqual([b.d,b.box,b.townId],[x.d,x.box,x.townId]);A.deepEqual([b.name,b.townId],[o.name,o.townId]);
 }
 A.deepEqual(d.units.flatMap(x=>x.originalRowReferences.map(y=>y.id)).sort((a,b)=>a-b),Array.from({length:224},(_,i)=>i+1));
 for(const [i,u] of d.units.entries()){
  const row=v.villages[i]; A.deepEqual([u.townNameAsPrinted,u.villageNameAsPrinted],[row.town,row.village]);
  A.deepEqual(u.originalRowReferences.map(x=>x.id),row.stations);
  A.deepEqual([...u.ballotVotes,...stats.map(k=>u.turnout[k])],row.values);
 }
 for(const t of [c,...c.town_results]){
  const rows=t===c?d.units:d.units.filter(u=>u.townNameAsPrinted===t.name),record=t===c?v.district_control:v.town_control[t.name];
  A.ok(rows.length); A.deepEqual(t.candidates.map((_,i)=>total(rows,x=>x.ballotVotes[i])),t.candidates.map(x=>x.votes));
  A.deepEqual(stats.map(k=>total(rows,x=>x.turnout[k])),stats.map(k=>t.turnout[k]));
  A.deepEqual([...t.candidates.map(x=>x.votes),...stats.map(k=>t.turnout[k])],record);
 }
 return {file:m.returns,units:78,voteCells:312,statisticsFields:312,grain:'official_direct_village_rollup',fields:['original_returns','statistics'],mapRenderable:false};
}
function apply(read,by,special){
 const r=special.find(x=>x.id==='village:'+id);A.ok(r);
 r.verifiedVillageReturns=verify(read,by.contests.find(x=>x.id===id));
 r.verifiedActualScope={file:proof,scope:'official_published_residential_scope',fields:['actual_scope','mapping'],mapRenderable:false};
 r.state='partial';r.status.votes=r.status.statistics='recorded';
}
module.exports={id,verify,apply};
