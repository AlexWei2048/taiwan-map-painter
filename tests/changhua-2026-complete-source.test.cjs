const {test}=require('node:test');
const assert=require('node:assert/strict');
const raw=require('../assets/history-2026.json');
const proof=require('../sources/history-expansion/research/2026-changhua-council-original/complete-original-source-replay-20261229.json');
const {appendChanghua2026Complete}=require('../history-coverage.js');
const clone=x=>JSON.parse(JSON.stringify(x));
test('2026 Changhua council independently replayed official source: exact 86 candidates, 10 constituencies, not geography',()=>{
 const snapshot={...raw,year:2026},cs=raw.candidacies.filter(c=>c.contest_id.startsWith('council:10007:')),ds=raw.contests.filter(c=>c.contest_id.startsWith('council:10007:'));
 const entry={year:2026,office:'council',county:'彰化县',expectedContests:10,expectedCandidates:86,contestIds:ds.map(d=>d.contest_id),candidateIds:cs.map(c=>c.candidacy_id),sourceVerified:false,geographyVerified:false,boundaryVerified:false};
 const other={year:2026,office:'council',county:'屏东县',sourceVerified:false};
 const ev={entries:[entry,other],verifiedChecks:[]};
 const out=appendChanghua2026Complete(snapshot,ev,proof);assert.equal(out.entries[0].sourceVerified,true);
 assert.equal(out.entries[0].geographyVerified,false);assert.equal(out.entries[0].boundaryVerified,false);
 assert.deepEqual(out.entries[1],other);assert.equal(out.verifiedChecks.length,2);
 assert.deepEqual(out.verifiedChecks.map(x=>x.expected.length),[86,10]);
 for(const mut of [x=>x.candidateSources[0].rows[0][6]++,x=>x.precinctWorkbook.replay.districts[0].stats[0]++,x=>x.precinctWorkbook.replay.trueZeroCells++,x=>x.registration.districtNames[0][0]='wrong',x=>x.winningNotice.rows[0][4]++,x=>x.geographyVerified=true,x=>x.boundaryVerified=true,x=>x.recountReview.date='2026-12-16']){
  const p=clone(proof);mut(p);assert.strictEqual(appendChanghua2026Complete(snapshot,ev,p),ev);
 }
 for(const mut of [x=>x.candidacies.find(c=>c.candidacy_id===cs[0].candidacy_id).votes++,x=>x.candidacies.find(c=>c.candidacy_id===cs[0].candidacy_id).incumbent_at_election=null,x=>x.contests.find(c=>c.contest_id===ds[0].contest_id).registered_voters++,x=>x.contests.find(c=>c.contest_id===ds[0].contest_id).reserved_seats++]){
  const t=clone(snapshot);mut(t);assert.strictEqual(appendChanghua2026Complete(t,ev,proof),ev);
 }
 assert.strictEqual(appendChanghua2026Complete(snapshot,{...ev,entries:[{...entry,candidateIds:entry.candidateIds.slice(1)}]},proof).entries[0].sourceVerified,false);
});
