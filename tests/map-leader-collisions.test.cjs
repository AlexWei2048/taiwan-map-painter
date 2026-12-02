'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('app.js','utf8'),source=s.slice(s.indexOf('function leaderIn('),s.indexOf('function mapOrthogonalLeader('));
const {mapLeaderSegmentConflict:conflict,mapLeaderRectIsClear:rectClear,mapLeaderClear:clear}=new Function(source+';return {mapLeaderSegmentConflict,mapLeaderRectIsClear,mapLeaderClear}')();
test('diagonal, perpendicular and close parallel leaders are checked accurately',()=>{
 assert.equal(conflict([[0,0],[10,10]],[[0,10],[10,0]]),true);
 assert.equal(conflict([[0,0],[10,10]],[[0,4],[4,8]]),false);
 assert.equal(conflict([[0,0],[10,0]],[[0,.5],[10,.5]]),true);
 assert.equal(conflict([[0,5],[10,5]],[[5,0],[5,10]]),true);
 assert.equal(conflict([[0,0],[10,0]],[[12,0],[20,0]]),false);
});
test('callout checks reject text and inset collisions without rejecting independent leaders',()=>{
 assert.equal(clear([[0,0],[10,10]],[],[[3,3,6,6]]),false);
 assert.equal(rectClear([3,3,6,6],[[[0,0],[10,10]]]),false);
 assert.equal(clear([[0,5],[10,5]],[],[],[[3,3,6,6]]),false);
 assert.equal(clear([[0,0],[10,0]],[[[0,8],[10,8]]],[[3,3,6,6]]),true);
});
