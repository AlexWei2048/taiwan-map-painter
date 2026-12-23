'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('history-by-election-ui.js','utf8');
const line=source.split('\n').find(l=>l.trim().startsWith('const frame=focus?'));
assert.ok(line,'extract by-election geographic frame');
const choose=new Function('focus','selected','f','county','counties','ctx','n',line+';return frame;');
const city={name:'屏东县',county:'屏东县',box:[0,0,100,150]},district={name:'琉球乡',county:'屏东县',box:[10,80,13,83]},town={name:'中福村',county:'屏东县',box:[10,81,11,82]},selected={county:'屏东县'};
test('selected by-election district and township scopes fit the actual contest geography',()=>{
 for(const level of ['district','town'])assert.deepEqual(choose(null,selected,district,city,[city],{level,county:'屏东县'},s=>s),[district]);
});
test('selected by-election county overview, source-missing geography and explicit town focus retain their correct scopes',()=>{
 assert.deepEqual(choose(null,selected,district,city,[city],{level:'county',county:'屏东县'},s=>s),[city]);
 assert.deepEqual(choose(null,selected,null,city,[city],{level:'district',county:'屏东县'},s=>s),[city]);
 assert.deepEqual(choose({feature:town},selected,district,city,[city],{level:'town',county:'屏东县'},s=>s),[town]);
 assert.deepEqual(choose(null,null,null,null,[city],{level:'county',county:'屏东县'},s=>s),[city]);
});
