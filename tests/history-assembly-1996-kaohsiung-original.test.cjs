'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const r=require('../sources/history-expansion/national-assembly-1996-kaohsiung-county-original-review.json'),regional=require('../sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json'),minority=require('../sources/history-expansion/national-assembly-1996-minority-raw-reconciled.json'),lists=require('../sources/history-expansion/national-assembly-1996-list-roster-staging.json');
test('1996 Kaohsiung county original images confirm 26 candidates, 12 winners and 27 town affiliations without duplicating votes',()=>{
 const o=C.earlyAssemblyCoverage({year:1996,regional,minority,lists},norm),before=JSON.stringify(regional),count=o.all.candidates,rows=o.all.townRows;
 C.assembly1996KaohsiungOriginalCoverage(o,r,regional,norm);assert.equal(o.all.candidates,count);assert.equal(o.all.townRows,rows);assert.equal(JSON.stringify(regional),before);
 const county=o.counties.find(x=>x.county===C.countyKey(norm('高雄縣'),1996));
 assert.equal(county.metrics.find(m=>m.label==='高雄县区域候选人正式清册逐人已核').complete,26);
 assert.equal(county.metrics.find(m=>m.label==='高雄县区域独立当选名册已核').complete,12);
 assert.equal(county.metrics.find(m=>m.label==='高雄县区域原表乡镇归属已核').complete,27);
 for(const change of [x=>x.districts[0].candidates[0].votes++,x=>x.districts[0].winners[0].name='错误',x=>x.districts[0].candidates[0].incumbent=false,x=>x.districts[0].scope[0]='错误']){const bad=structuredClone(r);change(bad);assert.throws(()=>C.assembly1996KaohsiungOriginalCoverage(o,bad,regional,norm));}
});
