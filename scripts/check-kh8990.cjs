'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const load=(office,year,change=()=>{})=>C.loadEarlyLocalCoverage(office,year,norm,async p=>{
 const d=JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
 change(d,p);
 return {ok:true,json:async()=>d};
});
(async()=>{
 const m=await load('mayor',1989),t=await load('township',1990);
 const county=o=>o.counties.find(e=>e.county==='原高雄县');
 const k=county(m),h=county(t);
 assert.equal(k.status,'core');
 assert.equal(k.earlyMayor1989[0].candidates[0].party,'無黨籍');
 assert.equal(k.townRows,81);
 assert.equal(m.all.metrics.find(r=>r.label==='推荐政党').complete,55);
 const ph=m.counties.find(e=>e.county==='澎湖县');
 assert.equal(ph.status,'core');
 assert.equal(ph.earlyMayor1989[0].candidates[0].party,'中國國民黨');
 await assert.rejects(load('mayor',1989,(d,p)=>{if(p.endsWith('penghu-1989-nomination.json'))d.nomination=null;}),/提名资料/);
 assert.equal(m.all.status,'conflict');
 assert.equal(h.status,'partial_verified');
 assert.equal(h.rosterVerified,false);
 assert.equal(h.archiveTownships.length,27);
 assert.deepEqual(h.archiveTownships[2].candidates.map(c=>c.number),[2,3]);
 assert.equal(h.archiveTownships[6].candidates[0].name,null);
 const rows=h.archiveTownships.flatMap(t=>t.candidates);
 assert.equal(rows.length,57);
 assert.equal(rows.reduce((a,x)=>a+x.votes,0),497922);
 assert.equal(rows.filter(r=>r.elected).length,27);
 await assert.rejects(load('mayor',1989,(d,p)=>{if(p.endsWith('kaohsiung-1989-nomination.json'))d.rows[0][1]='';}),/推荐资料/);
 for(const change of [d=>d.towns[2].candidates[0].number=1,d=>d.towns[0].candidates[0].votes++,d=>d.towns[19].candidates[1].pdf_page=4,d=>d.towns[26].town='那瑪夏區'])
  await assert.rejects(load('township',1990,(d,p)=>{if(p.endsWith('kaohsiung-1990-official.json'))change(d);}),/清册校验/);
 console.log('Kaohsiung 1989/1990 checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
