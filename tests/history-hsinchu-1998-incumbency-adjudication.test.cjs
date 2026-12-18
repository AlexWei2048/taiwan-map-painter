'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const L=require('../history-local.js'),raw=require('../assets/history-local-1998.json'),proof=require('../sources/history-expansion/research/20261211-1998-hsinchu-council-incumbency/evidence.json');
const fetcher=async url=>{const p=path.join(__dirname,'..',url.split('?')[0]);return {ok:fs.existsSync(p),status:fs.existsSync(p)?200:404,json:async()=>JSON.parse(fs.readFileSync(p,'utf8'))}};
test('1998 Hsinchu keep Zheng Meiqin and independently confirm Yu Tiandong, preserving original flags',async()=>{
 const loaded=await L.load(1998,fetcher),id='1998-council:新竹县:regional:第1选举区:7',other='1998-council:新竹县:regional:第8选举区:17';
 const cs=loaded.candidacies.filter(x=>x.contest_id.startsWith('1998-council:新竹县:'));
 for(const x of cs){const b=raw.candidacies.find(r=>r.candidacy_id===x.candidacy_id);assert.equal(x.votes,b.votes);assert.equal(x.elected_official,b.elected_official);assert.equal(x.party_name,b.party_name);assert.equal(x.incumbent_at_election,(x.candidacy_id===id||x.candidacy_id===other)?true:b.incumbent_at_election);}
 const c=cs.find(x=>x.candidacy_id===id);assert.equal(c.incumbent_at_election_original,false);assert.equal(c.incumbent_source.source_report,'sources/history-expansion/research/20261211-1998-hsinchu-council-incumbency/evidence.json');
 const yu=cs.find(x=>x.candidacy_id===other);assert.equal(yu.incumbent_at_election,true);assert.equal(yu.incumbent_at_election_original,false);
 assert.equal(yu.votes,3146);assert.equal(yu.incumbent_source.term_end,'1998-03-01');
 assert.equal(loaded.rows.find(r=>r.type==='council'&&r.level==='district'&&r.county==='新竹县'&&r.district==='第8选举区'&&String(r.number)==='17'&&r.name==='余添栋').incumbent,true);
 assert.equal(loaded.rows.find(r=>r.type==='council'&&r.county==='新竹县'&&r.district==='第1选举区'&&r.number==='7'&&r.name==='郑美琴').incumbent,true);
 assert.equal(proof.incumbencyReview[1].proposedValue,null);
});
