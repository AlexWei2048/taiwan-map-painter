const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../history-coverage.js');
const A=require('../scripts/audit_data_completeness_core.cjs');
const snapshot={year:2022,elections:[{office:'council',election_id:'e'}],contests:[{contest_id:'d',election_id:'e',county_name:'甲县',district_name:'第1选区',electorate:'regional',scope_names:['甲乡','乙乡'],seats:1,reserved_seats:0,registered_voters:20,ballots_cast:10,valid_votes:9,invalid_votes:1}],candidacies:[{candidacy_id:'x',contest_id:'d',candidate_name:'甲',ballot_number:1,party_name:'无党籍',gender:'男',incumbent_at_election:false,elected_official:true,votes:9}],rows:[]};
const profiles=[{town:'甲乡',registered_voters:15,ballots_cast:10,valid_votes:9,invalid_votes:1},{town:'乙乡',registered_voters:5,ballots_cast:0,valid_votes:0,invalid_votes:0}];
const rows=[{town:'甲乡',votes:9,candidacy_id:'x'},{town:'乙乡',votes:0,candidacy_id:'x'}];
const evidence={year:2022,office:'council',county:'甲县',expectedContests:1,expectedCandidates:1,contestIds:['d'],candidateIds:['x'],rosterVerified:true,sourceVerified:true,geographyVerified:true,boundaryVerified:true};
const analyze=(e=evidence,r=rows,p=profiles,s=snapshot,checks=[])=>C.analyze(s,'council',String,{evidence:{entries:[e],verifiedChecks:checks},councilTown:{d:{rows:r,town_profiles:p}}}).counties[0];
test('independent dual axes distinguish full, reference-only and provisional',()=>{
 let b=analyze();assert.equal(b.dataStatus,'complete');assert.equal(b.verificationStatus,'verified');
 b=analyze({...evidence,referenceOnly:true});assert.equal(b.dataStatus,'unknown');assert.notEqual(b.verificationStatus,'verified');
 b=analyze(evidence,rows,profiles,{...snapshot,publicationStatus:'provisional'});assert.equal(b.dataStatus,'complete');assert.equal(b.verificationStatus,'provisional');
 b=analyze({...evidence,sourceVerified:false});assert.equal(b.dataStatus,'complete');assert.equal(b.verificationStatus,'partial');
});
test('omitted zero-vote township is visible even if candidate totals reconcile',()=>{
 const b=analyze(evidence,[rows[0]],[profiles[0]]);
 assert.equal(b.dataStatus,'partial');assert.deepEqual(b.geographyGaps[0].towns,['乙乡']);
 assert.equal(A.scanCouncilTownCoverage(snapshot,{d:{rows:[rows[0]]}},'fixture').issues.length,1);
 assert.equal(A.scanCouncilTownCoverage(snapshot,{d:{rows}},'fixture').issues.length,0);
});
test('town profile totals must reconcile; extra profiles cannot pass',()=>{
 const bad=[{...profiles[0],registered_voters:16},profiles[1]];
 assert.equal(analyze(evidence,rows,bad).metrics.find(x=>x.key==='town_statistics').complete,0);
 assert.equal(A.scanCouncilTownProfiles(snapshot,{d:{rows,town_profiles:bad}},'fixture').issues[0].status,'conflict');
 assert.equal(A.scanCouncilTownProfiles(snapshot,{d:{rows,town_profiles:[...profiles,{...profiles[1],town:'丙乡'}]}},'fixture').issues[0].status,'conflict');
});
test('same roster size does not imply same identities; checks are exported without double-counting',()=>{
 const b=analyze({...evidence,candidateIds:['y']});assert.equal(b.rosterVerified,false);assert.equal(b.verificationStatus,'conflict');assert.deepEqual(b.rosterDifferences.missingCandidates,['y']);
 const check={year:2022,office:'council',county:'甲县',kind:'council_votes',expected:10,label:'票数',source:'fixture'};
 const result=C.analyze(snapshot,'council',String,{evidence:{entries:[evidence],verifiedChecks:[check]},councilTown:{d:{rows,town_profiles:profiles}}});
 assert.equal(result.counties[0].verificationStatus,'conflict');
 assert.equal(A.scanVerification(result,2022,'council','fixture').issues.filter(x=>x.fields==='external_evidence').length,1);
});
test('minority and village scope descriptions are not invented town rosters',()=>{
 assert.equal(C.explicitTownScope({electorate:'mountain',scope_names:['甲乡']}),null);
 assert.equal(C.explicitTownScope({scope_names:['甲乡某村']}),null);
 assert.equal(C.explicitTownScope({scope_names:['全市']}),null);
});

test('Wuqiu variants identify the same township and do not create false gaps',()=>{
 const s={...snapshot,contests:[{...snapshot.contests[0],scope_names:['甲乡','乌丘乡']}]};
 const r=[rows[0],{...rows[1],town:'乌坵乡'}],p=[profiles[0],{...profiles[1],town:'乌丘乡'}];
 assert.equal(analyze(evidence,r,p,s).dataStatus,'complete');
 assert.equal(A.scanCouncilTownCoverage(s,{d:{rows:r}},'fixture').issues.length,0);
});

test('reference counts are not proven shortages; authoritative strict subsets are missing rather than conflicts',()=>{let b=analyze({...evidence,referenceOnly:true,expectedCandidates:2});assert.equal(b.dataStatus,'unknown');assert.notEqual(b.status,'partial');b=analyze({...evidence,expectedCandidates:2,candidateIds:['x','y']});assert.equal(b.status,'partial');assert.equal(b.dataStatus,'partial');assert.equal(b.verificationStatus,'partial');assert.notEqual(b.sourceState,'conflict');b=analyze({...evidence,expectedCandidates:2,candidateIds:['y','z']});assert.equal(b.status,'conflict');assert.equal(b.verificationStatus,'conflict');});
test('unverified geographic scope and provisional results cannot be marked fully recorded',()=>{const b=analyze(evidence,[rows[0]],[profiles[0]]);assert.equal(b.dataStatus,'partial');assert.notEqual(b.status,'recorded');assert.notEqual(b.verificationStatus,'verified');assert.notEqual(analyze(evidence,rows,profiles,{...snapshot,publicationStatus:'provisional'}).status,'recorded');});
