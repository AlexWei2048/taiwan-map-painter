'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),C=require('../history-coverage.js');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.join(__dirname,'..');
const evidence='sources/history-expansion/research/1991-assembly-taipei-city-d2-bulletin/evidence.json',stagePath='sources/history-expansion/national-assembly-1991-taipei-kaohsiung-cities-secondary-staging.json';
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
test('1991 Taipei city district 2 bulletin adds 24 missing identity cells and preserves vote staging',async()=>{
 const r=await C.loadExpansionCoverage('national-assembly',1991,norm,fetcher),e=r.counties.find(x=>x.county==='台北市'),stage=await (await fetcher(stagePath)).json(),d=stage.districts.find(x=>x.county==='臺北市'&&x.number===2);
 a.equal(e.taipeiCityD2BulletinRecords,12);a.equal(r.all.taipeiCityD2BulletinRecords,12);a.equal(e.metrics.find(m=>m.label==='台北市区域公报登记覆盖').total,62);a.equal(e.metrics.find(m=>m.label==='台北市第二区公报原印性别').complete,12);a.equal(e.metrics.find(m=>m.label==='台北市第二区公报明确推荐').complete,12);a.ok(d.candidates.every(c=>c.gender===null&&c.recommendedParty===null));a.equal(d.candidates.reduce((n,c)=>n+c.votes,0),320688);a.ok(!['core','recorded'].includes(e.status));
});
test('1991 Taipei city district 2 rejects altered source transcription',async()=>{
 const bad=async p=>{const res=await fetcher(p);if(p.split('?')[0]!==evidence)return res;const j=await res.json();j.records[0].recommendedParty='民主進步黨';return {ok:true,json:async()=>j};};
 await a.rejects(()=>C.loadExpansionCoverage('national-assembly',1991,norm,bad),/1991台北市第二区公报核验失败/);
});
