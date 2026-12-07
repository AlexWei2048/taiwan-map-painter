'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const d=require('../sources/history-expansion/research/2009-daan-precincts-2009-2011-sex-turnout/research.json'),s=require('../sources/history-expansion/research/2009-daan-precincts-2009-2011-sex-turnout/daan-stations.json'),v=require('../sources/history-expansion/research/2009-daan-precincts-2009-2011-sex-turnout/daan-villages.json'),manifest=require('../assets/history-by-elections.json');
const contest=id=>{const c=manifest.contests.find(x=>x.id===id);assert.ok(c,id);return c;};
const sum=a=>a.reduce((x,y)=>x+y,0),add=(a,b)=>b.forEach((n,i)=>a[i]+=n);
test('2009 Daan 163 precincts and 53 villages reconcile source and published votes without allocating residuals',()=>{
 assert.equal(s.length,163);assert.equal(v.length,53);
 const totals=Array(14).fill(0),by=new Map(),seen=new Set();
 for(const [i,a] of s.entries()){assert.equal(+a[0],i+1);assert.equal(sum(a.slice(2,9)),a[9]);assert.equal(a[9]+a[10],a[11]);assert.equal(a[11]+a[12],a[13]);assert.equal(a[13]+a[14],a[15]);assert.ok(Math.abs(100*a[11]/a[15]-parseFloat(a[16]))<=.00501);add(totals,a.slice(2,16));by.set(a[0],a);}
 for(const a of v){const total=Array(14).fill(0);for(const id of a[1]){assert.ok(!seen.has(id));assert.equal(by.get(id)[1],a[0]);seen.add(id);add(total,by.get(id).slice(2,16));}assert.deepEqual(total,a.slice(2));}
 assert.equal(seen.size,163);assert.deepEqual(totals,Object.values(d.daan.original_district_total));
 const c=contest(d.daan.contest_id),cs=c.candidates.slice().sort((a,b)=>a.number-b.number);
 assert.deepEqual(cs.map(x=>x.number),[1,2,3,4,5,6,7]);assert.deepEqual(cs.map(x=>x.name),d.daan.candidate_order);assert.deepEqual(cs.map(x=>x.votes),totals.slice(0,7));
 assert.deepEqual([c.turnout.valid,c.turnout.invalid,c.turnout.ballots,c.turnout.electorate],[totals[7],totals[8],totals[9],totals[13]]);assert.equal(totals[10],3);
});
test('2009 and 2011 four by-elections preserve sex turnout source discrepancies',()=>{
 assert.equal(d.sex_turnout_rows.length,7);let rates=0;
 for(const a of d.sex_turnout_rows){const c=contest(a.contest_id),t=a.area==='總計'?c.turnout:c.town_results.find(x=>x.name===a.area).turnout;assert.equal(a.registered_male+a.registered_female,a.registered_total);assert.equal(a.registered_total,t.electorate);assert.equal(a.source_voted_male+a.source_voted_female,a.source_voted_total);assert.equal(a.main_cast_ballots,t.ballots);assert.equal(a.source_voted_total-t.ballots,a.source_voted_minus_cast);for(const [i,k] of ['male','female'].entries()){const pct=a.source_turnout_pct_male_female[i].replace('%',''),dec=pct.split('.')[1]?.length||0;assert.equal((100*a['source_voted_'+k]/a['registered_'+k]).toFixed(dec),pct);rates++;}}
 assert.equal(rates,14);assert.deepEqual(d.sex_turnout_rows.map(a=>a.source_voted_minus_cast),[0,3,1,0,0,0,0]);
 const rows=d.sex_turnout_rows.filter(a=>a.contest_id==='by:legislative:2011-03-05:台南市:4');for(const k of ['registered_male','registered_female','source_voted_male','source_voted_female'])assert.equal(sum(rows.slice(0,3).map(x=>x[k])),rows[3][k]);
});
