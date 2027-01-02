'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('../history-village-core'),{reconcile}=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8')),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const proofPath='reports/research-handoffs/20261224-2005-indigenous-same-day-map/proof.json',proof=read(proofPath),reg=read('assets/village-geography.json');
test('2005 indigenous same-day roster adds only 111 audited historical references',()=>{
 let added=0,newDisplay=0,upgraded=0,voteCells=0;
 for(const r of Object.values(proof.files)){
  const s=require('./helpers/taitung2005-dual-reference-proof.cjs').projectTt2005(read(r.path),C),original=structuredClone(s);delete original.council2005IndRosterReference;
  assert.equal(hash(JSON.stringify(original)+'\n'),r.sourceSha256);
  assert.equal(hash(fs.readFileSync(path.join(__dirname,'..',r.geometryPath))),r.geometrySha256);
  assert.equal(s.council2005IndRosterReference.proofSHA256,hash(fs.readFileSync(path.join(__dirname,'..',proofPath))));
  assert.deepEqual(s.council2005IndRosterReference.mapRows,r.mapRows);
  const geometry=read(r.geometryPath),before=C.shardReferenceMatches(original,geometry),plan=C.shardGeometrySelection(reg,s),maps=C.shardReferenceMatches(s,geometry);
  assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);
  assert.equal(before.size,r.before);assert.equal(maps.size,r.after);
  for(const [id,f] of before)assert.equal(maps.get(id).id,f.id);
  const displayBefore=C.displayLocations(original,plan,geometry,before,new Map(),reg),displayAfter=C.displayLocations(s,plan,geometry,maps,new Map(),reg);
  for(const [id,row] of Object.entries(r.additions)){
   const u=s.units.find(x=>x.id===id);assert.equal(maps.get(id).id,row.mapId);assert.ok(u.statistics.valid_votes>0);assert.equal(u.votes.reduce((a,[,v])=>a+v,0),u.statistics.valid_votes);
   if(displayBefore.has(id))upgraded++;else newDisplay++;
   assert.equal(displayAfter.has(id),false);voteCells+=u.votes.length;added++;
  }
  assert.deepEqual(C.validate(s),[]);assert.ok(reconcile(s).issues.every(x=>x.state==='unknown'));
  assert.ok(reconcile({...s,file:r.path}).issues.every(x=>x.state==='unknown'));
  const bad=structuredClone(s);bad.units.find(u=>u.id===Object.keys(r.mapRows)[0]).votes[0][1]++;assert.ok(reconcile(bad).issues.some(x=>x.field==='council2005_indigenous_roster_reference'));
  const badMap=structuredClone(s);badMap.council2005IndRosterReference.mapRows[Object.keys(r.mapRows)[0]][0]='00000000000';assert.equal(C.shardReferenceMatches(badMap,geometry).size,r.before);assert.ok(reconcile(badMap).issues.some(x=>x.field==='council2005_indigenous_roster_reference'));
 }
 assert.deepEqual([added,newDisplay,upgraded,voteCells],[111,30,81,318]);
});
