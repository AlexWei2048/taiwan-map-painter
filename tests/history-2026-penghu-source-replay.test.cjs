'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-coverage.js'),L=require('../history-local.js'),data=require('../assets/history-2026.json'),base=require('../reports/coverage-evidence-v2.json'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const dir='sources/history-expansion/research/2026-penghu-council-county-original/',path=dir+'candidate-verification-20261227.json',oldPath=dir+'evidence.json',proof=require('../'+path),oldProof=require('../'+oldPath);
const src=dir+'candidate-results-20261227.xlsx';
async function run(p,old=oldProof){
 const fetcher=async raw=>{const k=raw.split('?')[0];if(k===path&&p===null)return{ok:false};return{ok:true,json:async()=>k===path?p:k===oldPath?old:require('../'+k)}};
 const o=await C.prepareOptions(data,'council',{local:L,evidence:base,fetcher}),res=C.analyze(data,'council',norm,o);
 return {res,k:res.counties.find(c=>c.county==='澎湖县')};
}
test('2026 Penghu source proof promotes only actual verified source dimension and not all-publication or boundary',async()=>{
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../'+src))).digest('hex'),proof.candidateExport.sha256);
 const a=await run(null),b=await run(proof);
 assert.equal(a.k.evidenceDimensions.source,false);assert.deepEqual(b.k.evidenceDimensions,{roster:true,source:true,geography:true,boundary:false});assert.equal(a.k.status,b.k.status);assert.equal(b.k.verificationStatus,'provisional');
 const checks=b.k.verificationChecks.filter(c=>c.report===path);assert.equal(checks.length,1);assert.equal(checks[0].kind,'candidate_records');assert.equal(checks[0].expected.length,36);assert.ok(checks[0].passed);assert.deepEqual(a.res.counties.filter(c=>c.county!=='澎湖县'),b.res.counties.filter(c=>c.county!=='澎湖县'));
});
test('all incompatible or missing candidate proof fields are refused; geography independent',async()=>{
 for(const alter of [x=>x.rows[0].votes++,x=>x.rows[0].name+='異',x=>x.rows[0].incumbent=!x.rows[0].incumbent,x=>x.rows[0].elected=!x.rows[0].elected,x=>x.rows[0].party='民主进步党',x=>x.rows[0].ballot++,x=>x.rows[0]=x.rows[1],x=>x.rows.pop(),x=>x.contests[0].ballots_cast++,x=>x.registration.sha256='0'.repeat(64)]){
  const p=structuredClone(proof);alter(p);const b=await run(p);assert.equal(b.k.evidenceDimensions.source,false);assert.equal(b.k.evidenceDimensions.geography,true);assert.equal(b.k.verificationChecks.filter(c=>c.report===path).length,0);
 }
 const o=structuredClone(oldProof);o.townAndDistricts[0].candidate_votes_by_ballot['1']++;const b=await run(proof,o);assert.equal(b.k.evidenceDimensions.source,false);assert.equal(b.k.evidenceDimensions.geography,false);
});
