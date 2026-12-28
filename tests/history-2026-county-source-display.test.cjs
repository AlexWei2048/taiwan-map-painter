'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js'),Core=require('../history-core.js'),Recount=require('../history-cec-2026-recount.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const root=path.join(__dirname,'..'),raw=require('../assets/history-2026.json'),notices=require('../assets/history-2026-winner-notices.json'),evidence=require('../reports/coverage-evidence-v2.json');
const note='本站仍需逐项核对正式公告及原始票表；数据收录和来源核验分别统计。';
const local='已核验（本县市；全台仍待完整核验）',pending='正式资料待完整核验',localnote='本县市来源已独立核验；全台及其他适用证据仍分别核验。';
const fetcher=async function(url){url=url.split('?')[0];if(url==="sources/history-expansion/research/2026-yilan-council-original/complete-original-source-replay-20261228.json")return {ok:false};const f=path.join(root,url);return fs.existsSync(f)?{ok:true,json:async()=>JSON.parse(fs.readFileSync(f,'utf8'))}:{ok:false};};
test('county source labels show independent verified scope without changing provisional aggregate audit',async()=>{
 const snapshot=Recount.applyPublished(Core.attach2026WinnerNotices(structuredClone(raw),structuredClone(notices)));
 assert.equal(snapshot.publicationStatus,'provisional');
 const options=await C.prepareOptions(snapshot,'council',{fetcher,local:L,evidence:structuredClone(evidence)});
 const result=C.analyze(snapshot,'council',norm,options),before=structuredClone(result);
 for(const county of ['苗栗县','花莲县']){
  const entry=result.counties.find(c=>c.county===county);
  assert.equal(entry.sourceState,'provisional');assert.equal(entry.verificationStatus,'provisional');assert.equal(entry.rosterVerified,true);assert.deepEqual(entry.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});
  assert(entry.verificationSummary.total>0);assert.equal(entry.verificationSummary.passed,entry.verificationSummary.total);assert.equal(entry.verificationSummary.conflicts,0);assert.equal(entry.verificationSummary.unread,0);
  assert.equal(C.coverageSourceDisplay(entry,county),local);assert.equal(C.coverageSourceDisplayNote(entry,county,note),localnote);
  assert.equal(C.coverageSourceDisplayNote(entry,county,'历史边界尚无完整核验凭据。'),'历史边界尚无完整核验凭据。');
  for(const alter of [e=>e.evidenceDimensions.source=false,e=>e.rosterVerified=false,e=>e.sourceConflictDeclared=true,e=>e.verificationSummary.conflicts=1,e=>e.verificationSummary.unread=1,e=>e.verificationSummary.passed--,e=>e.verificationSummary.total=0,e=>e.status='conflict',e=>e.verificationStatus='conflict',e=>e.byElection=true]){
   const bad=structuredClone(entry);alter(bad);assert.equal(C.coverageSourceDisplay(bad,county),pending);assert.equal(C.coverageSourceDisplayNote(bad,county,note),note);
  }
  assert.equal(C.coverageSourceDisplay({...entry,sourceState:'conflict'},county),'来源冲突');
  assert.equal(C.coverageSourceDisplay(entry,'全部地区'),pending);
 }
 const unverified=result.counties.find(c=>c.county==='宜兰县');assert.equal(unverified.evidenceDimensions.source,false);assert.equal(C.coverageSourceDisplay(unverified,'宜兰县'),pending);
 assert.notEqual(C.coverageSourceDisplay(result.all,'全部地区'),local);assert.equal(C.coverageSourceDisplayNote(result.all,'全部地区',note),note);assert.deepEqual(result,before);
 const src=fs.readFileSync(path.join(root,'history-coverage.js'),'utf8');assert(src.includes("来源核验：'+coverageSourceDisplay(entry,county)"));assert(src.includes('publicCoverageNote(coverageSourceDisplayNote(entry,county,note))'));
});
