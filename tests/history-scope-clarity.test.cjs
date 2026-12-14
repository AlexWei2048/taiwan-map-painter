'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-core.js'),W=require('../history-workspace.js'),fs=require('node:fs');
test('Missing-stat notice checks actual ballot groups instead of an intentionally absent aggregate',()=>{
 const group={registeredVoters:100,ballotsCast:80,validVotes:75,invalidVotes:5},o={separateBallots:true,turnoutGroups:[{...group,electorate:'regional'},{...group,electorate:'party'}],registeredVoters:null,ballotsCast:null,validVotes:null,invalidVotes:null};
 assert.deepEqual(W.overviewMissingStats(o),[]);assert.deepEqual(W.overviewMissingStats({...o,turnoutGroups:[group,{...group,invalidVotes:null}]}),['无效票']);assert.deepEqual(W.overviewMissingStats({...o,turnoutGroups:[group,{...group,partial:{validVotes:'待核'}}]}),['有效票']);
 assert.deepEqual(W.overviewMissingStats({registeredVoters:0,ballotsCast:0,validVotes:0,invalidVotes:0}),[]);
});
test('County overview never shows candidate totals for a non-election or borrows the national data',()=>{
 const snap={"schemaVersion":2,"year":1994,"elections":[{"election_id":"1994-township","office":"township","year":1994},{"election_id":"1994-mayor","office":"mayor","year":1994}],"contests":[{"contest_id":"t1","election_id":"1994-township","county_id":"a","county_name":"甲县","district_name":"甲乡","electorate":"regional","seats":1},{"contest_id":"m1","election_id":"1994-mayor","county_id":"b","county_name":"乙市","district_name":"乙市","electorate":"regional","seats":1}],"candidacies":[]};
 const x=W.overviewRegionData(C.index(snap),{year:1994,office:'township',scope:'county',county:'乙市'});
 assert.equal(x.noElection,true);assert.equal(x.overview.hidePeopleMetrics,true);assert.equal(W.overviewCards(x.overview).some(c=>c.group==='people'),false);
 assert.equal(W.overviewRegionData(C.index(snap),{year:1994,office:'township',scope:'county',county:'丙市'}),null);
 const selection={year:1994,office:'township',county:'乙市',level:'town'};
 const target=W.focusedOverviewTarget(C.index(snap),selection,{county:'乙市',scale:'town',townFocus:'不存在乡镇'});
 assert.deepEqual(target,{scope:'county',county:'乙市',area:''});
 assert.equal(W.overviewRegionData(C.index(snap),{...selection,...target}).noElection,true);
 const src=fs.readFileSync('history-workspace.js','utf8');assert.match(src,/if\(state\.county\)\{\s*const target=sidebarOverviewTarget\(\);\s*return overviewRegionData\(indexed,\{\.\.\.state,\.\.\.target\}\)/);
});
test('Both overview shortcuts navigate to the overview and both CSV controls disclose complete-scope export',()=>{
 for(const path of ['map-workspace-layout.js','history-by-election-ui.js'])assert.match(fs.readFileSync(path,'utf8'),/查看选举概况 ↓/);
 for(const path of ['history-workspace.js','history-by-election-ui.js'])assert.match(fs.readFileSync(path,'utf8'),/不受候选人搜索、政党筛选或分页影响/);
});

test('Known non-election outside a split-cycle mayor directory displays one applicable status rather than missing statistics',()=>{const s={schemaVersion:2,year:2005,elections:[{election_id:'2005-township',office:'township',year:2005}],contests:[],candidacies:[]};const x=W.overviewRegionData(C.index(s),{year:2005,office:'township',scope:'county',county:'台北市'});assert.equal(x.noElection,true);assert.equal(x.overview.notHeld,true);assert.equal(x.result.contests.length,0);assert.deepEqual(W.overviewCards(x.overview).map(c=>c.value),['当批未举行选举']);assert.deepEqual(W.overviewCharts(x.overview),[]);assert.deepEqual(W.overviewMissingStats(x.overview),[]);assert.equal(W.overviewRegionData(C.index(s),{year:2005,office:'township',scope:'county',county:'未知县'}),null);});
test('Shared data rail preserves metric text and offers secondary missing details',()=>{const src=fs.readFileSync('map-workspace-layout.js','utf8'),start=src.indexOf(' function metricCardState('),end=src.indexOf(' function decorateMetrics(',start),state=new Function(src.slice(start,end)+';return metricCardState')();assert.deepEqual(state('选举状态','当批未举行选举','scope'),{isRate:false,primary:true,unknown:false,separate:false});assert.equal(state('有效票','暂无资料','ballots').unknown,true);assert.equal(state('有效票','0','ballots').unknown,false);assert.equal(state('投票率','暂无资料','participation',true).separate,true);assert.match(src,/if\(!primary&&!separate\)extra=true/);assert.doesNotMatch(src,/strong\.textContent='—'/);});


test('Council category absence requires a full known county directory, not missing votes',()=>{
 const snapshot={year:2026,completeness:'full',elections:[{office:'council',election_id:'c'}],contests:[{election_id:'c',county_name:'甲县',electorate:'regional'},{election_id:'c',county_name:'乙县',electorate:'mountainIndigenous'}]};
 const status=(patch={},county='甲县',electorate='mountain')=>C.councilCategoryStatus({snapshot:{...snapshot,...patch},county,electorate});
 assert.equal(status(),'not-held');assert.equal(status({},'甲县','regional'),'held');assert.equal(status({},'乙县','mountain'),'held');assert.equal(status({},'甲县','all'),'held');assert.equal(status({},'未知县'),'unverified');
 assert.equal(status({completeness:'partial'}),'unverified');assert.equal(status({elections:[{office:'council',election_id:'c',coverage:'partial'}]}),'unverified');assert.equal(status({year:1994}),'unverified');assert.equal(status({contests:[]}),'unverified');
 const src=fs.readFileSync('app.js','utf8');assert.match(src,/'no-election':\{label:'无该类型选举',fill:'#ffffff'\}/);assert.match(src,/'no-category':\{label:'该类型选举范围待核'/);assert.doesNotMatch(src,/未收录该类别选区/);
});


test('Historical council scope uses reviewed legal directories independently of missing results',()=>{
 const evidence=require('../reports/council-category-scope-audit-20261211.json');
 for(const [year,counties] of Object.entries(evidence.countyCategories))for(const [county,categories] of Object.entries(counties)){
  const snapshot={year:Number(year),elections:[{office:'council',election_id:'c'}],contests:[]};
  for(const electorate of ['regional','plains','mountain','indigenous'])assert.equal(C.councilCategoryStatus({snapshot,county,electorate}),categories.includes(electorate)?'held':'not-held',year+' '+county+' '+electorate);
  assert.equal(C.councilCategoryStatus({snapshot,county,electorate:'minority'}),categories.some(e=>e!=='regional')?'held':'not-held');
 }
 const snap={year:1994,elections:[{office:'council',election_id:'c'}],contests:[]};
 for(const county of ['台北县','桃园县']){assert.equal(C.councilCategoryStatus({snapshot:snap,county,electorate:'indigenous'}),'not-held');assert.equal(C.councilCategoryStatus({snapshot:snap,county,electorate:'mountain'}),'held');}
 for(const county of ['苗栗县','高雄县']){
  assert.equal(C.councilCategoryStatus({snapshot:snap,county,electorate:'mountain'}),'held');
  assert.equal(C.councilCategoryStatus({snapshot:snap,county,electorate:'indigenous'}),'not-held');
  assert.equal(C.councilCategoryStatus({snapshot:{...snap,elections:[]},county,electorate:'mountain'}),'unverified');
 }
 assert.equal(C.councilCategoryStatus({snapshot:snap,county:'高雄县',electorate:'plains'}),'not-held');
 assert.equal(evidence.remaining1994Count,0);
 assert.equal(evidence.categoryAnomaly1994.status,'scope_adjudicated_held_classification_migration_pending');
 assert.equal(C.councilCategoryStatus({snapshot:snap,county:'金门县',electorate:'regional'}),'held');
 assert.equal(C.councilCategoryStatus({snapshot:snap,county:'金门县',electorate:'plains'}),'not-held');
 assert.equal(C.councilCategoryStatus({snapshot:{...snap,contests:[{election_id:'c',county_name:'金门县',electorate:'plains'}]},county:'金门县',electorate:'plains'}),'held');
});
