'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const verify=require('../scripts/by-election-chiayi-2006-workbook-audit.cjs');
const asset=require('../assets/historical-by-election-returns/2006-chiayi-city-village-results.json');
const source=require('../assets/historical-by-election-returns/2006-chiayi-city-legislative.json');
const formal=require('../assets/history-by-elections.json').contests.find(c=>c.id===asset.contestId);
test('official workbook and dated roster verify complete results and scope, never geometry',()=>{
 const r=verify.verify(formal,asset,source);
 a.equal(r.units,108);a.equal(r.voteCells,216);a.equal(r.statisticsFields,432);
 a.deepEqual(r.fields,['election_date_roster','original_returns','statistics']);a.equal(r.mapRenderable,false);
 const u=asset.units.find(x=>x.villageNameAsPrinted==='磚磘里');
 a.equal(u.villageOfficialCode,'10020020018');
 a.deepEqual(u.originalRowReferences.map(y=>y.id),[126,127,128]);
 for(const [town,count] of [['東區',53],['西區',55]])a.equal(asset.units.filter(row=>row.townNameAsPrinted===town).length,count);
});
test('reject stale roster, mismatched source group, duplicate rows, substituted precinct and sampling geometry',()=>{
 for(const alter of [
  d=>{d.source.risOfficialCodebooks[0].version='202006'},d=>{d.units[0].villageOfficialCode='10020010998'},
  d=>{d.units.find(x=>x.villageNameAsPrinted==='磚磘里').villageNameAsPrinted='磚窯里'},
  d=>{d.units[0].originalRowReferences[0].id=126},d=>{d.units.push(d.units[0])},d=>{d.mapRenderable=true},
 ]){const d=structuredClone(asset);alter(d);a.throws(()=>verify.verify(formal,d,source));}
 const original=structuredClone(source);
 original.rows.find(x=>x.station===126).votes1++;
 a.throws(()=>verify.verify(formal,asset,original),/逐行复算/);
});
