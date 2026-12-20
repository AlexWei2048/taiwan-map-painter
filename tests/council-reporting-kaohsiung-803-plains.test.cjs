const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const spec=require('../scripts/council-reporting-kaohsiung-803-plains-audit.cjs');
const core=require('../history-village-core.js'),v=require('../scripts/village-reconciliation.cjs');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f))),s=read(spec.dataFile),p=read('assets/history-2026.json');
test('Gaoxiong plains: 518 new units and 296 disjoint original groups close official upper totals',()=>{
 a.deepEqual(core.validate(s),[]);a.deepEqual([s.units.length,s.units.filter(x=>x.unitType==='combined').length,s.units.reduce((n,x)=>n+x.votes.length,0),s.mapRenderable],[518,34,1554,false]);
 a.deepEqual(v.reconcile(s),{checks:273,issues:[]});
 const u=s.units.find(x=>x.stationIds.includes('0635'));a.deepEqual([u.contestId,u.townOfficial,u.nameOfficial,u.statistics.valid_votes,u.sourceRows[0]],['council:64000:12','左營區','廍後里',3,701]);
});
test('Equivalent glyph handling is restricted to ballot twelve, station 0635 and the official ODS scope',()=>{
 for(const fn of [u=>u.id=u.id.replace(':12:',':13:'),u=>u.nameOfficial='誤配里',u=>u.sourceRows[0]=444,u=>u.stationIds=['0636'],u=>u.statistics.valid_votes=0]){
  const d=structuredClone(s);fn(d.units.find(x=>x.stationIds.includes('0635')));a.throws(()=>spec.audit(read,d,p));
 }
});
