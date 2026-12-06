const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const L=require('../history-legislative.js'),meta=require('../assets/history-legislative-candidates.js');
const R=require('../sources/history-expansion/research/1995-2001-legislative-incumbency-followup/review.json');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
test('five poll-day adjudications and two retained unknown original codes reach runtime',async()=>{
 for(const year of [1995,2001]){
 const raw=read('assets/history-legislative-'+year+'.json');
 const snapshot=await L.load(year,async url=>({ok:true,json:async()=>read(url.split('?')[0])}));
 for(const e of R.findings.filter(x=>+x.candidacy_id.split(':')[1]===year)){
 const old=raw.candidacies.find(r=>r.candidacy_id===e.candidacy_id), actual=snapshot.candidacies.find(r=>r.candidacy_id===e.candidacy_id);
 assert.ok(old&&actual,e.candidacy_id);assert.equal(old.incumbent_at_election,null);assert.equal(meta[year].candidates[e.candidacy_id][1],e.determination);assert.equal(actual.incumbent_at_election,e.determination);assert.equal(actual.votes,old.votes);assert.equal(actual.elected_official,old.elected_official);
 const contest=snapshot.contests.find(c=>c.contest_id===actual.contest_id);
 const rows=snapshot.rows.filter(r=>r.electorate===contest.electorate&&r.name===actual.candidate_name&&Number(r.number)===Number(actual.ballot_number)&&r.district===contest.district_name);
 assert.ok(rows.length>0);assert.ok(rows.every(r=>r.incumbent===e.determination),e.candidacy_id);
 if(e.action==='retain_with_evidence')assert.equal(e.cec_incumbency_raw,'0');
 }}
 assert.equal(R.findings.filter(r=>r.action==='propose_change').length,5);
});
test('Kaohsiung five historical written scopes and 1998 results match runtime',()=>{require('node:child_process').execFileSync(process.execPath,['sources/history-expansion/research/1992-2004-kaohsiung-city-district-scope/verify.cjs'],{cwd:path.resolve(__dirname,'..'),stdio:'pipe'});});
test('2001 original Kaohsiung county paper table matches all 112 turnout values and 84 counts; existing city correction retained',async()=>{
 const convert=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const d=await L.load(2001,async url=>({ok:true,json:async()=>read(url.split('?')[0])}));
 const p=read('assets/history-legislative-turnout-2001.json').ballots.regional;
 const lines=fs.readFileSync(path.resolve(__dirname,'../sources/history-expansion/research/2001-kaohsiung-regional-counting-sources/county-printed-p8.csv'),'utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(','));
 assert.equal(lines.length,28);
 for(let i=0;i<lines.length;i++){const [area,...vals]=lines[i],v=vals.map(Number);assert.deepEqual(v.slice(0,4),i===0?p.county['高雄县']:p.town['高雄县'][convert(area)]);assert.equal(v[1],v[2]+v[3]);assert.equal(v[5],v[1]+v[4]);for(let j=0;j<3;j++){const n=j+17;const candidate=i===0?d.candidacies.find(r=>r.contest_id.includes(':regional:高雄县:')&&+r.ballot_number===n):d.rows.find(r=>r.electorate==='regional'&&r.county==='高雄县'&&r.level==='town'&&r.town===convert(area)&&+r.number===n);assert.ok(candidate);assert.equal(candidate.votes,v[6+j]);}}
 const city=d.rows.filter(r=>r.county==='高雄市'&&r.district==='高雄市第1选区'&&r.name==='林锦煌');assert.equal(city.find(r=>r.level==='town'&&r.town==='旗津区').votes,184);assert.equal(city.find(r=>r.level==='district').votes,4168);
});
