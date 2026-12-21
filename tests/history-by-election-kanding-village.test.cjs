'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-by-election-core.js'),D=require('../scripts/by-election-kanding-village-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('Kanding official station scope closes 8 village rows and dated map',()=>{
 const c=read('assets/history-by-elections.json').contests.find(x=>x.id===D.id);
 const m=C.villageReference(D.id),d=read(m.returns),g=read(m.file);
 A.equal(D.verify(read,c).voteCells,24);
 A.equal(crypto.createHash('sha256').update(fs.readFileSync(m.file)).digest('hex'),m.sha256);
 const rows=C.villageReferenceRows(d,g);A.equal(rows.length,8);A.equal(rows.find(x=>x.unit.villageNameAsPrinted==='園寮村').unit.turnout.valid,814);
 const x=structuredClone(d);x.units[1].originalRowReferences[0].id=1;
 A.throws(()=>D.verify(p=>p===m.returns?x:read(p),c));
});
