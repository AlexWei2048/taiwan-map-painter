'use strict';
// node verify-hsinchu-primary.cjs BASELINE_ROOT CEC_242.pdf (read-only)
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const d=path.resolve(process.argv[2]), pdf=path.resolve(process.argv[3]);
const rel='sources/history-expansion/national-assembly-by-elections-staging.json';
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const source='https://web.cec.gov.tw/api/file/e55806e9-56a4-4447-acf3-f98db9beeb00.pdf';
const expected='00ff92dab2811c3cf556e8995a1ffaa18dce053e7e794c31a7381b7db51a9109';
assert.equal(sha(pdf),expected);
const text=(p)=>execFileSync('pdftotext',['-layout','-f',String(p),'-l',String(p),pdf,'-'],{encoding:'utf8'}).replace(/\s/g,'');
for(const k of ['選舉人數：二三四、五八九','投票人數：三五、二四Ｏ','一五‧Ｏ二','李榮勝：二二、三六三','魏秀珍：一二、一六二']) assert.ok(text(1).includes(k),k);
assert.ok([3,4,5].some(p=>text(p).includes('應由李榮勝、魏秀珍二人當選')));
const b=JSON.parse(fs.readFileSync(path.join(d,rel),'utf8')), [i]=b.records.map((r,i)=>[r,i]).filter(([r])=>r.date==='1998-04-25'&&r.county==='新竹市').map(x=>x[1]);assert.ok(Number.isInteger(i));
const r=b.records[i]; assert.equal(r.district,'新竹市選舉區');
assert.deepEqual(r.candidates.map(c=>[c.name,c.votes,c.elected]),[['李榮勝',22363,true],['魏秀珍',12162,true]]);
assert.equal(r.seats,2);
assert.deepEqual(r.statistics,{registered_voters:234589,ballots_cast:35240,valid_votes:34525,invalid_votes:715});
assert.equal(r.townVotes,null);
const old='candidate-registration-primary; returns-secondary';
const oldEvidence='research-primary-transcription-crosschecked; independent-original-review-pending';
assert.equal(r.verification,old);assert.equal(r.officialReturnEvidence.status,oldEvidence);
assert.equal(r.officialReturnEvidence.source.sha256,expected);
const Coverage=require(path.join(d,'history-coverage.js'));
const before=Coverage.assemblyByElectionCoverage(b).records.find(t=>t.date===r.date&&t.county===r.county);
const clone=structuredClone(b); const n=clone.records[i];n.verification='official-votes-and-winners; other-fields-secondary';
n.officialReturnEvidence.status='primary-original-independent-replay-verified';
const after=Coverage.assemblyByElectionCoverage(clone).records.find(t=>t.date===r.date&&t.county===r.county);
assert.equal(before.tickets,'verified');assert.equal(after.tickets,before.tickets);
assert.equal(after.sourceReview,'pending'); assert.equal(after.town,'pending');
const strip=x=>{const z=structuredClone(x);delete z.verification;delete z.officialReturnEvidence.status;return z;};
assert.deepEqual(strip(n),strip(r));
const result={state:'verified_metadata_candidate_not_published',scopeKey:'1998-04-25|新竹市|新竹市選舉區',
 associatedResearchTaskId:'national-assembly-by-election:1998-04-25:新竹市:official-return-verification',
 file:rel,baselineSha256:sha(path.join(d,rel)),evidence:{source,sha256:expected,statisticsAndCandidatePage:1,certificationPages:[3,4,5]},
 fields:[{pointer:'/records/'+i+'/verification',expected:old,value:n.verification},{pointer:'/records/'+i+'/officialReturnEvidence/status',expected:oldEvidence,value:n.officialReturnEvidence.status}],
 direct:{candidateVotes:[22363,12162],registeredVoters:234589,ballotsCast:35240,turnoutPublishedPercent:15.02},
 derived:{validVotes:34525,invalidVotes:715},unchanged:['votes','elected','ballot_number','party','gender','incumbent','all other records'],open:['signed winner notice','full town returns','separate official valid/invalid values','independent three-source confirmation']};
console.log(JSON.stringify(result,null,2));
