'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const r=n=>require('../sources/history-expansion/'+n+'.json'),roll=r('taitung-1990-local-winners-review');
const council=(e=roll)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,r('council-kaohsiung-1990-official'),r('council-taipei-1990-official'),r('penghu-1990-review'),r('keelung-1989-1990-profiles-review'),r('tainan-1989-and-1990-yearbook-review'),r('keelung-1990-council-winners-review'),e);
const township=(e=roll)=>C.township1990Coverage(r('township-taipei-1990-official'),r('township-yilan-1990-official'),undefined,r('penghu-1990-review'),e);
const city=(o,n='台东县')=>o.counties.find(x=>x.county===n);
test('Taitung district winners are separate from official 1990 candidate data and existing coverage',()=>{
 const src=council(null),o=council(),county=city(o);
 a.equal(county.status,'partial_verified');a.equal(county.rosterVerified,false);
 a.deepEqual(county.metrics,[{group:'identity',label:'台东县史所列议员当选人姓名',complete:30,total:30}]);
 a.deepEqual(county.taitung1990Chronicle.evidence.council.groups.map(g=>g.winners.length),[9,2,2,3,1,2,2,1,3,1,1,1,1,1]);
 for(const k of ['contests','candidates','towns','townRows']){a.equal(o.all[k],src.all[k]);a.equal(county[k],0);}
 a.deepEqual(city(o,'基隆市'),city(src,'基隆市'));a.deepEqual(city(o,'原台南市'),city(src,'原台南市'));
});
test('Taitung has 16 township entries but leaves one name explicitly unresolved',()=>{
 const src=township(null),o=township(),county=city(o);
 a.equal(county.rosterVerified,false);a.equal(county.metrics[0].complete,15);a.equal(county.metrics[0].total,16);
 const rs=county.taitung1990Chronicle.evidence.township.towns;
 a.deepEqual(rs.slice(-2),[{town:'綠島鄉',source_town:'綠島鎮',accepted_name:'李德良',source_name:'李德良',party_token:'國'},
  {town:'蘭嶼鄉',source_town:'蘭嶼鄉',accepted_name:null,source_name:'謝失明',party_token:'國'}]);
 a.equal(county.taitung1990Chronicle.evidence.corroboration.lanyu.officeholder_name,'謝朱明');
 for(const k of ['contests','candidates','towns','townRows']){a.equal(o.all[k],src.all[k]);a.equal(county[k],0);}
});
test('Reject wrong periods and silently promoted party, date, winner or geography in either view',()=>{
 for(const fn of [x=>x.date='1994-01-29',x=>x.council.groups[0].winners[0].formal_nomination='KMT',x=>x.council.groups[0].winners.pop(),
   x=>x.township.towns.at(-1).accepted_name='謝朱明',x=>x.township.towns.at(-2).town='綠島鎮']){
  const x=structuredClone(roll);fn(x);
  a.throws(()=>council(x),/台东县史名单/);a.throws(()=>township(x),/台东县史名单/);
 }
});
