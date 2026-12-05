'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('../history-early-workspace.js');
test('early party badges avoid existing place names and previous badge boxes',()=>{
 const occupied=[[42,42,58,58]],fit=[0,0,100,100];
 for(let i=0;i<15;i++){
  const result=E.earlyBadgePlacement([50,50],20,15,occupied,fit,2);
  assert.ok(!occupied.some(b=>E.earlyRectOverlap(result.rect,b,2)));
  occupied.push(result.rect);
 }
});
test('crowded badge layout expands the full export viewport instead of overlapping or clipping',()=>{
 const fit=[0,0,100,100],occupied=[[0,0,100,100]];
 const first=E.earlyBadgePlacement([50,50],20,15,occupied,fit,2);
 assert.equal(first.outside,true);
 const second=E.earlyBadgePlacement([50,50],20,15,[...occupied,first.rect],fit,2);
 assert.ok(!E.earlyRectOverlap(first.rect,second.rect,2));
 const expanded=E.earlyExpandedFit(fit,[first.rect,second.rect],2);
 assert.ok(expanded[0]+expanded[2]>=second.rect[2]+2);
 assert.deepEqual(fit,[0,0,100,100]);
});
