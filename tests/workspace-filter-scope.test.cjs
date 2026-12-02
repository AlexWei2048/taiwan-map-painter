'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('workspace-categories.js','utf8'),source=s.slice(s.indexOf(' const baseKeys='),s.indexOf(' function notify()'));
const {sameBase,forGroup}=new Function(source+';return {sameBase,forGroup}')();
const base={office:'council',year:2022,county:'台北市',level:'town',metric:'share',electorate:'regional',focus:'district:regional|第1选区',townFocus:'北投区',view:'overview',scope:'town',overviewCounty:'台北市',overviewArea:'北投区'};
test('same election and district still require restoration when township focus differs',()=>{
 assert.equal(sameBase(base,{...base}),true);
 assert.equal(sameBase(base,{...base,townFocus:'士林区'}),false);
 assert.equal(sameBase(base,{...base,focus:''}),false);
 assert.equal(sameBase(base,{...base,townFocus:''}),false);
});
test('cross-workspace navigation preserves shared filters and removes view-only settings',()=>{
 const trend=forGroup(base,'analysis');
 assert.equal(trend.view,'trends');assert.equal(trend.townFocus,base.townFocus);
 assert.equal(trend.scope,undefined);assert.equal(trend.overviewArea,undefined);assert.equal(trend.overviewCounty,undefined);
 const map=forGroup({...trend,years:'2014,2018,2022',analysis:'seats'},'history');
 assert.equal(map.view,'map');assert.equal(map.years,undefined);assert.equal(map.analysis,undefined);assert.equal(map.townFocus,base.townFocus);
 assert.equal(base.scope,'town');
});
