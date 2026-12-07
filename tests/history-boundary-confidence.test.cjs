'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-core.js'),L=require('../history-legislative.js'),fs=require('node:fs');
test('Unverified historical geometry cannot be treated as a verified administrative outline',()=>{
 for(const q of ['county-fallback','incomplete','cross-year','town-split'])assert.equal(C.historicalBoundaryStatus({historicalBoundaryQuality:q}),'unresolved');
 assert.equal(C.historicalBoundaryStatus({unresolvedHistorical:true}),'unresolved');assert.equal(C.historicalBoundaryStatus({historicalBoundaryQuality:'modern-outline'}),'approximate');assert.equal(C.historicalBoundaryStatus({historicalBoundaryNote:'现行轮廓'}),'approximate');assert.equal(C.historicalBoundaryStatus({}),'');
});
test('Old district fallback and cross-year membership remain separate from source-verified legal scope',()=>{
 const target={"year":1992,"rows":[{"electorate":"regional","level":"district","county":"甲县","district":"第1选举区"}]},reference={"year":1995,"rows":[{"electorate":"regional","level":"town","county":"甲县","district":"第1选举区","town":"乙乡"}]},map={"towns":[{"id":"t","county":"甲县","name":"乙乡","d":"M0,0L1,0L1,1Z","box":[0,0,1,1]}],"counties":[{"id":"c","county":"甲县","name":"甲县","d":"M0,0L2,0L2,2Z","box":[0,0,2,2]}]};
 assert.equal(C.historicalBoundaryStatus(L.districtGeometry(target,reference,map)[0]),'unresolved');assert.equal(C.historicalBoundaryStatus(L.districtGeometry({...target,year:1995},reference,map)[0]),'approximate');
 assert.equal(C.historicalBoundaryStatus(L.districtGeometry(target,reference,{...map,towns:[]})[0]),'unresolved');
 const actual={...target,verifiedRegionalScopes:[{county:'甲县',district:'第1选举区',source:'official',towns:['乙乡'],wholeCounty:true}]};assert.equal(C.historicalBoundaryStatus(L.districtGeometry(actual,reference,map)[0]),'approximate');
});
test('Shared historical map status, hover and exported legend distinguish boundaries from returns',()=>{
 const src=fs.readFileSync('history-2022.js','utf8');assert.match(src,/historicalBoundaryStatus\(feature\)==='unresolved'/);assert.match(src,/斜线：历史范围或边界待核；不表示选举结果缺失/);assert.match(src,/历史轮廓为近似重建，并非当届精确测绘边界/);assert.match(src,/当选及得票资料请查结果表/);assert.match(src,/行政区范围口径：/);
});

test('By-election maps do not paint a fallback county or unresolved district as a legal constituency',()=>{const src=fs.readFileSync('history-by-election-ui.js','utf8');assert.match(src,/f:boundary==='unresolved'\?null:f/);assert.match(src,/historicalBoundaryStatus\(base\)!=='unresolved'/);assert.match(src,/点位仅为位置示意，不表示票表缺失/);assert.match(src,/行政区轮廓为近似重建/);const scope=src.slice(src.indexOf(' function scopeShape('),src.indexOf(' async function regional('));const make=new Function('HistoryCore','findTown','bounds',scope+';return scopeShape')({historicalBoundaryStatus:C.historicalBoundaryStatus,mergePaths:xs=>xs.join(' ')},(a,c,n)=>a.towns.find(t=>t.name===n),()=>[0,0,2,2]);const a={towns:[{id:1,name:'甲乡',d:'M0,0Z'},{id:2,name:'乙乡',d:'M1,1Z',unresolvedHistorical:true}]};assert.equal(C.historicalBoundaryStatus(make({county:'甲县',district:'第1选区'},a,['甲乡'])),'approximate');assert.equal(C.historicalBoundaryStatus(make({county:'甲县',district:'第1选区'},a,['甲乡','乙乡'])),'unresolved');assert.equal(make({county:'甲县',district:'第1选区'},a,['丙乡']),null);});
