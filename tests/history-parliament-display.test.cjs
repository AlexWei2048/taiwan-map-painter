'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('history-trends-ui.js','utf8');
const model=new Function(source.slice(source.indexOf('function parliamentModes('),source.indexOf('function applyParliamentMode('))+';return {parliamentModes,parliamentMode,parliamentModeTitle}')();
test('one seat display/export mode offers summary only for total legislature',()=>{
 assert.deepEqual(model.parliamentModes(true).map(([key])=>key),['chart','summary','full']);
 assert.deepEqual(model.parliamentModes(false).map(([key])=>key),['chart','full']);
 assert.equal(model.parliamentMode('summary',false),'full');
 assert.equal(model.parliamentMode('summary',true),'summary');
 assert.equal(model.parliamentMode('chart',false),'chart');
 assert.equal(model.parliamentMode('invalid',true),'full');
 assert.equal(model.parliamentModeTitle('summary'),'简洁统计');
 assert.match(source,/graph=parliamentDisplayGraph\(original,mode\)/);
 assert.match(source,/applyParliamentMode\(cards,format.value\)/);
 assert.match(source,/combinedParliamentGraph\(cards,conf,format.value,Number\(columns.value\)\)/);
 assert.doesNotMatch(source,/席次图显示内容/);
});
