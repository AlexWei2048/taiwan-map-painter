const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const A=require('../history-candidate-archive.js'),E=require('../history-early-workspace.js'),n=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),proof=require('../reports/research-handoffs/20261223-hsinchu1991-three-district-map.json'),archive=require('../sources/history-expansion/research/1991-1996-assembly-hsinchu-city/integrated-reporting.json'),geo=require('../assets/village-history/2011-01-01/10018-three-district-reference.json');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
async function parents(){return (await A.load1991(fetcher)).filter(r=>r.county==='新竹市'&&r.ballot==='regional').map(r=>({...r,county:n(r.county),name:n(r.name),party:n(r.party)}))}
test('1991 Hsinchu three district reference maps preserve 18 affirmed candidate votes and 11 known statistics',async()=>{
 const m=E.hsinchu1991TownData(proof,archive,await parents(),geo,n),o=E.overview(m.rows);
 a.equal(m.rows.length,18);a.equal(m.towns.length,3);a.equal(m.rows.reduce((n,r)=>n+r.votes,0),135493);a.equal(o.listed,0);a.deepEqual(m.towns.map(t=>E.earlyVoteLead(m.rows.filter(r=>r.town===t.name))?.votes),[19510,16328,6844]);
 a.deepEqual([o.statistics.registered_voters.value,o.statistics.ballots_cast.value,o.statistics.invalid_votes.value],[207786,137964,2471]);a.deepEqual(o.statistics.valid_votes,{value:114859,known:2,total:3,conflicts:0});a.ok(m.rows.filter(r=>r.town==='香山区').every(r=>r.statistics.valid_votes===null));a.equal(m.rows.find(r=>r.town==='香山区'&&r.number===3).share,100*6844/20634);a.ok(m.towns.every(t=>t.exactElectionDayBoundary===false));
});
test('Hsinchu source replay, geometry and historical subtotal guards reject altered evidence',async()=>{
 const r=await parents();for(const change of [p=>p.towns[2].statistics.valid_votes=20634,p=>p.towns[1].rawTableVotes[0]=6839,p=>p.source.scans[0].sha256='bad']){const p=structuredClone(proof);change(p);a.throws(()=>E.hsinchu1991TownData(p,archive,r,geo,n),/核验失败/);}
 let f=structuredClone(geo);f[0].memberIds.pop();a.throws(()=>E.hsinchu1991TownData(proof,archive,r,f,n),/核验失败/);let b=structuredClone(archive);delete b.independent20261223;a.throws(()=>E.hsinchu1991TownData(proof,b,r,geo,n),/核验失败/);
});
