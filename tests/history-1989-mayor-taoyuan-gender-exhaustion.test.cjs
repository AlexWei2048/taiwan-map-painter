'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const H=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const source='sources/history-expansion/mayor-1989-taoyuan-gender-exhaustion-20261225.json';
const read=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
test('1989 Taoyuan official complete same-county roster exhausts gender; unresolved identities untouched',async()=>{
 const o=await H.loadEarlyLocalCoverage('mayor',1989,norm,read),c=o.all.earlyMayor1989.find(x=>x.county==='桃園縣'),e=o.counties.find(x=>x.county==='桃园市／桃园县'),x=c.candidates[1];
 assert.deepEqual(c.candidates.map(x=>[x.name,x.number,x.votes,x.gender]),[['楊良茂',1,21836,'男'],['曾宗振',2,8333,'男'],['張貴木',3,237026,'男'],['劉邦友',4,307003,'男']]);
 assert.equal(x.genderEvidence.source,source);assert.equal(x.incumbent,null);assert.equal(x.elected,null);assert.equal(x.party,'無黨籍');
 assert.equal(e.taoyuanEarlyEvidence.profile.candidate_total,4);assert.equal(e.taoyuanEarlyEvidence.profile.candidate_male,4);assert.equal(e.taoyuanEarlyEvidence.profile.candidate_female,0);assert.equal(e.taoyuanEarlyEvidence.profile.original_dash_female,true);assert.equal(e.taoyuanEarlyEvidence.profile.valid_votes,574198);
 assert.equal(c.candidates.reduce((n,p)=>n+p.votes,0),574198);assert.equal(e.metrics.find(m=>m.label==='县市完整投票统计').complete,1);assert.equal(o.all.metrics.find(m=>m.label==='县市完整投票统计').complete,12);
 assert.equal(e.metrics.find(m=>m.label==='性别').complete,4);assert.equal(o.all.metrics.find(m=>m.label==='性别').complete,68);assert.equal(o.all.metrics.find(m=>m.label==='现任身份').complete,67);
 const y=o.all.earlyMayor1989.find(x=>x.county==='雲林縣').candidates[0];assert.deepEqual([y.name,y.gender,y.incumbent,y.elected],['呂耀旒',null,null,null]);
});
test('1989 Taoyuan gender exhaustion is fail closed for candidate count, gender, identity, votes, source and scope',async()=>{
 for(const mutate of [p=>p.officialRow.totalCandidates=5,p=>p.officialRow.male=3,p=>p.officialRow.femaleAsPrinted='1',p=>p.roster[1][0]='曾榮振',p=>p.roster[1][2]++,p=>p.adoption.field='incumbent',p=>p.source.sha256='bad',p=>p.priorSource.sha256='bad',p=>p.county='雲林縣',p=>p.date='1993-11-27']){
  await assert.rejects(H.loadEarlyLocalCoverage('mayor',1989,norm,async p=>{const r=await read(p);if(p.split('?')[0]!==source)return r;const x=await r.json();mutate(x);return {ok:true,json:async()=>x};}),/1989桃园县长官方候选性别全集核验不符/);
 }
});
