'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),C=require('../history-core.js'),W=require('../history-workspace.js');
const winner=(id,p='甲党')=>({candidacy_id:id,candidate_name:id,party_name:p,elected_official:true,votes:100});
const c1={contest_id:'c1',election_id:'e',electorate:'regional',seats:2},c2={...c1,contest_id:'c2',seats:1};
test('Seat coverage cannot reconcile by cancellation across constituencies',()=>{
 assert.deepEqual(C.seatCoverage([{expected:2,known:1},{expected:1,known:2}]),{known:3,expected:3,complete:false});
 assert.equal(C.seatCoverage([{expected:2,known:2,partyComplete:false}],{requireParty:true}).complete,false);
 assert.equal(C.seatCoverage([{expected:2,known:2,partyComplete:false}]).complete,true);
 assert.equal(C.seatCoverage([{expected:null,known:1}]).expected,null);
 assert.equal(C.seatCoverage([{expected:2,known:2}],{scopeComplete:false}).complete,false);
 assert.equal(C.contestSeatBlock(c1,[winner('a'),winner('a')]).flagsComplete,false);
 assert.equal(C.contestSeatBlock(c1,[winner('a'),{...winner('b'),elected_official:null}]).flagsComplete,false);
});
test('Partial official winners stay visible without an elected-person ratio or total claim',()=>{
 const summaries=[C.contestSummary(c1,[winner('a')]),C.contestSummary(c2,[winner('b'),winner('c')])],o=C.overview({selection:{office:'council'},summaries,contests:[c1,c2],candidacies:summaries.flatMap(q=>q.candidacies)});
 assert.equal(o.electedCount,3);assert.equal(o.seatCoverage.complete,false);assert.equal(o.peopleComparison,false);
 assert.equal(W.overviewCards(o).find(x=>x.label==='已收录当选人数').value,'3（部分）');assert.equal(W.overviewCharts(o).some(x=>x.type==='candidates'),false);
});
test('Legislative nationwide total is not enough when the direct seat blocks do not reconcile',()=>{
 const src={year:2024,elections:[{election_id:'e',office:'legislative'}],contests:[c1,c2],candidacies:[{...winner('a'),contest_id:'c1'},{...winner('b'),contest_id:'c2'},{...winner('c'),contest_id:'c2'}]};
 assert.equal(C.allLegislativeSeats(src,{matchesOfficial:true,parties:[{party:'乙党',seats:110}]}).complete,false);
});
test('Council map uses independent legal seats for each district rather than an offsetting county total',()=>{
 const src=fs.readFileSync('history-2022.js','utf8'),part=src.slice(src.indexOf(' const councilCoverageMemo='),src.indexOf(' function historicalStatus(feature)'));
 const model=new Function('HistoryCore',`const county='',districtMetadata=[{county:'甲县',electorate:'regional',number:1,seats:2},{county:'甲县',electorate:'regional',number:2,seats:1}],norm=String,councilAccept=()=>true,districtFocus=()=>'',historyOverview=()=>true,allCouncil=()=>false,featureKey=()=>'';${part};return councilFeatureSeatCoverage({county:'甲县'},{regions:new Map([['甲县|regional|1',{seatCount:1,partyCounts:new Map([['甲党',1]])}],['甲县|regional|2',{seatCount:2,partyCounts:new Map([['乙党',2]])}]])});`)(C);
 assert.deepEqual(model,{known:3,expected:3,complete:false});
});
