'use strict';
const {test}=require('node:test'), A=require('node:assert/strict'), fs=require('node:fs'), {createHash}=require('node:crypto');
const C=require('../history-by-election-core.js'),a=require('../scripts/by-election-fuxing-2023-village-audit.cjs');
const raw=p=>fs.readFileSync(p,'utf8'), read=p=>JSON.parse(raw(p));
test('Fuxing ten whole-village rolls close official district aggregates and map by exact code',()=>{
 const c=read('assets/history-by-elections.json').contests.find(x=>x.id===a.id);
 const m=C.villageReference(c.id), t=read(m.returns), f=read(m.file);
 A.equal(a.verify(read,c).voteCells,30);
 A.equal(createHash('sha256').update(raw(m.file)).digest('hex'),m.sha256);
 const forged=structuredClone(t);forged.units[0].villageOfficialCode=forged.units[1].villageOfficialCode;
 A.equal(C.villageReferenceRows(forged,f),null);
 A.equal(C.villageReferenceRows({...t,date:'2015-07-11'},f),null);
 A.equal(C.villageReferenceRows({...t,mapRenderable:true},f),null);
});
