'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const L=require('../history-local.js'),raw=require('../assets/history-local-1994-council.json');
const proof=require('../sources/history-expansion/research/1994-penghu-council-term12/evidence.json');
const returns=require('../sources/history-expansion/research/1994-penghu-council-contemporary-crosscheck/evidence.json');
const get=d=>d.districts.filter(x=>x.county===proof.county);
test('Penghu 1994 election falls inside term 12 and changes only ten previously unknown Magong records',()=>{
 const before=structuredClone(raw),result=L.applyPenghu1994CouncilTerm(raw);
 a.deepEqual(raw,before);
 a.equal(proof.date,'1994-01-29');a.ok(proof.start<=proof.date&&proof.date<=proof.end);
 a.equal(proof.members.length,19);a.equal(new Set(proof.members).size,19);
 a.deepEqual(proof.countyRoll.flat().sort(),[...proof.members].sort());
 a.deepEqual(proof.decisions.map(x=>x.candidate[0]),[1,5,7,8,10,11,12,18,19,20]);
 const matches=[];
 for(const d of get(result)){
  const t=returns.districts.find(x=>x.district===d.number);
  a.equal(t.printedSubtotal,d.valid_votes);
  for(const [number,name,votes,,,won] of d.candidates){
   const q=t.candidates.find(r=>r.number===number),source=d.incumbent_sources[number];
   a.deepEqual([q.printedName,q.votes,q.elected],[name.replace('双','雙'),votes,won]);
   a.equal(source.value,proof.members.includes(name));
   if(source.value)matches.push([d.number,number,name,votes,won]);
   if(won)a.equal(q.marker,source.value?'△':'○');
  }
 }
 a.deepEqual(matches,proof.matches);a.equal(matches.length,14);a.equal(matches.filter(x=>x[4]).length,11);
 const restored=structuredClone(result),first=get(restored).find(x=>x.number===1);
 for(const x of proof.decisions){
  const n=x.candidate[0],s=first.incumbent_sources[n];
  a.deepEqual(first.candidates.find(c=>c[0]===n),x.candidate);
  a.deepEqual([x.prior,x.value,s.value,s.original_name,s.votes,s.source_sha256,s.secondary_source_sha256],[null,false,false,x.candidate[1],x.candidate[2],proof.sources[1].sha256,proof.sources[2].sha256]);
  delete first.incumbent_sources[n];
 }
 a.deepEqual(restored,before);
});
test('Penghu rejects scope, prior identity, compensated vote transfers and near names',()=>{
 for(const mutate of [d=>d.scope='湖西鄉',d=>d.incumbent_sources[1]={value:true},d=>d.candidates[0][1]='許源總',
  d=>{d.candidates[0][2]++;d.candidates[1][2]--;},d=>d.candidates[0][5]=true,d=>d.candidates[0][3]='中國國民黨']){
  const r=structuredClone(raw);mutate(get(r).find(d=>d.number===1));a.throws(()=>L.applyPenghu1994CouncilTerm(r),/1994澎湖/);
 }
});
test('Penghu 1994 both public row formats retain false as a known identity',async()=>{
 const result=await L.loadCycle(1994,'council',async p=>({ok:true,json:()=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p.split('?')[0])))}));
 const rows=result.rows.filter(r=>r.type==='council'&&r.county==='澎湖县');
 a.equal(rows.length,42);a.equal(rows.filter(r=>r.incumbent===false).length,28);
 for(const x of proof.decisions){
  const c=result.candidacies.find(c=>c.candidacy_id===x.recordId);
  a.deepEqual([c.incumbent_at_election,c.candidate_name_official,c.votes,c.elected_official],[false,x.candidate[1],x.candidate[2],false]);
  a.equal(rows.find(r=>r.district==='第1选举区'&&Number(r.number)===x.candidate[0]).incumbent,false);
 }
});
