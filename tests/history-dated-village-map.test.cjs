const test=require('node:test'),assert=require('node:assert/strict'),V=require('../history-village-core.js');
const registry=require('../assets/village-geography.json'),manifest=require('../assets/village-elections/manifest.json');
const read=p=>require('../'+p);
test('Historical reference layers are restricted to the relevant dates and ballots and preserve previous matches outside the audited exclusions',()=>{
 const prior={...registry,versions:registry.versions.filter(v=>!v.version.startsWith('atlas-')&&v.version!=='nlsc-2026-mountain-chief-corroborated')};
 const stats={};let gains=0,groups=0;
 for(const d of manifest.datasets)for(const e of d.counties){
  const s=read(e.file),plan=V.shardGeometrySelection(registry,s);
  const old=V.shardGeometrySelection(prior,s);
  if(!plan.version?.startsWith('atlas-')&&plan.version!=='nlsc-2026-mountain-chief-corroborated'){assert.deepEqual(plan,old);continue}
  assert.equal(plan.status,'historical_reference');assert.ok(plan.date<=s.electionDate||([1997,2001].includes(s.year)&&s.office==='mayor'&&s.ballot==='regional'&&s.electionDate===({1997:'1997-11-29',2001:'2001-12-01'})[s.year]&&plan.version==='atlas-segis-201101-'+s.year+'-mayor-nccu-corroborated'&&plan.date==='2011-01-01')||(plan.version==='atlas-segis-201101-2005-national-assembly-corroborated'&&s.year===2005&&s.office==='national-assembly'&&s.ballot==='party'&&s.electionDate==='2005-05-14'&&plan.date==='2011-01-01')||([1996,2000].includes(s.year)&&s.office==='president'&&s.ballot==='regional'&&s.electionDate===({1996:'1996-03-23',2000:'2000-03-18'})[s.year]&&plan.version==='atlas-segis-201101-'+s.year+'-president-corroborated'&&plan.date==='2011-01-01')||(plan.version==='atlas-segis-201101-2005-county-mayor-corroborated'&&s.year===2005&&s.office==='mayor'&&plan.date==='2011-01-01')||(plan.version==='atlas-segis-201101-2004-legislative-regional-corroborated'&&s.year===2004&&s.office==='legislative'&&plan.date==='2011-01-01')||(plan.version==='atlas-segis-201101-2008-national-corroborated'&&s.year===2008&&plan.date==='2011-01-01')||(plan.version==='atlas-segis-201101-2009-township-corroborated'&&s.year===2009&&s.office==='township'&&plan.date==='2011-01-01')||(plan.version==='atlas-segis-201101-2009-county-council-corroborated'&&s.year===2009&&s.office==='council'&&plan.date==='2011-01-01')||(plan.version==='atlas-segis-201101-2009-county-mayor-corroborated'&&s.year===2009&&s.office==='mayor'&&plan.date==='2011-01-01')||(plan.version==='atlas-segis-201101-five-metro-council-corroborated'&&s.year===2010&&s.office==='council'&&plan.date==='2011-01-01')||(plan.version==='atlas-segis-201101-five-metro-mayor-corroborated'&&s.year===2010&&s.office==='mayor'&&plan.date==='2011-01-01')||(plan.version==='atlas-10711-mountain-chief-corroborated'&&s.office==='township'&&s.ballot==='mountain'&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-final-four-corroborated'&&['10014','10017','10018','09007'].includes(s.countyCode)&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-three-municipal-corroborated'&&['68000','66000','64000'].includes(s.countyCode)&&(s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)||s.office==='mayor'&&s.ballot==='regional')&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-three-county-corroborated'&&['10007','10005','10008'].includes(s.countyCode)&&(s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)||s.office==='township'&&s.ballot==='regional'||s.office==='mayor'&&s.countyCode==='10007'&&s.ballot==='regional')&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-tainan-council-precision'&&s.countyCode==='67000'&&(s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)||s.office==='mayor'&&s.ballot==='regional')&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-pingtung-council-township-corroborated'&&s.countyCode==='10013'&&(s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)||s.office==='township'&&s.ballot==='regional')&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-yunlin-council-township-corroborated'&&s.countyCode==='10009'&&['council','township'].includes(s.office)&&s.ballot==='regional'&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-chiayi-county-taixing-precision'&&s.countyCode==='10010'&&['council','township','mayor'].includes(s.office)&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-chiayi-city-council-corroborated'&&s.countyCode==='10020'&&s.office==='council'&&s.ballot==='regional'&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-kinmen-council-township-corroborated'&&s.countyCode==='09020'&&['council','township'].includes(s.office)&&s.ballot==='regional'&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-hualien-luoshan-topology'&&s.countyCode==='10015'&&['council','township','mayor'].includes(s.office)&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-hsinchu-township-adjudicated'&&s.office==='township'&&s.countyCode==='10004'&&s.ballot==='regional'&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-four-held-corroborated'&&s.office==='mayor'&&['10016','10020','64000','68000'].includes(s.countyCode)&&s.ballot==='regional'&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-penghu-council-township-corroborated'&&['township','council'].includes(s.office)&&s.countyCode==='10016'&&s.ballot==='regional'&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-two-city-council-corroborated'&&s.office==='council'&&(s.countyCode==='63000'&&['regional','plains','mountain'].includes(s.ballot)||s.countyCode==='65000'&&['regional','plains','mountain'].includes(s.ballot))&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-hsinchu-council-corroborated'&&s.office==='council'&&s.countyCode==='10004'&&['regional','plains','mountain'].includes(s.ballot)&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-mayor-corroborated'&&s.office==='mayor'&&s.ballot==='regional'&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||(plan.version==='atlas-10711-yilan-corroborated'&&s.countyCode==='10002'&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24'));
  const f=plan.files.flatMap(read),prev=old.files.flatMap(read).filter(x=>x.county===s.county);
  assert.ok(f.every(x=>x.county===s.county&&x.id.startsWith(x.townId)&&x.id!=='10013280006'&&x.d.endsWith('Z')&&x.box.every(Number.isFinite)));
  assert.equal(new Set(f.map(x=>x.id)).size,f.length);
  const m=V.shardReferenceMatches(s,f),b=V.shardCombinedReferences(s,f);
  const a=V.referenceMatches(s.units,prev),c=V.combinedReferences(s.units,prev);
  const quarantine=s.county==='屏东县'&&[2016,2020].includes(d.year);
  const blocked=[...a].filter(([id,x])=>[2014,2016].includes(d.year)&&["10008040002", "10008050003", "10008050007", "10008050009", "10008050010", "10015020012", "10016040001", "10016040003", "10017060017", "63000100029", "63000100039", "65000090027", "65000090028", "65000110012", "65000110050", "66000180009", "66000180014", "67000150007", "67000160018", "68000090027"].includes(x.id)).map(([id])=>id);
  if(quarantine&&a.has('10:013:01:280:0005'))blocked.push('10:013:01:280:0005');
  assert.deepEqual([...a.keys()].filter(id=>!m.has(id)),blocked);
  if(quarantine)assert.ok(!f.some(x=>x.id==='10013280005'));
  for(const id of c.keys())assert.ok(b.has(id),id);
  for(const [id,x] of m){
   const p=id.split(':');if(s.year===2009||s.year===2010){assert.equal(x.originalReportingKey,['council','township'].includes(s.office)?s.units.find(u=>u.id===id).referenceMayorReportingKey:s.units.find(u=>u.id===id).originalReportingKey);assert.equal(x.id,s.historicalReferenceScope.unitCodes[id]);}else if([1997,2001].includes(s.year)&&s.office==='mayor'){const u=s.units.find(u=>u.id===id);assert.equal(x.id,u.historicalHouseholdVillageCode);assert.equal(x.id,s.historicalReferenceScope.unitCodes[id]);assert.equal('source:'+x.townId,u.townCode);assert.equal(x.nameOfficial,u.nameOfficial);}else if([1996,2000,2004,2005].includes(s.year)){const u=s.units.find(u=>u.id===id);assert.equal(x.id,u.historicalHouseholdVillageCode);assert.equal(x.id,s.historicalReferenceScope.unitCodes[id]);assert.equal(x.townId,u.townCode);assert.equal(x.nameOfficial,u.nameOfficial);}else if(s.year===2008){const u=s.units.find(u=>u.id===id);assert.equal(x.id,s.historicalReferenceScope.unitCodes[id]);assert.equal(x.townId,u.townCode);assert.equal(x.nameOfficial,u.nameOfficial);assert.equal(x.town,u.town);}else if(s.year===2012){const u=s.units.find(u=>u.id===id);assert.equal(x.sourceReportingKey,u.referenceReportingKey);assert.equal(x.id,s.historicalReferenceScope.unitCodes[id]);assert.equal(x.townId,u.townCode);assert.equal(x.nameOfficial,u.nameOfficial);}else if(p.length===5)assert.equal(x.id,p[0]+p[1]+p[3]+p[4].slice(-3),id);
   assert.ok(!b.has(id));
  }
  gains+=m.size-a.size;groups+=b.size-c.size;
  stats[d.id]=(stats[d.id]||0)+m.size;
 }
 assert.deepEqual(stats,{'1996-president-regional':2901,'1997-mayor-regional':1543,'2001-mayor-regional':2089,'2000-president-regional':3295,'2004-legislative-regional':4504,'2005-mayor-regional':4403,'2005-national-assembly-party':4699,'2008-president-regional':6579,'2008-legislative-regional':6617,'2008-legislative-party':6616,'2008-legislative-plains':6616,'2008-legislative-mountain':6616,'2009-mayor-regional':3439,'2009-township-regional':3165,'2009-council-regional':3439,'2009-council-plains':2231,'2009-council-mountain':2143,'2010-mayor-regional':3737,'2010-council-regional':3737,'2010-council-plains':3737,'2010-council-mountain':3737,'2012-president-regional':7498,'2012-legislative-regional':7498,'2012-legislative-party':7498,'2012-legislative-plains':7498,'2012-legislative-mountain':7498,'2014-mayor-regional':7759,'2014-township-mountain':37,'2014-township-regional':3187,'2014-council-regional':7759,'2014-council-plains':6805,'2014-council-mountain':6302,'2022-township-mountain':37,'2026-township-mountain':38,'2016-president-regional':7777,'2016-legislative-party':7238,'2016-legislative-regional':7645,'2016-legislative-plains':1546,'2016-legislative-mountain':1702,'2018-mayor-regional':7480,'2018-township-regional':3185,'2018-township-mountain':37,'2018-council-regional':7480,'2018-council-plains':6555,'2018-council-mountain':6045,'2020-legislative-party':7074,'2020-legislative-plains':6990,'2020-legislative-mountain':6990,'2020-legislative-regional':7074,'2020-president-regional':7708,'2022-mayor-regional':7726,'2022-council-regional':7726,'2022-council-plains':6759,'2022-council-mountain':6246,'2022-township-regional':3195});
 assert.deepEqual([gains,groups],[253110,47]);
});
test('Offshore maps bind only date-specific legal ballots, never split returns, and check every member',()=>{
 const reconcile=require('../scripts/village-reconciliation.cjs').reconcile;
 let singles=0,groups=0,files=0,checks=0;
 for(const d of manifest.datasets.filter(x=>x.office==='legislative'&&[2016,2020].includes(x.year)))for(const c of d.counties.filter(x=>['10016','09007','09020'].includes(x.code))){
  const s=read(c.file),a=V.shardGeometrySelection(registry,s);
  assert.equal(s.mapRenderable,false);assert.equal(a.status,'historical_reference');
  assert.equal(a.date,d.year===2016?'2015-10-01':'2019-11-21');
  assert.equal(V.shardGeometrySelection(registry,{...s,electionDate:'2013-01-01'}).status,'boundary_pending');
  const result=reconcile(s);assert.deepEqual(result.issues,[]);checks+=result.checks;
  const f=a.files.flatMap(read),m=V.shardReferenceMatches(s,f),b=V.shardCombinedReferences(s,f);
  const ids=[...m.values()].map(g=>g.id).concat([...b.values()].flatMap(g=>g.memberIds));
  const blocked=d.year===2016&&c.code==='10016'?['10016040001','10016040003']:[];
  assert.deepEqual(ids.sort(),f.map(g=>g.id).filter(k=>!blocked.includes(k)).sort());assert.equal(m.size+b.size+blocked.length,s.units.length);
  for(const u of s.units){
   if(u.unitType==='combined'){
    assert.ok(!m.has(u.id));assert.deepEqual(b.get(u.id).memberIds.map(id=>f.find(g=>g.id===id).nameOfficial),u.nameOfficial.split('、'));
   }else{
    const x=m.get(u.id);if(blocked.includes(u.sourceCode.slice(0,8)+u.sourceCode.slice(-3))){assert.ok(!x);continue}assert.equal(x.townId,u.townCode);assert.equal(x.id,u.sourceCode.slice(0,8)+u.sourceCode.slice(-3));
   }
  }
  files++;singles+=m.size;groups+=b.size;
 }
 assert.deepEqual([files,singles,groups],[20,802,60]);assert.ok(checks>1500);
});
test('Dayuan reused Zhuwei name does not bridge the five-district Taoyuan reorganization',()=>{
 const event=registry.administrativeEvents.find(e=>e.id==='taoyuan-2026-03-01-splits-merger');
 for(const [key,side,counts] of [['2024-president-regional',1,[82,88,51,32,20]],['2026-mayor-regional',2,[85,91,52,36,22]],['2026-council-regional',2,[85,91,52,36,22]]]){
  const {units}=read('assets/village-elections/'+key+'/68000.json');
  assert.deepEqual(['桃园区','中坜区','八德区','龟山区','大园区'].map(t=>units.filter(u=>u.town===t).length),counts);
  for(const change of event.changes)for(const name of change[side]){
   const u=units.find(x=>x.town===change[0]&&x.name===name);
   assert.ok(u,name);assert.ok(V.divisionChanges(registry,u).includes(event));
  }
 }
 assert.deepEqual(event.changes.filter(c=>c[0]==='大园区').slice(-2),[['大园区',['大海里'],['大海里','竹围里']],['大园区',['海口里','竹围里'],['海口里']]]);
});

