'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),L=require('../history-local.js'),A=require('../scripts/adjudicate_penghu_aggregation.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),report=read('reports/penghu-aggregation-diagnosis-20261202.json');
const fetcher=async p=>({ok:true,json:async()=>read(p.split('?')[0])});
async function snapshots(){return Promise.all([1994,1998,2002].map(y=>L.loadCycle(y,'council',fetcher)))}
test('Penghu contrasting three elections identifies weighting while preserving the 1994 precision residual',async()=>{
 const s=await snapshots(),computed=s.map(A.calculate);A.validate(report,computed);
 const round=v=>Number(v.toFixed(2));
 assert.deepEqual(computed[0].partyVotes,[21784,2832,1232,19881]);assert.equal(computed[0].validVotes,45729);
 assert.deepEqual(computed[0].weightedPercent.map(round),[47.64,6.19,2.69,43.48]);
 assert.deepEqual(computed[0].unweightedPercent.map(round),[65.44,6.64,0.81,27.12]);
 assert.equal(report.years[0].paperPercent[1],6.63,'do not silently claim an exact reproduction');
 assert.deepEqual(computed[1].unweightedPercent.map(round),report.years[1].paperPercent);
 assert.deepEqual(computed[2].weightedPercent.map(round),report.years[2].paperPercent);
 assert.equal(report.reusedVerification.newCandidateVerificationCount,0,'reuse prior 41-person verification rather than count it again');
 const injected=structuredClone(s[0]);injected.contests.push({county_name:'澎湖县',contest_id:'mayor-sentinel',election_id:'1993-mayor'});injected.candidacies.push({contest_id:'mayor-sentinel',party_name:'中国国民党',votes:1e9});
 assert.deepEqual(A.calculate(injected),computed[0],'county aggregation must not mix offices');
 const damaged=structuredClone(s);damaged[0].candidacies.find(c=>c.contest_id.includes('council')&&c.contest_id.includes('澎湖县')).votes++;
 assert.throws(()=>A.validate(report,damaged.map(A.calculate)),/changed underlying data/);
});
test('aggregation-only adjudication is idempotent and never upgrades original-return verification',async()=>{
 const computed=(await snapshots()).map(A.calculate),e={entries:[{year:1994,office:'council',county:'澎湖縣',sourceConflict:true,conflictNote:'原始逐人转录与学术论文政党比例存在差异。',note:'保留既有研究',sourceVerified:false,rosterVerified:false}],verifiedChecks:[{keep:'all prior source checks'}]};
 const before=structuredClone(e),out=A.adjudicate(e,report,computed),x=out.entries[0];assert.deepEqual(e,before);
 assert.equal(x.sourceConflict,false);assert.equal(x.sourceVerified,false);assert.equal(x.rosterVerified,false);
 assert.equal(x.resolvedSourceConflict.scope,'aggregation-comparability-only');assert.equal(x.resolvedSourceConflict.precisionResidualRetained.roundedUnweightedPercent,6.64);
 assert.ok(x.note.startsWith('保留既有研究'));assert.deepEqual(out.verifiedChecks,e.verifiedChecks);
 assert.deepEqual(A.adjudicate(out,report,computed),out);
 const changed=structuredClone(out);changed.entries[0].sourceConflict=true;assert.throws(()=>A.adjudicate(changed,report,computed),/reopened conflict/);
 const newer=structuredClone(out);newer.entries[0].resolvedSourceConflict.report='later-primary-review.json';assert.throws(()=>A.adjudicate(newer,report,computed),/later adjudication/);
});
test('published source diagnosis keeps original paper values and current county totals accessible',()=>{
 const e=read('reports/coverage-evidence-v2.json').entries.find(e=>e.year===1994&&e.office==='council'&&['澎湖縣','澎湖县'].includes(e.county));
 assert.equal(e.sourceConflict,false);assert.equal(e.aggregationResolutionReport,'reports/penghu-aggregation-diagnosis-20261202.json');
 assert.equal(e.resolvedSourceConflict.previousNote,'原始逐人转录与学术论文政党比例存在差异。');
 assert.equal(e.resolvedSourceConflict.precisionResidualRetained.paperPercent,6.63);
 assert.match(report.limitations,/不是作者明示公式/);
});
