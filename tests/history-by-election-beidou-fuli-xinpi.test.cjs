'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const v=require('../scripts/by-election-beidou-fuli-xinpi-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const by=read('assets/history-by-elections.json');
test('Official village table and map authorization remain separate',()=>{
 const rows=v.specs.map(s=>v.verify(read,by.contests.find(x=>x.id===s.id),s));
 a.deepEqual(rows.map(({units,voteCells,statisticsFields})=>[units,voteCells,statisticsFields]),[[15,75,60],[13,52,52],[7,28,28]]);
 a.equal(Boolean(v.specs[1].file),true);
 a.equal(rows[1].mapRenderable,false);
});
