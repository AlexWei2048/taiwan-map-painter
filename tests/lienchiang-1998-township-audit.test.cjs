'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {audit}=require('../scripts/lienchiang-1998-township-audit.cjs');
const {reconcile}=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
const s=read('assets/village-elections/1998-township-regional/09007.json'),
 e=read('reports/research-handoffs/20261225-matsu1998-township-returns.json'),
 parent=read('assets/history-local-1998.json');
test('1998 Lienchiang only four official groups with exact 7 votes/16 statistics and four parent checks',()=>{
 assert.deepEqual(audit(()=>e,s,parent),{checks:93,issues:[]});
 const r=reconcile(s);assert.ok(r.checks>=93);assert.deepEqual(r.issues,[]);
 assert.deepEqual(s.coverage.remainingTowns,['北竿乡','莒光乡']);
 assert.equal(s.units.filter(u=>['北竿乡','莒光乡'].includes(u.town)).length,0);
});
test('1998 Lienchiang source-aware audit rejects original data, scope, and map claim substitutions',()=>{
 const bad=fn=>{const a=structuredClone(s),b=structuredClone(e),c=structuredClone(parent);fn(a,b,c);assert.ok(audit(()=>b,a,c).issues.some(i=>i.state==='conflict'));};
 bad(a=>a.units[0].votes[0][1]++);
 bad(a=>a.units[1].statistics.registered_voters++);
 bad(a=>a.units[2].stationEvidence[0].printedVillageScope='wrong');
 bad(a=>a.provenance[0].sha256='bad');
 bad((a,b,c)=>c.contests.find(x=>x.contest_id==='1998-township:连江县:regional:南竿乡').registered_voters++);
 bad((a,b,c)=>c.candidacies.find(x=>x.candidacy_id==='1998-township:连江县:regional:南竿乡:1').candidate_name='wrong');
 bad(a=>a.coverage.remainingTowns.pop());
 bad((a,b)=>b.sourceReplay.excluded[0].originalRows[1].statistics[0]=0);
 bad(a=>a.units[0].boundaryStatus='original');
 bad(a=>a.units[1].referenceMemberIds.pop());
 bad(a=>a.historicalReferenceScope.combinedCodes['matsu:1998:township:0008'].pop());
});
