'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('town-prediction-ui.js','utf8'),a=src.indexOf('function editableMapReturnTarget('),b=src.indexOf('function returnEditableMap(',a);
assert.ok(a>=0&&b>a);
const target=new Function(src.slice(a,b)+';return editableMapReturnTarget')();
test('Canvas township return preserves its layer and returns to all counties',()=>{
 const p={workspaceMode:'free',level:'towns',county:'台北市'};
 assert.deepEqual(target(p),{county:'',level:'towns'});
 assert.deepEqual(target(p,true),{county:'',level:'towns'});
 assert.equal(target({...p,county:'',level:'counties'},true),null);
});
test('Legacy nationwide prediction maps do not expose ineffective return actions',()=>{
 for(const [office,level] of [['mayor','counties'],['township','towns'],['council','council']]){
  const p={workspaceMode:'prediction',predictionOffice:office,predictionScale:'district',county:'',level};
  assert.equal(target(p),null);assert.equal(target(p,true),null);
  assert.deepEqual(target({...p,county:'台北市'},true),{county:'',level});
 }
});
test('Legacy mayor township map can return to its county-level result',()=>{
 const p={workspaceMode:'prediction',predictionOffice:'mayor',predictionScale:'overlay',county:'台北市',level:'towns'};
 assert.deepEqual(target(p),{county:'台北市',level:'counties'});
 assert.deepEqual(target(p,true),{county:'',level:'counties'});
 assert.equal(target({...p,workspaceMode:'history'}),null);
});

test('Village canvas return targets county before nation and preserves the village layer',()=>{const p={workspaceMode:'free',level:'villages',county:'台北市',villageTown:'63000010'};assert.deepEqual(target(p),{county:'台北市',level:'villages'});assert.deepEqual(target({...p,villageTown:''}),{county:'',level:'villages'});assert.deepEqual(target(p,true),{county:'',level:'villages'})});
