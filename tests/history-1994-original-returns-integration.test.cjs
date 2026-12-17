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
 // Original returns do not establish incumbency. Each new value must come from
 // the independently reviewed council rolls, not from the vote or party fields.
 const intake=require('../reports/research-handoffs/20261217-taipei-council-incumbency-acceptance.json');
 assert.equal(intake.rows.length,83);
 const accepted=new Set();
 for(const row of intake.rows){
  const [district,ballot,name,votes]=row.needle;
  const contests=snapshot.contests.filter(c=>c.county_name_official==='臺北縣'&&c.district_number===district&&c.electorate===row.recordId.split(':')[2]);
  assert.equal(contests.length,1,row.recordId);
  const item=snapshot.candidacies.find(c=>c.contest_id===contests[0].contest_id&&Number(c.ballot_number)===ballot);
  assert.ok(item,row.recordId);assert.ok(!accepted.has(item.candidacy_id),row.recordId);accepted.add(item.candidacy_id);
  assert.deepEqual([item.candidate_name_official,item.votes,item.incumbent_at_election],[name,votes,false],row.recordId);
  assert.equal(item.incumbent_source?.evidence_path,intake.evidence,row.recordId);
  assert.equal(item.incumbent_source?.method,'nonmatch_in_two_complete_bracketing_term_rosters_and_initial_returns',row.recordId);
 }
 assert.equal(snapshot.candidacies.filter(c=>c.incumbent_source?.evidence_path===intake.evidence).length,83);
 const example=snapshot.candidacies.find(c=>c.candidate_name==='杨灿煌'&&accepted.has(c.candidacy_id));
 assert.ok(example);
 assert.equal(example.incumbent_source.election_date,'1994-01-29');
 const damaged=structuredClone(snapshot);damaged.candidacies.find(c=>c.candidacy_id===a.candidacy_id).votes++;
 const rerun=C.analyze(damaged,'council',norm,{evidence});
 assert.equal(rerun.counties.find(c=>c.county==='原高雄县').status,'conflict');
 assert.equal(rerun.all.verificationChecks.find(c=>c.kind==='candidate_record:戴添贵').passed,false);
});
