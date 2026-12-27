'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),L=require('../history-local.js');
const y=require('../sources/history-expansion/township-yilan-1990-official.json'),t=require('../sources/history-expansion/township-taipei-1990-official.json');
test('1990 township archives keep each county and source party-column definition separate',()=>{
 const r=C.township1990Coverage(t,y),e=C.matrixEntry(r,'宜兰县',1990,'township'),tp=C.matrixEntry(r,'台北县',1990,'township');
 assert.deepEqual([r.all.contests,r.all.candidates,e.contests,e.candidates,tp.contests,tp.candidates],[41,111,12,33,29,78]);
 assert.equal(r.all.status,'partial');assert.equal(e.status,'partial_verified');assert.equal(e.archiveDisplay.party,'推荐政党');
 assert.equal(tp.archiveTownships[0].candidates[1].affiliation_as_printed,'無');
 assert.equal(e.archiveTownships[0].candidates[0].nomination_as_printed,null);
 assert.equal(e.archiveTownships[6].candidates[0].gender,null);
 assert.equal(e.archiveTownships[11].candidates[0].gender,'男');
 assert.equal(L.years('township',true).includes(1990),false);
 const metric=Object.fromEntries(e.metrics.map(m=>[m.label,[m.complete,m.total]]));
 assert.deepEqual(metric['性别'],[32,33]);assert.deepEqual(metric['现任身份'],[10,33]);assert.deepEqual(metric['明示推荐政党'],[12,33]);assert.deepEqual(metric['四项独立投票统计'],[0,12]);
});
test('1990 Yilan township statistics cannot be conflated with same-day council district 4',()=>{
 const r=C.yilanTownship1990Coverage(y), ro=y.towns[1];
 assert.equal(ro.candidate_vote_sum,23286);assert.equal(ro.candidates.find(c=>c.elected).name,'陳國賢');
 assert(r.coverageNotes.some(n=>n.includes('39,499')&&n.includes('24,172')&&n.includes('61.20%')));
 for(const modify of [a=>{a.luodong_chronicle.ballots_cast=24498},a=>{a.luodong_chronicle.invalid_votes=886},
  a=>{a.towns[6].candidates[0].gender='女'},a=>{a.towns[6].candidates[0].nomination_as_printed='無'},
  a=>{a.towns[11].candidates[0].pdf_page=1},a=>{a.date='1986-02-01'}]){
  const a=structuredClone(y);modify(a);assert.throws(()=>C.yilanTownship1990Coverage(a));
 }
});

test('Luodong 1990 incumbent fields use exact historical term and three unchanged official rows',()=>{
 const A=require('../history-early-local-archive.js'), e=C.yilanTownship1990Coverage(y), rows=A.records({office:'township',year:1990,counties:[e]}), target=rows.filter(x=>/^[羅罗]东镇$/.test(x.district));
 assert.equal(rows.length,33);assert.equal(target.length,3);assert.deepEqual(target.map(x=>x.votes),[5493,9245,8548]);assert(target.every(x=>x.incumbent===false&&x.incumbentSource.officeholder==='黃義聯'));assert.equal(rows.filter(x=>x.incumbent!==null).length,10);
 const copy=structuredClone(y);copy.luodong_chronicle.incumbent_review.officeholder='陳國賢';assert.throws(()=>C.yilanTownship1990Coverage(copy));
});

test('1990 Suao and Toucheng exact tenure evidence admits just seven candidate fields',()=>{
 const A=require('../history-early-local-archive.js'),e=C.yilanTownship1990Coverage(y),rows=A.records({office:'township',year:1990,counties:[e]});
 const su=rows.filter(x=>x.incumbentSource?.officeholder==='林文吉'),to=rows.filter(x=>x.incumbentSource?.officeholder==='林樂善');
 assert.deepEqual(su.map(x=>[x.votes,x.incumbent]),[[4154,false],[6154,false],[2468,false],[10042,false]]);
 assert.deepEqual(to.map(x=>[x.votes,x.incumbent]),[[7602,false],[7960,true],[610,false]]);
 assert.equal(rows.length,33);assert.equal(rows.filter(x=>x.incumbent===null).length,23);assert.equal(rows.filter(x=>x.incumbent===true).length,1);
 const negative=[a=>a.incumbent_term_reviews_20261227.pop(),a=>a.incumbent_term_reviews_20261227[0].source_url+='x',a=>a.incumbent_term_reviews_20261227[0].officeholder='林欣賢',a=>a.incumbent_term_reviews_20261227[0].term_end='1989-01-20',a=>a.incumbent_term_reviews_20261227[0].candidates[0].incumbent=true,a=>a.incumbent_term_reviews_20261227[1].candidates[1].votes++,a=>a.towns[3].candidates[0].name='陳忠茂X',a=>a.incumbent_term_reviews_20261227[1].next_term_start='1989-03-01'];
 for(const modify of negative){const a=structuredClone(y);modify(a);assert.throws(()=>C.yilanTownship1990Coverage(a));}
 const fs=require('node:fs'),path=require('node:path'),marker='-yilan1990-suao-toucheng-tenure7-v1',base=path.join(__dirname,'..');
 for(const f of ['history-loader.js','index.html','map-v60.html'])assert(fs.readFileSync(path.join(base,f),'utf8').includes(marker));
});
