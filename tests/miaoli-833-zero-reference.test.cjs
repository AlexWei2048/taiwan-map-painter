'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),C=require('../history-village-core.js');
const r=f=>JSON.parse(fs.readFileSync(f)),reg=r('assets/village-geography.json'),proof=r('reports/research-handoffs/20261223-miaoli-833-zero/proof.json');
for(const [b,old,total,oldMap,maps,groups]of [['plains',212,253,184,225,17],['mountain',211,257,168,214,14]])test('Miaoli '+b+' explicit original zero has a reference map without reallocating prior combined results',()=>{
 const s=r('assets/village-elections/2026-council-'+b+'/10005.json'),q=proof.groups.filter(x=>x.ballot===b);A.deepEqual(C.validate(s),[]);A.equal(s.units.length,total);
 const base={...s,units:s.units.filter(u=>u.sourceId!=='833-direct-zero-20261223')};delete base.zeroVillageReference2026;A.equal(base.units.length,old);
 const plan=C.shardGeometrySelection(reg,s),f=plan.files.flatMap(r),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f),oldMatches=C.shardReferenceMatches(base,f),oldGroups=C.shardCombinedReferences(base,f);
 A.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary,m.size,g.size,oldMatches.size,oldGroups.size],['current_reference','2026-11-26',false,maps,groups,oldMap,groups]);A.equal(q.length,total-old);
 for(const [id,x]of oldMatches)A.equal(m.get(id).id,x.id);for(const [id,x]of oldGroups)A.deepEqual(g.get(id).memberIds,x.memberIds);
 for(const p of q){const u=s.units.find(u=>u.id===p.id);A.ok(p.sameVersionGeometrySafe&&u);A.deepEqual(u.statistics,p.stats);A.deepEqual(Object.fromEntries(u.votes),p.votes);A.ok(Object.values(u.statistics).every(x=>x===0)&&u.votes.every(x=>x[1]===0));A.equal(m.get(u.id).id,p.refCode);}
 const bad=structuredClone(s);bad.zeroVillageReference2026.unitCodes[q[0].id][0]='00000000000';A.equal(C.shardGeometrySelection(reg,bad).status,'boundary_pending');A.equal(C.shardReferenceMatches(bad,f).size,0);
});
