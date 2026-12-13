'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../history-observation-core.js');

const manifest={datasets:[
 {id:'township-legacy-regular',office:'township',year:2026,ballot:'regional'},
 {id:'township-explicit-regular',office:'township',year:2026,nature:'regular',ballot:'regional'},
 {id:'township-by-election',office:'township',year:2026,nature:'by-election',ballot:'regional'},
 {id:'council-regular',office:'council',year:2026,nature:'regular',ballot:'plains'},
 {id:'township-older',office:'township',year:2022,nature:'regular',ballot:'regional'}
]};

test('regular village overview excludes same-year by-election datasets and keeps legacy regular records',()=>{
 const rows=Core.selectVillageDatasets(manifest,'township',2026,'regular');
 assert.deepEqual(rows.map(x=>x.id),['township-legacy-regular','township-explicit-regular']);
});

test('by-election village overview selects only the requested election nature',()=>{
 const rows=Core.selectVillageDatasets(manifest,'township',2026,'by-election');
 assert.deepEqual(rows.map(x=>x.id),['township-by-election']);
});


test('cross-cycle county scope uses historical county names without mixing adjacent independent cities',()=>{
 assert.deepEqual(Core.overviewHistoricalCounties('台中市',2006),['台中市','台中县']);
 assert.deepEqual(Core.overviewHistoricalCounties('台中市',2010),['台中市']);
 assert.deepEqual(Core.overviewHistoricalCounties('高雄市',2006),['高雄市','高雄县']);
 assert.deepEqual(Core.overviewHistoricalCounties('新北市',2008),['台北县']);
 assert.deepEqual(Core.overviewHistoricalCounties('桃园市',2010),['桃园县']);
 assert.deepEqual(Core.overviewHistoricalCounties('桃园市',2014),['桃园市']);
 assert.deepEqual(Core.overviewHistoricalCounties('嘉义市',2006),['嘉义市']);
 assert.deepEqual(Core.overviewHistoricalCounties('新竹市',2006),['新竹市']);
 assert.equal(new Set(Core.overviewCounties).size,22);
 assert.equal(Core.overviewCountyKey('金門縣'),'金门');
 assert.equal(Core.overviewCountyKey('連江縣'),'马祖');
 assert.deepEqual(Core.overviewHistoricalCounties('台中市',2010,'2010-05-01'),['台中市','台中县']);
});
test('cross-cycle aggregation uses weighted ratios and never converts missing fields to zero',()=>{
 const a={registeredVoters:100,ballotsCast:80,validVotes:76,invalidVotes:4,turnout:80,validRate:95,candidateCount:2,electedCount:1};
 const b={registeredVoters:900,ballotsCast:450,validVotes:441,invalidVotes:9,turnout:50,validRate:98,candidateCount:3,electedCount:1};
 const result=Core.overviewCombineMetrics([a,b]);
 assert.equal(result.registeredVoters,1000);
 assert.equal(result.turnout,53);
 assert.equal(result.validRate,517/530*100);
 assert.equal(result.candidateCount,5);
 assert.equal(result.electedCount,2);
 const partial=Core.overviewCombineMetrics([a,{...b,registeredVoters:null,turnout:null,invalidVotes:null,validRate:null,electedCount:null}]);
 assert.equal(partial.registeredVoters,null);assert.equal(partial.turnout,null);assert.equal(partial.invalidVotes,null);assert.equal(partial.validRate,null);assert.equal(partial.electedCount,null);
 assert.equal(partial.validVotes,517);
 assert.equal(Core.overviewStrictSum([0,0]),0);assert.equal(Core.overviewStrictSum([0,null]),null);
 assert.equal(Core.overviewStrictSum([]),null);
});


test('overview exports a real four-sheet Excel workbook with numeric rates and missing values',()=>{
 const bytes=Core.overviewWorkbook({
  '选举概况':{head:['届次','有效票','投票率（%）','无效票','资料状态'],rows:[['2005/2006',123,'60.25',null,'待核 & <来源>'],[2022,0,0,0,'=1+1']]},
  '地区明细':{head:['县市'],rows:[['金门']]},
  '候选人结果':{head:['候选人'],rows:[]},
  '政党统计':{head:['政党','得票率（%）'],rows:[['无党籍',12.5]]}
 });
 const zip=Buffer.from(bytes),files=new Map();let p=0;
 while(zip.readUInt32LE(p)===0x04034b50){
  const size=zip.readUInt32LE(p+18),nameLength=zip.readUInt16LE(p+26),extra=zip.readUInt16LE(p+28),name=zip.subarray(p+30,p+30+nameLength).toString(),start=p+30+nameLength+extra;
  files.set(name,zip.subarray(start,start+size).toString());p=start+size;
 }
 assert.equal(zip.readUInt32LE(p),0x02014b50);assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);
 assert.equal(files.size,9);
 assert.deepEqual([...files.get('xl/workbook.xml').matchAll(/<sheet name="([^"]+)"/g)].map(m=>m[1]),['选举概况','地区明细','候选人结果','政党统计']);
 const first=files.get('xl/worksheets/sheet1.xml');
 assert.match(first,/<c r="B2"><v>123<\/v><\/c>/);
 assert.match(first,/<c r="C2" s="2"><v>0\.6025<\/v><\/c>/);
 assert.doesNotMatch(first,/r="D2"/);assert.match(first,/<c r="D3"><v>0<\/v><\/c>/);
 assert.match(first,/2005\/2006/);assert.match(first,/待核 &amp; &lt;来源&gt;/);assert.match(first,/<t xml:space="preserve">=1\+1<\/t>/);assert.doesNotMatch(first,/<f>/);
 assert.match(first,/<autoFilter ref="A1:E3"/);
 assert.match(files.get('xl/worksheets/sheet2.xml'),/金门/);
 assert.match(files.get('xl/worksheets/sheet3.xml'),/<dimension ref="A1:A1"/);
 assert.match(files.get('xl/worksheets/sheet4.xml'),/<v>0\.125<\/v>/);
 assert.match(files.get('xl/styles.xml'),/numFmtId="10"/);
});
