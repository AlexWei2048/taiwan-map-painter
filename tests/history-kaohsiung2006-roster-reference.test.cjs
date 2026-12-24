'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const V=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),reg=require('../assets/village-geography.json'),geo=require('../assets/village-history/2011-01-01/64000-2008-reference.json'),proof=require('../reports/research-handoffs/20261224-kaohsiung2006-stable-roster-maps/proof.json');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
test('2006 old Kaohsiung mayor and council add 89 exact same-day historical references each without changing original vote records',()=>{
 A.equal(proof.sourcePins.length,13);A.equal(proof.pairs.length,89);A.equal(proof.exactElectionDayBoundary,false);
 for(const office of ['mayor','council']){
  const p=proof.files[office],s=require('../'+p.path),marker=s.kaohsiung2006RosterReference,prior={...s};delete prior.kaohsiung2006RosterReference;
  A.equal(hash(JSON.stringify(prior)+'\n'),p.sourceSHA256);
  A.deepEqual(V.validate(s),[]);A.deepEqual(reconcile(s).issues,[]);A.deepEqual(reconcile({...s,file:p.path}).issues,[]);A.ok(reconcile({...s,file:"wrong.json"}).issues.length);
  const plan=V.shardGeometrySelection(reg,s),old=V.shardReferenceMatches(prior,geo),next=V.shardReferenceMatches(s,geo);
  A.equal(plan.status,'historical_reference');A.equal(plan.exactElectionDayBoundary,false);A.equal(old.size,200);A.equal(next.size,289);
  for(const [id,f] of old)A.deepEqual(next.get(id),f);
  for(const [id,row] of Object.entries(marker.mapRows)){A.ok(!old.has(id));A.equal(next.get(id).id,row[0]);A.equal(next.get(id).nameOfficial,row[4]);A.equal(next.get(id).townId,row[1]);}
  const bad=structuredClone(s);bad.kaohsiung2006RosterReference.mapRows[Object.keys(marker.mapRows)[0]][0]='64000000000';
  A.equal(V.shardReferenceMatches(bad,geo).size,200);A.ok(reconcile(bad).issues.length);
  const altered=structuredClone(s);altered.units[0].votes[0][1]++;A.ok(reconcile(altered).issues.length);
 }
});
