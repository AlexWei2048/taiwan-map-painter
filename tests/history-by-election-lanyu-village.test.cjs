const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-by-election-core.js'),audit=require('../scripts/by-election-lanyu-village-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const by=read('assets/history-by-elections.json');
for(const [id,proof,hash] of audit.cases)test('Lanyu official whole-village results and scoped dated map: '+id,()=>{
 const contest=by.contests.find(x=>x.id===id),m=C.villageReference(id);
 A.equal(audit.verify(read,contest,id,proof,hash).voteCells,16);
 const d=read(m.returns),f=read(m.file);
 A.equal(crypto.createHash('sha256').update(fs.readFileSync(m.file)).digest('hex'),m.sha256);
 for(const corrupted of [{...d,office:'legislative'},{...d,ballot:'plains'},{...d,mapRenderable:true}])
  A.equal(C.villageReferenceRows(corrupted,f),null);
 const swapped=structuredClone(f);[swapped[0].id,swapped[1].id]=[swapped[1].id,swapped[0].id];
 A.equal(C.villageReferenceRows(d,swapped),null);
});
