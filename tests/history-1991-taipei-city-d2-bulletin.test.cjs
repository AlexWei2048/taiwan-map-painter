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
test('1991 Taipei city registration archive covers all three districts without certifying final counts',async()=>{
 const r=await C.loadExpansionCoverage('national-assembly',1991,norm,fetcher);
 const county=r.counties.find(row=>row.county==='台北市');
 const metric=label=>county.metrics.find(row=>row.label===label)?.complete;
 a.equal(metric('台北市区域公报登记覆盖'),62);
 a.equal(metric('台北市第1、3区公报姓名号次一致'),49);
 a.equal(metric('台北市第1、3区公报原印性别'),50);
 a.equal(metric('台北市第1、3区公报明确推荐'),41);
 const section=county.centralEarlySections.find(row=>row.title==='1991台北市第1、3区区域代表原始公报');
 a.equal(section.rows.length,50);
 a.equal(section.links.length,3);
 a.equal(section.rows.filter(row=>row[4]==='原印空白（待核）').length,5);
 a.equal(section.rows.filter(row=>row[4]==='无').length,4);
 a.ok(section.rows.some(row=>row[1]===23&&row[2]===norm('楊裕瀨')&&row[5].includes('楊裕灝')));
 a.ok(!['core','recorded'].includes(county.status));
});
test('1991 Taipei city turnout verifies three districts independently of the candidate vote tables',async()=>{
 const result=await C.loadExpansionCoverage('national-assembly',1991,norm,fetcher);
 const city=result.counties.find(row=>row.county==='台北市');
 const metric=label=>city.metrics.find(entry=>entry.label===label).complete;
 a.equal(metric('区域选区投票统计'),3);
 a.equal(metric('区域候选人完整票表'),0);
 const section=city.centralEarlySections.find(row=>row.title==='1991台北市区域选区投票统计');
 a.deepEqual(section.rows.at(-1),['台北市区域合计',1788330,1085836,1065155,20681,'60.72%']);
 a.match(section.links[0][1],/#page=278$/);
 const bad=async filename=>{
  const response=await fetcher(filename);
  if(!filename.endsWith('/1991-assembly-taipei-city-d1-d3-bulletins/regional-turnout.json'))return response;
  const proof=await response.json();
  proof.districts[0].registered_voters+=1;
  proof.regionalTotal.registered_voters+=1;
  return {ok:true,json:async()=>proof};
 };
 await a.rejects(()=>C.loadExpansionCoverage('national-assembly',1991,norm,bad),/区域投票统计原表对账失败/);

});
