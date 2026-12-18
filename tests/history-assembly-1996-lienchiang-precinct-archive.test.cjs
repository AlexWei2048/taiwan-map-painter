'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const assembly=require('../history-assembly-1996.js');
const archive=require('../assets/historical-election-returns/1996-lienchiang-national-assembly-regional.json');
test('1996 Lienchiang precinct file is offered only for the county regional result',()=>{
 const query={year:1996,office:'national-assembly',ballot:'regional',county:'连江县',scope:'county'};
 assert.deepEqual(assembly.regionalPrecinctDownload(query),{count:7,path:'assets/historical-election-returns/1996-lienchiang-national-assembly-regional.json',label:'下载连江县逐所原表数据（JSON）'});
 for(const change of [{scope:'town'},{scope:'district'},{county:''},{county:'金门县'},{year:1998},{office:'legislative'},{ballot:'plains'},{ballot:'mountain'},{ballot:'national'},{ballot:'overseas'}])assert.equal(assembly.regionalPrecinctDownload({...query,...change}),null);
});
test('seven original groups reconcile by town and at county; no allocation or ticket controls',()=>{
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 const roll=rows=>[...fields.map(f=>rows.reduce((n,r)=>n+r[f],0)),...archive.candidates.map((_,i)=>rows.reduce((n,r)=>n+r.votes[i],0))];
 const originals={'南竿鄉':[2239,1665,1650,15,429,17,468,736],'北竿鄉':[755,488,479,9,106,8,155,210],'莒光鄉':[376,169,165,4,57,3,55,50],'東引鄉':[424,300,295,5,77,1,122,95]};
 assert.equal(archive.precincts.length,7);
 assert.equal(new Set(archive.precincts.map(r=>r.station)).size,7);
 for(const row of archive.precincts){
  assert.equal(row.scope,'combined-settlements-as-printed');
  assert.ok(row.villagesAsPrinted.length>1);
  assert.equal(row.valid_votes+row.invalid_votes,row.ballots_cast);
  assert.equal(row.votes.reduce((a,b)=>a+b,0),row.valid_votes);
 }
 assert.equal(archive.precincts.flatMap(r=>r.villagesAsPrinted).length,22);
 for(const [town,expected] of Object.entries(originals))assert.deepEqual(roll(archive.precincts.filter(r=>r.townAsPrinted===town)),expected);
 assert.deepEqual(roll(archive.precincts),[3794,2622,2589,33,669,29,800,1091]);
 assert.doesNotMatch(JSON.stringify(archive),/issued_not_cast|领票未投|已領未投/);
});
