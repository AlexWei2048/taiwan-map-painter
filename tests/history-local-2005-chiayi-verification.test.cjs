'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),H=require('../history-coverage.js'),L=require('../history-local.js'),evidence=require('../reports/coverage-evidence-v2.json'),proof=require('../reports/research-handoffs/20261206-2005-chiayi-verification.json');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
for(const [folder,script] of [['2005-chiayi-county-township-official','verify.py'],['2005-chiayi-county-council-official','check.py'],['2005-chiayi-county-council-regional-town-returns','verify.py'],['2005-chiayi-county-council-mountain-town-returns','verify.py']])test('2005 Chiayi original returns '+folder,()=>execFileSync('python3',[path.join(root,'sources/history-expansion/research',folder,script)],{cwd:root,stdio:'pipe'}));
test('Chiayi 2005 evidence changes only supported dimensions of actual cycle matrix',async()=>{
 const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 for(const r of proof.records){
  const snapshot=await L.loadCycle(r.auditYear,r.office,fetcher);
  const options=await H.prepareOptions(snapshot,r.office,{evidence,local:L,fetcher});
  const out=H.matrixEntry(H.analyze(snapshot,r.office,norm,options),'嘉义县',r.auditYear,r.office);
  a.equal(out.evidenceDimensions.source,true);
  a.equal(out.evidenceDimensions.geography,true);
  a.notEqual(out.evidenceDimensions.boundary,true);
  const bad={...snapshot,candidacies:snapshot.candidacies.filter(c=>c.candidacy_id!==r.candidateIds[0])};
  const badOptions=await H.prepareOptions(bad,r.office,{evidence,local:L,fetcher});
  a.ok(badOptions.evidence.entries.filter(e=>e.county==='嘉义县'&&e.office===r.office&&e.year===2005).every(e=>e.sourceVerified!==true&&e.geographyVerified!==true));
 }
});
