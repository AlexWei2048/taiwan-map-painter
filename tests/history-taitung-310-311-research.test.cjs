const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const csv=p=>fs.readFileSync(path.join(root,p),'utf8').trim().split(/\r?\n/).slice(1).map(s=>s.split(','));
const r310='sources/history-expansion/research/2005-taitung-council-bulletin/';
const r311='sources/history-expansion/research/donghe-1998-2022-election-yearbook/';
const norm=s=>s.replace(/[臺台]/g,'台');
const local=require('../history-local.js');
const fetchLocal=async u=>{const p=path.join(root,u.split('?')[0]);return {ok:fs.existsSync(p),json:async()=>JSON.parse(fs.readFileSync(p,'utf8'))}};
test('2005 Taitung roster deduplication and identity evidence, no inference from blank affiliation',async()=>{
 const data=await local.load(2005,fetchLocal);
 const cons=data.contests.filter(c=>c.election_id==='2005-council'&&c.county_name==='台东县');
 const candidates=data.candidacies.filter(c=>cons.some(t=>t.contest_id===c.contest_id));
 const rows=csv(r310+'bulletin-roster.csv');
 const unique=new Map();
 for(const row of rows){const k=row[1]+':'+row[2]; if(unique.has(k))assert.deepEqual(row.slice(1),unique.get(k).slice(1));else unique.set(k,row);}
 assert.equal(rows.length,71);assert.equal(unique.size,61);assert.equal(candidates.length,61);assert.equal(cons.length,14);
 const counts={'男':0,'女':0};let roles=0,affiliations=0;
 for(const [,d,n,name,g,party,role] of unique.values()){
  const c=cons.find(x=>x.district_number===Number(d));assert.ok(c);
  const p=candidates.find(x=>x.contest_id===c.contest_id&&Number(x.ballot_number)===Number(n));assert.ok(p);
  assert.equal(p.candidate_name_official.replace(/[·‧]/g,'.'),name.replace(/[·‧]/g,'.'));assert.equal(p.gender,g);counts[g]++;
  if(party){assert.equal(norm(p.party_name_official),norm(party));affiliations++;}
  if(role){assert.equal(p.incumbent_at_election,true);roles++;}
 }
 assert.deepEqual(counts,{'男':50,'女':11});assert.equal(roles,13);assert.equal(affiliations,40);
});
test('2005 council 102 archived NCCU town vote/share cells and four existing CEC mislayered town profiles',async()=>{
 const data=await local.load(2005,fetchLocal),archive=await local.loadCouncilTownArchive(data,fetchLocal);
 const rows=csv(r310+'nccu-town-votes.csv');assert.equal(rows.length,102);
 for(const [county,d,town,n,v,share] of rows){
  const c=archive['2005-council:'+county+':regional:第'+d+'选举区'];assert.ok(c);
  const rs=c.rows.filter(x=>norm(x.town_official)===norm(town)),row=rs.find(x=>Number(x.ballot_number)===Number(n));
  assert.ok(row);assert.equal(row.votes,Number(v));assert.ok(Math.abs(100*row.votes/rs.reduce((s,x)=>s+x.votes,0)-parseFloat(share))<=.00501);
 }
 const f=read(r310+'findings.json').four_missing_direct_d_rows_not_missing_in_site;assert.equal(f.length,4);
 for(const x of f){const c=archive[x.contest_id];const p=c.town_profiles.find(p=>p.town===x.town);assert.ok(p);
 assert.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>p[k]),x.existing_value);
 assert.equal(c.rows.filter(y=>y.town===x.town).reduce((s,y)=>s+y.votes,0),x.existing_value[2]);}
});
test('2012 Taitung regional original returns reconcile all 16 towns and county, without duplicate votes',()=>{
 const d=read('assets/history-legislative-2012.json'),p=read('assets/history-legislative-turnout-2012.json').ballots.regional;
 const rows=csv(r311+'taitung-2012-original-returns.csv');assert.equal(rows.length,17);
 let sum=Array(12).fill(0),total,stations=0;
 for(const [printed,town,count,...rest] of rows){const v=rest.slice(0,12).map(Number),county=town==='全县';
 const actual=d.rows.filter(x=>x.county==='台东县'&&x.electorate==='regional'&&(county?x.level==='county':x.level==='town'&&x.town===town)).sort((a,b)=>Number(a.number)-Number(b.number));
 assert.deepEqual(actual.map(x=>x.votes),v.slice(0,5));assert.deepEqual(county?p.county['台东县']:p.town['台东县'][town],[v[11],v[7],v[5],v[6]]);
 assert.equal(v.slice(0,5).reduce((a,b)=>a+b,0),v[5]);assert.equal(v[5]+v[6],v[7]);assert.equal(v[7]+v[8],v[9]);assert.equal(v[9]+v[10],v[11]);
 if(county){total=v;assert.equal(Number(count),212);}else{stations+=Number(count);v.forEach((x,i)=>sum[i]+=x);}
 }
 assert.equal(stations,212);assert.deepEqual(sum,total);
});
