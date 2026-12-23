const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const spec=require('../scripts/council-reporting-tainan-798-mountain-audit.cjs');
const core=require('../history-village-core.js'),v=require('../scripts/village-reconciliation.cjs');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f))),s=read(spec.dataFile),p=read('assets/history-2026.json');
test('Tainan mountain publishes 463 disjoint returns; 125 original and five overlap witnesses never count twice',()=>{
 a.deepEqual(core.validate(s),[]);a.deepEqual([s.units.length,s.units.filter(x=>x.unitType==='combined').length,s.units.reduce((n,x)=>n+x.votes.length,0),s.mapRenderable],[463,43,926,false]);
 a.deepEqual(v.reconcile(s),{checks:228,issues:[]});a.ok(s.units.every(x=>!x.stationIds.includes('0423')));
 const archive=read(spec.oldFile).units.filter(x=>x.stationEvidence.some(v=>v.station==='0423'));a.equal(archive.length,1);a.equal(archive[0].statisticsAfter.valid_votes,3);
});
test('Missing physical row, double counting, unsupported boundary or 0423 reassignment fail the scoped intake',()=>{
 for(const change of [d=>d.units[0].stationIds[0]='0423',d=>d.units[0].votes[0][1]++,d=>d.units[0].sourceRows[0]++,d=>d.units[0].boundaryStatus='exact',d=>d.units.pop()]){
  const d=structuredClone(s);change(d);a.throws(()=>spec.audit(read,d,p));
 }
});

test('420 Tainan Mountain single references and 43 whole groups; 0423 remains isolated',()=>{
 const g=read('assets/village-geography.json'),plan=core.shardGeometrySelection(g,s),features=plan.files.flatMap(read).filter(x=>x.county==='台南市');
 a.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
 const r=core.shardReferenceMatches(s,features);a.equal(r.size,420);a.equal(core.shardCombinedReferences(s,features).size,43);
 a.ok(s.units.every(x=>x.unitType==='village'===r.has(x.id)));
 const bad=structuredClone(s);bad.scopedReference.kind='kh803-mountain-nlsc-single-village';
 a.equal(core.shardGeometrySelection(g,bad).status,'boundary_pending');a.equal(core.shardReferenceMatches(bad,features).size,0);
});

