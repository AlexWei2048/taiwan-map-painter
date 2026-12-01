'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const data=require('../assets/history-legislative-turnout-1998.json');
const sum=rows=>rows.reduce((acc,row)=>acc.map((v,i)=>v+row[i]),[0,0,0,0]);
test('1998 plains turnout agrees at township, county and national levels',()=>{
 const p=data.ballots.plains;
 assert.deepEqual(p.county['连江县'],[16,1,1,0]);
 assert.deepEqual(sum(Object.values(p.county)),p.national);
 for(const [county,profile] of Object.entries(p.county)) assert.deepEqual(sum(Object.values(p.town[county])),profile,county);
 const correction=data.audit.plains.reconciliations.find(x=>x.county==='连江县'&&x.field==='registered_voters');
 assert.equal(correction.original,8); assert.equal(correction.corrected,16);
 assert.equal(100*p.county['连江县'][1]/p.county['连江县'][0],6.25);
});
