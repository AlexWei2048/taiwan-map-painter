'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-coverage.js'),L=require('../history-local.js'),H=require('../history-core.js'),R=require('../history-cec-2026-recount.js'),data=require('../assets/history-2026.json'),notices=require('../assets/history-2026-winner-notices.json'),base=require('../reports/coverage-evidence-v2.json'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const dir='sources/history-expansion/research/2026-county-mayor-cec-results-replay/',path=dir+'evidence.json',proof=require('../'+path),snapshot=R.applyPublished(H.attach2026WinnerNotices(data,notices));
const targeted=proof.scopes.filter(x=>x.sourceVerificationEligible),counties=new Set(targeted.map(x=>C.countyKey(x.county,2026)));
const fetcher=p=>async raw=>{const k=raw.split('?')[0];if(k===path&&p===null)return{ok:false};try{return {ok:true,json:async()=>k===path?p:require('../'+k)}}catch{return {ok:false}}};
async function run(p,normalize=norm,s=snapshot){return C.analyze(s,'mayor',normalize,await C.prepareOptions(s,'mayor',{local:L,evidence:base,fetcher:fetcher(p)}))}
const county=(x,name)=>x.counties.find(c=>c.county===name);
test('20 unaffected county and metro mayor results are verified against independent official export, initial TC/SC, and final notices; recount is untouched',async()=>{
 for(const obj of [proof.candidateExport,proof.profileExport,proof.originalArchive,proof.metroCandidateExport,proof.metroProfileExport])assert.equal(crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../'+dir+obj.filename))).digest('hex'),obj.sha256);
 const a=await run(null),b=await run(proof),verified=[];
 for(const c of b.counties){const old=county(a,c.county);if(!counties.has(c.county)){assert.deepEqual(old,c);continue}
  assert.equal(old.evidenceDimensions.source,false,c.county);assert.equal(c.evidenceDimensions.source,true,c.county);assert.equal(c.evidenceDimensions.geography,old.evidenceDimensions.geography,c.county);assert.equal(c.evidenceDimensions.boundary,old.evidenceDimensions.boundary);assert.equal(c.verificationStatus,'provisional');assert.equal(c.status,old.status);const checks=c.verificationChecks.filter(x=>x.report===path);assert.equal(checks.length,2);assert.ok(checks.every(q=>q.passed),JSON.stringify(checks.filter(q=>!q.passed)));verified.push(...checks.find(c=>c.kind==='candidate_records').expected);
 }
 assert.equal(counties.size,20);assert.equal(verified.length,73);
 assert.deepEqual(snapshot.contests.filter(x=>['mayor:10009','mayor:10015'].includes(x.contest_id)).map(x=>[x.contest_id,x.valid_votes,x.ballots_cast,x.invalid_votes]),[['mayor:10009',362450,null,null],['mayor:10015',166961,null,2993]]);
 assert.equal(b.counties.filter(c=>c.evidenceDimensions.source&&!county(a,c.county).evidenceDimensions.source).length,20);
});
test('wrong per-county identity, party, vote, incumbent, statistics, hash or row never clears that scope; other counties remain independently verified',async()=>{
 for(const alter of [q=>q.candidates[0].votes++,q=>q.candidates[0].name+='异',q=>q.candidates[0].incumbent=!q.candidates[0].incumbent,q=>q.candidates[0].elected=!q.candidates[0].elected,q=>q.candidates[0].party='新党',q=>q.candidates[0].ballot++,q=>q.candidates[0].workbookRow=200,q=>q.stats.valid_votes++,q=>q.sc.sha256='0'.repeat(64)]){
  const p=structuredClone(proof),q=p.scopes.find(x=>x.county==='连江县');alter(q);const b=await run(p);assert.equal(county(b,'连江县').evidenceDimensions.source,false);assert.equal(b.counties.filter(x=>counties.has(x.county)&&x.evidenceDimensions.source).length,19);
 }
 const p=structuredClone(proof);p.scopes.find(x=>x.county==='云林县').sourceVerificationEligible=true;const b=await run(p);assert.equal(county(b,'云林县').evidenceDimensions.source,false);assert.equal(b.counties.filter(x=>counties.has(x.county)&&x.evidenceDimensions.source).length,0);
});

test('published browser normalizer and raw OpenCC agree on the exact protected Taipei mayor name without changing any snapshot records',async()=>{
 const N=require('../candidate-name-normalization.js'),ui=x=>N.convert(x,norm),before=structuredClone(snapshot),a=await run(null,ui),b=await run(proof,ui),r=await run(proof),rows=proof.scopes.flatMap(q=>q.candidates);
 assert.equal(rows.length,81);assert.equal(rows.filter(x=>x.displayName!=null).length,1);const x=rows.find(x=>x.candidacyId==='mayor:63000:004');assert.deepEqual([x.name,x.displayName,x.ballot,x.votes],['蕭文乾','萧文乾',4,1664]);assert.equal(norm(x.name),'萧文干');assert.equal(ui(x.name),'萧文乾');
 for(const c of b.counties){const old=county(a,c.county),raw=county(r,c.county);if(!counties.has(c.county)){assert.deepEqual(c,old);continue}const bc=c.verificationChecks.filter(z=>z.report===path),rc=raw.verificationChecks.filter(z=>z.report===path);assert.equal(bc.length,2,c.county);assert.ok(bc.every(z=>z.passed),c.county);assert.deepEqual(bc.map(z=>[z.kind,z.expected,z.actual,z.passed]),rc.map(z=>[z.kind,z.expected,z.actual,z.passed]),c.county);assert.equal(c.status,old.status);assert.equal(c.verificationStatus,'provisional');}
 const q=county(b,'台北市').verificationChecks.find(z=>z.report===path&&z.kind==='candidate_records');assert.deepEqual(q.expected.find(y=>y[0]===x.candidacyId),[x.candidacyId,'萧文乾','4','台湾SoR无法党','男',false,false,1664]);assert.deepEqual(q.actual,q.expected);assert.deepEqual(snapshot,before);
 for(const mutate of [p=>p.scopes.find(q=>q.county==='台北市').candidates.find(c=>c.candidacyId===x.candidacyId).displayName='萧文干',p=>p.scopes.find(q=>q.county==='台北市').candidates.find(c=>c.candidacyId===x.candidacyId).name='蕭文干']){const p=structuredClone(proof);mutate(p);const z=await run(p,ui);assert.equal(county(z,'台北市').evidenceDimensions.source,false);assert.equal(z.counties.filter(c=>counties.has(c.county)&&c.evidenceDimensions.source).length,19);}
 for(const mutate of [c=>c.candidate_name='萧文干',c=>c.candidate_name_official='蕭文干']){const s=structuredClone(snapshot);mutate(s.candidacies.find(c=>c.candidacy_id===x.candidacyId));const z=await run(proof,ui,s);assert.equal(county(z,'台北市').evidenceDimensions.source,false);assert.equal(z.counties.filter(c=>counties.has(c.county)&&c.evidenceDimensions.source).length,19);}
});
