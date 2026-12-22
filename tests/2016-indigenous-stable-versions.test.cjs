const t=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const m=require('../assets/village-elections/manifest.json'),g=require('../assets/village-geography.json');
t('seven additional Indigenous ballots match both versions and preserve unmapped original scope',()=>{
 let total=0,maps=0,zeros=0;
 for(const [b,c,n,k,z] of [
  ['plains','10002',233,233,7],['plains','10005',275,274,19],['plains','10013',451,438,31],
  ['mountain','10002',233,233,7],['mountain','10005',275,274,19],['mountain','10013',451,438,31],['mountain','10017',157,156,8],
 ]){
  const cd=m.datasets.find(x=>x.id==='2016-legislative-'+b).counties.find(x=>x.code===c);a.ok(cd,b+' '+c+' must exist in runtime manifest');
  const s=require('../'+cd.file);
  a.deepEqual(V.validate(s),[]);const r=R.reconcile(s);a.deepEqual(r.issues,[]);a.ok(r.checks>0);
  const p=V.shardGeometrySelection(g,s);a.equal(p.date,'2015-10-01');a.equal(p.exactElectionDayBoundary,false);
  const v=V.shardReferenceMatches(s,p.files.flatMap(x=>require('../'+x)));a.equal(v.size,k);a.equal(s.units.length,n);
  a.ok(s.units.filter(u=>u.unitType!=='village').every(u=>!v.has(u.id)));
  const unit=s.units.filter(u=>u.returnObservation==='explicit_zero_old_cec_original');a.equal(unit.length,z);
  a.ok(unit.every(u=>u.statistics.valid_votes===0&&u.votes.every(([,n])=>n===0)));
  total+=n;maps+=k;zeros+=z;
 }
 a.deepEqual([total,maps,zeros],[2075,2046,122]);
});
