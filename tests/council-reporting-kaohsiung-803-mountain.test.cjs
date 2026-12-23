const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const spec=require('../scripts/council-reporting-kaohsiung-803-mountain-audit.cjs');
const core=require('../history-village-core.js'),v=require('../scripts/village-reconciliation.cjs');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f))),s=read(spec.dataFile),p=read('assets/history-2026.json');
test('official station return, 626 disjoint villages and the 188 prior groups close all parents',()=>{
 a.deepEqual(core.validate(s),[]);a.equal(s.units.filter(x=>x.unitType==='combined').length,40);
 a.equal(s.units.reduce((n,x)=>n+x.votes.length,0),1432);
 a.equal(s.units.reduce((n,x)=>n+x.statistics.valid_votes,0),9626);
 a.equal(s.mapRenderable,false);
 a.deepEqual(v.reconcile(s),{checks:259,issues:[]});
});
test('requires full published witness, exact scope and workbook row; never reallocates old units',()=>{
 for(const fn of [
  d=>d.units.pop(),
  d=>d.units[0].stationIds[0]='0635',
  d=>d.units[0].sourceRows[0]++,
  d=>d.units[0].votes[0][1]++,
  d=>d.units[0].townCode='source:2026-mayor:64000:杜撰區',
  d=>d.mapRenderable=true
 ]){const d=structuredClone(s);fn(d);a.throws(()=>spec.audit(read,d,p));}
 const d=structuredClone(p);d.contests.find(c=>c.contest_id==='council:64000:14').valid_votes++;
 a.throws(()=>spec.audit(read,s,d));
});

test('only 586 individually proven units can use the dated NLSC reference; whole groups paint only as whole original groups',()=>{
 const registry=read('assets/village-geography.json'),plan=core.shardGeometrySelection(registry,s),features=plan.files.flatMap(read).filter(x=>x.county==='高雄市');
 a.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
 const map=core.shardReferenceMatches(s,features),one=s.units.find(u=>u.unitType==='village'),group=s.units.find(u=>u.unitType==='combined');
 a.equal(map.size,586);a.ok(map.has(one.id));a.ok(!map.has(group.id));a.equal(core.shardCombinedReferences(s,features).size,40);
 a.equal(core.shardReferenceMatches(s,[...features,map.get(one.id)]).has(one.id),false);
 const d=structuredClone(s);d.scopedReference.unitCodes[one.id][1]='错误测试用名';
 a.equal(core.shardReferenceMatches(d,features).has(one.id),false);a.throws(()=>spec.audit(read,d,p));
 const bad=structuredClone(s);bad.scopedReference.date='2026-11-27';
 a.equal(core.shardGeometrySelection(registry,bad).status,'boundary_pending');a.equal(core.shardReferenceMatches(bad,features).size,0);
 const future=structuredClone(registry);future.reference.date='2026-12-21';
 a.equal(core.shardGeometrySelection(future,s).status,'boundary_pending');
});


test('new verified whole villages cannot be reassigned or inferred from zero stations',()=>{ const d=structuredClone(s),u=d.units.find(x=>x.sourceId==='829-direct-20261224');a.ok(u);u.cecVillageId='999';a.throws(()=>spec.audit(read,d,p));const r=spec.audit(read,s,p);a.equal(r.directExtensionGroups,106);});
