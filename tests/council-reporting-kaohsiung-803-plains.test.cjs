const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const spec=require('../scripts/council-reporting-kaohsiung-803-plains-audit.cjs');
const core=require('../history-village-core.js'),v=require('../scripts/village-reconciliation.cjs');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f))),current=read(spec.dataFile),s=core.kaohsiung2026OfficialCodesPrior(current)??current,p=read('assets/history-2026.json');
test('Gaoxiong plains: 781 formal units and 33 held original groups close official upper totals',()=>{
 a.deepEqual(core.validate(s),[]);a.deepEqual([s.units.length,s.units.filter(x=>x.unitType==='combined').length,s.units.reduce((n,x)=>n+x.votes.length,0),s.mapRenderable],[781,34,2343,false]);
 a.deepEqual(v.reconcile(s),{checks:1057,issues:[]});
 const u=s.units.find(x=>x.stationIds.includes('0635'));a.deepEqual([u.contestId,u.townOfficial,u.nameOfficial,u.statistics.valid_votes,u.sourceRows[0]],['council:64000:12','左營區','廍後里',3,701]);
});
test('Equivalent glyph handling is restricted to ballot twelve, station 0635 and the official ODS scope',()=>{
 for(const fn of [u=>u.id=u.id.replace(':12:',':13:'),u=>u.nameOfficial='誤配里',u=>u.sourceRows[0]=444,u=>u.stationIds=['0636'],u=>u.statistics.valid_votes=0]){
  const d=structuredClone(s);fn(d.units.find(x=>x.stationIds.includes('0635')));a.throws(()=>spec.audit(read,d,p));
 }
});

test('only 747 proved Plains references can paint; 34 original joint groups paint as whole groups',()=>{
 const registry=read('assets/village-geography.json'),plan=core.shardGeometrySelection(registry,s),features=plan.files.flatMap(read).filter(x=>x.county==='高雄市');
 a.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
 const map=core.shardReferenceMatches(s,features),z=s.units.find(u=>u.stationIds.includes('0635')),group=s.units.find(u=>u.unitType==='combined');
 a.equal(map.size,747);a.ok(map.has(z.id));a.ok(!map.has(group.id));a.equal(core.shardCombinedReferences(s,features).size,34);
 a.equal(core.shardReferenceMatches(s,[...features,map.get(z.id)]).has(z.id),false);
 const d=structuredClone(s); d.scopedReference.kind='kh803-mountain-nlsc-single-village';
 a.equal(core.shardGeometrySelection(registry,d).status,'boundary_pending');a.equal(core.shardReferenceMatches(d,features).size,0);
 const wrong=structuredClone(s); wrong.scopedReference.unitCodes[z.id][1]='不是廍后里';
 a.equal(core.shardReferenceMatches(wrong,features).has(z.id),false);a.throws(()=>spec.audit(read,wrong,p));
 const future=structuredClone(registry);future.reference.date='2026-12-21';a.equal(core.shardGeometrySelection(future,s).status,'boundary_pending');
});


test('new verified whole villages cannot be reassigned or inferred from zero stations',()=>{ const d=structuredClone(s),u=d.units.find(x=>x.sourceId==='829-direct-20261224');a.ok(u);u.cecVillageId='999';a.throws(()=>spec.audit(read,d,p));const r=spec.audit(read,s,p);a.equal(r.directExtensionGroups,151);});

test('Plains112 exact map scopes retain old 635 and 34 whole-group references; only two opposite-ballot notes allowed',()=>{
 const P='reports/research-handoffs/20261225-kaohsiung-plains-112-exact/proof.json',proof=read(P),registry=read('assets/village-geography.json'),features=core.shardGeometrySelection(registry,s).files.flatMap(read),map=core.shardReferenceMatches(s,features),groups=core.shardCombinedReferences(s,features);
 const old={...s,units:s.units.filter(u=>u.sourceId!=='20261225-kaohsiung-plains-112-exact')};delete old.plains112Reference;const m0=core.shardReferenceMatches(old,features),g0=core.shardCombinedReferences(old,features),fresh=s.units.filter(u=>u.sourceId==='20261225-kaohsiung-plains-112-exact');
 a.deepEqual([old.units.length,m0.size,g0.size,fresh.length,map.size,groups.size],[669,635,34,112,747,34]);for(const [k,v] of m0)a.deepEqual(map.get(k),v);a.deepEqual([...groups],[...g0]);for(const q of proof.rows){a.deepEqual(s.units.find(u=>u.id===q.id),q.row);a.equal(map.get(q.id).id,q.geometry.code);}
 for(const fn of [d=>d.plains112Reference.electionDayLegalBoundary=true,d=>d.units.find(x=>x.sourceId==='20261225-kaohsiung-plains-112-exact').votes[0][1]++,d=>d.plains112Reference.unitCodes[fresh[0].id]=['00000000000','错误村里']]){const d=structuredClone(s);fn(d);a.deepEqual([...core.shardReferenceMatches(d,features)],[...m0]);a.deepEqual([...core.shardCombinedReferences(d,features)],[...g0]);}
 for(const fn of [
  d=>d.rows.find(q=>q.row.nameOfficial==='南港里'&&q.row.townOfficial==='新興區').notice.find(n=>n.station==='1316').rows.find(n=>n.role==='平地原住民').note='平地原住民投票所異動至編號1294投票所',
  d=>d.rows.find(q=>q.row.nameOfficial==='興昌里'&&q.row.townOfficial==='新興區').notice.find(n=>n.station==='1307').rows.find(n=>n.role==='平地原住民').note='山地原住民投票所異動至編號1295投票所',
  d=>d.rows.find(q=>q.row.nameOfficial==='十全里'&&q.row.townOfficial==='三民區').notice.flatMap(n=>n.rows).find(n=>n.role.includes('平地')).note='山地原住民投票所異動至編號1294投票所'
 ]){const d=structuredClone(proof);fn(d);a.throws(()=>spec.audit(f=>f===P?d:read(f),s,p));}
 a.equal(spec.audit(read,s,p).archiveOnlyGroups,33);
});