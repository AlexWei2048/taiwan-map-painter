'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const H=require('../history-coverage.js'), M=require('../history-early-mayor-map.js'), norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const source='sources/history-expansion/mayor-1989-office-tenure-review-20261225.json',proof=require('../'+source);
const read=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
test('1989 mayor actual same-office tenure, 34 newly verified non-incumbents and five incumbent displays',async()=>{
 const o=await H.loadEarlyLocalCoverage('mayor',1989,norm,read), cs=o.all.earlyMayor1989, records=M.records(cs,norm);
 assert.equal(o.all.metrics.find(x=>x.label==='现任身份').complete,39);
 assert.equal(records.length,69);
 assert.equal(records.filter(x=>x.incumbent===false).length,34);
 assert.equal(records.filter(x=>x.incumbent===true).length,5);
 assert.equal(records.filter(x=>x.elected===true).length,21);
 for(const g of proof.groups){ const c=cs.find(x=>x.county===g.county); assert.equal(c.candidates.length,g.rosterCount); assert.equal(c.candidates.reduce((n,x)=>n+x.votes,0),g.rosterVoteSum); for(const r of g.rows){const x=c.candidates.find(p=>p.name===r.name&&(p.number==null||p.number===r.number)&&p.votes===r.votes); assert.equal(x.incumbent,false);}}
 for(const h of proof.holds){const c=cs.find(x=>x.county===h.county); assert.equal(c.candidates.find(x=>x.votes===h.votes).incumbent,null);}
});
test('1989 tenure proof rejects altered votes, identity, tenure, or source fingerprint',async()=>{
 for(const mutate of [p=>p.source.sha256='bad',p=>p.groups[0].rows[0].votes++,p=>p.groups[0].rows[0].name='错误',p=>p.groups[0].tenure.until='1989-11-30']){
  await assert.rejects(H.loadEarlyLocalCoverage('mayor',1989,norm,async p=>{const r=await read(p);if(p.split('?')[0]!==source)return r;const x=await r.json();mutate(x);return {ok:true,json:async()=>x};}),/1989县市长当届任期身份独立复核不符/);
 }
});
