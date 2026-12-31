'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const L=require('../history-local.js'),proof=require('../sources/history-expansion/research/1994-taitung-term-chronicle/evidence.json');
const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'));
const fetcher=async p=>({ok:true,json:()=>read(p)}),raw=()=>read('assets/history-local-1994-council.json');
const districts=a=>a.districts.filter(d=>d.county==='臺東縣');
test('Taitung elected roll, oath, term references and six official biography anchors remain traceable',async()=>{
 const roll=await read(proof.archive);
 assert.deepEqual(proof.groups,roll.council.groups);
 assert.deepEqual(proof.groups.map(g=>g.winners.length),[9,2,2,3,1,2,2,1,3,1,1,1,1,1]);
 assert.equal(proof.refs['408362'].url,roll.source.url);
 assert.match(proof.refs['408400'].locator,/宣誓就职/);
 assert.equal(proof.chronicleReview.pages.reduce((s,p)=>s+p.records,0),1200);
 const files=await read('sources/history-expansion/research/2005-taitung-council-bulletin/sources.json');
 assert.equal(Object.keys(proof.bulletins).length,6);
 for(const item of Object.values(proof.bulletins))assert.ok(files.some(f=>f.sha256===item.sha256&&f.url===item.url));
});
test('1994 Taitung same-district exact matches, near names and the five exclusions',async()=>{
 const prior=new Map(proof.groups.flatMap(g=>g.winners.map(w=>[w.name,g.group_number])));
 assert.equal(prior.size,30);
 const a=await raw(),copy=structuredClone(a),out=L.apply1994TaitungTerm(a);
 assert.deepEqual(a,copy);
 assert.equal(proof.decisions.length,57);assert.equal(proof.decisions.filter(x=>x.value).length,14);
 assert.deepEqual(new Set(proof.held.map(x=>x.candidate[1])),new Set(['毛司龍','陳志全','梁秀英','林昌榮','林昌富']));
 const changes=[...proof.decisions,...proof.held];assert.equal(new Set(changes.map(x=>x.taskId)).size,62);
 for(const x of changes){
  const d=districts(out).find(d=>d.number===x.district&&d.electorate===x.electorate),[n,name]=x.candidate;
  assert.deepEqual(d.candidates.find(v=>v[0]===n),x.candidate);
  if(!Object.hasOwn(x,'value')){assert.equal(d.incumbent_sources?.[n],undefined);continue;}
  const s=d.incumbent_sources[n];
  assert.equal(s.value,x.value);assert.equal(s.value,prior.has(name));
  if(x.value)assert.equal(prior.get(name),x.district);
  for(const peer of x.comparison)assert.ok(proof.decisions.some(y=>y.candidate[1]===peer&&y.value));
  assert.equal(s.source_sha256,proof.refs['408362'].sha256);
  assert.equal(s.confidence,'inferred_from_official_election_records');
  delete d.incumbent_sources[n];
  if(!Object.keys(d.incumbent_sources).length&&!districts(a).find(r=>r.number===d.number).incumbent_sources)delete d.incumbent_sources;
 }
 assert.deepEqual(out,a);
});
test('Taitung rejects stale ballots, altered totals, duplicate names and prior decisions',async()=>{
 const x=proof.decisions[0],n=x.candidate[0];
 for(const edit of [(d,v)=>v[2]++,(d,v)=>v[3]='已变更',(d,v)=>v[1]=d.candidates.at(-1)[1],d=>d.incumbent_sources={...d.incumbent_sources,[n]:{value:!x.value}},d=>d.valid_votes++]){
  const a=await raw(),d=districts(a).find(d=>d.number===x.district);edit(d,d.candidates.find(v=>v[0]===n));
  assert.throws(()=>L.apply1994TaitungTerm(a),/台东县议员任职/);
 }
});
test('public Taitung rows preserve all votes and distinguish 16 inferred or verified incumbents, 48 others and 5 unknowns',async()=>{
 const s=await L.loadCycle(1994,'council',fetcher),rows=s.rows.filter(r=>r.type==='council'&&r.county==='台东县');
 assert.deepEqual([true,false,null].map(v=>rows.filter(r=>r.incumbent===v).length),[16,48,5]);
 assert.equal(rows.reduce((n,r)=>n+r.votes,0),107019);
 for(const x of [...proof.decisions,...proof.held]){
  const c=s.candidacies.find(p=>p.candidacy_id===x.recordId);
  assert.equal(c.incumbent_at_election,x.value??null);assert.equal(c.votes,x.candidate[2]);assert.equal(c.candidate_name_official,x.candidate[1]);
 }
 const archive=await raw(),later=await read('assets/history-local-1998.json');
 assert.equal(proof.comparison1998.length,27);
 for(const id of proof.comparison1998){
  const p=later.candidacies.find(v=>v.candidacy_id===id);
  const d=districts(archive).find(d=>p.contest_id==='1998-council:台东县:'+d.electorate+':第'+d.number+'选举区');
  assert.equal(d.candidates.find(v=>v[1]===p.candidate_name_official)[5],p.incumbent_at_election);
 }
});
