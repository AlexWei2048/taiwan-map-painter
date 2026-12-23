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
 const e=r.regular.filter(x=>x.year===2002&&x.office==='council'&&x.partialStatisticsUnits);assert.ok(e.every(x=>x.status.statistics==='partial'&&x.status.votes==='partial_verified'));assert.equal(e.reduce((n,x)=>n+x.partialStatisticsUnits,0),3539);assert.equal(e.reduce((n,x)=>n+x.missingStatisticsCells,0),12830);
 const newlyAdmitted=e.filter(x=>x.ballot==='plains'&&['台北县','台中县'].includes(x.county));assert.equal(newlyAdmitted.length,2);assert.deepEqual(newlyAdmitted.map(x=>[x.county,x.partialStatisticsUnits,x.missingStatisticsCells]).sort(),[['台中县',174,624],['台北县',338,1139]].sort());
 const f=r.regular.filter(x=>x.year===1991&&x.office==='national-assembly'&&x.ballot==='regional'&&x.partialStatisticsUnits);assert.equal(f.length,1);assert.equal(f[0].partialStatisticsUnits,13);assert.equal(f[0].missingStatisticsCells,33);
 const t=r.regular.filter(x=>x.year===2001&&x.office==='legislative'&&['plains','mountain'].includes(x.ballot)&&x.county==='台北市'&&x.partialStatisticsUnits);assert.equal(t.length,2);assert.deepEqual(t.map(x=>[x.ballot,x.partialStatisticsUnits,x.missingStatisticsCells]).sort(),[['mountain',412,1236],['plains',372,1116]]);assert.ok(t.every(x=>x.status.statistics==='partial'&&x.status.votes==='partial'&&x.status.sources==='partial_verified'&&x.state==='partial'));
 assert.equal(r.summary.partialStatisticsUnits,11679);assert.equal(r.summary.missingStatisticsCells,39762);
});

