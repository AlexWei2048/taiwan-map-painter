'use strict';
const {test}=require('node:test'), A=require('node:assert/strict'), fs=require('node:fs'), crypto=require('node:crypto');
const C=require('../history-by-election-core.js');
const id='by:mayor:2020-08-15:高雄市:all';
const file='assets/historical-by-election-returns/2020-08-15-kaohsiung-village-partial.json';
const map='assets/by-election-village-reference/2019-11-21/64000-kaohsiung-2020-mayor.json';
const read=p=>JSON.parse(fs.readFileSync(p));
test('Kaohsiung partial village totals retain all 127 rows and checked historical geometries',()=>{
 const r=C.villageReference(id), d=read(file), f=read(map);
 A.equal(r?.partialCoverage,true); A.equal(d.units.length,127); A.equal(r.returns,file); A.equal(r.file,map);
 A.equal(crypto.createHash('sha256').update(fs.readFileSync(map)).digest('hex'),r.sha256);
 const out=C.villageReferenceRows(d,f); A.equal(out?.length,127);
 A.ok(d.units.some(x=>x.villageOfficialCode==='64000340006')); A.deepEqual(out.find(x=>x.shape.id==='64000340006').unit.ballotVotes,[331,14,237]);
 const u=structuredClone(d); u.units.find(x=>x.villageOfficialCode==='64000340006').villageOfficialCode='64000340007';
 A.equal(C.villageReferenceRows(u,f),null);
 const bad=f.slice(); bad[0]={...bad[0],id:'64000340006'}; A.equal(C.villageReferenceRows(d,bad),null);
});
test('audit verifies the official scoped station rows without closing any citywide fields',()=>{
 const a=require('../scripts/by-election-kaohsiung-2020-village-audit.cjs');
 const c=read('assets/history-by-elections.json').contests.find(x=>x.id===id);
 const result=a.verify(read,c); A.equal(result.units,127); A.deepEqual(result.fields,[]);
});
