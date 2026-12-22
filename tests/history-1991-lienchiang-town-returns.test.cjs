const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const A=require('../history-candidate-archive.js'),E=require('../history-early-workspace.js'),n=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),proof=require('../sources/history-expansion/research/1991-lienchiang-assembly-local-returns/evidence.json'),features=require('../assets/village-history/2011-01-01/09007-whole-six-village-union-reference.json');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
async function parents(){return (await A.load1991(fetcher)).filter(r=>r.county==='連江縣'&&r.ballot==='regional').map(r=>({...r,county:n(r.county),name:n(r.name),party:n(r.party)}))}
test('four 1991 town returns carry exact original parent totals and no local seats',async()=>{
 const rows=await parents(),x=E.lienchiang1991TownData(proof,rows,features,n),g=E.overview(x.rows);
 assert.equal(x.rows.length,12);assert.deepEqual(x.towns.map(x=>x.name),['南竿乡','北竿乡','莒光乡','东引乡']);assert.equal(g.confirmed,0);assert.equal(g.listed,0);assert.equal(g.statistics.valid_votes.value,2415);assert.deepEqual(g.statistics.registered_voters,{value:3162,known:4,total:4,conflicts:0});assert.equal(g.statistics.ballots_cast.value,null);assert.equal(g.statistics.invalid_votes.value,null);assert.equal(g.turnout,null);
 assert.deepEqual(x.towns.map(t=>{const v=E.earlyVoteLead(x.rows.filter(r=>r.town===t.name));return [v.names[0],v.votes,t.exactElectionDayBoundary]}),[['杨绥生',854,false],['王慈官',347,false],['杨绥生',107,false],['杨绥生',198,false]]);
});
test('no substitution, partial geometry, apportioned turnout or county mismatch accepted',async()=>{
 const rows=await parents();for(const mutate of [p=>p.towns[2].registeredVoters=317,p=>p.registeredVoterSource.originalTownTotalVerified=false,p=>p.towns[0].ballotsCast=1333,p=>p.towns[1].candidateVotes[2]++,p=>p.county.validVotes=2414]){const q=structuredClone(proof);mutate(q);assert.throws(()=>E.lienchiang1991TownData(q,rows,features,n),/核验失败/)}
 const f=structuredClone(features);f.find(x=>x.wholeGroupOnly).memberIds.pop();assert.throws(()=>E.lienchiang1991TownData(proof,rows,f,n),/核验失败/);
});
