'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../history-coverage'),norm=require('../assets/opencc').Converter({from:'t',to:'cn'});
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p.split('?')[0])));
const fetcher=mutate=>async p=>({ok:true,json:()=>{const d=read(p);mutate?.(d,p);return d}});
const county=async f=>(await H.loadEarlyLocalCoverage('mayor',1989,norm,fetcher(f))).counties.find(e=>e.county==='花莲县');
test('Hualien checks rolls against county gazette without filling nomination or town votes',async()=>{
 const e=await county(),d=e.earlyMayor1989[0];
 a.equal(e.status,'core');a.equal(e.verificationStatus,'partial');
 a.deepEqual([d.registered_voters,d.ballots_cast,d.valid_votes,d.invalid_votes],[226115,137700,132545,5155]);
 a.deepEqual(d.candidates.map(x=>[x.number,x.name,x.votes,x.elected,x.party]),[[1,'吳國棟',83975,true,null],[2,'陳清水',48570,false,null]]);
 a.deepEqual(e.earlyAuditGaps.map(g=>g.field),['town_returns','town_turnout']);
});
test('wrong winner blocks reconciliation',async()=>{
 await a.rejects(county((d,p)=>{if(p.includes('hualien-gazette'))d.profiles[0].winner_name='陳清水'}),/花莲县志原件对账失败/);
});
test('printed rates remain separate from counts and do not resolve eight unknowns',async()=>{
 for(const office of ['council','township']){
  const r=await H.loadEarlyLocalCoverage(office,1990,norm,fetcher());
  const xs=['新竹县','嘉义县','原台南县','屏东县'].map(c=>H.matrixEntry(r,c,1990,office));
  a.deepEqual(xs.map(e=>e.reportedTurnout?.percent),office==='council'?['79.31','70.77','77.66','73.22']:['79.62','71.14','78.61','73.50']);
  a.ok(xs.every(e=>e.status==='unknown'&&e.ballots_cast==null&&!e.contests));
  for(const c of ['新竹市','嘉义市','原台南市','台南市'])a.ok(!H.matrixEntry(r,c,1990,office).reportedTurnout);
 }
});
