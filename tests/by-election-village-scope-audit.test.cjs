'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const audit=require('../scripts/by-election-village-scope-audit.cjs');
const c=require('../assets/history-by-elections.json').contests.find(c=>c.id===audit.contestId);
const d=require('../'+audit.returnsFile), p=require('../'+audit.file);
test('Taipei D3 2023 only resolves the legal coverage field',()=>{
 const q=audit.verify(c,d,p);assert.deepEqual(q.fields,['actual_scope']);assert.equal(q.administrativeUnits,62);assert.equal(q.mapRenderable,false);
});
test('Incomplete or altered legal coverage cannot clear the backlog field',()=>{
 for(const change of [x=>x.sourceFiles[0].sha256='bad',x=>x.scope.announcedSongshanVillages.pop(),x=>x.officialAssignmentIndex[0].station=x.officialAssignmentIndex[1].station,x=>x.officialAssignmentIndex[0].village='不存在里',x=>x.recordedField='boundary']){
  const v=structuredClone(p);change(v);assert.throws(()=>audit.verify(c,d,v),/实际范围验收/);
 }
});
