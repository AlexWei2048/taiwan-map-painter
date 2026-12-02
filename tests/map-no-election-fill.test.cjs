'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('app.js','utf8');
const start=source.indexOf('let fillColor=f=>'),end=source.indexOf('\nfunction counts()',start);
assert.ok(start>=0&&end>start);
function fill(noElection,overview){
 return new Function('noTownshipElection','townshipCountyOverview','state','NO_TOWNSHIP_ELECTION_COLOR','freeCountyOverview','councilCountyOverview','townshipCountyFill','predictionFill',source.slice(start,end)+';return fillColor({county:"台北市"})')(()=>noElection,()=>overview,{fillMode:'prediction'},'#ffffff',()=>false,()=>false,()=> '#edf1e9',()=> '#edf1e9');
}
test('An area without a township-chief election retains white fill at both county overview and town level',()=>{
 assert.equal(fill(true,true),'#ffffff');
 assert.equal(fill(true,false),'#ffffff');
 assert.equal(fill(false,true),'#edf1e9');
 assert.equal(fill(false,false),'#edf1e9');
});
