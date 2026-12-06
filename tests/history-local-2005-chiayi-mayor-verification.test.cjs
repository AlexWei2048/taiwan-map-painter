'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),H=require('../history-coverage.js'),L=require('../history-local.js'),evidence=require('../reports/coverage-evidence-v2.json'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
test('2005 Chiayi mayor independent printed returns',()=>execFileSync('python3',[path.join(root,'sources/history-expansion/research/2005-chiayi-county-mayor-official/verify.py')],{cwd:root,stdio:'pipe'}));
test('2005 Chiayi mayor original evidence closes source and geography, not boundary',async()=>{
 const snapshot=await L.loadCycle(2006,'mayor',fetcher),options=await H.prepareOptions(snapshot,'mayor',{evidence,local:L,fetcher});
 const out=H.matrixEntry(H.analyze(snapshot,'mayor',norm,options),'嘉义县',2006,'mayor');
 a.equal(out.evidenceDimensions.source,true);a.equal(out.evidenceDimensions.geography,true);a.notEqual(out.evidenceDimensions.boundary,true);
 const cid='2005-mayor:嘉义县:regional:嘉义县';
 for(const bad of [{...snapshot,candidacies:snapshot.candidacies.filter(c=>c.candidacy_id!==cid+':1')},{...snapshot,candidacies:snapshot.candidacies.map(c=>c.candidacy_id===cid+':1'?{...c,votes:c.votes+1}:c)}]){
 const o=await H.prepareOptions(bad,'mayor',{evidence,local:L,fetcher});const e=o.evidence.entries.find(e=>e.office==='mayor'&&Number(e.year)===2006&&e.county==='嘉义县');
 a.notEqual(e.sourceVerified,true);a.notEqual(e.geographyVerified,true);
 }
 const city=options.evidence.entries.find(e=>e.office==='mayor'&&Number(e.year)===2006&&e.county==='嘉义市');
 a.notEqual(city.sourceVerified,true);a.notEqual(city.geographyVerified,true);
});
