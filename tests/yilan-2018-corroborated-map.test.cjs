const t=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),V=require('../history-village-core');
const at=p=>JSON.parse(fs.readFileSync(p,'utf8')),reg=at('assets/village-geography.json');
t('only five corroborated Yilan ballots use the dated reference; zero and ineligible counts are unchanged',()=>{
 for(const [k,positive] of [['mayor-regional',233],['township-regional',233],['council-regional',233],['council-plains',213],['council-mountain',217]]){
  const s=at('assets/village-elections/2018-'+k+'/10002.json');
  const p=V.shardGeometrySelection(reg,s);
  a.equal(p.date,'2018-11-30');a.equal(p.exactElectionDayBoundary,false);
  const f=p.files.flatMap(at),u=V.shardReferenceMatches(s,f);
  a.equal(u.size,233);a.equal(s.units.filter(x=>x.statistics.registered_voters>0).length,positive);
  const bad=structuredClone(s);bad.countyCode='10004';a.equal(V.shardGeometrySelection(reg,bad).status,'boundary_pending');
  const badMap=structuredClone(s);const [id,other]=Object.keys(badMap.historicalReferenceScope.unitCodes);
  badMap.historicalReferenceScope.unitCodes[id]=badMap.historicalReferenceScope.unitCodes[other];
  a.equal(V.shardGeometrySelection(reg,badMap).status,'boundary_pending');
 }
});
