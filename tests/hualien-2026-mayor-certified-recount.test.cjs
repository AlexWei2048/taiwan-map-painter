const {test}=require('node:test'),A=require('node:assert/strict');
const raw=require('../assets/history-2026.json'),proof=require('../sources/history-expansion/research/2026-hualien-mayor-certified-recount/evidence.json'),ev=require('../reports/coverage-evidence-v2.json');
const R=require('../history-cec-2026-recount.js'),C=require('../history-coverage.js');
const target=e=>e.year===2026&&e.office==='mayor'&&e.county==='花莲县',id='mayor:10015',clone=structuredClone,func=C.appendHualien2026MayorRecountSource;
test('actual Hualien original and certified recount source independently verified; no fabricated final turnout or subcounty returns',()=>{
 const original=ev.entries.find(target);A.equal(original.expectedCandidates,4);A.notEqual(original.sourceVerified,true);
 const old=clone(raw),snap={...raw,publicationStatus:'official'};
 const out=func(snap,'mayor',ev,proof);A.equal(out.entries.find(target).sourceVerified,true);A.deepEqual(out.entries.filter(e=>!target(e)),ev.entries.filter(e=>!target(e)));
 A.deepEqual(raw,old);
 const checks=out.verifiedChecks.filter(c=>c.report?.endsWith('2026-hualien-mayor-certified-recount/evidence.json'));
 A.deepEqual(checks.map(c=>c.kind),['candidate_records','regional_votes','regional_profile']);A.equal(checks[0].expected.length,4);A.deepEqual(checks[2].expected,[264472,169944,167302,2642]);
 const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),matrix=C.analyze(snap,'mayor',norm,{evidence:out}).counties.find(c=>c.county==='花莲县');A.equal(matrix.status,'core');A.equal(matrix.sourceState,'verified');A.deepEqual(matrix.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});A.ok(matrix.verificationChecks.filter(c=>c.report?.endsWith('2026-hualien-mayor-certified-recount/evidence.json')).every(c=>c.passed));
 const published=R.applyPublished(snap),d=published.contests.find(c=>c.contest_id===id),cs=published.candidacies.filter(c=>c.contest_id===id).sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number));
 A.deepEqual(cs.map(c=>c.votes),[41006,62548,62786,621]);A.equal(d.valid_votes,166961);A.equal(d.invalid_votes,2993);A.equal(d.ballots_cast,null);
 const final=func(published,'mayor',ev,proof);A.equal(final.entries.find(target).sourceVerified,true);A.deepEqual(final.verifiedChecks.filter(c=>c.report?.endsWith('2026-hualien-mayor-certified-recount/evidence.json')).map(c=>c.kind),['candidate_records','regional_votes']);
 for(const mutate of [p=>p.court.votes[0]++,p=>p.readjudication.votes[2]++,p=>p.finalStats.ballots_cast=169954,p=>p.court.lowerLevelReturns=[],p=>p.candidateExportRows[0][7]='N',p=>p.incumbency.termEnd='2026-11-01',p=>p.workbook.trueZeroCells++,p=>p.workbook.districtSubtotals[0][1][0]++,p=>p.geographyVerified=true,p=>p.boundaryVerified=true]){const x=clone(proof);mutate(x);A.equal(func(snap,'mayor',ev,x),ev)}
 for(const mutate of [s=>s.candidacies.find(c=>c.contest_id===id).votes++,s=>s.candidacies.find(c=>c.contest_id===id).incumbent_at_election=null,s=>s.rows.find(r=>r.type==='mayor'&&r.county==='花莲县'&&r.level==='town').votes++,s=>s.townProfiles.find(r=>r.office==='mayor'&&r.county==='花莲县').valid_votes++,s=>s.rows.find(r=>r.type==='mayor'&&r.county==='花莲县'&&r.level==='county').votes++]){const x=clone(snap);mutate(x);A.equal(func(x,'mayor',ev,proof),ev)}
 A.equal(func(snap,'council',ev,proof),ev);
});

