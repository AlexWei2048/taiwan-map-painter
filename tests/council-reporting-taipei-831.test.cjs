'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),test=require('node:test');
const root=path.resolve(__dirname,'..');
const target=path.join(root,'scripts/council-reporting-taipei-831-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(root,p),'utf8'));
test('Taipei eight reporting groups contribute only 32 original statistics',()=>{
 const audit=fs.existsSync(target)?require(target).audit:()=>({rows:0});
 const r=audit(read,{groups:{}});
 assert.equal(r.rows,8);assert.equal(r.statisticsFields,32);
 assert.equal(r.stationRows,18);assert.equal(r.zero,8);assert.equal(r.combined,0);
 assert.deepEqual(Object.keys(r.groups).sort(),['63000:mountain','63000:plains']);
 assert.ok(r.groups['63000:plains'].file.endsWith('63000-plains.json'));
});
test('Taipei audit refuses mapped/duplicate grain and a missing same-scope station',()=>{
 const audit=fs.existsSync(target)?require(target).audit:()=>{};
 assert.throws(()=>audit(read,{groups:{'63000:plains':{rows:4}}}));
 const mutated=p=>{const d=read(p);if(p.endsWith('63000-mountain.json'))d.units[0].stationEvidence.pop();return d};
 assert.throws(()=>audit(mutated,{groups:{}}));
});
