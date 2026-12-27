'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),P=require('../history-provincial-council.js'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),raw=require('../assets/history-provincial-council-1994.json'),proof=require('../assets/history-provincial-council-1994-adjudications.json'),term=require('../sources/history-expansion/provincial-council-1989-1994-incumbency-review.json');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
test('1994 original-bulletin adjudications retain the exact seven identity corrections; independently proven continuity resolves only two old incumbent conflicts',()=>{
 const priorProof=structuredClone(proof);delete priorProof.continuityDecisions;
 const before=JSON.stringify(raw),legacy=P.adjudicate(raw,priorProof),d=P.adjudicate(raw,proof);
 a.deepEqual(P.validate(legacy),[]);a.deepEqual(P.validate(d),[]);a.equal(JSON.stringify(raw),before);
 a.equal(legacy.identityAdjudications.length,7);a.deepEqual(d.identityAdjudications,legacy.identityAdjudications);a.equal(d.localMinorityReporting.cells.length,21);a.deepEqual(d.localMinorityReporting,legacy.localMinorityReporting);
 a.equal(raw.candidacies.filter(c=>c.gender==='女'&&c.contest_id.includes(':regional:')).length,29);
 a.equal(d.candidacies.filter(c=>c.gender==='女'&&c.contest_id.includes(':regional:')).length,31);
 a.equal(d.candidacies.filter(c=>c.gender==='女'&&c.elected_official&&c.contest_id.includes(':regional:')).length,16);
 a.deepEqual(d.rows.map(r=>r.votes),raw.rows.map(r=>r.votes));a.deepEqual(d.candidacies.map(c=>c.elected_official),raw.candidacies.map(c=>c.elected_official));a.deepEqual(d.townProfiles,raw.townProfiles);a.deepEqual(d.contests,raw.contests);
 const prior=P.workspaceSnapshot(legacy,norm),s=P.workspaceSnapshot(d,norm),conflicts=v=>v.candidacies.filter(c=>c.incumbent_verification==='source-conflict').map(c=>c.candidacy_id);
 const five=['provincial-council:1994:regional:01|001:5','provincial-council:1994:regional:01|011:2','provincial-council:1994:regional:01|011:9','provincial-council:1994:regional:01|013:6','provincial-council:1994:regional:01|019:4'];
 const ids=['provincial-council:1994:regional:01|020:1','provincial-council:1994:regional:01|021:1'];
 a.deepEqual(conflicts(prior),[...five,...ids]);a.deepEqual(conflicts(s),five);
 const bulletins=v=>v.candidacies.filter(c=>c.incumbent_verification==='original-bulletin-adjudicated'&&c.incumbent_at_election);
 a.equal(bulletins(prior).length,5);a.deepEqual(bulletins(s),bulletins(prior));
 a.deepEqual(proof.continuityDecisions.map(x=>[x.id,x.name,x.votes,x.rows,x.oldValue,x.newValue,x.pollingDate]),[[ids[0],'黃永欽',49361,3,false,true,'1994-12-03'],[ids[1],'蔡介雄',68812,8,false,true,'1994-12-03']]);
 a.deepEqual(d.continuityAdjudications,proof.continuityDecisions);
 const reverted=structuredClone(d);delete reverted.continuityAdjudications;
 for(const x of proof.continuityDecisions){
  const c=reverted.candidacies.find(r=>r.candidacy_id===x.id),original=legacy.candidacies.find(r=>r.candidacy_id===x.id);
  a.equal(original.incumbent_at_election,false);a.equal(c.incumbent_at_election,true);a.equal(c.incumbent_source_variant,false);a.equal(c.incumbent_verification,'continuous-service-adjudicated');a.equal(c.identity_adjudication_source,x.source);a.equal(c.votes,x.votes);a.equal(c.elected_official,true);
  c.incumbent_at_election=false;delete c.incumbent_source_variant;delete c.incumbent_verification;delete c.identity_adjudication_source;
  const rr=reverted.rows.filter(r=>r.candidacy_id===x.id);a.equal(rr.length,x.rows);
  for(const r of rr){a.equal(r.incumbent,true);a.equal(r.incumbent_source_variant,false);a.equal(r.incumbent_verification,'continuous-service-adjudicated');r.incumbent=false;delete r.incumbent_source_variant;delete r.incumbent_verification;}
 }
 a.deepEqual(reverted,legacy);
 const oldCoverage=C.provincialTermReview(C.provincialCouncilCoverage(legacy,norm),term,legacy,norm),coverage=C.provincialTermReview(C.provincialCouncilCoverage(d,norm),term,d,norm);
 a.equal(oldCoverage.all.metrics.find(m=>m.label==='候选人现任').complete,169);a.equal(coverage.all.metrics.find(m=>m.label==='候选人现任').complete,171);a.equal(coverage.all.metrics.find(m=>m.label==='候选人现任').total,176);
});
test('1994 formal correction asset rejects changed source value or town tally',()=>{for(const mutate of [p=>p.decisions[0].oldValue='女',p=>p.localReporting.cells[0].votes++]){const p=structuredClone(proof);mutate(p);a.throws(()=>P.adjudicate(raw,p),/原件纠错档案不符/);}});
test('1994 independent continuity proof rejects expanded scope, altered term or source',()=>{for(const mutate of [p=>p.continuityDecisions[0].rows++,p=>p.continuityDecisions[1].id='provincial-council:1994:regional:01|019:4',p=>p.continuityDecisions[0].pollingDate='1994-12-02',p=>p.continuityDecisions[1].source='https://example.invalid']){const p=structuredClone(proof);mutate(p);a.throws(()=>P.adjudicate(raw,p),/连续任职裁定档案不符/);}});
test('1994 Hsinchu minority archive is exposed through shared audit without fictional local seats or turnout',async()=>{P.clearPending();try{const d=await C.loadExpansionCoverage('provincial-council',1994,norm,fetcher),e=d.counties.find(x=>x.county==='新竹市');a.equal(e.centralEarlySections.find(x=>x.title.includes('地方报告')).rows.length,21);a.equal(e.metrics.find(x=>x.label==='新竹市少数民族原表分区候选票').complete,21);a.equal(d.all.candidates,176);}finally{P.clearPending();}});
