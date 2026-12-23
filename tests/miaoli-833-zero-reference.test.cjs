'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),C=require('../history-village-core.js');
const r=f=>JSON.parse(fs.readFileSync(f)),reg=r('assets/village-geography.json'),proof=r('reports/research-handoffs/20261223-miaoli-833-zero/proof.json');
for(const [b,old,total,oldMap,maps,groups]of [['plains',212,253,185,226,17],['mountain',211,257,170,216,14]])test('Miaoli '+b+' explicit original zero has a reference map without reallocating prior combined results',()=>{
 const s=r('assets/village-elections/2026-council-'+b+'/10005.json'),q=proof.groups.filter(x=>x.ballot===b);A.deepEqual(C.validate(s),[]);A.equal(s.units.length,total);
 const base={...s,units:s.units.filter(u=>u.sourceId!=='833-direct-zero-20261223')};delete base.zeroVillageReference2026;A.equal(base.units.length,old);
 const plan=C.shardGeometrySelection(reg,s),f=plan.files.flatMap(r),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f),oldMatches=C.shardReferenceMatches(base,f),oldGroups=C.shardCombinedReferences(base,f);
 A.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary,m.size,g.size,oldMatches.size,oldGroups.size],['current_reference','2026-11-26',false,maps,groups,oldMap,groups]);A.equal(q.length,total-old);
 for(const [id,x]of oldMatches)A.equal(m.get(id).id,x.id);for(const [id,x]of oldGroups)A.deepEqual(g.get(id).memberIds,x.memberIds);
 for(const p of q){const u=s.units.find(u=>u.id===p.id);A.ok(p.sameVersionGeometrySafe&&u);A.deepEqual(u.statistics,p.stats);A.deepEqual(Object.fromEntries(u.votes),p.votes);A.ok(Object.values(u.statistics).every(x=>x===0)&&u.votes.every(x=>x[1]===0));A.equal(m.get(u.id).id,p.refCode);}
 const bad=structuredClone(s);bad.zeroVillageReference2026.unitCodes[q[0].id][0]='00000000000';A.equal(C.shardGeometrySelection(reg,bad).status,'boundary_pending');A.equal(C.shardReferenceMatches(bad,f).size,0);
});

test('Miaoli abbreviated notice labels resolve only with exact workbook scope and canonical geometry',()=>{
 const p=r('reports/research-handoffs/20261224-miaoli-map-alias/geometry-proof.json'),sc=r('reports/research-handoffs/20261224-miaoli-map-alias/official-scope.json');
 A.equal(Object.keys(sc).length,508);A.equal(Object.values(sc).reduce((n,s)=>n+s.rows.length,0),669);
 A.deepEqual([p.originalWorkbookSHA256,p.sourceSHA256,p.electionDayLegalBoundary],['4c414e649bdab676be6db02239af8981d29e27a28e5cc9999d19571f05632858','892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d',false]);
 for(const b of ['plains','mountain']){
  const s=r('assets/village-elections/2026-council-'+b+'/10005.json'),f=C.shardGeometrySelection(reg,s).files.flatMap(r),m=C.shardReferenceMatches(s,f),raw=r('assets/village-precincts/2026-council-'+b+'.json').stations.filter(x=>x.countyCode==='10005');
  const rows=p.accepted[b];A.equal(rows.length,b==='plains'?1:2);A.equal(s.units.filter(u=>u.verifiedScopeAlias).length,rows.length);
  for(const q of rows){const u=s.units.find(x=>x.id===q.id),z=raw.find(x=>x.station===q.stations[0]),a=u.verifiedScopeAlias;
   A.equal(u.unitType,'village');A.deepEqual([u.originalScopeLabel,u.nameOfficial,u.printedVillageLabels],[q.oldName,q.members[0],[q.oldName]]);
   A.deepEqual([u.stationIds,u.statistics,Object.fromEntries(u.votes)],[q.stations,z.statistics,Object.fromEntries(z.votes.map(v=>[v[0],v[2]]))]);
   A.deepEqual([z.townOfficial,z.originalVillageLabel],[q.town,q.members[0]]);
   A.ok(sc[z.station].rows.filter(row=>row.ballots.includes(b)).every(row=>row.village===q.oldName&&row.neighbors));
   A.ok(raw.filter(x=>x.statistics.registered_voters>0&&sc[x.station].town===q.town&&sc[x.station].rows.some(y=>y.ballots.includes(b)&&[q.oldName,q.members[0]].includes(y.village))).every(x=>x.station===z.station));
   A.equal(a.referenceMapId,q.mapCodes[0]);A.equal(m.get(u.id).id,q.mapCodes[0]);const g=p.geometry[q.mapCodes[0]];A.ok(g.sourceValid&&g.renderValid&&g.projectionDifference<1e-7&&!g.rawOverlap.length&&!g.invalidNeighbors.length&&!g.renderOverlap.length);
  }
  const tamper=structuredClone(s);tamper.units.find(u=>u.verifiedScopeAlias).verifiedScopeAlias.referenceMapId='00000000000';A.equal(C.shardReferenceMatches(tamper,f).size,0);
 }
});
