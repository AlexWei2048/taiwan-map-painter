const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-by-election-core.js'),S=require('../scripts/by-election-four-village-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),by=read('assets/history-by-elections.json');
for(const s of S.specs)test('Fixed original rollup and dated village reference: '+s.id,()=>{
 const c=by.contests.find(x=>x.id===s.id),d=read(s.returns),f=read(s.file);
 A.equal(S.verify(read,c,s).units,s.count);
 A.equal(crypto.createHash('sha256').update(fs.readFileSync(s.file)).digest('hex'),s.sha256);
 A.equal(C.villageReferenceRows({...d,ballot:'mountain'},f),null);
 const bad=structuredClone(d);bad.units[0].originalRowReferences[0].id=-1;
 A.throws(()=>S.verify(p=>p===s.returns?bad:read(p),c,s));
});
