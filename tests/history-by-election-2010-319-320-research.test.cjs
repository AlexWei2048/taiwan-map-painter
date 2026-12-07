const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const base='sources/history-expansion/research/';
const manifest=read('assets/history-by-elections.json');
const by=id=>{const c=manifest.contests.find(x=>x.id===id);assert.ok(c);return c};
const add=(a,b)=>b.forEach((n,i)=>a[i]+=n);
const votes=c=>c.candidates.slice().sort((a,b)=>a.number-b.number).map(x=>x.votes);
test('2010 Hualien 277 precincts reconcile all town and district votes/statistics',()=>{
 const p=base+'2010-hualien-precincts-sex-turnout/';
 const d=read(p+'research.json'),c=by(d.hualien.contest_id);
 const ss=['001-093','094-186','187-277'].flatMap(x=>read(p+'hualien-stations-'+x+'.json'));
 assert.equal(ss.length,277);const totals=new Map();
 const keys=['electorate','ballots','valid','invalid','issued_not_cast','issued','unused','registered_male','registered_female'];
 for(const [i,s] of ss.entries()){
  assert.equal(Number(s.station),i+1);assert.equal(s.candidate_votes_by_number.reduce((a,b)=>a+b,0),s.valid);
  assert.equal(s.valid+s.invalid,s.ballots);assert.equal(s.ballots+s.issued_not_cast,s.issued);assert.equal(s.issued+s.unused,s.electorate);assert.equal(s.registered_male+s.registered_female,s.electorate);
  for(const k of [s.town,'total']){if(!totals.has(k))totals.set(k,Array(12).fill(0));add(totals.get(k),[...s.candidate_votes_by_number,...keys.map(k=>s[k])]);}
 }
 assert.equal(totals.size,14);
 for(const t of [...c.town_results,{name:'total',candidates:c.candidates,turnout:c.turnout}])assert.deepEqual(totals.get(t.name).slice(0,7),[...votes(t),...keys.slice(0,4).map(k=>t.turnout[k])]);
 assert.deepEqual(totals.get('total'),[8863,33249,39379,197426,82100,81491,609,1,82101,115325,102405,95021]);
 let sex=0;
 for(const s of d.sex_turnout){const t=by(s.contest_id);for(const row of [s.district_total_printed,...s.town_rows].filter(Boolean)){
  const profile=row===s.district_total_printed?t.turnout:t.town_results.find(x=>x.name===row.town).turnout;
  assert.equal(row.registered_male+row.registered_female,row.registered_total);assert.equal(row.voted_male+row.voted_female,row.voted_total);
  assert.equal(row.registered_total,profile.electorate);assert.equal(row.voted_total,profile.ballots);sex+=2;
 }}assert.equal(sex,30);
});
test('2010 Hsinchu and Chiayi 585 precincts and 365 source-label groups reconcile without allocating ambiguous villages',()=>{
 const p=base+'2010-hsinchu-chiayi-precincts/',d=read(p+'research.json');let matched=0;
 for(const [key,expected] of [['hs',[345,187,13]],['cy2',[240,178,10]]]){
  const x=d.contests[key],c=by(x.contest_id),ss=read(p+x.station_file),vs=read(p+x.village_file);
  assert.equal(ss.length,expected[0]);assert.equal(vs.length,expected[1]);const totals=new Map(),vmap=new Map(ss.map(s=>[s[0],s])),seen=new Set();
  for(const [i,s] of ss.entries()){
   const [id,town,label,v1,v2,v,invalid,cast,not,issued,unused,reg,pct]=s;
   assert.equal(Number(id),i+1);assert.equal(v1+v2,v);assert.equal(v+invalid,cast);assert.equal(cast+not,issued);assert.equal(issued+unused,reg);assert.ok(Math.abs(100*cast/reg-parseFloat(pct))<=.00501);
   for(const k of [town,'總計']){if(!totals.has(k))totals.set(k,Array(9).fill(0));add(totals.get(k),s.slice(3,12));}
  }
  for(const row of vs){let sum=Array(9).fill(0);for(const id of row[2]){const s=vmap.get(id);assert.ok(s);assert.ok(!seen.has(id));seen.add(id);assert.equal(s[1],row[0]);assert.equal(s[2],row[1]);add(sum,s.slice(3,12));}assert.deepEqual(sum,row.slice(3));}
  assert.equal(seen.size,ss.length);assert.equal(totals.size,expected[2]+1);assert.equal(c.town_results.length,expected[2]);
  for(const t of [...c.town_results,{name:'總計',candidates:c.candidates,turnout:c.turnout}]){
   const v=totals.get(t.name);assert.ok(v);assert.deepEqual(v,x.published_totals[t.name]);
   assert.deepEqual([v[0],v[1],v[2],v[3],v[4],v[8]],[...votes(t),t.turnout.valid,t.turnout.invalid,t.turnout.ballots,t.turnout.electorate]);matched+=6;
  }
 }assert.equal(matched,150);
});
