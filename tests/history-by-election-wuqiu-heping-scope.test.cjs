'use strict';
const A=require('node:assert/strict'), {test}=require('node:test'), fs=require('node:fs');
const a=require('../scripts/by-election-wuqiu-heping-scope.cjs'), C=require('../history-by-election-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('Official Wuqiu and Heping station notices only close scope and mapping evidence',()=>{
 const rows=a.fixtures.map(([,id])=>({id:'village:'+id}));
 a.apply(read,read('assets/history-by-elections.json'),rows);
 for(const row of rows){
  A.equal(row.state,'partial');A.deepEqual(row.verifiedActualScope.fields,['actual_scope','mapping']);
  A.equal(row.verifiedActualScope.mapRenderable,false);A.equal(row.verifiedVillageReturns,undefined);
  A.equal(C.villageReference(row.id.slice(8)),null);
 }
});
