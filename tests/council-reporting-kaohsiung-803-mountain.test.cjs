const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const spec=require('../scripts/council-reporting-kaohsiung-803-mountain-audit.cjs');
const core=require('../history-village-core.js'),v=require('../scripts/village-reconciliation.cjs');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f))),full=read(spec.dataFile),s=spec.prior862(full),p=read('assets/history-2026.json');
test('official station return, 787 disjoint reporting units and 27 held original groups close all parents',()=>{
 a.deepEqual(core.validate(s),[]);a.equal(s.units.filter(x=>x.unitType==='combined').length,40);
 a.equal(s.units.reduce((n,x)=>n+x.votes.length,0),1771);
 a.equal(s.units.reduce((n,x)=>n+x.statistics.valid_votes,0),11642);
 a.equal(s.mapRenderable,false);
 a.deepEqual(v.reconcile(s),{checks:1242,issues:[]});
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

test('only 747 individually proven units can use the dated NLSC reference; whole groups paint only as whole original groups',()=>{
 const registry=read('assets/village-geography.json'),plan=core.shardGeometrySelection(registry,s),features=plan.files.flatMap(read).filter(x=>x.county==='高雄市');
 a.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
 const map=core.shardReferenceMatches(s,features),one=s.units.find(u=>u.unitType==='village'),group=s.units.find(u=>u.unitType==='combined');
 a.equal(map.size,747);a.ok(map.has(one.id));a.ok(!map.has(group.id));a.equal(core.shardCombinedReferences(s,features).size,40);
 a.equal(core.shardReferenceMatches(s,[...features,map.get(one.id)]).has(one.id),false);
 const d=structuredClone(s);d.scopedReference.unitCodes[one.id][1]='错误测试用名';
 a.equal(core.shardReferenceMatches(d,features).has(one.id),false);a.throws(()=>spec.audit(read,d,p));
 const bad=structuredClone(s);bad.scopedReference.date='2026-11-27';
 a.equal(core.shardGeometrySelection(registry,bad).status,'boundary_pending');a.equal(core.shardReferenceMatches(bad,features).size,0);
 const future=structuredClone(registry);future.reference.date='2026-12-21';
 a.equal(core.shardGeometrySelection(future,s).status,'boundary_pending');
});


test('new verified whole villages cannot be reassigned or inferred from zero stations',()=>{ const d=structuredClone(s),u=d.units.find(x=>x.sourceId==='829-direct-20261224');a.ok(u);u.cecVillageId='999';a.throws(()=>spec.audit(read,d,p));const r=spec.audit(read,s,p);a.equal(r.directExtensionGroups,106);});

test('Mountain161 full original villages preserve every old single and whole-group reference, including negative pins',()=>{
 const registry=read('assets/village-geography.json'),features=core.shardGeometrySelection(registry,s).files.flatMap(read),proof=read('reports/research-handoffs/20261225-kaohsiung-mountain-161-exact/proof.json'),map=core.shardReferenceMatches(s,features),groups=core.shardCombinedReferences(s,features);
 const old={...s,units:s.units.filter(u=>u.sourceId!=='20261225-kaohsiung-mountain-161-exact')};delete old.mountain161Reference;
 const m0=core.shardReferenceMatches(old,features),g0=core.shardCombinedReferences(old,features),fresh=s.units.filter(u=>u.sourceId==='20261225-kaohsiung-mountain-161-exact');
 a.deepEqual([old.units.length,m0.size,g0.size,fresh.length,map.size,groups.size],[626,586,40,161,747,40]);
 for(const [k,v] of m0)a.deepEqual(map.get(k),v);a.deepEqual([...groups],[...g0]);for(const q of proof.rows){a.deepEqual(s.units.find(u=>u.id===q.id),q.row);a.equal(map.get(q.id).id,q.geometry.code);}
 for(const fn of [d=>d.mountain161Reference.electionDayLegalBoundary=true,d=>d.units.find(u=>u.sourceId==='20261225-kaohsiung-mountain-161-exact').votes[0][1]++,d=>d.mountain161Reference.unitCodes[fresh[0].id]=['00000000000','错误村里']]){
  const d=structuredClone(s);fn(d);a.deepEqual([...core.shardReferenceMatches(d,features)],[...m0]);a.deepEqual([...core.shardCombinedReferences(d,features)],[...g0]);
 }
 a.deepEqual(spec.audit(read,s,p).archiveOnlyGroups,27);
});