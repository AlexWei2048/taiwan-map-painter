const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-by-election-core.js'),D=require('../scripts/by-election-dawu-village-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('Dawu accepts five whole-village original results and separately dated reference geometry',()=>{
 const c=read('assets/history-by-elections.json').contests.find(x=>x.id===D.id);
 const m=C.villageReference(D.id),d=read(m.returns),shape=read(m.file);
 A.equal(D.verify(read,c).voteCells,15);
 A.equal(crypto.createHash('sha256').update(fs.readFileSync(m.file)).digest('hex'),m.sha256);
 A.equal(C.villageReferenceRows({...d,ballot:'mountain'},shape),null);
 const wrong=structuredClone(d);wrong.units.find(x=>x.villageNameAsPrinted==='大竹村').originalRowReferences[0].officialGazetteScope='10–11鄰';
 A.throws(()=>D.verify(p=>p===m.returns?wrong:read(p),c));
});
