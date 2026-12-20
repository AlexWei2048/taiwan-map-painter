'use strict';
const t=require('node:test'),a=require('node:assert/strict');
const v=require('../scripts/by-election-jan2010-village-audit.cjs');
const read=p=>require('../'+p);
const formal=read('assets/history-by-elections.json');
const archive=read(v.archive);
for(const s of v.specs){
 t('verifies published rows, held groups and unchanged parents: '+s.id,()=>{
  const c=formal.contests.find(q=>q.id===s.id),d=read(s.asset),e=read(s.evidence);
  const out=v.verify(c,d,e,archive,s);
  a.equal(out.units,s.units);a.equal(out.mapRenderable,false);a.equal(out.partialCoverage,!!s.held);
  const row={id:'village:'+s.id,status:{}};
  v.apply(read,{contests:[c]},[row],s);
  a.deepEqual(row.verifiedVillageReturns.fields,s.held?[]:['original_returns','statistics']);
  a.equal(Boolean(row.verifiedActualScope),!s.held);
 });
 t('rejects altered code, votes, primary row, scope or geometry: '+s.id,()=>{
  const c=formal.contests.find(q=>q.id===s.id),d=read(s.asset),e=read(s.evidence);
  for(const alter of [x=>x.units[0].villageOfficialCode='123',x=>x.units[0].ballotVotes[0]++,x=>x.units[1].originalRowReferences[0]=x.units[0].originalRowReferences[0],x=>x.units.pop(),x=>x.mapRenderable=true]){
   const x=structuredClone(d);alter(x);a.throws(()=>v.verify(c,x,e,archive,s));
  }
  const x=structuredClone(c);x.town_results[0].candidates[0].votes++;
  a.throws(()=>v.verify(x,d,e,archive,s));
  if(s.held){const h=structuredClone(e);h.held.pop();a.throws(()=>v.verify(c,d,h,archive,s));}
 });
}
