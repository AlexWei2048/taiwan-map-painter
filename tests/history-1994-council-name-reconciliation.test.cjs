'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const L=require('../history-local.js'),proof=require('../sources/history-expansion/research/1994-council-name-reconciliation/evidence.json');
const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'));
const fetcher=async p=>({ok:true,json:()=>read(p)}),raw=()=>read('assets/history-local-1994-council.json');
test('reconcile eight held candidates against full prior and successor councils',async()=>{
 const a=await raw(),before=structuredClone(a),out=L.apply1994NearNameDecisions(a);
 assert.deepEqual(a,before);
 assert.equal(new Set(proof.decisions.map(x=>x.taskId)).size,8);
 assert.equal(proof.decisions.filter(x=>x.value).length,1);
 for(const [county,[size,seats]] of Object.entries({'桃園縣':[56,60],'臺中縣':[55,57],'臺中市':[43,45],'基隆市':[28,28]})){
  const {prior,successor}=proof.rosters[county];
  assert.equal(new Set(prior).size,size);
  assert.equal(new Set(successor).size,seats);
  const winners=a.districts.filter(d=>d.county===county).flatMap(d=>d.candidates.filter(v=>v[5]).map(v=>v[1]===proof.variant.raw?proof.variant.display:v[1]));
  assert.deepEqual(new Set(winners),new Set(successor));
 }
 for(const x of proof.decisions){
  const d=out.districts.find(d=>d.county===x.county&&d.number===x.district);
  const u=d.incumbent_sources[x.candidate[0]],r=proof.rosters[x.county];
  assert.equal(u.value,x.value);assert.equal(u.source_sha256,r.sources[0].sha256);
  assert.equal(r.prior.includes(x.candidate[1]),false);
  if(x.comparison){
   assert.ok(r.prior.includes(x.comparison[3]));
   const peer=out.districts.find(d=>d.county===x.county&&d.number===x.comparison[0]);
   assert.deepEqual(peer.candidates.find(v=>v[0]===x.comparison[2]),x.comparison.slice(2));
   assert.equal(peer.incumbent_sources[x.comparison[2]].value,true);
  }else{
   assert.ok([r.prior,r.late,r.successor].every(names=>names.includes('楊勇傳')));
   assert.equal(d.name_sources[13].display_name,'楊勇傳');
  }
 }
 assert.equal(out.districts.find(d=>d.county==='桃園縣'&&d.number===9).incumbent_sources[2].previous_review.method,'identity_conflict_withdrawn');
});
test('reject changes in the ballot, comparison, incumbent evidence or successor roster',async()=>{
 for(const [county,number,edit] of [
  ['桃園縣',1,d=>d.candidates.find(v=>v[0]===23)[2]++],
  ['臺中縣',8,d=>d.incumbent_sources[2].value=false],
  ['臺中市',3,d=>d.incumbent_sources[13]={value:true}],
  ['基隆市',1,d=>d.candidates.find(v=>v[5])[1]='異文']]){
  const a=await raw();edit(a.districts.find(d=>d.county===county&&d.number===number));
  assert.throws(()=>L.apply1994NearNameDecisions(a),/1994近名核验/);
 }
});
test('public records retain ballot names, votes and the two unresolved Taichung county cases',async()=>{
 const s=await L.loadCycle(1994,'council',fetcher);
 for(const x of proof.decisions){
  const c=s.candidacies.find(c=>c.candidacy_id===x.recordId);
  assert.equal(c.candidate_name_official,x.candidate[1]);assert.equal(c.votes,x.candidate[2]);
  assert.equal(c.incumbent_at_election,x.value);
  if(x.value)assert.equal(c.candidate_name,'杨勇传');
 }
 for(const [county,expected] of [['桃园县',[38,99,0,634634]],['基隆市',[22,49,0,148355]],['台中县',[38,72,2,655544]],['台中市',[32,57,0,330293]]]){
  const rows=s.rows.filter(r=>r.type==='council'&&r.county===county);
  assert.deepEqual([...([true,false,null].map(v=>rows.filter(r=>r.incumbent===v).length)),rows.reduce((a,r)=>a+r.votes,0)],expected);
 }
});
