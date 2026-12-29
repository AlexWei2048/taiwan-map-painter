const A=require('node:assert/strict'),C=require('../history-coverage.js'),raw=require('../assets/history-2026.json'),ev=require('../reports/coverage-evidence-v2.json'),path='sources/history-expansion/research/2026-taichung-council-original/proof.json',p=require('../'+path),overlay='assets/history-2026-readjudicated-results.json',r=require('../'+overlay);
const clone=v=>structuredClone(v),entry=o=>o.evidence.entries.find(x=>x.year===2026&&x.office==='council'&&x.county==='台中市'),svc=(q,recount=r)=>({evidence:clone(ev),local:{loadCouncilTownArchive:async()=>({})},fetcher:async f=>({ok:(f===path&&!!q)||(f===overlay&&!!recount),json:async()=>f===path?q:recount})});
require('node:test')('Taichung original candidate source and recertified D4 scope only, fail closed',async()=>{
 const before=await C.prepareOptions(raw,'council',svc(null)),after=await C.prepareOptions(raw,'council',svc(p));A.notEqual(entry(before).sourceVerified,true);A.equal(entry(after).sourceVerified,true);
 A.deepEqual(after.evidence.entries.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(before.evidence.entries[i])).map(x=>[x.year,x.office,x.county]),[[2026,'council','台中市']]);const checks=after.evidence.verifiedChecks.filter(x=>x.report===path);A.deepEqual(checks.map(x=>[x.kind,x.expected.length]),[['candidate_records',101],['council_district_profiles',17]]);
 A.deepEqual(after.evidence.verifiedChecks.filter(x=>x.report!==path),before.evidence.verifiedChecks);
 const row=C.analyze(raw,'council',undefined,after).counties.find(x=>x.county==='台中市');A.ok(row.verificationChecks.filter(x=>x.report===path).every(x=>x.passed));A.deepEqual(row.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});
 for(const mutate of [q=>q.candidateSources[0].rows[0][6]++,q=>q.candidateSources[0].rows[0][9]='X',q=>q.precinctWorkbook.districts[0].stats[0]++,q=>q.registration.districtNames[0].pop(),q=>q.winningNotice.winners.pop(),q=>q.recountReview.district.rows[0].readjudicatedVotes++,q=>q.geographyVerified=true]){const q=clone(p);mutate(q);A.notEqual(entry(await C.prepareOptions(raw,'council',svc(q))).sourceVerified,true);}
 for(const mutate of [q=>q.contests['council:66000:04'].rows[0].readjudicatedVotes++,q=>q.contests['council:66000:04'].jurisdictionTurnout=118639,q=>q.contests['council:66000:04'].lowerLevelReturns={},q=>q.contests['council:66000:04'].courtStatistics.invalidVotes++]){const q=clone(r);mutate(q);A.notEqual(entry(await C.prepareOptions(raw,'council',svc(p,q))).sourceVerified,true);}
 A.notEqual(entry(await C.prepareOptions(raw,'council',svc(p,null))).sourceVerified,true);
 for(const mutate of [q=>q.candidacies.find(c=>c.contest_id==='council:66000:04').votes++,q=>q.candidacies.find(c=>c.contest_id==='council:66000:04').incumbent_at_election=null,q=>q.contests.find(c=>c.contest_id==='council:66000:04').invalid_votes++,q=>q.contests.find(c=>c.contest_id==='council:66000:04').seats++]){const q=clone(raw);mutate(q);A.notEqual(entry(await C.prepareOptions(q,'council',svc(p))).sourceVerified,true);}
 console.log('one source entry; exact 101 candidates+17 district profiles; 16 negative cases closed');
});
require('node:test')('Taichung three CEC original files, workbook and court/official overlay pins',()=>{
 const fs=require('node:fs'),z=require('node:zlib'),h=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
 for(const s of p.candidateSources){const b=fs.readFileSync(s.sourceFile);A.equal(h(b),s.sha256);A.equal(b.length,s.bytes);A.equal(JSON.parse(b)['66_000_00_000_0000'].length,s.rows.length)}
 const b=fs.readFileSync(p.precinctWorkbook.path);A.equal(h(b),p.precinctWorkbook.sha256);A.equal(h(z.gunzipSync(b)),p.precinctWorkbook.memberSha256);
 A.equal(h(fs.readFileSync(overlay)),p.recountReview.overlaySha256);A.equal(h(fs.readFileSync(p.recountReview.officialTranscriptPath)),p.recountReview.officialTranscriptSha256);
 A.equal(h(fs.readFileSync('sources/history-expansion/research/2026-taichung-d4-judicial-recount/court-115-61.pdf')),p.recountReview.courtSha256);
 A.equal(p.precinctWorkbook.stationRows,5940);A.equal(p.precinctWorkbook.distinctStations,1980);A.equal(p.precinctWorkbook.candidateVoteCells,25198);A.equal(p.precinctWorkbook.trueZeroCells,8372);
});

