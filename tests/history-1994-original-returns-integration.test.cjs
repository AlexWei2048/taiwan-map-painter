'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'..'),L=require('../history-local.js'),C=require('../history-coverage.js');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
test('1994 original Taipei and Kaohsiung registers verify 271 candidate returns without claiming missing incumbent or boundary evidence',async()=>{
 const snapshot=await L.loadCycle(1994,'council',fetcher),evidence=require('../reports/coverage-evidence-v2.json');
 const result=C.analyze(snapshot,'council',norm,{evidence});
 const files=['1994-taipei-council-official-results-crosscheck-20261201.json','1994-kaohsiung-council-official-results-crosscheck-20261201.json'];
 const checks=result.all.verificationChecks.filter(c=>files.some(f=>c.report==='reports/'+f));
 assert.equal(checks.length,271);assert.ok(checks.every(c=>c.passed));
 for(const [county,total] of [['新北市／台北县',145],['原高雄县',126]]){
  const b=result.counties.find(c=>c.county===county);assert.ok(b.rosterVerified);
  assert.equal(b.rosterDifferences.missingCandidates.length,0);assert.equal(b.rosterDifferences.extraCandidates.length,0);
  assert.equal(b.verificationChecks.filter(c=>files.some(f=>c.report==='reports/'+f)).length,total);
  assert.notEqual(b.status,'recorded');assert.notEqual(b.evidenceDimensions.boundary,true);
 }
 const a=snapshot.candidacies.find(c=>c.candidate_name==='戴添贵'&&c.contest_id.includes('高雄县'));
 const b=snapshot.candidacies.find(c=>c.candidate_name==='张志锭'&&c.contest_id.includes('高雄县'));
 assert.deepEqual([a.party_name,a.votes,a.elected_official],['中国国民党',6463,true]);
 assert.deepEqual([b.party_name,b.votes,b.elected_official],['无党籍',2430,false]);
 assert.equal(a.party_source.previous_value,'無黨籍');assert.equal(b.party_source.original_value,'');
 // Original registers do not supply this missing identity field.
 assert.equal(snapshot.candidacies.find(c=>c.candidate_name==='杨灿煌').incumbent_at_election,null);
 const damaged=structuredClone(snapshot);damaged.candidacies.find(c=>c.candidacy_id===a.candidacy_id).votes++;
 const rerun=C.analyze(damaged,'council',norm,{evidence});
 assert.equal(rerun.counties.find(c=>c.county==='原高雄县').status,'conflict');
 assert.equal(rerun.all.verificationChecks.find(c=>c.kind==='candidate_record:戴添贵').passed,false);
});
