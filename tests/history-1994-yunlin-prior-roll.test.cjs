'use strict';
const test=require('node:test'),a=require('node:assert/strict'),raw=require('../assets/history-local-1994-council.json'),e=require('../sources/history-expansion/research/1994-yunlin-council-incumbency-roll/evidence.json');
test('1994 Yunlin: fourteen missing incumbencies, source identity and vote accounting',()=>{a.equal(e.rows.length,14);a.equal(new Set(e.rows.map(r=>r.taskId)).size,14);for(const r of e.rows){const d=raw.districts.find(x=>x.county==='雲林縣'&&x.number===r.district&&x.electorate==='regional'),c=d.candidates.find(x=>x[0]===r.ballot),p=d.incumbent_sources[String(r.ballot)];a.deepEqual([c[1],c[2],c[5]],[r.original_name,r.votes,true]);a.equal(p.value,true);a.equal(p.original_name,r.original_name);a.equal(p.votes,r.votes);a.equal(p.source_sha256,e.pages[1].sha256);a.equal(p.secondary_source_sha256,e.pages[0].sha256);a.equal(p.tertiary_source_sha256,e.pages[2].sha256);a.ok(e.pages.every(x=>x.matched_names.includes(r.original_name)));a.equal(d.valid_votes,d.candidates.reduce((s,x)=>s+x[2],0));a.equal(d.seats,d.candidates.filter(x=>x[5]===true).length);}});
test('1994 Yunlin: eight additional incumbencies preserve the official results', () => {
 const evidence=require('../sources/history-expansion/research/1994-yunlin-council-incumbency-roll/additional-incumbents.json');
 a.equal(evidence.rows.length,8);
 a.equal(new Set(evidence.rows.map(r=>r.recordId)).size,8);
 const closing=evidence.pages.find(page=>page.id==='closing');
 for(const row of evidence.rows){
  const district=raw.districts.find(d=>d.county==='雲林縣'&&d.number===row.district&&d.electorate==='regional');
  const candidate=district.candidates.find(c=>c[0]===row.ballot);
  a.deepEqual([candidate[1],candidate[2],candidate[5]],[row.original_name,row.votes,false]);
  const incumbent=district.incumbent_sources[String(row.ballot)];
  a.equal(incumbent.value,true);
  a.equal(incumbent.source_sha256,closing.sha256);
  a.equal(incumbent.ballot_number,row.ballot);
  a.equal(incumbent.votes,row.votes);
  a.equal(district.candidates.reduce((sum,c)=>sum+c[2],0),district.valid_votes);
  a.equal(district.candidates.filter(c=>c[5]).length,district.seats);
 }
});
