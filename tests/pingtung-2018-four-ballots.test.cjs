const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(p));
for(const [o,b,n,blanks] of [['council','regional',5888,319],['council','plains',1389,689],['council','mountain',1044,0],['township','regional',1186,10]])test('2018 Pingtung '+o+' '+b+' direct village returns and fixed original scope',()=>{
 const d=read('assets/village-elections/2018-'+o+'-'+b+'/10013.json'),p=read('reports/research-handoffs/20261222-pingtung-2018-four-ballots/printed-crosscheck.json')[o+'-'+b],m=d.historicalReferenceScope.unitCodes;
 assert.equal(d.units.length,463);assert.equal(d.units.reduce((s,u)=>s+u.votes.length,0),n);assert.equal(Object.keys(m).length,461);assert.equal(new Set(Object.values(m)).size,461);
 assert.equal(p.printedStations,689);assert.equal(p.expectedStations,689);assert.equal(p.blankCandidateNumberColumns.length,blanks);assert.deepEqual(p.differences,[]);assert.deepEqual(p.missing,[]);assert.deepEqual(p.villageDifferences,[]);
 const plan=C.shardGeometrySelection(read('assets/village-geography.json'),d);assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);assert.equal(C.shardReferenceMatches(d,read(plan.files[0])).size,461);
 for(const u of d.units){assert.equal(u.votes.reduce((a,b)=>a+b[1],0),u.statistics.valid_votes);assert.equal(u.statistics.valid_votes+u.statistics.invalid_votes,u.statistics.ballots_cast)}
});
