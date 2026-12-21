'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),C=require('../history-by-election-core.js');
const id='by:legislative:2006-03-11:嘉义市:all',read=p=>JSON.parse(fs.readFileSync(p));
test('Chiayi 2006 renders only traceable pre-reorganization geometry and retains 108 vote rows',()=>{
 const m=C.villageReference(id);A.equal(m?.count,106);
 const d=read(m.returns),f=read(m.file),out=C.villageReferenceRows(d,f);
 A.equal(d.units.length,108);A.equal(out?.length,106);
 A.ok(out.some(r=>r.shape.id==='10020020018'&&r.shape.nameOfficial==='磚磘里'));
 for(const n of ['10020010012','10020020033']){A.ok(d.units.some(x=>x.villageOfficialCode===n));A.ok(!out.some(r=>r.shape.id===n));}
 const forged=structuredClone(d);forged.units.find(x=>x.villageOfficialCode==='10020010012').villageOfficialCode='10020010033';
 A.equal(C.villageReferenceRows(forged,f),null);
});
