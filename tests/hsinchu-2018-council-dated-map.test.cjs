const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const j=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('2018 Hsinchu council exact original returns and non-legal date reference stay scoped to three ballots',()=>{
 const registry=j('assets/village-geography.json'),manifest=j('assets/village-elections/manifest.json');
 for(const [ballot,n,checks] of [['regional',1765,203],['plains',384,32],['mountain',516,52]]){
  const entry=manifest.datasets.find(x=>x.id==='2018-council-'+ballot).counties.find(x=>x.code==='10004');
  a.ok(entry,ballot);
  const s=j(entry.file);a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);
  a.deepEqual([s.units.length,s.units.reduce((x,u)=>x+u.votes.length,0)],[192,n]);
  a.equal(s.verification.formalChecks,checks);
  const p=V.shardGeometrySelection(registry,s);a.deepEqual([p.status,p.date,p.exactElectionDayBoundary],['historical_reference','2018-11-30',false]);
  const shape=p.files.flatMap(j),m=V.shardReferenceMatches(s,shape);a.equal(m.size,192);
  const wrong=structuredClone(s);wrong.office='township';a.equal(V.shardGeometrySelection(registry,wrong).status,'boundary_pending');
  const code=Object.keys(s.historicalReferenceScope.unitCodes);const replaced=structuredClone(s);replaced.historicalReferenceScope.unitCodes[code[0]]=replaced.historicalReferenceScope.unitCodes[code[1]];a.equal(V.shardGeometrySelection(registry,replaced).status,'boundary_pending');
 }
 const t=manifest.datasets.find(x=>x.id==='2018-township-regional').counties.find(x=>x.code==='10004');a.ok(t);a.equal(j(t.file).verification.sourceVariant,'reports/research-handoffs/20261222-hsinchu-2018-township-adjudication/evidence.json');
});
