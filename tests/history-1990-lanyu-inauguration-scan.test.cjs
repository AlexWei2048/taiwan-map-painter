'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),H=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const source='sources/history-expansion/taitung-1990-local-winners-review.json';
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p.split('?')[0]),'utf8'));
function run(change=()=>{},office='township'){return H.loadEarlyLocalCoverage(office,1990,norm,async p=>({ok:true,json:async()=>{const q=read(p);if(p===source)change(q);return q}}))}
test('Lanyu contemporaneous inauguration date only, no identity or ballot adoption',async()=>{
 const old=await run(p=>delete p.corroboration.lanyu.inauguration_evidence),now=await run(),o=old.counties.find(x=>x.county==='台东县'),e=now.counties.find(x=>x.county==='台东县');
 a.equal(e.status,o.status);a.equal(e.candidates,0);a.deepEqual(e.metrics,o.metrics);a.equal(e.metrics.find(x=>x.label==='台东县史所列无异文乡镇市长当选人姓名').complete,14);
 const record=e.taitung1990Chronicle.evidence.township.towns.find(x=>x.town==='蘭嶼鄉');a.equal(record.accepted_name,null);a.equal(record.source_name,'謝失明');
 const sec=e.centralEarlySections.find(x=>x.title==='1990兰屿乡长就职交接旁证');a.deepEqual(sec.rows[0],['1990-03-01','15:00','乡公所会议室','谢姓／周姓','仍待当届公告']);
 a.deepEqual(now.counties.filter(x=>x.county!=='台东县'),old.counties.filter(x=>x.county!=='台东县'));
 const original=await run(p=>delete p.corroboration.lanyu.inauguration_evidence,'council'),current=await run(()=>{},'council');
 const c=current.counties.find(x=>x.county==='台东县');delete c.taitung1990Chronicle.evidence.corroboration.lanyu.inauguration_evidence;
 a.deepEqual(original,current);
});
test('Lanyu source scope rejects altered event date, identity, vote or scan evidence',async()=>{
 for(const mutate of [x=>x.date='1990-01-20',x=>x.incoming_full_name='謝朱明',x=>x.election_winner='謝朱明',x=>x.votes=1,x=>x.source.retrieved_image_sha256='0'.repeat(64),x=>x.outgoing_surname='陳']){
  await a.rejects(run(p=>mutate(p.corroboration.lanyu.inauguration_evidence)),/1990台东县史名单范围或对账错误/);
 }
});
