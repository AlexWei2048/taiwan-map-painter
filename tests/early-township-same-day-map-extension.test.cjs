const supplement=require('../reports/research-handoffs/20261224-2005-four-offices-roster-maps/proof.json');
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),G=require('../assets/village-geography.json'),R=require('../scripts/village-reconciliation.cjs'),P=require('../reports/research-handoffs/20261223-2005-township-same-day-map-extension/proof.json');
const glyph=require('../reports/research-handoffs/20261227-2004-2005-central-glyph-reference/proof.json');
const {priorMCTownship}=require('./helpers/mc-township2005-proof.cjs'),{priorFengshanTownship}=require('./helpers/fengshan-township2005-proof.cjs');
const {priorYunlinTownship}=require('./helpers/yunlin-township2005-proof.cjs');
const {priorSameDay2005Township}=require('./helpers/nantou-hualien-township2005-proof.cjs');
const {verifyAndPriorTaichungPingtung}=require('./helpers/taichung-pingtung-township2005-proof.cjs');
const added={
 '10007':[['01:007:00:015:0364','10:007:00:150:0364','10007150012','舊館村'],['01:007:00:015:0365','10:007:00:150:0365','10007150013','南館村'],['01:007:00:015:0366','10:007:00:150:0366','10007150014','新館村'],['01:007:00:015:0372','10:007:00:150:0372','10007150020','埤腳村']],
 '10013':[['01:013:00:017:0310','10:013:00:170:0310','10013170001','瓦窯村']]
};
for(const [co,p] of Object.entries(P.counties))test(co+' new same-election-day mayor-township references preserve all votes, scoped dates and names',()=>{
 const t0=require('../assets/village-elections/2005-township-regional/'+co+'.json');
 const priorDaya=require('./helpers/daya-stable12-proof.cjs').verifyAndPriorDayaStable12(t0,C),priorTaitung=require('./helpers/taitung-city-stable46-proof.cjs').verifyAndPriorTaitungCity46(priorDaya,C),priorTainan=require('./helpers/tainan-county-stable53-proof.cjs').verifyAndPriorTainanCounty53(priorTaitung,C);
 let t=verifyAndPriorTaichungPingtung(require('./helpers/kaohsiung-township2005-proof.cjs').verifyAndPriorKaohsiung71({...priorTainan},C),C);
 // The old same-day proof is evaluated on its exact historical fixture. Verify the current composed marker before isolating that fixture.
 const marker=t.mc2005Township61Reference||t.fengshan2005Township74Reference||t.yunlin2005Township93Reference||t.sameDay2005TownshipReference;
 if(marker){a.deepEqual(C.validate(t),[]);a.deepEqual(R.reconcile(t).issues,[]);const old=t.mc2005Township61Reference?priorMCTownship(t):t.fengshan2005Township74Reference?priorFengshanTownship(t):t.yunlin2005Township93Reference?priorYunlinTownship(t):priorSameDay2005Township(t);const wholePlan=C.shardGeometrySelection(G,t),wholeGeo=wholePlan.files.flatMap(x=>require('../'+x)),whole=C.shardReferenceMatches(t,wholeGeo),previousPlan=C.shardGeometrySelection(G,old),previousGeo=previousPlan.files.flatMap(x=>require('../'+x)),previous=C.shardReferenceMatches(old,previousGeo);
  a.equal(wholePlan.exactElectionDayBoundary,false);for(const [id,f] of previous)a.deepEqual(whole.get(id),f);a.deepEqual(new Map([...whole].filter(([id])=>!previous.has(id)).map(([id,f])=>[id,f.id])),new Map(Object.entries(marker.unitCodes)));a.deepEqual(C.shardCombinedReferences(t,wholeGeo),C.shardCombinedReferences(old,previousGeo));t=old;
 }
 delete t.westNorth2004HistoricalReference;const m=require('../assets/village-elections/2005-mayor-regional/'+co+'.json');a.deepEqual(C.validate(t),[]);a.deepEqual(R.reconcile(t).issues,[]);
 const plan=C.shardGeometrySelection(G,t),geo=plan.files.flatMap(x=>require('../'+x)),map=C.shardReferenceMatches(t,geo);
 a.equal(plan.status,'historical_reference');a.equal(plan.date,'2011-01-01');a.equal(plan.exactElectionDayBoundary,false);const originalCount=p.newMapCount+(supplement.files['assets/village-elections/2005-township-regional/'+co+'.json']?.newCount||0),expected=added[co]||[];
 a.equal(map.size,originalCount+expected.length);
 if(expected.length){
  const tr=glyph.shards[co+':2005-township-regional'],mr=glyph.shards[co+':2005-mayor-regional'];
  const prior={...t,earlyCentralGlyphReference:undefined},priorPlan=C.shardGeometrySelection(G,prior),priorGeo=priorPlan.files.flatMap(x=>require('../'+x)),priorMap=C.shardReferenceMatches(prior,priorGeo);
  a.equal(priorMap.size,originalCount);a.equal(tr.oldSingles,originalCount);a.deepEqual(priorPlan,tr.oldPlan);a.deepEqual(C.shardCombinedReferences(t,geo),C.shardCombinedReferences(prior,priorGeo));a.equal(C.shardCombinedReferences(t,geo).size,tr.oldGroups);
  for(const [id,f] of priorMap)a.deepEqual(map.get(id),f,id+' original matched geometry');
  a.deepEqual(new Map([...map].filter(([id])=>!priorMap.has(id)).map(([id,f])=>[id,f.id])),new Map(expected.map(([id,mid,g])=>[id,g])));
  a.deepEqual(t.earlyCentralGlyphReference.unitCodes,Object.fromEntries(expected.map(([id,mid,g])=>[id,g])));a.equal(tr.rows.length,expected.length);
  const mp=C.shardGeometrySelection(G,m),mg=mp.files.flatMap(x=>require('../'+x)),mm=C.shardReferenceMatches(m,mg);
  for(const [id,mid,g,n] of expected){const u=t.units.find(x=>x.id===id),v=m.units.find(x=>x.id===mid),r=tr.rows.find(x=>x.unit.id===id),mv=mr.rows.find(x=>x.unit.id===mid),f=map.get(id),mf=mm.get(mid),source=require('../'+r.sourceFile).find(x=>x.id===g);a.deepEqual(u,r.unit);a.deepEqual(v,mv.unit);a.equal(r.geoId,g);a.equal(mv.geoId,g);a.equal(u.nameOfficial,n);a.equal(v.nameOfficial,n);a.equal(v.archiveReportingKey,id);a.equal(u.originalReportingCode,v.originalReportingCode);a.equal(u.townCode,v.townCode);a.equal(u.unitType,'village');a.equal(v.unitType,'village');a.equal(u.boundaryStatus,'missing');a.equal(v.boundaryStatus,'missing');a.equal(u.statistics.valid_votes,u.votes.reduce((n,v)=>n+v[1],0));a.equal(v.statistics.valid_votes,v.votes.reduce((n,v)=>n+v[1],0));a.equal(f.id,g);a.equal(mf.id,g);a.equal(f.nameOfficial,n);a.equal(mf.nameOfficial,n);a.equal(f.d,source.d);a.equal(mf.d,source.d);a.equal(f.exactElectionDayBoundary,false);a.equal(mf.exactElectionDayBoundary,false);}
  const corrupt={...t,earlyCentralGlyphReference:{...t.earlyCentralGlyphReference,proofSHA256:'0'.repeat(64)}};a.deepEqual(C.shardReferenceMatches(corrupt,geo),priorMap);a.deepEqual(C.shardGeometrySelection(G,corrupt),priorPlan);
  const first=geo.find(x=>x.id===expected[0][2]);a.deepEqual(C.shardReferenceMatches(t,[...geo,first]),priorMap);
 }else a.equal(t.earlyCentralGlyphReference,undefined);
 a.equal(p.newMapCount-p.previousMapCount,p.towns.reduce((n,x)=>n+x.new,0));
 for(const x of p.towns){const all=t.units.filter(u=>u.townCode===x.town),allm=m.units.filter(u=>u.townCode===x.town);a.equal(all.length,x.total);a.equal(allm.length,x.total);a.deepEqual(all.map(u=>u.nameOfficial).sort(),Object.values(x.risRoster).sort());a.deepEqual(allm.map(u=>u.nameOfficial).sort(),Object.values(x.risRoster).sort());
  for(const [id,mid,g,n] of x.pairs){const u=all.find(z=>z.id===id),v=allm.find(z=>z.id===mid);a.equal(v.archiveReportingKey,id);a.equal(u.unitType,'village');a.equal(u.boundaryStatus,'missing');a.equal(u.nameOfficial,n);a.equal(v.nameOfficial,n);a.equal(u.originalReportingCode,v.originalReportingCode);a.equal(m.historicalReferenceScope.unitCodes[mid],g);a.equal(x.risRoster[g],n);a.equal(map.get(id).id,g);a.equal(u.statistics.valid_votes,u.votes.reduce((n,v)=>n+v[1],0));}
 }
 const bad=structuredClone(t);delete bad.historicalReferenceScope.unitCodes[p.towns[0].pairs[0][0]];a.equal(C.shardGeometrySelection(G,bad).status,'boundary_pending');
});
