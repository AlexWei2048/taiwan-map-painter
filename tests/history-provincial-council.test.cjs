'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../history-provincial-council.js'),d=require('../assets/history-provincial-council-1994.json');
const clone=()=>JSON.parse(JSON.stringify(d));
test('1994 provincial council snapshot reconciles every legal contest and regional town',()=>assert.deepEqual(api.validate(d),[]));
test('rejects incorrect vote, winner, duplicated town and false minority geography',()=>{for(const mutate of [x=>x.rows.find(r=>r.level==='town').votes++,x=>x.candidacies[0].elected_official=!x.candidacies[0].elected_official,x=>x.townProfiles[1]=x.townProfiles[0],x=>x.rows.find(r=>r.electorate==='plains').level='town']){const x=clone();mutate(x);assert.ok(api.validate(x).length)}});
test('minority results remain district tables without invented maps',()=>{assert.equal(api.levels('regional').length,3);assert.deepEqual(api.levels('plains'),[]);assert.deepEqual(api.levels('mountain'),[])});
test('loader checks year, validates snapshot, caches success and retries failures',async()=>{api.clearPending();await assert.rejects(api.load(1989));await assert.rejects(api.load(1994,async()=>({ok:false,status:503})));let calls=0;const f=async p=>{calls++;return {ok:true,json:async()=>p.includes('adjudications')?require('../assets/history-provincial-council-1994-adjudications.json'):d}};const effective=await api.load(1994,f);assert.equal(effective.identityAdjudications.length,7);assert.equal(await api.load(1994,f),effective);assert.equal(calls,2);api.clearPending()});

test('provincial council maps use actual historical geometry, no excluded counties or duplicated town shapes',()=>{
 const shared=require('../history-presidential.js'),map=require('../assets/map-base.json'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const g=api.geometry(d,map,norm,a=>a.join(' '),shared);
 assert.equal(g.counties.length,21);assert.equal(g.districts.length,21);assert.equal(g.towns.length,335);
 assert.equal(g.merges.length,1);assert.equal(g.missing.length,0);assert.equal(new Set(g.towns.map(t=>t.sourceId)).size,335);
 assert.ok(g.districts.every(f=>f.id.startsWith('provincial-council:1994:')&&d.contests.some(c=>c.contest_id===f.contestId&&c.electorate==='regional')));
 assert.ok(!g.countyNames.some(x=>['台北市','高雄市','金门县','连江县'].includes(x)));
 assert.throws(()=>api.geometry(d,map,norm,a=>a.join(' '),shared,'plains'));
});
test('town results preserve legal contest winners, local vote shares and original town statistics',()=>{
 for(const p of d.townProfiles){const t=api.townResult(d,p.county,p.town);assert.equal(t.statistics.valid_votes,p.valid_votes);assert.equal(t.candidates.reduce((n,c)=>n+c.votes,0),p.valid_votes);assert.equal(t.localSeatAllocation,null);assert.equal(t.candidates.filter(c=>c.elected_official).length,t.legalSeats)}
 const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const merged=api.townResult(d,'台南市','中区、西区（合并）',norm);assert.ok(merged.merged);
 assert.equal(merged.statistics.valid_votes,d.townProfiles.filter(p=>norm(p.county)==='台南市'&&['中区','西区'].includes(norm(p.town))).reduce((n,p)=>n+p.valid_votes,0));
 assert.equal(api.townResult(d,'金门县','金城镇',norm),null);
});
test('coverage does not fabricate minority geographic completeness',()=>{
 const c=api.coverage(d);assert.deepEqual(c.map(x=>[x.contests,x.candidates,x.seats,x.townProfiles,x.status]),[[21,166,75,336,'core'],[2,5,2,0,'partial'],[1,5,2,0,'partial']]);
});
