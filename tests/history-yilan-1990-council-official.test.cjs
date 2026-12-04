'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-coverage.js'),L=require('../history-local.js'),a=require('../sources/history-expansion/council-yilan-1990-official.json');
const read=()=>C.yilanCouncil1990Coverage(a);
test('1990 Yilan original council covers only the historic county and preserves evidence gaps',()=>{
 const r=read(),e=r.counties[0];
 assert.equal(r.all.status,'partial');
 assert.equal(e.county,'宜兰县');assert.equal(e.status,'partial_verified');assert.equal(e.contests,9);assert.equal(e.candidates,60);assert.equal(e.townRows,0);
 assert.equal(C.matrixEntry(r,'桃园县',1990,'council').status,'unknown');
 const m=Object.fromEntries(e.metrics.map(x=>[x.label,[x.complete,x.total]]));
 assert.deepEqual(m['推荐政党（含原表明确“无”）'],[56,60]);
 assert.deepEqual(m['已有选举人数和投票人数的选区'],[1,9]);
 assert.deepEqual(m['四项独立投票统计'],[0,9]);
 assert.deepEqual(m['实际当选席次'],[33,33]);
 assert.equal(L.years('council',true).includes(1990),false);
});
test('1990 Yilan cross-page records, ballot crop, quotas and voter boundaries',()=>{
 const d=read().counties[0].candidateArchive.groups,r=d.flatMap(x=>x.candidates);
 assert.equal(d[2].candidates[6].pdf_page,2);assert.equal(d[2].candidates[6].name,'游濸木');
 assert.equal(d[1].candidates[2].nomination_as_printed,null);assert.equal(d[0].candidates[2].nomination_as_printed,'無');
 assert.equal(r.filter(c=>c.remark_as_printed==='婦女保障').length,1);assert.equal(d[0].candidates[11].name,'林于月');
 assert.deepEqual(d.map(g=>g.electorate),['regional','regional','regional','regional','regional','regional','regional','mountain','mountain']);
 assert.equal(d[7].towns_as_printed.length,7);assert.deepEqual(d[5].towns_as_printed,['三星鄉','大同鄉']);
 assert.equal(d[8].candidates.filter(x=>x.number===2&&x.name==='陳生喜').length,1);
 assert.equal(d.map(x=>x.candidate_vote_sum).reduce((x,y)=>x+y,0),195184);
 for(const change of [
  x=>x.date='1986-01-01',x=>x.districts[8].electorate='plains',x=>x.districts[8].candidates.push(x.districts[8].candidates[1]),
  x=>x.districts[2].candidates[6].pdf_page=1,x=>x.districts[3].candidates[6].votes++,x=>x.districts[0].women_seats=1,
  x=>x.companion_sources.luodong_chronicle.invalid_votes=305,x=>x.source_artifacts.duplicated_rows[0].votes=762,
 ]){const raw=structuredClone(a);change(raw);assert.throws(()=>C.yilanCouncil1990Coverage(raw));}
});
