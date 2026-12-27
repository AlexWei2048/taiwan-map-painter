'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),L=require('../history-local.js');
const archive=require('../assets/history-local-1994-council.json'),p=require('../sources/history-expansion/research/1994-yunlin-council-liao-chao-kuei-career/evidence.json');
test('1994 Yunlin Liao career only adds one exact nonincumbent field, all raw rows retained',()=>{
 const orig=JSON.stringify(archive),base=archive.districts.filter(d=>d.county==='雲林縣'),out=L.applyYunlin1994LiaoEvidence(archive),next=out.districts.filter(d=>d.county==='雲林縣'),unknown=ds=>ds.flatMap(d=>d.candidates.filter(c=>typeof d.incumbent_sources?.[c[0]]?.value!=='boolean')).length;
 A.deepEqual([base.length,base.flatMap(d=>d.candidates).length,unknown(base),unknown(next)],[6,77,40,39]);
 const d=next.find(d=>d.number===4),claim=d.incumbent_sources[6];A.equal(claim.value,false);A.deepEqual(d.candidates.find(c=>c[0]===6),p.candidate);A.equal(claim.source_sha256,p.official.sha256);A.equal(claim.source_url,p.official.url);A.equal(claim.secondary_source,p.secondary.url);A.equal(p.official.exactCareer,'雲林縣第13、14、15屆縣議員');
 const restored={...out,districts:out.districts.map(x=>{if(x!==d)return x;const inc={...x.incumbent_sources};delete inc[6];return {...x,incumbent_sources:inc}})};A.deepEqual(restored,archive);A.equal(JSON.stringify(archive),orig);
 for(const item of p.crosschecks){const a=require('../'+item.path).candidacies.find(c=>c.candidacy_id===item.candidateId);A.deepEqual([a.candidate_name_official,a.party_name_official,a.votes,a.elected_official,a.incumbent_at_election],['廖朝魁',item.party,item.votes,item.elected,item.incumbent])}
});
test('1994 Yunlin career guard refuses altered votes, name, prior identity or scope',()=>{
 for(const mutate of [d=>d.candidates.find(c=>c[0]===6)[2]++,d=>d.candidates.find(c=>c[0]===6)[1]='異名',d=>d.incumbent_sources[6]={value:true},d=>d.scope='其他']){const z=structuredClone(archive);mutate(z.districts.find(d=>d.county==='雲林縣'&&d.number===4));A.throws(()=>L.applyYunlin1994LiaoEvidence(z),/逐人對帳失敗/)}
});
