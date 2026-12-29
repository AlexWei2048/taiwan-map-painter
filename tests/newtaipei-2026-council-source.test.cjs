const {test}=require('node:test');
const assert=require('node:assert/strict');
const raw=require('../assets/history-2026.json');
const proof=require('../sources/history-expansion/research/2026-newtaipei-council-original/complete-original-source-replay-20261229.json');
const {appendNewTaipei2026Complete}=require('../history-coverage.js');
const actual=require('../reports/coverage-evidence-v2.json');
const clone=x=>JSON.parse(JSON.stringify(x));
test('2026 NewTaipei council independently replayed official source: exact 111 candidates, 13 constituencies, not geography',()=>{
 const snapshot={...raw,year:2026},cs=raw.candidacies.filter(c=>c.contest_id.startsWith('council:65000:')),ds=raw.contests.filter(c=>c.contest_id.startsWith('council:65000:'));
 const entries=actual.entries.filter(e=>e.year===2026&&e.office==='council'&&e.county==='新北市');
 assert.equal(entries.length,1);const entry=entries[0];
 assert.equal(entry.expectedContests,13);assert.equal(entry.expectedCandidates,111);
 assert.deepEqual([...entry.contestIds].sort(),ds.map(d=>d.contest_id).sort());assert.deepEqual([...entry.candidateIds].sort(),cs.map(c=>c.candidacy_id).sort());
 assert.notEqual(entry.sourceVerified,true);
 const other={year:2026,office:'council',county:'屏东县',sourceVerified:false};
 const ev={entries:[entry,other],verifiedChecks:[]};
 const full=appendNewTaipei2026Complete(snapshot,actual,proof);
 const only=full.entries.filter(e=>e.year===2026&&e.office==='council'&&e.county==='新北市');assert.equal(only.length,1);assert.equal(only[0].sourceVerified,true);
 assert.deepEqual(full.entries.filter(e=>e!==only[0]),actual.entries.filter(e=>e!==entry));
 const checks=full.verifiedChecks.filter(c=>c.report===proof.precinctWorkbook.gzipPath.replace(/official-precinct-workbook-65000.xls.gz$/,'complete-original-source-replay-20261229.json'));
 assert.deepEqual(checks.map(c=>[c.county,c.expected.length]),[['新北市',111],['新北市',13]]);
 const out=appendNewTaipei2026Complete(snapshot,ev,proof);assert.equal(out.entries[0].sourceVerified,true);
 assert.equal(out.entries[0].geographyVerified,entry.geographyVerified);assert.equal(out.entries[0].boundaryVerified,entry.boundaryVerified);
 assert.deepEqual(out.entries[1],other);assert.equal(out.verifiedChecks.length,2);
 assert.deepEqual(out.verifiedChecks.map(x=>x.expected.length),[111,13]);
 for(const mut of [x=>x.candidateSources[0].rows[0][6]++,x=>x.precinctWorkbook.replay.districts[0].stats[0]++,x=>x.precinctWorkbook.replay.trueZeroCells++,x=>x.registration.districtNames[0][0]='wrong',x=>x.winningNotice.rows[0][4]++,x=>x.geographyVerified=true,x=>x.boundaryVerified=true,x=>x.localResults.rows[0][5]++,x=>x.recountReview.officialReport.sha256='bad',x=>x.quotaNotice.seatCounts[0]++]){
  const p=clone(proof);mut(p);assert.strictEqual(appendNewTaipei2026Complete(snapshot,ev,p),ev);
 }
 for(const mut of [x=>x.candidacies.find(c=>c.candidacy_id===cs[0].candidacy_id).votes++,x=>x.candidacies.find(c=>c.candidacy_id===cs[0].candidacy_id).incumbent_at_election=null,x=>x.contests.find(c=>c.contest_id===ds[0].contest_id).registered_voters++,x=>x.contests.find(c=>c.contest_id===ds[0].contest_id).reserved_seats++]){
  const t=clone(snapshot);mut(t);assert.strictEqual(appendNewTaipei2026Complete(t,ev,proof),ev);
 }
 assert.strictEqual(appendNewTaipei2026Complete(snapshot,{...ev,entries:[{...entry,candidateIds:entry.candidateIds.slice(1)}]},proof).entries[0].sourceVerified,entry.sourceVerified);
});



