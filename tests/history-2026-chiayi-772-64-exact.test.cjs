'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),V=require('../scripts/village-evaluation.cjs'),S=require('../scripts/council-reporting-chiayi-772-64-exact.cjs'),Q=require('../scripts/council-reporting-chiayi-772-intake-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p)),live=read(Q.dataFile),s=C.chiayi2026OfficialCodesPrior(live)??live,p=read('sources/history-expansion/research/2026-chiayi-772-64-positive-exact/proof.json'),reg=read('assets/village-geography.json'),f=read(p.geometry.file),parent=read('assets/history-2026.json'),old=C.chiayi2026SixtyFourPrior(s);
test('64 exact Chiayi mountain original whole villages and official codes: preserve all old raw, archive & map scope',()=>{
 A.ok(old&&C.checkedChiayi2026SixtyFour(s));A.deepEqual(C.chiayi2026SixtyFourPrior({...s,file:Q.dataFile}),old);A.equal(C.chiayi2026SixtyFourPrior({...s,file:'wrong'}),null);
 A.deepEqual(C.validate(s),[]);A.deepEqual(R.reconcile(s),{checks:325,issues:[]});A.deepEqual(R.reconcile(old),{checks:5,issues:[]});A.equal(Q.audit(read,{...s,file:Q.dataFile},parent).checks,325);
 const o=Q.audit(read,old,parent),n=Q.audit(read,s,parent);A.equal(o.checks,5);A.equal(n.checks,325);
 const a=S.source(read,s,parent);A.deepEqual([a.archiveOverlap,a.archiveOnly,a.archiveTotal],[46,46,92]);
 A.deepEqual(s.units.slice(0,42),old.units);A.equal(s.units.length,106);A.equal(s.units.slice(42).every(u=>u.sourceCode&&u.sourceCodeStatus==='official_ris_election_period_corroborated'&&u.sourceCodeEvidence.proofFile===s.chiayi64Extension.proofFile),true);A.equal(s.units.slice(0,42).every(u=>u.sourceCode===null),true);
 const mp=C.shardReferenceMatches(s,f),om=C.shardReferenceMatches(old,f);A.equal(mp.size,106);A.equal(om.size,42);for(const [k,v] of om)A.deepEqual(mp.get(k),v);
 const plan=C.shardGeometrySelection(reg,s);A.equal(plan.exactElectionDayBoundary,false);A.deepEqual(plan,C.shardGeometrySelection(reg,old));A.equal(C.shardCombinedReferences(s,f).size,0);A.equal(C.displayLocations(s,plan,f,mp,new Map(),reg).size,0);
 const x=V.evaluate({...old,file:Q.dataFile},{issues:[]},[],[]),y=V.evaluate({...s,file:Q.dataFile},{issues:[]},[],[]);A.deepEqual([y.units-x.units,y.cells-x.cells,y.matched-x.matched,y.stations-x.stations,y.checks-x.checks,y.missingCodes-x.missingCodes],[64,64,64,95,320,0]);
 const m=read('assets/village-elections/manifest.json').datasets.find(x=>x.id==='2026-council-mountain');A.equal(m.counties.find(c=>c.code==='10010').units,106);
 for(const edit of [
  d=>d.units.at(-1).votes[0][1]++,d=>d.units.at(-1).stationIds[0]='9999',d=>d.units.at(-1).sourceCode='10010999999',d=>d.units.at(-1).sourceCodeEvidence.proofFile='wrong',d=>d.chiayi64Extension.electionDayLegalBoundary=true,d=>d.chiayi64Extension.unitCodes[d.units.at(-1).id][0]='10010999999'
 ]){const z=structuredClone(s);edit(z);A.equal(C.checkedChiayi2026SixtyFour(z),false);A.deepEqual(C.shardReferenceMatches(z,f),om);A.throws(()=>Q.audit(read,z,parent))}
 const f2=structuredClone(f),gf=f2.find(x=>x.id===s.units.at(-1).sourceCode);gf.d+=' ';A.deepEqual(C.shardReferenceMatches(s,f2),C.shardReferenceMatches(old,f2));
});
