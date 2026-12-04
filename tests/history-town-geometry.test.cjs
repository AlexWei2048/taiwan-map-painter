'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),G=require('../history-town-geometry.js');
const {towns}=require('../assets/map-base.json'),{legislative}=require('../assets/map-legislative.json'),{council}=require('../assets/map-council.json');
function verify(county,town,shapes,ids){
 const base=towns.find(f=>f.county===county&&f.name===town);
 const fragments=ids.map(id=>G.fragment(base,shapes.find(f=>f.county===county&&f.number===id),{partial:true,verified:true}));
 assert.ok(fragments.every(f=>f.partialTown&&!f.unresolvedHistorical&&f.coverage>0&&f.coverage<1));
 assert.ok(Math.abs(fragments.reduce((n,f)=>n+f.coverage,0)-1)<0.005);
 assert.equal(G.intersection(fragments[0],fragments[1]),null);
 assert.notEqual(fragments[0].d,base.d);
}
test('2024 regional constituency village splits reconstruct Shilin and Zhubei without overlap',()=>{
 verify('台北市','士林区',legislative,[1,2]);verify('新竹县','竹北市',legislative,[1,2]);
});
test('2026 council districts preserve Hsinchu East and North village boundaries',()=>{
 verify('新竹市','东区',council,[1,2]);verify('新竹市','北区',council,[3,4]);
});
test('unverified partial geometry stays neutral and whole-town substitution is rejected',()=>{
 const t={name:'甲乡',d:'M0,0L10,0L10,10L0,10Z'};
 assert.equal(G.fragment(t,t,{partial:true,verified:false}).unresolvedHistorical,true);
 assert.equal(G.fragment(t,t,{partial:true,verified:true}).unresolvedHistorical,true);
 const split={d:'M0,0L5,0L5,10L0,10Z'};
 assert.equal(G.fragment(t,split,{partial:true,verified:true}).coverage,0.5);
});

test('verified complementary fragments use the clipped other half and preserve the full town area',()=>{
 const town={name:'甲乡',d:'M0,0L10,0L10,10L0,10Z',box:[0,0,10,10],center:[5,5]},other={d:'M0,0L5,0L5,10L0,10Z'};
 const a=G.fragment(town,other,{partial:true,verified:true}),b=G.fragment(town,{complementOf:other},{partial:true,verified:true});
 assert.equal(b.unresolvedHistorical,false);assert.equal(b.fillRule,'evenodd');assert.equal(a.coverage+b.coverage,1);assert.equal(G.intersection(a,b),null);
});
