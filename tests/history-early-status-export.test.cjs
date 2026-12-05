'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),W=require('../history-workspace.js'),E=require('../history-early-workspace.js');
test('archive map statuses distinguish absent records from unusable recorded results',()=>{
 assert.equal(E.earlyMapStatus([],false),'missing');
 assert.equal(E.earlyMapStatus([{votes:null}],false),'partial');
 assert.equal(E.earlyMapStatus([{votes:0}],true),'result');
 assert.deepEqual(E.earlyStatusEntries(['result','partial','partial','missing']).map(s=>s.status),['missing','partial']);
 assert.notEqual(E.earlyStatusEntries(['missing','partial'])[0].color,E.earlyStatusEntries(['missing','partial'])[1].color);
 assert.deepEqual(E.earlyStatusEntries(['result']),[]);
});
test('historical image export uses complete fitted view without modifying live viewport',()=>{
 const fit=[-20,-10,900,680],zoom='200 200 100 80';
 assert.equal(E.earlyExportViewBox(fit,zoom),'-20 -10 900 680');
 assert.equal(E.earlyExportViewBox(null,zoom),zoom);
 assert.equal(E.earlyExportViewBox([0,0,0,100],zoom),zoom);
 assert.deepEqual(fit,[-20,-10,900,680]);
});
test('partial count is visible even when compact side rail hides explanations',()=>{
 const model={registeredVoters:100,ballotsCast:80,turnout:80,validVotes:75,invalidVotes:5,partial:{registeredVoters:'1/2区',turnout:'资料不完整'}};
 const cards=W.overviewCards(model);
 assert.equal(cards[0].value,'100（部分）');assert.equal(cards[2].value,'暂无资料');
 assert.equal(W.overviewCards({registeredVoters:0})[0].value,'0');
});
