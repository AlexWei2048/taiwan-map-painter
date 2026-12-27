'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../history-provincial-council.js'),raw=require('../assets/history-provincial-council-1994.json'),proof=require('../assets/history-provincial-council-1994-adjudications.json');
const clone=x=>JSON.parse(JSON.stringify(x));
const ids=['provincial-council:1994:regional:01|020:1','provincial-council:1994:regional:01|021:1'];
test('continuous service resolves only two named incumbent rows, preserving other source and result cells',()=>{
 const legacy=clone(proof);delete legacy.continuityDecisions;
 const before=api.workspaceSnapshot(api.adjudicate(raw,legacy)),after=api.workspaceSnapshot(api.adjudicate(raw,proof));
 assert.equal(before.candidacies.filter(c=>c.incumbent_at_election===null).length,7);
 assert.equal(after.candidacies.filter(c=>c.incumbent_at_election===null).length,5);
 assert.equal(after.candidacies.filter(c=>c.incumbent_at_election===true).length,41);
 const out=new Map(after.candidacies.map(c=>[c.candidacy_id,c]));
 for(const c of before.candidacies){const x=out.get(c.candidacy_id);if(!ids.includes(c.candidacy_id))assert.deepEqual(x,c);else {assert.equal(c.incumbent_at_election,null);assert.equal(x.incumbent_at_election,true);assert.equal(x.incumbent_source_variant,false);assert.equal(x.incumbent_verification,'continuous-service-adjudicated');const copy={...x,incumbent_at_election:c.incumbent_at_election,incumbent_verification:c.incumbent_verification};delete copy.identity_adjudication_source;assert.deepEqual(copy,c)}}
 assert.equal(before.rows.length,after.rows.length);
 let changeRows=0;
 for(const [i,r] of before.rows.entries()){const x=after.rows[i];if(!ids.includes(r.candidacy_id))assert.deepEqual(x,r);else{assert.equal(r.incumbent,null);assert.equal(x.incumbent,true);assert.deepEqual({...x,incumbent:r.incumbent,incumbent_verification:r.incumbent_verification},r);changeRows++}}
 assert.equal(changeRows,10);const rawBefore=api.adjudicate(raw,legacy),rawAfter=api.adjudicate(raw,proof);assert.equal(rawBefore.rows.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(rawAfter.rows[i])).length,11);assert.deepEqual(after.contests,before.contests);assert.deepEqual(after.townProfiles,before.townProfiles);assert.deepEqual(after.localMinorityReporting,before.localMinorityReporting);assert.equal(after.identityAdjudications.length,7);
});
test('mutated continuity proof is rejected and old original-bulletin scope stays unchanged',()=>{
 for(const [k,value] of [['name','錯字'],['votes',1],['sha256','bad'],['pollingDate','1994-12-02'],['newValue',false]]){const p=clone(proof);p.continuityDecisions[0][k]=value;assert.throws(()=>api.adjudicate(raw,p))}
});
