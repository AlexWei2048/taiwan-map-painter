'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage'),E=require('../history-early-seat-map'),norm=require('../assets/opencc').Converter({from:'t',to:'cn'});
const fetcher=change=>async p=>({ok:true,json:async()=>{const d=JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));if(change)change(d,p);return d}});
const coverage=change=>C.loadExpansionCoverage('provincial-council',1989,norm,fetcher(change));
test('1989 regional rolls preserve town gaps, conflicts, minority geography and all six seats',async()=>{
 const r=await coverage(),rows=await E.loadProvincial(fetcher());
 a.equal(r.all.status,'conflict');
 for(const [county,key,n,votes,wins] of [['原高雄县','高雄县',7,526203,5],['新竹市','新竹市',3,134696,1]]){
  const e=r.counties.find(x=>x.county===county),xs=rows.filter(x=>x.ballot==='regional'&&x.district===key);
  a.equal(e.status,'core');a.equal(e.verificationStatus,'partial');a.equal(e.rosterVerified,true);
  a.equal(e.townRows,0);a.equal(e.contests,1);a.equal(e.candidates,n);
  a.equal(e.metrics.find(x=>x.label==='已存候选人').total,n);
  a.equal(xs.length,n);a.equal(xs.reduce((s,x)=>s+x.votes,0),votes);
  a.equal(xs.filter(x=>x.elected===true&&x.initialElectedEvidence).length,wins);
  a.equal(xs.filter(x=>x.elected===false).length,n-wins);
 }
 a.deepEqual(rows.filter(r=>r.district==='新竹市'&&r.elected===false).map(r=>[r.name,r.votes]),[['吳漢奇',3364],['魏秀珍',45941]]);
 a.equal(rows.find(r=>r.district==='高雄县'&&r.number===3).gender,'女');
});
test('reject altered local source or independent announcement evidence',async()=>{
 for(const alter of [
  (d,p)=>{if(p.endsWith('hsinchu-city-reporting.json'))d.groups[0].votes[1].printedElected=true},
  (d,p)=>{if(p.endsWith('kaohsiung-1989-official.json')&&d.regional?.verifiedCandidates)d.regional.verifiedCandidates[0].votes++},
  (d,p)=>{if(p.endsWith('provincial-council-1989-secondary-staging.json'))d.localResearch.initialWinnerNotice.rows.find(x=>x.name==='張蔡美').votes++}
 ])await a.rejects(coverage(alter));
 const old=await coverage((d,p)=>{if(p.endsWith('provincial-council-1989-secondary-staging.json'))delete d.localResearch.initialWinnerNotice});
 for(const e of old.counties.filter(x=>['新竹市','原高雄县'].includes(x.county)))a.notEqual(e.status,'core');
});
