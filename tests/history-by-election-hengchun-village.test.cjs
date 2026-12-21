'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-by-election-core.js'),D=require('../scripts/by-election-hengchun-village-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('Hengchun official station scope closes 17 village rows and dated map',()=>{
 const c=read('assets/history-by-elections.json').contests.find(x=>x.id===D.id);
 const m=C.villageReference(D.id),d=read(m.returns),g=read(m.file);
 A.equal(D.verify(read,c).voteCells,85);
 A.equal(crypto.createHash('sha256').update(fs.readFileSync(m.file)).digest('hex'),m.sha256);
 const rows=C.villageReferenceRows(d,g);A.equal(rows.length,17);A.equal(rows.find(x=>x.shape.id==='10013040001').unit.turnout.valid,414);
 const x=structuredClone(d);x.units[1].originalRowReferences[0].id=1;
 A.throws(()=>D.verify(p=>p===m.returns?x:read(p),c));
});
