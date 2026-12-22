const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('1992 partial printed values retain independently verified vote data and exact outstanding field tasks',()=>{
 const r=read('reports/village-evaluation.json'),a=r.regular.filter(x=>x.year===1992&&x.office==='legislative'&&x.ballot==='regional'&&x.partialStatisticsUnits);
 assert.equal(a.length,7);assert.ok(a.every(x=>x.status.statistics==='partial'&&x.status.votes==='partial_verified'&&x.state==='partial'));
 assert.equal(a.reduce((n,x)=>n+x.partialStatisticsUnits,0),2594);assert.equal(a.reduce((n,x)=>n+x.missingStatisticsCells,0),7548);
 const q=read('reports/village-backfill-queue.json').tasks.filter(x=>x.year===1992&&x.office==='legislative'&&x.fields.some(k=>k.startsWith('village_statistics:')));
 assert.equal(q.length,116);assert.equal(q.filter(x=>x.fields.includes('village_statistics:ballots_cast')).length,116);assert.equal(q.filter(x=>x.fields.includes('village_statistics:invalid_votes')).length,116);assert.equal(q.filter(x=>x.fields.includes('village_statistics:registered_voters')).length,99);assert.ok(q.every(x=>!x.fields.includes('remaining_village_returns')));
 const c=r.regular.filter(x=>x.year===1998&&x.office==='council'&&x.partialStatisticsUnits);assert.ok(c.every(x=>x.status.statistics==='partial'&&x.status.votes==='partial_verified'));assert.equal(c.reduce((n,x)=>n+x.partialStatisticsUnits,0),3065);assert.equal(c.reduce((n,x)=>n+x.missingStatisticsCells,0),10915);
 const d=r.regular.filter(x=>x.year===2005&&x.office==='council'&&x.partialStatisticsUnits);assert.ok(d.every(x=>x.status.statistics==='partial'&&x.status.votes==='partial_verified'));assert.equal(d.reduce((n,x)=>n+x.partialStatisticsUnits,0),1684);assert.equal(d.reduce((n,x)=>n+x.missingStatisticsCells,0),6084);
 const e=r.regular.filter(x=>x.year===2002&&x.office==='council'&&x.partialStatisticsUnits);assert.ok(e.every(x=>x.status.statistics==='partial'&&x.status.votes==='partial_verified'));assert.equal(e.reduce((n,x)=>n+x.partialStatisticsUnits,0),3027);assert.equal(e.reduce((n,x)=>n+x.missingStatisticsCells,0),11067);
 const f=r.regular.filter(x=>x.year===1991&&x.office==='national-assembly'&&x.ballot==='regional'&&x.partialStatisticsUnits);assert.equal(f.length,1);assert.equal(f[0].partialStatisticsUnits,13);assert.equal(f[0].missingStatisticsCells,33);
 assert.equal(r.summary.partialStatisticsUnits,10383);assert.equal(r.summary.missingStatisticsCells,35647);
});

