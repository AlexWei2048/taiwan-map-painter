'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const path=require('node:path'),ROOT=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(ROOT,f))),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const legislative='assets/village-elections/2004-legislative-regional/10012.json',assembly='assets/village-elections/2005-national-assembly-party/10012.json',township='assets/village-elections/2005-township-regional/10012.json',proof=read('reports/research-handoffs/20261224-2005-indigenous-same-day-map/proof.json'),paths=['plains','mountain'].map(b=>'assets/village-elections/2005-council-'+b+'/10012.json');
const raw=f=>({...read(f),file:f}),rel='../scripts/village-reconciliation.cjs',fresh=()=>{delete require.cache[require.resolve(rel)];return require(rel);},valid=r=>{A.ok(r.checks>0);A.ok(r.issues.every(x=>x.state==='unknown'));return r;};
test('Kaohsiung historical 145 reference and original December indigenous audits are invariant in both read orders',()=>{
 const p=read('reports/research-handoffs/20270101-2004-2005-kaohsiung-county-four-towns290/proof.json');
 A.equal(hash(fs.readFileSync(path.join(ROOT,township))),p.township.sha256);
 const t=raw(township),pin=proof.files['plains|10012'].towns['10012120'].matchedSourceFiles.find(x=>x.path===township);A.ok(pin);
 const first=fresh(),old=paths.map(f=>valid(first.reconcile(raw(f)))),current=[legislative,assembly].map(f=>valid(first.reconcile(raw(f))));A.equal(old[0].checks,143);A.equal(current[0].checks,564);A.deepEqual(current[0].issues,[]);A.deepEqual(paths.map(f=>valid(first.reconcile(raw(f)))),old);
 const second=fresh();A.deepEqual([legislative,assembly].map(f=>valid(second.reconcile(raw(f)))),current);A.deepEqual(paths.map(f=>valid(second.reconcile(raw(f)))),old);A.deepEqual([legislative,assembly].map(f=>valid(second.reconcile(raw(f)))),current);
 const prior=second.restoreKaohsiung2005IndigenousSource(t,pin);A.ok(prior);const oldBytes={...prior};delete oldBytes.file;A.equal(hash(Buffer.from(JSON.stringify(oldBytes)+'\n')),pin.sha256);
 for(const mutate of [x=>x.units[0].votes[0][1]++,x=>x.units[0].statistics.valid_votes++,x=>x.kaohsiung2005Township71Reference.oldMatched++]){const z=structuredClone(t);mutate(z);A.equal(second.restoreKaohsiung2005IndigenousSource(z,pin),null);}
 const changed=raw(legislative);changed.kaohsiungCounty2004to2005Stable145Reference.exactElectionDayBoundary=true;A.equal(second.reconcile(changed).issues[0].field,'kaohsiungCounty2004to2005Stable_display_reference');
});
