'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const L=require('../history-local.js');
const C=require('../history-coverage.js');
const shard=require('../assets/history-2026.json');
const nt=require('../sources/history-council-town-profiles-2026-new-taipei.json');
const kh=require('../sources/election-2026/results-staging/kaohsiung-council-town-table2-2-reviewed-20261203.json');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const options=(doc=kh,data=shard)=>C.prepareOptions(data,'council',{local:L,fetcher:async p=>({ok:true,json:async()=>p.includes('new-taipei')?nt:doc})});
const metric=c=>c.metrics.find(x=>x.key==='town_statistics'||x.id==='town_statistics');
test('Kaohsiung council turnout fills 114 known district-town groups; existing votes and New Taipei coverage stay unchanged',async()=>{
 const o=await options(), coverage=C.analyze(shard,'council',norm,o);
 const scope=Object.entries(o.councilTown).filter(([id])=>id.startsWith('council:64000:'));
 assert.equal(scope.length,15);
 assert.equal(scope.reduce((n,[,e])=>n+e.town_profiles.length,0),114);
 const total=C.analyze(shard,'council',norm,{...o,county:''});
 assert.equal(metric(total.all??total).complete,28);
 assert.deepEqual([metric(coverage.counties.find(c=>c.county==='高雄市')).complete,metric(coverage.counties.find(c=>c.county==='高雄市')).total],[15,15]);
 assert.equal(metric(coverage.counties.find(c=>c.county==='新北市／台北县')).complete,13);
 assert.deepEqual(L.councilTownViewData(shard,o.councilTown,norm).districtRows.map(r=>[r.candidacy_id,r.town,r.votes]),L.councilTownViewData(shard,{},norm).districtRows.map(r=>[r.candidacy_id,r.town,r.votes]));
 const same=o.councilTown['council:64000:07']; assert.match(same.town_profiles[0].source_url,/643e3894-b35e-408a-bceb-1b127bcdcdb0.pdf#page=2$/);
 const p=o.councilTown['council:64000:12'].town_profiles.find(x=>x.town==='田寮区');
 assert.deepEqual([p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes],[0,0,0,0]);
 assert.match(p.source_url,/0f411348-fe8f-4064-a5c8-128941bbebdf.pdf#page=22$/);
 assert.equal(shard.publicationStatus,'provisional');
});
test('a changed district subtotal, invalid or duplicate row, or broken single-town scope cannot be loaded as reviewed',async()=>{
 const data=structuredClone(shard), doc=structuredClone(kh); const base='council:64000:';
 data.contests.find(d=>d.contest_id===base+'01').registered_voters++;
 data.contests.find(d=>d.contest_id===base+'07').scope_names=['三民区部分里'];
 doc.records.find(r=>r.contest_id===base+'02').counts[3]++;
 doc.records.push(structuredClone(doc.records.find(r=>r.contest_id===base+'03')));
 const o=await options(doc,data);
 for(const id of ['01','02','03','07'])assert.equal(o.councilTown[base+id],undefined);
 assert.equal(Object.keys(o.councilTown).length,24);
 assert.ok(L.councilTownViewData(data,o.councilTown,norm).districtRows.some(x=>x.contest_id===base+'01'));
});

test('a missing Kaohsiung archive leaves New Taipei available and does not reuse mayoral turnout',async()=>{
 const o=await C.prepareOptions(shard,'council',{local:L,fetcher:async p=>{
  if(!p.includes('new-taipei'))throw Error('not found');
  return {ok:true,json:async()=>nt};
 }});
 assert.equal(Object.keys(o.councilTown).length,13);
 const view=L.councilTownViewData(shard,o.councilTown,norm);
 const p=Object.values(view.districtProfiles).find(x=>x.contest_id==='council:64000:12'&&x.town==='田寮区');
 assert.deepEqual([p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes],[null,null,0,null]);
});
