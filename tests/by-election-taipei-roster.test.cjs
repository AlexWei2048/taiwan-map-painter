'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const audit=require('../scripts/by-election-village-scope-audit.cjs');
const proof=require('../reports/research-handoffs/20261220-taipei-d3-verified-roster.json');
const data=require('../'+audit.returnsFile);
test('Taipei D3 code roster clears only the 62-village name/code field',()=>{
 const r=audit.verifyRoster(data,proof);
 assert.deepEqual(r.fields,['election_date_roster']);assert.equal(r.administrativeUnits,62);assert.equal(r.mapRenderable,false);
});
test('Unverifiable, duplicate and out-of-scope codes cannot clear roster',()=>{
 for(const mutate of [p=>p.rows.pop(),p=>p.rows[1].villageCode=p.rows[0].villageCode,p=>p.rows[0].villageNameAsPrinted='不存在里',p=>p.geometryCertified=true,p=>p.codebook.sha256='invalid',p=>p.rows[0].townCode='63000030']){
  const p=structuredClone(proof);mutate(p);assert.throws(()=>audit.verifyRoster(data,p),/实际范围验收/);
 }
});
