'use strict';const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),C=require('../history-coverage.js'),L=require('../history-loader.js');
const s=require('../assets/history-legislative-2020.json'),e=require('../reports/coverage-evidence-v2.json'),t=require('../assets/history-legislative-turnout-2020.json'),m=require('../assets/history-legislative-candidates.js')['2020'].candidates;
s.candidacies=s.candidacies.map(c=>m[c.candidacy_id]?{...c,gender:m[c.candidacy_id][0],incumbent_at_election:m[c.candidacy_id][1]}:c);
const names=['nantou','yunlin','pingtung','changhua','chiayi','hsinchu'],prior=['islands','chiayi-city','taitung-county','hualien-county','yilan-county','hsinchu-city','keelung-city','miaoli-county'];
const pathname=k=>'sources/history-expansion/research/2020-'+k+'-legislative-four-ballots-source/evidence.json';
const files=new Map([...names.map(x=>x+'-county'),...prior].map(n=>[pathname(n),require(path.join(root,pathname(n)))]));
const keys=new Set(names.flatMap(n=>Object.keys(files.get(pathname(n+'-county')).counties)));
const analyze=ev=>C.analyze(s,'legislative',undefined,{turnout:t,evidence:ev}).counties;
const fetcher=(omit,bad)=>async url=>{const k=url.split('?')[0];if(!files.has(k)||k===omit)return{ok:false};const x=structuredClone(files.get(k));if(k===bad)x.officialArchive.rangeSha256='tampered';return{ok:true,json:async()=>x}};
test('combined source actual prepareOptions promotes exactly six new scopes and preserves old proof, raw and geography',async()=>{
 const old=await C.prepareOptions(s,'legislative',{turnout:t,evidence:e,fetcher:async url=>prior.some(n=>url.startsWith(pathname(n)))?fetcher()(url):{ok:false}});
 const before=JSON.stringify([s,t,e]),all=await C.prepareOptions(s,'legislative',{turnout:t,evidence:e,fetcher:fetcher()});
 const prev=analyze(old.evidence),cur=analyze(all.evidence);
 A.equal(keys.size,6);let hit=0;
 for(const a of cur){const b=prev.find(q=>q.county===a.county);if(!keys.has(a.county)){A.deepEqual(a,b);continue}hit++;A.notEqual(b.sourceState,'verified');A.equal(a.sourceState,'verified');A.equal(a.status,'core');A.deepEqual(a.verificationSummary,{passed:3,conflicts:0,unread:0,total:3});A.deepEqual(a.geographyGaps,b.geographyGaps)}
 A.equal(hit,6);A.equal(JSON.stringify([s,t,e]),before);
 const oldOther=old.evidence.entries.filter(x=>!(keys.has(x.county)&&x.year===2020&&x.office==='legislative'));
 A.deepEqual(all.evidence.entries.filter(x=>!(keys.has(x.county)&&x.year===2020&&x.office==='legislative')),oldOther);
 const k=pathname('hsinchu-county'),bad=await C.prepareOptions(s,'legislative',{turnout:t,evidence:e,fetcher:fetcher(null,k)}),missing=await C.prepareOptions(s,'legislative',{turnout:t,evidence:e,fetcher:fetcher(k)});
 A.deepEqual(bad.evidence,missing.evidence);const badRows=analyze(bad.evidence);
 for(const a of badRows){const b=cur.find(x=>x.county===a.county);if(a.county==='新竹县')A.deepEqual(a,prev.find(x=>x.county===a.county));else A.deepEqual(a,b)}
});
test('actual loader and preloader agree and retain source cache chain',async()=>{const seen=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(require('./helpers/history-coverage-cache-provenance.cjs').projectCoverageURL(n.href,require('node:path').resolve(__dirname,'..')))},body:{append:n=>{seen.push(require('./helpers/history-coverage-cache-provenance.cjs').projectCoverageURL(n.src,require('node:path').resolve(__dirname,'..')));n.onload()}}};L.domScriptPreloader(doc)(['history-coverage.js']);await L.domScriptLoader(doc)('history-coverage.js');A.equal(pre[0],seen[0]);for(const n of names)A.ok(seen[0].includes(n+'-county2020-four-ballots-source-v1'));for(const n of ['hsinchu-city','keelung-city','miaoli-county'])A.ok(seen[0].includes(n+'2020-four-ballots-source-v1'))});
