"use strict";
const {test}=require('node:test'),assert=require('node:assert/strict');
const local=require('../history-local.js'),shard=require('../assets/history-local-1994.json');
const norm=s=>s.replaceAll('臺','台').replaceAll('縣','县').replaceAll('連江','连江');
test('township county options include supplementary-only archives without inventing returns',()=>{
 const before=JSON.stringify(shard),names=local.availableCounties(shard,'township',norm);
 for(const county of ['台中县','台南县','苗栗县','金門县'])assert.ok(names.includes(county),county);
 assert.equal(names.filter(c=>c==='台中县').length,1);
 const ids=new Set(shard.elections.filter(e=>e.office==='township').map(e=>e.election_id));
 assert.equal(shard.contests.filter(c=>ids.has(c.election_id)&&c.county_name==='台中县').length,0);
 assert.equal(JSON.stringify(shard),before);
});
test('supplement counties never leak into another office or election year',()=>{
 const fixture={year:1994,elections:[{office:'council',election_id:'c'}],contests:[{election_id:'c',county_name:'議員縣'}],partialTownshipReturns:[{county:'補充縣'},{county:''}]};
 assert.deepEqual(local.availableCounties(fixture,'council'),['議員縣']);
 assert.deepEqual(local.availableCounties({...fixture,year:1998},'township'),[]);
 assert.deepEqual(local.availableCounties(fixture,'township'),['補充縣']);
});

test('1994 supplemental Taiping geometry uses the contemporary township name without votes',()=>{
 const Core=require('../history-core.js'),P=require('../history-presidential.js');
 const map=require('../assets/map-base.json'),ref=require('../assets/history-president-2008.json');
 const normalize=s=>norm(s).replaceAll('鄉','乡').replaceAll('鎮','镇');
 const g=local.geometry(shard,map,ref,normalize,Core.mergePaths,P.modernCounty,P.baseTown);
 assert.ok(g.towns.some(t=>t.county==='台中县'&&t.name==='太平乡'));
 assert.ok(!g.towns.some(t=>t.county==='台中县'&&t.name==='太平市'));
 assert.ok(!g.towns.find(t=>t.county==='台中县'&&t.name==='太平乡').votes);
 const later=local.geometry({...shard,year:1998},map,ref,normalize,Core.mergePaths,P.modernCounty,P.baseTown);
 assert.ok(later.towns.some(t=>t.county==='台中县'&&t.name==='太平市'));
});
