'use strict';
const {test}=require('node:test');const a=require('node:assert/strict');const {execFileSync}=require('node:child_process');const path=require('node:path');const root=path.resolve(__dirname,'..');
for(const [folder,script] of [["2010-tainan-mayor-town-returns","check.py"],["2010-kaohsiung-council-indigenous-town","verify.py"],["2010-kaohsiung-council-regional-town","verify.py"],["2010-tainan-council-original-status","verify.py"]])test('2010 original returns: '+folder,()=>execFileSync('python3',[path.join(root,'sources/history-expansion/research',folder,script)],{cwd:root,stdio:'pipe'}));
test('2010 evidence dimensions only apply to exact original-year candidate rosters',()=>{const H=require('../history-coverage.js'),p=require('../reports/research-handoffs/20261206-2010-verification-dimensions.json'),e=require('../reports/coverage-evidence-v2.json');a.equal(p.records.reduce((n,r)=>n+Object.keys(r.dimensions).length,0),11);for(const r of p.records){const canon=c=>H.countyKey(c,2010);const matches=e.entries.filter(x=>x.year===2010&&x.office===r.office&&canon(x.county)===canon(r.county));a.ok(matches.length);const x=matches.at(-1);const snapshot={year:2010,contests:x.contestIds.map(id=>({contest_id:id,county_name:r.county,election_id:'2010-'+r.office})),candidacies:x.candidateIds.map(id=>({candidacy_id:id,contest_id:x.contestIds[0]}))};const out=H.appendLocal2010Dimensions(snapshot,r.office,e,p);const row=out.entries.find(y=>y===x||y.year===2010&&y.office===r.office&&canon(y.county)===canon(r.county));for(const k of Object.keys(r.dimensions))a.equal(row[k+'Verified'],true);a.notEqual(row.boundaryVerified,true);const bad=H.appendLocal2010Dimensions({...snapshot,candidacies:snapshot.candidacies.slice(1)},r.office,e,p);a.deepEqual(bad,e);}});

test('2010 source and geography flags survive the real combined 2009/2010 mayor and council loader',async()=>{
 const fs=require('node:fs/promises'),L=require('../history-local.js'),H=require('../history-coverage.js');
 const evidence=require('../reports/coverage-evidence-v2.json'),proof=require('../reports/research-handoffs/20261206-2010-verification-dimensions.json');
 const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
 for(const office of ['mayor','council']){
  const snapshot=await L.loadCycle(2010,office,fetcher);
  a.ok(snapshot.contests.some(d=>d.election_id==='2010-mayor'));
  a.ok(snapshot.contests.some(d=>d.election_id==='2010-council'));
  a.ok(snapshot.contests.some(d=>d.election_id==='2009-council'));
  const options=await H.prepareOptions(snapshot,office,{evidence,local:L,fetcher});
  const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
  const result=H.analyze(snapshot,office,norm,options);
  for(const r of proof.records.filter(x=>x.office===office)){
   const row=H.matrixEntry(result,H.countyKey(r.county,2010),2010,office);
   for(const k of Object.keys(r.dimensions))a.equal(row.evidenceDimensions?.[k],true,r.county+' '+office+' '+k);
   a.notEqual(row.evidenceDimensions?.boundary,true);
  }
  // Do not transfer the earlier county evidence to a later or different office.
  const t=H.matrixEntry(result,'台南市',2010,office);
  if(office==='council')a.notEqual(t.evidenceDimensions?.geography,true);
  if(office==='mayor')a.notEqual(t.evidenceDimensions?.source,true);
 }
});
