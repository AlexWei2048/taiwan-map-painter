'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('workspace-ui.js','utf8'),t=fs.readFileSync('town-prediction-ui.js','utf8');
const src=s.slice(s.indexOf('function predictionDistrictComplete('),s.indexOf("$('nextPrediction').onclick="));
const run=new Function('state','predictionUsesVoteDisplay','predictionDisplayResult','predictionSummary','$',src+';return {predictionDistrictComplete,predictionNextUnfinished,syncPredictionNextButton}');
test('forecast next action stops after completion and uses the same completion criterion as progress',()=>{
 const state={predictionDisplay:'composition'},button={},h=run(state,()=>state.predictionDisplay!=='composition',d=>d.vote,d=>({status:d.done?'complete':'partial'}),()=>button),ds=[{done:true},{done:false}];
 assert.equal(h.predictionNextUnfinished(ds,h.predictionDistrictComplete),ds[1]);
 assert.equal(h.syncPredictionNextButton(ds,h.predictionDistrictComplete,'选区'),ds[1]);assert.equal(button.disabled,false);
 assert.equal(h.syncPredictionNextButton([ds[0]],h.predictionDistrictComplete,'选区'),null);assert.equal(button.disabled,true);assert.equal(button.textContent,'当前范围已全部完成');
 assert.equal(h.syncPredictionNextButton([],h.predictionDistrictComplete,'选区'),null);assert.equal(button.textContent,'暂无可填写选区');
 state.predictionDisplay='topVote';assert.equal(h.predictionDistrictComplete({vote:{partial:true}}),false);assert.equal(h.predictionDistrictComplete({vote:{partial:false}}),true);assert.equal(h.predictionDistrictComplete({}),false);
 state.predictionDisplay='candidateVote';assert.equal(h.predictionDistrictComplete({vote:{partial:true}}),true);
});
test('town forecast progress counts complete ties but not partial or missing votes',()=>{
 const state={predictionDisplay:'topVote'},complete=new Function('state','localMapResult',t.slice(t.indexOf('function localPredictionComplete('),t.indexOf('function localMapResult('))+';return localPredictionComplete')(state,d=>d);
 assert.equal(complete({status:'tie'}),true);assert.equal(complete({status:'winner',partial:false}),true);assert.equal(complete({status:'winner',partial:true}),false);assert.equal(complete({status:'missing'}),false);
});
