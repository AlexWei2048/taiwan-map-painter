'use strict';
const test=require('node:test'), A=require('node:assert/strict'),fs=require('node:fs');
const C=require('../history-village-core.js'),reg=require('../assets/village-geography.json');
const read=f=>JSON.parse(fs.readFileSync(f));
test('Only exact matched 2026 Taoyuan Indigenous single villages display dated reference geometry',()=>{
 for(const [ballot,units,shown] of [['plains',527,527],['mountain',516,515]]){
  const s=read('assets/village-elections/2026-council-'+ballot+'/68000.json');
  A.equal(s.units.length,units);
  const g=C.shardGeometrySelection(reg,s);
  A.deepEqual([g.status,g.date,g.exactElectionDayBoundary,g.files],['current_reference','2026-11-26',false,['assets/village-history/2026-11-26-council-canonical/68000.json']]);
  const selected=g.files.flatMap(read).filter(x=>x.county===s.county);const matches=C.shardReferenceMatches(s,selected); A.equal(matches.size,shown);
  A.equal(C.shardCombinedReferences(s,selected).size,ballot==='mountain'?1:0);
  const homonym=structuredClone(s); const u=homonym.units.find(x=>x.unitType==='village');
  const existing=matches.get(u.id); u.town='误接行政区';A.ok(!C.shardReferenceMatches(homonym,selected).has(u.id));
  A.ok(existing);
  const hidden=structuredClone(s);hidden.scopedReference.electionDayLegalBoundary=true;
  A.equal(C.shardGeometrySelection(reg,hidden).status,'boundary_pending');
 }
});


test('Bade 47 exact source, zero stations, geometry and old 437 maps remain isolated',()=>{
 const s=read('assets/village-elections/2026-council-plains/68000.json');s.units=s.units.filter(u=>u.sourceId!=='20261225-taoyuan-pingzhen-plains-exact');delete s.pingzhen2026PlainsReference;const features=C.shardGeometrySelection(reg,s).files.flatMap(read),p=read('reports/research-handoffs/20261225-taoyuan-bade-plains-exact/proof.json'),m=C.shardReferenceMatches(s,features);
 const old=s.units.filter(u=>u.sourceId!=='20261225-taoyuan-bade-plains-exact'),next=s.units.filter(u=>u.sourceId==='20261225-taoyuan-bade-plains-exact');
 A.equal(old.length,437);A.equal(next.length,47);A.equal(m.size,484);
 const base={...s,units:old};delete base.bade2026PlainsReference;const oldmap=C.shardReferenceMatches(base,features);
 A.equal(oldmap.size,437);for(const [k,v] of oldmap)A.deepEqual(m.get(k),v);
 for(const x of p.rows){A.equal(m.get(x.id).id,x.geometry.code);A.deepEqual(s.units.find(u=>u.id===x.id),x.row);}
 for(const bad of [s=>s.units.find(u=>u.sourceId==='20261225-taoyuan-bade-plains-exact').votes[0][1]++,s=>s.bade2026PlainsReference.electionDayLegalBoundary=true,s=>s.bade2026PlainsReference.unitCodes[next[0].id]=['68000080024','大信里']]){
  const t=structuredClone(s);bad(t);const a=C.shardReferenceMatches(t,features);A.equal(a.size,437);A.deepEqual([...a],[...oldmap]);
 }
 A.ok(!s.units.some(u=>u.townOfficial==='八德區'&&u.nameOfficial==='大信里'));
});
test('Pingzhen 43 original full scopes preserve 484 old exact map associations and both disputed villages',()=>{
 const s=read('assets/village-elections/2026-council-plains/68000.json'),features=C.shardGeometrySelection(reg,s).files.flatMap(read),p=read('reports/research-handoffs/20261225-taoyuan-pingzhen-plains-exact/proof.json'),m=C.shardReferenceMatches(s,features);
 const old=s.units.filter(u=>u.sourceId!=='20261225-taoyuan-pingzhen-plains-exact'),next=s.units.filter(u=>u.sourceId==='20261225-taoyuan-pingzhen-plains-exact');
 A.equal(old.length,484);A.equal(next.length,43);A.equal(m.size,527);
 const base={...s,units:old};delete base.pingzhen2026PlainsReference;const oldmap=C.shardReferenceMatches(base,features);
 A.equal(oldmap.size,484);for(const [k,v] of oldmap)A.deepEqual(m.get(k),v);
 for(const x of p.rows){A.equal(m.get(x.id).id,x.geometry.code);A.deepEqual(s.units.find(u=>u.id===x.id),x.row);}
 for(const bad of [s=>s.units.find(u=>u.sourceId==='20261225-taoyuan-pingzhen-plains-exact').votes[0][1]++,s=>s.pingzhen2026PlainsReference.electionDayLegalBoundary=true,s=>s.pingzhen2026PlainsReference.unitCodes[next[0].id]=['68000100021','東社里']]){
  const t=structuredClone(s);bad(t);const a=C.shardReferenceMatches(t,features);A.equal(a.size,484);A.deepEqual([...a],[...oldmap]);
 }
 A.ok(!s.units.some(u=>u.townOfficial==='平鎮區'&&u.nameOfficial==='東社里'));
 A.ok(!s.units.some(u=>u.townOfficial==='八德區'&&u.nameOfficial==='大信里'));
});
test('Mountain 137 exact original villages retain all 378 old individual matches and whole original Dayuan group',()=>{
 const s=read('assets/village-elections/2026-council-mountain/68000.json'),features=C.shardGeometrySelection(reg,s).files.flatMap(read),p=read('reports/research-handoffs/20261225-taoyuan-mountain-137-exact/proof.json'),m=C.shardReferenceMatches(s,features),combined=C.shardCombinedReferences(s,features);
 const old=s.units.filter(u=>u.sourceId!=='20261225-taoyuan-mountain-137-exact'),next=s.units.filter(u=>u.sourceId==='20261225-taoyuan-mountain-137-exact');
 A.equal(old.length,379);A.equal(next.length,137);A.equal(m.size,515);A.equal(combined.size,1);
 const base={...s,units:old};delete base.mountain137Reference;const oldmap=C.shardReferenceMatches(base,features),oldgroup=C.shardCombinedReferences(base,features);
 A.equal(oldmap.size,378);A.equal(oldgroup.size,1);for(const [k,v] of oldmap)A.deepEqual(m.get(k),v);A.deepEqual([...combined],[...oldgroup]);
 for(const x of p.rows){A.equal(m.get(x.id).id,x.geometry.code);A.deepEqual(s.units.find(u=>u.id===x.id),x.row);}
 for(const bad of [s=>s.units.find(u=>u.sourceId==='20261225-taoyuan-mountain-137-exact').votes[0][1]++,s=>s.mountain137Reference.electionDayLegalBoundary=true,s=>s.mountain137Reference.unitCodes[next[0].id]=['68000060008','大海里']]){
  const t=structuredClone(s);bad(t);const a=C.shardReferenceMatches(t,features);A.equal(a.size,378);A.deepEqual([...a],[...oldmap]);A.deepEqual([...C.shardCombinedReferences(t,features)],[...oldgroup]);
 }
 for(const q of p.held)A.ok(!s.units.some(u=>u.townOfficial===q.town&&u.nameOfficial===q.name));
});