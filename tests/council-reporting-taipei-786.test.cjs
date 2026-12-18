const test=require('node:test'), a=require('node:assert/strict'),fs=require('node:fs');
const mod=require('../scripts/council-reporting-taipei-786-audit.cjs');
const api=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const seed=Object.fromEntries(['plains','mountain'].map((b,i)=>['63000:'+b,{file:mod.prefix+b+'-positive-expanded.json',rows:[13,16][i],statisticsFields:[52,64][i]}]));
test('Taipei workbook duplicate exclusion gives 864 new original-reporting units and preserves all 29 existing groups',()=>{
 const result=mod.audit(api,{groups:seed});a.equal(result.rows,864);a.equal(result.statisticsFields,3456);a.equal(result.combined,0);
 a.deepEqual(['plains','mountain'].map(b=>result.groups['63000:'+b].rows),[448,445]);
});
test('reject a repeated station, altered official statistics, or a claim of mapped village geometry',()=>{
 for(const bad of [
  n=>{n[14].stationEvidence[0]=n[13].stationEvidence[0]},
  n=>{n[13].statisticsAfter.valid_votes++},
  n=>{n[13].unitId='63000010001'}
 ])a.throws(()=>mod.audit(f=>{const o=api(f);if(f===mod.prefix+'plains-workbook-786-expanded.json')bad(o.units);return o},{groups:seed}),/Taipei 786|Expected values/);
});
