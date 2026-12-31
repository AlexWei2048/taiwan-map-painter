'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),L=require('../history-local.js'),proof=require('../sources/history-expansion/research/1994-keelung-council-three-rolls/evidence.json');
const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8')),fetcher=async p=>({ok:true,json:()=>read(p)});
const baseline=async()=>L.applyKeelung1994NonincumbentEvidence(await read('assets/history-local-1994-council.json'));
const city=a=>a.districts.filter(d=>d.county==='基隆市');
test('1994 Keelung compares all prior winners with three complete term rolls, including leave and blank columns',async()=>{
 const archive=await read('sources/history-expansion/research/1994-keelung-council-incumbency/evidence.json');
 const chronicle=await read('sources/history-expansion/keelung-1990-council-winners-review.json');
 assert.deepEqual(proof.priorWinnersNormalized,chronicle.groups.flatMap(g=>g.winners.map(w=>w.name.replace('杜卻','杜却'))));
 assert.deepEqual(proof.seatColumns,archive.rosters.old_columns);
 assert.deepEqual(proof.successorColumns,archive.rosters.new_columns);
 assert.deepEqual(new Set(proof.priorWinnersNormalized),new Set([...proof.seatColumns,'陳亦文']));
 for(const [i,k] of ['special_18_roll','regular_roll_a','regular_roll_b','special_19_roll','new_term_roll'].entries()){
  assert.equal(proof.sources[i].sha256,archive.sources[k].sha256);
  assert.equal(proof.sources[i].url,archive.sources[k].url);
 }
 assert.match(proof.sources.at(-1).locator,/林文祺.*里长.*市议员/);
 assert.match(proof.sources.at(-1).url,/^https:\/\/bulletin\.cec\.gov\.tw/);
 const stale=await baseline();
 city(stale).find(d=>d.number===5).incumbent_sources[7].value=false;
 assert.throws(()=>L.applyKeelung1994TermRoll(stale),/跨期名册/);
 const a=await baseline(), b=structuredClone(a), out=L.applyKeelung1994TermRoll(a);
 assert.deepEqual(a,b);
 assert.equal(proof.decisions.length,40);
 assert.equal(new Set(proof.decisions.map(x=>x.taskId)).size,40);
 for(const x of proof.decisions){
  const d=city(out).find(d=>d.number===x.district),[n,name]=x.candidate;
  assert.deepEqual(d.candidates.find(c=>c[0]===n),x.candidate);
  assert.equal(d.incumbent_sources[n].value,false);
  assert.equal(d.incumbent_sources[n].source_sha256,proof.sources[0].sha256);
  assert.equal(proof.successorColumns.includes(name),x.candidate[5]);
  delete d.incumbent_sources[n];
 }
 assert.deepEqual(out,b);
});
test('Keelung rejects stale ballot, conflicting field and vote drift',async()=>{
 for(const change of [(d,n)=>d.candidates.find(c=>c[0]===n)[1]='陳亦文',(d,n)=>d.incumbent_sources={...d.incumbent_sources,[n]:{value:true}},d=>d.valid_votes++]){
  const a=await baseline(),x=proof.decisions[0];
  change(city(a).find(d=>d.number===x.district),x.candidate[0]);
  assert.throws(()=>L.applyKeelung1994TermRoll(a),/跨期名册/);
 }
});
test('public 1994 council rows and candidacies resolve the one spelling variant and resolve 40 exact keys',async()=>{
 const s=await L.loadCycle(1994,'council',fetcher);
 const rows=s.rows.filter(r=>r.type==='council'&&r.county==='基隆市');
 assert.deepEqual([true,false,null].map(v=>rows.filter(r=>r.incumbent===v).length),[22,49,0]);
 assert.deepEqual(proof.held.map(x=>x.candidate[1]).sort(),['楊永傳'].sort());
 for(const x of [...proof.decisions,...proof.held]){
  const c=s.candidacies.find(c=>c.candidacy_id===x.recordId);
  assert.equal(c.candidate_name_official,x.candidate[1]);
  assert.equal(c.votes,x.candidate[2]);
  assert.equal(c.incumbent_at_election,x.value??true);
  assert.equal(rows.find(r=>r.district==='第'+x.district+'选举区'&&Number(r.number)===x.candidate[0]).incumbent,x.value??true);
 }
});
