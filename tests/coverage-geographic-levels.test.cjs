const test=require('node:test');
const assert=require('node:assert/strict');
const {levelRows}=require('../history-coverage.js');

test('Partial village coverage is visible without closing the whole-contest gap',()=>{
 const scope={state:'missing',status:{votes:'missing',statistics:'missing',boundary:'unknown'},verifiedVillageReturns:{units:140,voteCells:420,statisticsFields:560,partialCoverage:true,mapRenderable:false}};
 const rows=levelRows('legislative',{byRecords:[{tickets:'verified',district:'第2选区',town:'verified'}]},[scope]);
 assert.deepEqual(rows.map(x=>x.key),['county','district','town','village']);
 assert.deepEqual(rows.map(x=>x.votes),['recorded','recorded','recorded','partial']);
 assert.equal(rows[3].stats,'partial');
 assert.equal(scope.status.votes,'missing');
 assert.equal(scope.verifiedVillageReturns.mapRenderable,false);
 scope.verifiedVillageReturns.statisticsFields=0;
 assert.equal(levelRows('mayor',{},[scope]).at(-1).stats,'missing');
 scope.status.votes='conflict';
 assert.equal(levelRows('mayor',{},[scope]).at(-1).votes,'conflict');
});
test('Only regional legislative and council races have district rows',()=>{
 for(const office of ['mayor','township','president','national-assembly','provincial-council','governor']){
  assert.deepEqual(levelRows(office,{},[]).map(x=>x.key),['county','town','village']);
 }
 assert.equal(levelRows('council',{},[])[1].key,'district');
 assert.equal(levelRows('legislative',{byRecords:[{district:'平地少数民族'}]},[]).length,3);
 const entry={regionView:{votes:5,stats:4,total:5},countyVoteView:{complete:8,total:8}};
 const rows=levelRows('legislative',entry,[]);
 assert.equal(rows[1].votes,'recorded');assert.equal(rows[1].stats,'partial');assert.equal(rows[2].votes,'unknown');
});
