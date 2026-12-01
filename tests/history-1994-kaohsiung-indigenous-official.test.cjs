'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),L=require('../history-local.js');
test('1994 Kaohsiung combined indigenous official return corrects party labels without changing votes or winners',async()=>{
 const raw=JSON.parse(await fs.readFile('assets/history-local-1994.json','utf8'));
 const corrected=L.reconcile1994KaohsiungIndigenous(raw);
 const d=corrected.contests.find(x=>x.election_id==='1994-council'&&x.county_name==='高雄市'&&x.electorate==='indigenous');
 const a=corrected.candidacies.filter(x=>x.contest_id===d.contest_id),votes=Object.fromEntries(['中国国民党','无党籍'].map(p=>[p,a.filter(c=>c.party_name===p).reduce((n,c)=>n+c.votes,0)]));
 assert.deepEqual(votes,{'中国国民党':1224,'无党籍':481});assert.equal(a.find(x=>x.elected_official).candidate_name,'高玉生');
 assert.equal(a.length,6);assert.equal(a.filter(x=>x.elected_official).length,1);
 assert.deepEqual(a.map(x=>x.votes),raw.candidacies.filter(x=>x.contest_id===d.contest_id).map(x=>x.votes));
 assert.equal(a.find(x=>Number(x.ballot_number)===6).gender,'女');
 const rr=corrected.rows.filter(x=>x.type==='council'&&x.county==='高雄市'&&x.electorate==='indigenous'&&x.level==='district');
 assert.equal(rr.length,6);for(const r of rr)assert.equal(r.party,a.find(c=>Number(c.ballot_number)===Number(r.number)).party_name);
});
