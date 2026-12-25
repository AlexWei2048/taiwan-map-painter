const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(p)),reg=read('assets/village-geography.json');
for(const [o,b,n] of [['council','regional',6309],['council','plains',1947],['council','mountain',1298],['mayor','regional',3894]])test('2018 Tainan '+o+' '+b+' source totals and restored historical reference scope',()=>{
 const d=read('assets/village-elections/2018-'+o+'-'+b+'/67000.json'),m=d.historicalReferenceScope.unitCodes;
 assert.equal(d.units.length,649);assert.equal(d.units.reduce((s,u)=>s+u.votes.length,0),n);assert.equal(Object.keys(m).length,648);assert.equal(new Set(Object.values(m)).size,648);
 const plan=C.shardGeometrySelection(reg,d);assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);
 const matches=C.shardReferenceMatches(d,plan.files.flatMap(read));assert.equal(matches.size,649);
 for(const u of d.units){assert.equal(u.votes.reduce((a,b)=>a+b[1],0),u.statistics.valid_votes);assert.equal(u.statistics.valid_votes+u.statistics.invalid_votes,u.statistics.ballots_cast);if(u.sourceCode==='670003500014')assert.equal(matches.get(u.id)?.id,'67000350014');if(['670001400004','670003200016'].includes(u.sourceCode))assert.ok(matches.has(u.id))}
 if(o==='council'){const p=read('reports/research-handoffs/20261222-tainan-2018-three-ballots/printed-crosscheck.json')[o+'-'+b];assert.equal(p.expectedStations,1322);assert.equal(p.printedStations,1322);assert.equal(p.explicitSameStationGlyphVariants.length,6);assert.deepEqual(p.differences,[]);assert.deepEqual(p.villageDifferences,[])}
});
