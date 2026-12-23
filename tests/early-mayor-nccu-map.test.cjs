const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
test('Early county mayor historical reference maps only use dated full-town roster matches',()=>{
 for(const [y,expected] of [[1997,1543+154+202],[2001,2092+154+310]]){
  let actual=0;
  for(const e of M.datasets.find(x=>x.id===y+'-mayor-regional').counties){
   const s=require('../'+e.file),p=C.shardGeometrySelection(G,s),n=Object.keys(s.historicalReferenceScope?.unitCodes||{}).length,c=Object.keys(s.historicalReferenceScope?.combinedCodes||{}).length;
   if(!n&&!c){a.equal(p.status,'boundary_pending');continue}
   a.equal(p.status,'historical_reference');a.equal(p.date,'2011-01-01');a.equal(p.exactElectionDayBoundary,false);
   const geo=p.files.flatMap(x=>require('../'+x)),m=originalReferenceMatches(C,s,geo);a.equal(m.size,n);a.equal(C.shardCombinedReferences(s,geo).size,c+(p.wholeGroupOnlyReference?1:0));if(c){a.equal(e.code,'09007');a.equal(c,y===1997?6:5);a.equal(s.coverageScope,'matsu1997_2001_mayor_station_scope_corrected');}
   for(const [id,g] of m){const u=s.units.find(x=>x.id===id);a.equal(s.coverageScope==='matsu1997_2001_mayor_station_scope_corrected'?u.referenceMemberNames[0]:u.nameOfficial,g.nameOfficial);a.equal(u.unitType,'village');a.equal(u.historicalHouseholdVillageCode,g.id);a.equal(u.townCode,'source:'+g.townId);}
   a.equal(C.shardGeometrySelection(G,{...s,electionDate:'1998-01-01'}).status,'boundary_pending');actual+=n;
  }
  a.equal(actual,expected);
 }
});
