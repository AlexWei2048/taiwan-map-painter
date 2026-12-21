'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const v=require('../scripts/by-election-taichung-mailiao-caotun-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const by=read('assets/history-by-elections.json');
test('Direct voting statistics reconcile all districts and strictly distinguish partial village coverage',()=>{
 const vals=v.specs.map(s=>v.verify(read,by.contests.find(x=>x.id===s.id),s));
 a.deepEqual(vals.map(({units,voteCells,statisticsFields})=>[units,voteCells,statisticsFields]),[[2,10,8],[13,52,52],[27,54,108]]);
 a.deepEqual(vals[0].fields,[]);
});
