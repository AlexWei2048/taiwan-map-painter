'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../history-coverage'),norm=require('../assets/opencc').Converter({from:'t',to:'cn'});
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p.split('?')[0])));
const fetcher=mutate=>async p=>({ok:true,json:()=>{const d=read(p);mutate?.(d,p);return d}});
const run=mutate=>H.loadEarlyLocalCoverage('mayor',1989,norm,fetcher(mutate));
const map=require('../history-early-mayor-map');
test('彰化县三人名册与县统计、当选公告对照，地图仅使用两项原表统计',async()=>{
 const o=await run(),e=o.counties.find(x=>x.county==='彰化县');
 a.equal(e.status,'core');a.equal(e.rosterVerified,true);
 a.equal(e.metrics.find(m=>m.label==='已存候选人').total,3);
 a.equal(e.metrics.find(m=>m.label==='县市完整投票统计').complete,0);
 a.equal(e.townRows,0);
 const models=map.model(o.all.earlyMayor1989,norm);
 const c=models.find(c=>c.county==='彰化县');
 a.deepEqual(c.totals,{registered_voters:760886,ballots_cast:626613,valid_votes:null,invalid_votes:null});
 a.equal(c.closed,false);a.equal(c.winner,'周清玉');
 a.deepEqual(c.people.map(p=>p.votes).sort((x,y)=>x-y),[19710,285842,296531]);
 const ty=models.find(c=>c.totals.registered_voters===788588);
 a.equal(ty.closed,true);a.equal(ty.totals.valid_votes,574198);
});
test('彰化县相抵票差不能通过名册对账',async()=>{
 let hit=false;
 try{
 const o=await run((s,p)=>{
 if(!p.endsWith('mayor-1989-secondary-staging.json'))return;
 const xs=s.contests.find(c=>c.county==='彰化縣').candidates;
 xs[0].votes--;xs[2].votes++;hit=true;
 });
 a.notEqual(o.counties.find(x=>x.county==='彰化县').status,'core');
 }catch(err){a.match(err.message,/核验|核对|不符|对账|校验|当选|来源|票数|原件/)}
 a.ok(hit);
});
