'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../history-coverage'),norm=require('../assets/opencc').Converter({from:'t',to:'cn'});
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p.split('?')[0])));
const fetcher=mutate=>async p=>({ok:true,json:()=>{const d=read(p);mutate?.(d,p);return d}});
const archive='sources/history-expansion/provincial-council-yilan-1989-1998-official.json';
const county=r=>r.counties.find(x=>x.county==='宜兰县');
const mayor=f=>H.loadEarlyLocalCoverage('mayor',1989,norm,fetcher(f));
const provincial=f=>H.loadExpansionCoverage('provincial-council',1989,norm,fetcher(f));
function exchange(r){
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  const n=i===j?1:-1;
  if(r.townVotes)r.townVotes[i].votes[j].votes+=n;else r.towns[i].votes[j]+=n;
 }
}
test('1989 county chief checks original 36 cells and preserves statistics gaps',async()=>{
 const out=await mayor(),e=county(out);
 a.equal(e.status,'core');a.equal(e.townRows,36);a.equal(e.earlyMayor1989[0].valid_votes,null);
 a.equal(e.metrics.find(m=>m.label==='县市完整投票统计').complete,0);
 a.notEqual(out.all.status,'core');
 const changed=await mayor((d,p)=>{if(p.endsWith('mayor-yilan-1989-official.json'))exchange(d)});
 a.notEqual(county(changed).status,'core');
});
test('1989 provincial regional ballot needs the two official winners and 72 exact cells',async()=>{
 const out=await provincial(),e=county(out);
 a.equal(e.status,'core');a.equal(e.townRows,72);a.notEqual(out.all.status,'core');
 a.equal(e.metrics.find(m=>m.label==='当届现任身份').complete,0);
 const changed=await provincial((d,p)=>{if(p===archive)exchange(d.records[0])});
 a.notEqual(county(changed).status,'core');
});
test('1998 vacancy and source checks preserve turnout and scope gaps',()=>{
 const d=read(archive),r=H.provincialCouncilByElectionCoverage(d,norm);
 a.equal(r.results[0].counties[0].status,'core');a.deepEqual(r.records[0].candidates.map(c=>c.incumbent),[false,false]);
 a.deepEqual(H.provincialByElectionAudit(d,null,norm).tasks.map(x=>x.field).sort(),['district_scope','town_turnout','turnout']);
 for(const change of [exchange,x=>x.candidates[0].incumbent=null,x=>x.vacancyReview.sha256='wrong',x=>x.sources[0]='other',x=>x.candidates.reverse()]){
  const b=structuredClone(d);change(b.records[1]);a.notEqual(H.provincialCouncilByElectionCoverage(b,norm).results[0].all.status,'core');
 }
});
