const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');
const V=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const proof=read('reports/research-handoffs/20261225-matsu2022-council-whole-groups/proof.json');
const villagePath='assets/village-history/2022-11-18/09007.json';
const geo=read(villagePath),registry=read('assets/village-geography.json');
const load=office=>read('assets/village-elections/2022-'+office+'-regional/09007.json');
const council=load('council');
const check=(a,b)=>assert.deepEqual(a,b);
test('2022 Matsu official whole reporting rows: original votes, parent totals and same day map references',()=>{
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',villagePath))).digest('hex'),proof.geometry.sha256);
 const plan=V.shardGeometrySelection(registry,council);assert.equal(plan.version,proof.geometry.version);assert.equal(plan.exactElectionDayBoundary,false);
 const stations=proof.originalOfficialTable.stationVotesByBallotNumber;
 const original=[stations[0].map((v,i)=>v+stations[1][i]),...stations.slice(2)];
 const groups=V.shardCombinedReferences(council,geo);
 const single=V.shardReferenceMatches(council,geo);assert.equal(single.size,1);assert.equal(groups.size,8);
 const other=['mayor','township'].map(o=>V.shardCombinedReferences(load(o),geo));assert.ok(other.every(m=>m.size===8));
 const memberIds=[];let cells=0;
 for(const [i,u] of council.units.entries()){
  const votes=u.votes.map(x=>x[1]);check(votes,original[i]);cells+=votes.length;
  assert.equal(votes.reduce((a,b)=>a+b,0),u.statistics.valid_votes);
  assert.equal(u.statistics.valid_votes+u.statistics.invalid_votes,u.statistics.ballots_cast);
  const p=proof.scopeRows[u.id];assert.ok(p);check(u.nameOfficial,p.nameOfficial);
  if(u.unitType==='combined'){
   const g=groups.get(u.id);assert.ok(g);check(g.memberIds,p.members);memberIds.push(...g.memberIds);
   assert.equal(g.d,g.memberIds.map(id=>geo.find(f=>f.id===id).d).join(' '));
   for(const o of other)check(o.get(u.id.replace(/:0[1-4]:/,':00:')).memberIds,g.memberIds);
  }
 }
 assert.equal(cells,44);assert.equal(memberIds.length,21);assert.equal(new Set(memberIds).size,21);assert.ok(!memberIds.includes('09007010001'));
 const controls=read('assets/history-council-town-2022.json').contests.filter(c=>council.candidates.some(x=>x.contestId===c.contest_id));let checks=0;
 for(const c of controls)for(const r of c.rows){assert.equal(council.units.filter(u=>u.contestId===c.contest_id&&u.town===r.town).flatMap(u=>u.votes).filter(x=>x[0]===r.candidacy_id).reduce((a,x)=>a+x[1],0),r.votes);checks++;}
 assert.equal(checks,15);
});
test('2022 Matsu scope pins reject wrong date, changed totals, missing and duplicated map features',()=>{
 const clone=()=>JSON.parse(JSON.stringify(council));let a=clone();a.units[1].votes[0][1]++;assert.equal(V.shardCombinedReferences(a,geo).size,0);
 a=clone();a.electionDate='2022-11-27';assert.equal(V.shardCombinedReferences(a,geo).size,0);
 a=clone();a.units[2].nameOfficial='清水村';assert.equal(V.shardCombinedReferences(a,geo).size,0);
 assert.equal(V.shardCombinedReferences(council,geo.slice(1)).size,0);assert.equal(V.shardCombinedReferences(council,[...geo.slice(1),geo[1]]).size,0);
});
