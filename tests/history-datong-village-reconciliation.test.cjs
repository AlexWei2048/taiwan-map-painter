const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(ROOT,p),'utf8'));
const {datongVersionParents,reconcile}=require('../scripts/village-reconciliation.cjs');
const id='township:10002:10002110';
test('Datong opening village file reconciles against opening parent and records court version',()=>{
 const s=read('assets/village-elections/2026-township-regional/10002.json');
 const out=reconcile(s), row=out.versions?.find(x=>x.scope===id);
 assert.ok(row);assert.equal(row.villageVersion,'opening_count');assert.equal(row.townshipVersion,'court_recount');
 assert.equal(row.precinctRecountAvailable,false);assert.equal(row.stationCount,10);
 assert.deepEqual(out.issues.filter(x=>x.state==='conflict'),[]);
 const units=s.units.filter(u=>u.contestId===id);
 assert.equal(units.reduce((a,u)=>a+u.statistics.valid_votes,0),3870);
 assert.equal(units.reduce((a,u)=>a+u.statistics.invalid_votes,0),66);
});
test('missing proof, changed court total, wrong precinct or one bad opening value still fail',()=>{
 const s=read('assets/village-elections/2026-township-regional/10002.json'),h=read('assets/history-2026.json');
 const u=s.units.filter(x=>x.contestId===id),p=h.contests.find(x=>x.contest_id===id),r=h.candidacies.filter(x=>x.contest_id===id);
 assert.equal(datongVersionParents(s,p,u,r,{}),null);
 assert.equal(datongVersionParents(s,{...p,valid_votes:3870},u,r,h),null);
 assert.equal(datongVersionParents(s,p,[...u.slice(1),{...u[0],stationIds:['0430']}],r,h),null);
 const changed=structuredClone(s),one=changed.units.find(x=>x.contestId===id);
 one.statistics.valid_votes++;
 assert.ok(reconcile(changed).issues.some(x=>x.scope===id&&x.field==='valid_votes'&&x.state==='conflict'));
});
