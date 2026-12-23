'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const r=f=>JSON.parse(fs.readFileSync(f)),v=require('../history-village-core.js');
test('Changhua four covered ODS cells complete verified single-village rows without moving Fenyuan',()=>{
 const p=r('sources/villages/changhua-2026-indigenous-covered-cells-followup/covered-addenda.json');
 const ref=r('assets/village-history/2026-11-26-council-canonical/10007.json'), geog=r('assets/village-geography.json');
 for(const [b,count,whole] of [['plains',408,26],['mountain',425,25]]){
  const s=r('assets/village-elections/2026-council-'+b+'/10007.json');
  A.equal(s.units.length,count+whole);A.equal(v.shardCombinedReferences(s,ref).size,whole);
  A.equal(v.shardReferenceMatches(s,ref).size,count);
  A.equal(v.shardGeometrySelection(geog,s).exactElectionDayBoundary,false);
  for(const row of p[b]){
   const u=s.units.find(x=>x.townOfficial===row.town&&x.nameOfficial===row.village);
   A.ok(u); A.deepEqual(u.statistics,row.statistics);
   A.equal(row.coveredCells.length,1);A.equal(row.coveredCells[0].coveredRow,row.coveredCells[0].anchorRow+1);
  }
  A.ok(!s.units.some(x=>x.stationIds.includes('0247')));
 }
});
