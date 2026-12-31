'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),L=require('../history-local.js'),proof=require('../sources/history-expansion/research/1994-taoyuan-pingtung-term-replay/evidence.json');
const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8')),fetcher=async p=>({ok:true,json:()=>read(p)});
const baseline=()=>read('assets/history-local-1994-council.json');
test('Taoyuan rolls cover all 56 seats and 60 successors, keeping near matches out',async()=>{
 const prior=await read('reports/research-handoffs/20261224-1994-taoyuan-late-term-attendance/roster.json');
 assert.deepEqual(new Set(proof.openingNormalized),new Set(prior.councilors.map(r=>r.姓名)));
 assert.equal(proof.openingNormalized.length,56);
 assert.equal(proof.lateNormalized.length,54);
 assert.deepEqual(proof.held.map(x=>x.candidate[1]),['林山峰','邱顯寶','吳振槖','黃仁杞','林誠榮']);
 const raw=await baseline(),winners=raw.districts.filter(d=>d.county==='桃園縣').flatMap(d=>d.candidates.filter(c=>c[5]).map(c=>c[1]));
 assert.equal(winners.length,60);
 assert.deepEqual(new Set(winners),new Set(proof.successor));
 const gazettes=await read('sources/history-expansion/research/2005-pingtung-council-registration-bulletins/source.json');
 for(const [key,f] of [['dong','d6.pdf'],['hsu','d7.pdf']])assert.equal(proof.sources[key].sha256,gazettes.files[f].sha256);
});
test('only empty fields on reviewed ballots change, guarding against stale or conflicting details',async()=>{
 const raw=await baseline(),before=structuredClone(raw),out=L.apply1994TaoyuanPingtungTerms(raw);
 assert.deepEqual(raw,before);
 assert.equal(proof.decisions.length,91);
 assert.equal(new Set(proof.decisions.map(x=>x.taskId)).size,91);
 for(const x of proof.decisions){
  const d=out.districts.find(d=>d.county===x.county&&d.number===x.district),n=x.candidate[0];
  assert.deepEqual(d.candidates.find(c=>c[0]===n),x.candidate);
  assert.equal(d.incumbent_sources[n].value,x.value);
  assert.equal(d.incumbent_sources[n].source_sha256,proof.sources[x.evidence[0]].sha256);
  delete d.incumbent_sources[n];
  if(!Object.keys(d.incumbent_sources).length&&!before.districts[out.districts.indexOf(d)].incumbent_sources)delete d.incumbent_sources;
 }
 assert.deepEqual(out,before);
 for(const change of [d=>d.candidates.reverse().forEach(c=>c[2]++),d=>d.incumbent_sources={3:{value:false}},d=>d.candidates.find(c=>c[0]===3)[1]='徐啟智']){
  const a=structuredClone(raw);
  change(a.districts.find(d=>d.county==='屏東縣'&&d.number===6));
  assert.throws(()=>L.apply1994TaoyuanPingtungTerms(a),/桃园屏东/);
 }
});
test('public council rows and candidate IDs match all 91 decisions and resolve five distinct peers',async()=>{
 const s=await L.loadCycle(1994,'council',fetcher);
 for(const [county,expected,votes] of [['桃园县',[38,99,0],634634],['屏东县',[9,6,101],466616]]){
  const rows=s.rows.filter(r=>r.type==='council'&&r.county===county);
  assert.deepEqual([true,false,null].map(v=>rows.filter(r=>r.incumbent===v).length),expected);
  assert.equal(rows.reduce((a,r)=>a+r.votes,0),votes);
 }
 for(const x of [...proof.decisions,...proof.held]){
  const c=s.candidacies.find(c=>c.candidacy_id===x.recordId);
  assert.equal(c.candidate_name_official,x.candidate[1]);
  assert.equal(c.votes,x.candidate[2]);
  assert.equal(c.incumbent_at_election,x.value??false);
 }
});
