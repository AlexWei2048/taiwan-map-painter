'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const api=require('../history-coverage.js'),root=path.join(__dirname,'..'),sourcePath='sources/history-expansion/research/1990-taoyuan-and-1992-2001-hsinchu-evidence/1990-longtan-daxi-reviewed-profile-20261227.json';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),fetcher=profile=>async p=>({ok:true,json:async()=>p===sourcePath?JSON.parse(JSON.stringify(profile)):read(p)});
test('1990 Taoyuan two local winner leads and one actual same-office nonincumbency only',async()=>{
 const p=read(sourcePath),v=await api.loadEarlyLocalCoverage('township',1990,undefined,fetcher(p)),c=v.counties.find(x=>x.county==='桃园市／桃园县'),s=c.centralEarlySections.find(x=>x.title==='1990龙潭、大溪首长当选旁证（非正式票表）');
 assert.equal(c.status,'partial_verified');assert.equal(c.candidates,0);assert.deepEqual(s.rows.map(r=>r.slice(1)),[['游日正','地方档案当选线索','否',null,null,null],['林熺達','地方档案当选线索','待核',null,null,null]]);
 assert.equal(c.metrics.find(x=>x.label==='龙潭大溪地方档案当选线索').complete,2);assert.equal(c.metrics.find(x=>x.label==='龙潭投票日同职位非现任依据').complete,1);
 assert.equal(c.centralEarlySections.filter(x=>x.title.includes('芦竹')||x.title.includes('龟山')).length,2);
});
test('Taoyuan local partial proof rejects edited identity, term, date, original hash, source or fabricated fields',async()=>{
 const mutations=[q=>q.date='1990-03-01',q=>q.records[0].town='龍井鄉',q=>q.records[0].termSource.termEnd='1989-02-28',q=>q.records[0].termSource.candidateStart='1989-03-01',q=>q.records[0].source.sha256='a'.repeat(64),q=>q.records[0].incumbentAtElection=true,q=>q.records[1].incumbentAtElection=false,q=>q.records[1].formalNomination='中國國民黨',q=>q.records[0].votes=1234,q=>q.records[1].source.url='https://example.com',q=>delete q.records[1].corroboration];
 for(const mutate of mutations){const p=read(sourcePath);mutate(p);await assert.rejects(api.loadEarlyLocalCoverage('township',1990,undefined,fetcher(p)),/桃园龙潭大溪地方志旁证不符/);}
});
