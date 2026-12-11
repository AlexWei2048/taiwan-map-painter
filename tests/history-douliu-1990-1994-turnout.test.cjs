const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const H=require('../history-coverage.js');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))});
const a=require('../sources/history-1994-township.json'),asset=require('../assets/history-local-1994.json'),q=require('../reports/1994-township-backfill-queue.json');
test('1994 Douliu four official statistics are partial evidence only',()=>{
 assert.deepEqual(a.partial_counties,asset.partialTownshipReturns);
 const groups=a.partial_counties.filter(x=>x.county==='雲林縣');
 const p=groups.flatMap(x=>x.profiles||[]).filter(x=>x.town==='斗六市');
 assert.equal(p.length,1);
 assert.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>p[0][k]),[59888,47737,46483,1254]);
 assert.equal(p[0].valid_votes+p[0].invalid_votes,p[0].ballots_cast);
 assert.equal(p[0].winner_name,'楊鎮文');
 const w=groups.flatMap(x=>x.winners||[]).filter(x=>x.town==='斗六市');
 assert.equal(w.length,1);assert.equal(w[0].name,'楊鎮文');assert.equal(w[0].votes,null);
 assert(!asset.contests.some(c=>c.election_id==='1994-township'&&c.district_name_official==='斗六市'));
 const t=q.tasks.find(x=>x.county==='雲林縣'&&x.town==='斗六市');
 assert.equal(t.status,'missing_complete_candidate_returns');assert(t.known.includes('complete_turnout_profile'));
 assert(t.partial_archive_indices.some(i=>a.partial_counties[i].profiles?.some(v=>v.town==='斗六市')));
});
test('1990 Douliu independently reported turnout and winner reach early archive, not a complete contest',async()=>{
 const r=await H.loadEarlyLocalCoverage('township',1990,undefined,fetcher),c=r.counties.find(x=>x.county==='云林县');
 assert(c);assert.notEqual(c.status,'complete');
 const section=c.centralEarlySections.find(x=>x.title==='1990斗六市长选举概况');
 assert.deepEqual(section.rows,[['斗六市','李延敬',3,56384,42805,41850,955,'75.92%']]);
 assert(c.metrics.some(x=>x.label==='斗六市四项投票统计'&&x.complete===4&&x.total===4));
});
