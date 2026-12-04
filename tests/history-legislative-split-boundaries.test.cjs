'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const L=require('../history-legislative.js'),P=require('../history-presidential.js'),C=require('../history-core.js'),G=require('../history-town-geometry.js');
const base=require('../assets/map-base.json'),modern=require('../assets/map-legislative.json');
const norm=s=>String(s||'');
const dali=require('../assets/history-legislative-dali-villages.json');
const villages=[...dali.villages,...[3,5].flatMap(i=>require('../assets/map-villages-'+i+'.json')).filter(v=>v.county==='高雄市'&&['前镇区','三民区'].includes(v.town))];
test('Dali historical membership is supported by official sources and uses the original modern geometry for both villages',()=>{
 assert.deepEqual(dali.villages.map(v=>v.name).sort(),['东湖里','西湖里'].sort());
 assert.ok(dali.membershipSources.length>=3);
 for(const v of dali.villages){const original=[2,4].flatMap(i=>require('../assets/map-villages-'+i+'.json')).find(x=>x.townId===v.townId&&x.name===v.name);assert.ok(original);assert.equal(v.d,original.d);}
});
for(const year of [2008,2012,2016,2020,2024])test(year+' regional election: every split township has two verified complementary fragments',()=>{
 const snapshot=require('../assets/history-legislative-'+year+'.json');
 const area=L.scopeGeometry(snapshot,base,norm,C.mergePaths,P.modernCounty,P.baseTown);
 assert.deepEqual(area.missing,[]);
 const polys=L.periodSingleMemberGeometry(snapshot,modern,{...base,towns:area.towns,counties:area.counties,villages},norm,C.mergePaths,P.modernCounty,P.baseTown);
 const groups=new Map();
 for(const r of snapshot.rows.filter(r=>r.electorate==='regional'&&r.level==='town')){const k=r.county+'|'+r.town;const set=groups.get(k)||new Set();set.add(L.districtNumber(r.district));groups.set(k,set);}
 const splits=[...groups].filter(([,ids])=>ids.size>1);
 assert.equal(splits.length,12);
 for(const [key,ids] of splits){
  const [county,town]=key.split('|'),t=area.towns.find(f=>f.county===county&&f.name===town);
  assert.ok(t,key);
  const parts=[...ids].map(n=>{const d=polys.find(f=>f.county===county&&f.number===n),local=d?.townFragments?.[town];assert.ok(d,key+' district '+n);const verified=!!local||!d.historicalBoundaryQuality;assert.ok(verified,key+' district '+n);return G.fragment(t,local||d,{partial:true,verified});});
  assert.ok(parts.every(f=>!f.unresolvedHistorical&&f.coverage>0&&f.coverage<1),key);
  assert.ok(Math.abs(parts.reduce((n,f)=>n+f.coverage,0)-1)<0.01,key+' coverage');
 }
});
