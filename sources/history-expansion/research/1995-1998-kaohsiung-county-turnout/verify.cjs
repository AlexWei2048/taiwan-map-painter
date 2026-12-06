// Run from the repository root. Compare printed counts, published turnout,
// and the actual runtime candidate vote rows independently for each area.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const c=require(p.resolve('assets/opencc.js')).Converter({from:'t',to:'cn'});
const load=require(p.resolve('history-legislative.js')).load;
const files=fs.readFileSync(p.join(__dirname,'official-town-profiles.csv'),'utf8').trim().split('\n');
const cols=files.shift().split(',');
const rows=files.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[cols[i],i===1?v:Number(v)])));
const fields=cols.slice(3);
const total=(arr,field)=>arr.reduce((n,r)=>n+r[field],0);
const fetcher=async u=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(u.split('?')[0]))});
(async()=>{
 for(const y of [1995,1998]){
  const g=rows.filter(r=>r.year===y), summary=g[0], towns=g.slice(1);
  assert.equal(summary.raw_area,'合計'); assert.equal(towns.length,27);
  const t=require(p.resolve(`assets/history-legislative-turnout-${y}.json`)).ballots.regional;
  const d=await load(y,fetcher), official=d.rows.filter(r=>r.electorate==='regional'&&r.county==='高雄县'&&['town','district'].includes(r.level));
  assert.deepEqual(Object.keys(t.town['高雄县']).sort(),towns.map(r=>c(r.raw_area)).sort());
  for(const r of g){
   const aggregate=r===summary, metrics=fields.slice(0,4).map(k=>r[k]);
   const expect=aggregate?t.county['高雄县']:t.town['高雄县'][c(r.raw_area)];
   assert.deepEqual(metrics,expect,[y,r.raw_area].join('/'));
   assert.equal(r.valid+r.invalid,r.cast);
   assert.equal(r.cast+r.issued_not_cast,r.issued);
   const v=official.filter(o=>aggregate?o.level==='district':o.level==='town'&&o.town===c(r.raw_area));
   assert.equal(v.length,y===1995?17:15);
   assert.equal(v.reduce((n,o)=>n+o.votes,0),r.valid,[y,r.raw_area].join('/'));
  }
  for(const k of fields)assert.equal(total(towns,k),summary[k],[y,k].join('/'));
  console.log(y, '27 town rows + county; 112 core values match');
 }
})().catch(e=>{console.error(e);process.exitCode=1});
