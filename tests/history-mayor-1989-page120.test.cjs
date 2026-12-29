'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../history-coverage'),norm=require('../assets/opencc').Converter({from:'t',to:'cn'});
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p.split('?')[0])));
const fetcher=mutate=>async p=>({ok:true,json:()=>{const d=read(p);mutate?.(d,p);return d}});
const run=mutate=>H.loadEarlyLocalCoverage('mayor',1989,norm,fetcher(mutate));
const map=require('../history-early-mayor-map');
for(const [county,votes,parties] of [
 ['嘉义县',[95721,57421,107880],['無黨籍','民主進步黨','中國國民黨']],
 ['台东县',[22426,2956,55193,8130,1158],['無黨籍','無黨籍','中國國民黨','民主進步黨','無黨籍']]
]){
 test(county+'逐人核对且不推定有效票或得票率',async()=>{
  const o=await run(),e=o.counties.find(e=>e.county===county),d=e.earlyMayor1989[0];
  a.equal(e.status,'core');a.equal(e.rosterVerified,true);a.equal(e.townRows,0);
  a.equal(e.metrics.find(m=>m.label==='已存候选人').total,votes.length);
  a.equal(o.all.earlyMayor1989.find(c=>c.county===d.county),d);
  const rows=map.records([d],norm);
  a.deepEqual(rows.map(x=>x.votes),votes);a.deepEqual(rows.map(x=>x.party),parties);
  a.ok(rows.every(x=>!x.listedParty&&x.share===null&&Object.values(x.statistics).every(v=>v===null)));
  a.deepEqual(rows.filter(x=>x.elected).map(x=>x.number),[3]);
  if(county==='嘉义县'){
   a.equal(rows[0].incumbent,true);a.equal(d.candidates[0].nominationEvidence.previousParty,'中國國民黨');
  }
  const altered=structuredClone(d);altered.candidates[0].votes++;
  a.equal(map.records([altered],norm)[0].listedParty,true);
 });
 test(county+'票数对调无法通过核验',async()=>{
  let hit=false;
  try{
   const o=await run((s,p)=>{
    if(!p.endsWith('mayor-1989-secondary-staging.json'))return;
    const cs=s.contests.find(x=>norm(x.county)===county).candidates;
    cs[0].votes++;cs[1].votes--;hit=true;
   });
   a.notEqual(o.counties.find(e=>e.county===county).status,'core');
  }catch(err){a.match(err.message,/核验|核对|不符|对账|校验|当选|来源|票数|原件|候选人对照错误/)}
  a.ok(hit);
 });
}
