'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const v=require('../scripts/by-election-yilan-hsinchu-village-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const c=read('assets/history-by-elections.json').contests;
test('Official jurisdiction and primary returns reconcile all 28 council villages',()=>{
 const r=v.specs.map(s=>v.verify(read,c.find(x=>x.id===s.id),s));
 A.deepEqual(r.map(({units,voteCells,statisticsFields})=>[units,voteCells,statisticsFields]),[[16,64,64],[12,24,48]]);
});
test('Scope audit rejects a changed historical station-to-village relation',()=>{
 const s=v.specs[0];const wrong=p=>{const j=read(p);if(p===s.proof)j.stationsFromNotice[1]='錯誤村';return j};
 A.throws(()=>v.verify(wrong,c.find(x=>x.id===s.id),s),/錯誤村/);
});
