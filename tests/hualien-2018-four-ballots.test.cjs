const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const j=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('Hualien 2018 direct village records, three council ballot types and township, with 176 scoped references each',()=>{
 const registry=j('assets/village-geography.json'),manifest=j('assets/village-elections/manifest.json');
 for(const [o,b,n,checks] of [['council','regional',2066,190],['council','plains',1142,114],['council','mountain',542,62],['township','regional',470,84]]){
  const entry=manifest.datasets.find(x=>x.id==='2018-'+o+'-'+b).counties.find(x=>x.code==='10015');
  const s=j(entry.file);a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);
  a.deepEqual([s.units.length,s.units.reduce((x,u)=>x+u.votes.length,0)],[176,n]);a.equal(s.verification.formalChecks,checks);
  const p=V.shardGeometrySelection(registry,s);a.deepEqual([p.status,p.date,p.exactElectionDayBoundary],['historical_reference','2018-11-30',false]);
  const m=V.shardReferenceMatches(s,p.files.flatMap(j));a.equal(m.size,176);a.deepEqual(s.units.filter(u=>!m.has(u.id)).map(u=>u.nameOfficial),[]);
  const wrong=structuredClone(s);wrong.office='mayor';a.equal(V.shardGeometrySelection(registry,wrong).status,'boundary_pending');
  const tamper=structuredClone(s);const k=Object.keys(tamper.historicalReferenceScope.unitCodes);tamper.historicalReferenceScope.unitCodes[k[0]]=tamper.historicalReferenceScope.unitCodes[k[1]];a.equal(V.shardGeometrySelection(registry,tamper).status,'boundary_pending');
 }
});
