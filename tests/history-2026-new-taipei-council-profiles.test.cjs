'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const L=require('../history-local.js');
const C=require('../history-coverage.js');
const shard=require('../assets/history-2026.json');
const fs=require('node:fs');
const fixture='../sources/history-council-town-profiles-2026-new-taipei.json';
const read=()=>JSON.parse(fs.readFileSync(require.resolve(fixture),'utf8'));
const options=value=>C.prepareOptions(shard,'council',{local:L,fetcher:async()=>({ok:true,json:async()=>value})});
test('2026 New Taipei official council town profiles are reconciled and audited independently of provisional status',async()=>{
 const o=await options(read());
 assert.equal(Object.keys(o.councilTown).length,13);
 assert.equal(Object.values(o.councilTown).reduce((n,d)=>n+d.town_profiles.length,0),87);
 const id='council:65000:01', norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const view=L.councilTownViewData(shard,o.councilTown,norm);
 const profiles=Object.values(view.districtProfiles).filter(x=>x.contest_id===id);
 assert.deepEqual(profiles.find(x=>x.town==='石门区'),{town:'石门区',district:'新北市第1选举区',county:'新北市',electorate:'regional',contest_id:id,registered_voters:8826,ballots_cast:5722,valid_votes:5611,invalid_votes:111});
 const cell=C.analyze(shard,'council',norm,o).counties.find(x=>x.county==='新北市／台北县');
 const metric=cell.metrics.find(x=>x.id==='town_statistics'||x.key==='town_statistics'||x.label==='分乡镇市区投票统计');
 assert.deepEqual([metric.complete,metric.total],[13,13]);
 assert.equal(shard.publicationStatus,'provisional');
});
test('2026 town profiles do not survive an incompatible candidate split or duplicate administrative row',async()=>{
 const data=read();const id='council:65000:01';
 data.contests.find(x=>x.contest_id===id).town_profiles[0].numbered_votes[0][1]++;
 const duplicate=data.contests.find(x=>x.contest_id==='council:65000:02');
 duplicate.town_profiles[1].town=duplicate.town_profiles[0].town;
 const o=await options(data);
 assert.equal(o.councilTown[id],undefined);
 assert.equal(o.councilTown['council:65000:02'],undefined);
 assert.equal(Object.keys(o.councilTown).length,11);
 const view=L.councilTownViewData(shard,o.councilTown);
 assert.ok(view.districtRows.some(x=>x.contest_id===id));
 assert.ok(Object.values(view.districtProfiles).filter(x=>x.contest_id===id).every(p=>p.ballots_cast===null));
});

test('2026 New Taipei source yields no synthetic values on network failure',async()=>{
 const o=await C.prepareOptions(shard,'council',{local:L,fetcher:async()=>{throw Error('not found')}});
 assert.deepEqual(o.councilTown,{});
 assert.ok(L.councilTownViewData(shard).districtRows.length>0);
});
