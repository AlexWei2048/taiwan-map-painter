'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),L=require('../history-local.js'),proof=require('../sources/history-expansion/research/1994-hualien-council-complete-roll/evidence.json');
const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8')),fetcher=async p=>({ok:true,json:()=>read(p)});
const baseline=()=>read('assets/history-local-1994-council.json');
const local=a=>a.districts.filter(d=>d.county==='花蓮縣');
test('Hualien 1994: 33 seats agree before and after the poll, including all 23 returning candidates',async()=>{
 const opening=await read(proof.opening),prior=new Map(opening.rows.map(r=>[r.candidate_name,r.district_number]));
 assert.equal(prior.size,33);
 assert.deepEqual(opening.source.printed_pages,proof.openingPages);
 assert.deepEqual(proof.rolls.map(r=>r.pages.map(p=>p.printed)),[[975,976],[979],[1103,1104]]);
 for(const r of proof.rolls){
  assert.deepEqual(r.pages.flatMap(p=>p.names).sort(),[...prior.keys()].sort());
  for(const p of r.pages)assert.match(p.sha256,/^[a-f0-9]{64}$/);
 }
 const a=await baseline(),ds=local(a),names=ds.flatMap(d=>d.candidates.map(v=>v[1]));
 assert.equal(names.filter(n=>prior.has(n)).length,23);
 for(const d of ds)for(const v of d.candidates)if(prior.has(v[1]))assert.equal(prior.get(v[1]),d.number);
 assert.equal(new Set(proof.decisions.map(x=>x.taskId)).size,55);
 assert.equal(new Set(proof.decisions.map(x=>x.recordId)).size,55);
 const result=L.applyHualien1994FullRoll(a);
 assert.deepEqual(a,await baseline());
 for(const x of proof.decisions){
  const d=local(result).find(d=>d.number===x.district&&d.electorate===x.electorate),[no,name]=x.candidate;
  assert.equal(prior.has(name),false);
  assert.deepEqual(d.candidates.find(v=>v[0]===no),x.candidate);
  const v=d.incumbent_sources[no];
  assert.equal(v.value,false);
  assert.equal(v.source_sha256,proof.rolls[1].pages[0].sha256);
  assert.equal(v.secondary_source_sha256,proof.rolls[0].pages[0].sha256);
  assert.equal(v.original_name,name);
  delete d.incumbent_sources[no];
  if(!Object.keys(d.incumbent_sources).length&&!ds.find(t=>t.number===d.number).incumbent_sources)delete d.incumbent_sources;
 }
 assert.deepEqual(result,a);
});
test('Hualien: reject existing decisions and drift even if district vote totals match',async()=>{
 const a=await baseline(),x=proof.decisions[0],d=local(a).find(d=>d.number===x.district);
 d.incumbent_sources[x.candidate[0]]={value:true};
 assert.throws(()=>L.applyHualien1994FullRoll(a),/花蓮/);
 delete d.incumbent_sources[x.candidate[0]];
 d.candidates.find(v=>v[0]===x.candidate[0])[2]++;
 d.candidates.find(v=>v[0]!==x.candidate[0])[2]--;
 assert.throws(()=>L.applyHualien1994FullRoll(a),/花蓮/);
});
test('Hualien: expose 84 decisions and preserve votes through the public loader',async()=>{
 const s=await L.loadCycle(1994,'council',fetcher),rows=s.rows.filter(r=>r.type==='council'&&r.county==='花莲县');
 assert.deepEqual([true,false,null].map(v=>rows.filter(r=>r.incumbent===v).length),[23,61,0]);
 assert.equal(rows.reduce((n,r)=>n+r.votes,0),148031);
 for(const x of proof.decisions){
  const c=s.candidacies.find(c=>c.candidacy_id===x.recordId);
  assert.equal(c.candidate_name_official,x.candidate[1]);
  assert.equal(c.votes,x.candidate[2]);
  assert.equal(c.incumbent_at_election,false);
  assert.equal(c.incumbent_source.method,'full_term_roster_and_bracketing_registers');
 }
});
const city=require('../sources/history-expansion/research/1994-tainan-city-term-replay/evidence.json');
test('Original Tainan city: 40 sworn, compare the whole roster including four unlabelled seats',async()=>{
 const opening=await read(city.opening),late=await read(city.lateReport);
 assert.equal(opening.oath.sworn_count,40);
 assert.deepEqual(city.openingPages,opening.pages.map(p=>p.scan));
 assert.deepEqual(city.openingNames,opening.pages.flatMap(p=>p.members.map(m=>m.name)));
 assert.equal(new Set(city.openingNames).size,40);
 assert.deepEqual(city.charts.map(c=>c.sha256),['octchart','winterchart'].map(k=>late.evidenceSources[k].sha256));
 assert.deepEqual(city.charts[0].seats,city.charts[1].seats);
 const seats=city.charts[0].seats;
 assert.deepEqual(seats.flatMap((n,i)=>n?[]:[i+1]),[16,28,31,37]);
 assert.equal(new Set(seats.filter(Boolean)).size,36);
 assert.deepEqual(city.openingNames.filter(n=>!seats.includes(n)),['楊明珠','王國清','郭華宗','施台生']);
 const a=await baseline(),next=L.applyTainanCity1994FullRoll(a);
 assert.deepEqual(await baseline(),a);
 assert.equal(new Set(city.decisions.map(x=>x.taskId)).size,39);
 for(const x of city.decisions){
  const d=next.districts.find(d=>d.county==='臺南市'&&d.number===x.district);
  assert.deepEqual(d.candidates.find(v=>v[0]===x.candidate[0]),x.candidate);
  assert.equal(city.openingNames.includes(x.candidate[1]),false);
  assert.equal(d.incumbent_sources[x.candidate[0]].source_sha256,city.openingPages[0].sha256);
  delete d.incumbent_sources[x.candidate[0]];
 }
 assert.deepEqual(next,a);
 const d=a.districts.find(d=>d.county==='臺南市'&&d.number===1);
 d.incumbent_sources[city.decisions[0].candidate[0]]={value:true};
 assert.throws(()=>L.applyTainanCity1994FullRoll(a),/臺南市/);
});
test('Tainan 1994: keep 黃文隆 unresolved and 謝艷德 elected, no change in the county',async()=>{
 const s=await L.loadCycle(1994,'council',fetcher),rows=s.rows.filter(r=>r.type==='council'&&r.county==='台南市');
 assert.deepEqual([true,false,null].map(v=>rows.filter(r=>r.incumbent===v).length),[22,59,1]);
 assert.equal(rows.reduce((n,r)=>n+r.votes,0),319048);
 assert.deepEqual(city.held.map(x=>x.candidate[1]),['黃文隆']);
 assert.equal(city.decisions.find(x=>x.candidate[1]==='謝艷德').candidate[5],true);
 for(const x of [...city.decisions,...city.held]){
  const c=s.candidacies.find(c=>c.candidacy_id===x.recordId);
  assert.equal(c.candidate_name_official,x.candidate[1]);
  assert.equal(c.votes,x.candidate[2]);
  assert.equal(c.incumbent_at_election,x.value??null);
  assert.equal(city.openingNames.includes(c.candidate_name_official),false);
 }
 const official=s.candidacies.filter(c=>c.candidacy_id.startsWith('1994-council-counties:台南市:')&&c.incumbent_at_election===true);
 assert.equal(official.length,22);
 for(const c of official)assert.ok(city.openingNames.includes(c.candidate_name_official));
});
