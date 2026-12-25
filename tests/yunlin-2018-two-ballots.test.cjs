const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(p));
for(const [o,n] of [['council',4930],['township',1134]])test('2018 Yunlin '+o+' direct village returns and full official ODS replay',()=>{
 const d=read('assets/village-elections/2018-'+o+'-regional/10009.json'),proof=read('reports/research-handoffs/20261222-yunlin-2018-two-ballots/ods-crosscheck.json')[o],m=d.historicalReferenceScope.unitCodes;
 assert.equal(d.units.length,391);assert.equal(d.units.reduce((s,u)=>s+u.votes.length,0),n);assert.equal(Object.keys(m).length,375);assert.equal(new Set(Object.values(m)).size,375);
 const C=require('../history-village-core.js'); const reg=read('assets/village-geography.json');const plan=C.shardGeometrySelection(reg,d);assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);assert.equal(C.shardReferenceMatches(d,plan.files.flatMap(read)).size,378);
 assert.equal(proof.exact,557);assert.deepEqual(proof.differences,[]);assert.deepEqual(proof.missing,[]);
 for(const u of d.units){assert.equal(u.votes.reduce((a,b)=>a+b[1],0),u.statistics.valid_votes);assert.equal(u.statistics.valid_votes+u.statistics.invalid_votes,u.statistics.ballots_cast)}
});
