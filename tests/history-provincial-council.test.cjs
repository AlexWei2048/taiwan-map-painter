'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../history-provincial-council.js'),d=require('../assets/history-provincial-council-1994.json');
const clone=()=>JSON.parse(JSON.stringify(d));
test('1994 provincial council snapshot reconciles every legal contest and regional town',()=>assert.deepEqual(api.validate(d),[]));
test('rejects incorrect vote, winner, duplicated town and false minority geography',()=>{for(const mutate of [x=>x.rows.find(r=>r.level==='town').votes++,x=>x.candidacies[0].elected_official=!x.candidacies[0].elected_official,x=>x.townProfiles[1]=x.townProfiles[0],x=>x.rows.find(r=>r.electorate==='plains').level='town']){const x=clone();mutate(x);assert.ok(api.validate(x).length)}});
test('minority results remain district tables without invented maps',()=>{assert.equal(api.levels('regional').length,3);assert.deepEqual(api.levels('plains'),[]);assert.deepEqual(api.levels('mountain'),[])});
test('loader checks year, validates snapshot, caches success and retries failures',async()=>{api.clearPending();await assert.rejects(api.load(1989));await assert.rejects(api.load(1994,async()=>({ok:false,status:503})));let calls=0;const f=async()=>{calls++;return {ok:true,json:async()=>d}};assert.equal(await api.load(1994,f),d);assert.equal(await api.load(1994,f),d);assert.equal(calls,1);api.clearPending()});
