const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const L=require('../history-legislative.js'),meta=require('../assets/history-legislative-candidates.js');
const R=require('../sources/history-expansion/research/1995-2001-legislative-incumbency-followup/review.json');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
test('five poll-day adjudications and two retained unknown original codes reach runtime',async()=>{
 for(const year of [1995,2001]){
 const raw=read('assets/history-legislative-'+year+'.json');
 // Load the previous runtime, not its uncorrected raw shard. The previous
 // metadata values are restored in an isolated child process before loading.
 const baseline=JSON.parse(require('node:child_process').execFileSync(process.execPath,['-e',`
 const fs=require('node:fs'),meta=require('./assets/history-legislative-candidates.js'),L=require('./history-legislative.js'),R=require('./sources/history-expansion/research/1995-2001-legislative-incumbency-followup/review.json');
 const year=Number(process.argv[1]);for(const r of R.findings.filter(x=>+x.candidacy_id.split(':')[1]===year))meta[year].candidates[r.candidacy_id][1]=r.current_main;
 L.load(year,async u=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(u.split('?')[0]))})).then(d=>console.log(JSON.stringify(d.candidacies.map(r=>[r.candidacy_id,r.votes,r.elected_official,r.incumbent_at_election])))).catch(e=>{console.error(e);process.exitCode=1});
 `,String(year)],{cwd:path.resolve(__dirname,'..'),encoding:'utf8',maxBuffer:16*1024*1024}));
 const snapshot=await L.load(year,async url=>({ok:true,json:async()=>read(url.split('?')[0])}));
 assert.deepEqual(snapshot.candidacies.map(r=>[r.candidacy_id,r.votes,r.elected_official]),baseline.map(r=>r.slice(0,3)));
 for(const e of R.findings.filter(x=>+x.candidacy_id.split(':')[1]===year)){
 const old=raw.candidacies.find(r=>r.candidacy_id===e.candidacy_id), actual=snapshot.candidacies.find(r=>r.candidacy_id===e.candidacy_id);
 assert.ok(old&&actual,e.candidacy_id);assert.equal(old.incumbent_at_election,null);assert.equal(meta[year].candidates[e.candidacy_id][1],e.determination);assert.equal(actual.incumbent_at_election,e.determination);const previous=baseline.find(r=>r[0]===e.candidacy_id);assert.ok(previous);assert.equal(previous[3],e.current_main);assert.equal(actual.votes,previous[1]);assert.equal(actual.elected_official,previous[2]);if(e.candidacy_id.endsWith(':郭素春'))assert.equal(actual.votes,32155);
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

for(const [name,script] of [['1995/1998 Kaohsiung original turnout 224 values','sources/history-expansion/research/1995-1998-kaohsiung-county-turnout/verify.cjs'],['1994 Lienchiang original registration and nine winners','sources/history-expansion/research/1994-lienchiang-council-denominators/verify.cjs']])test(name,()=>{require('node:child_process').execFileSync(process.execPath,[script],{cwd:path.resolve(__dirname,'..'),stdio:'pipe'});});
