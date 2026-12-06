// Run from repo root: node <script>. Checks current runtime, not a raw shard.
const fs=require('node:fs'), assert=require('node:assert/strict'), path=require('node:path');
const load=require(path.resolve('history-legislative.js')).load;
const convert=require(path.resolve('assets/opencc.js')).Converter({from:'t',to:'cn'});
const fetchJSON=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(url.split('?')[0],'utf8'))});
const geography=JSON.parse(fs.readFileSync(path.join(__dirname,'district-scope.json'),'utf8'));
const votes=fs.readFileSync(path.join(__dirname,'official-1998-regional-results.csv'),'utf8').trim().split('\n').slice(1).map(x=>x.split(','));
(async()=>{
 const data=Object.fromEntries(await Promise.all([...new Set(geography.map(g=>g.year))].map(async y=>[y,await load(y,fetchJSON)])));
 for(const year of Object.keys(data)){
  const records=geography.filter(g=>g.year===Number(year));
  const coverage=records.flatMap(g=>g.historical_admin_members_raw);
  assert.equal(coverage.length,11); assert.equal(new Set(coverage).size,11);
  for(const g of records){
   const contest=data[year].contests.find(c=>c.contest_id===g.contest_id); assert.ok(contest);
   const actual=new Set(data[year].rows.filter(r=>r.electorate==='regional' && r.level==='town' && r.county===contest.county_name && r.district===contest.district_name).map(r=>r.town));
   assert.deepEqual([...actual].sort(),g.historical_admin_members_raw.map(convert).sort(),g.contest_id);
  }
 }
 const diffs=[];
 for(const [d,ballot,raw,gender,v,e] of votes){
  const c=data[1998].candidacies.find(c=>c.contest_id===`legislative:1998:regional:高雄市:高雄市第${d}选区`&&Number(c.ballot_number)===Number(ballot));
  assert.ok(c);
  for(const [k,proposed,current] of [['name',convert(raw),c.candidate_name],['gender',gender,c.gender],['votes',Number(v),c.votes],['elected',e==='1',c.elected_official]]) if(proposed!==current) diffs.push([c.candidacy_id,k,proposed,current]);
 }
 assert.equal(votes.length,25); assert.equal(new Set(votes.map(v=>JSON.stringify(v.slice(0,2)))).size,25);
 console.log(JSON.stringify(diffs)); assert.deepEqual(diffs,[]);
 console.log('10 historical district scopes; 55 district memberships; 25 officially printed candidate rows.');
})().catch(e=>{console.error(e);process.exitCode=1;});
