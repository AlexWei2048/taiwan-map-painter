'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const L=require('../history-local.js'),proof=require('../sources/history-expansion/research/1994-tainan-county-full-roll/evidence.json');
const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'));
const fetcher=async p=>({ok:true,json:()=>read(p)}),raw=()=>read('assets/history-local-1994-council.json');
const county=a=>a.districts.filter(d=>d.county==='臺南縣');
test('Original Tainan county: compare all 49 seats including four unlabelled in the January record and all 50 successors',async()=>{
 const a=await raw(),late=await read(proof.late),prior=proof.opening.names,after=proof.successor.flatMap(p=>p.names);
 assert.equal(prior.length,49);
 assert.equal(new Set(prior).size,49);
 assert.equal(prior[44],'蔡登瀛');
 assert.deepEqual(late.pages.map(p=>p.sha256),proof.latePages.map(p=>p.sha256));
 assert.deepEqual(late.roster.filter(p=>!p.name).map(p=>p.seat),[12,24,40,46]);
 assert.deepEqual(prior.filter(n=>!late.roster.some(p=>p.name===n)),['吳木桐','梁揚善','黃來鑑','黃炎禎']);
 const seat=late.roster.find(p=>p.seat===45);
 assert.deepEqual([seat.name,seat.jan12,seat.jan17],['蔡登瀛','○○','○○']);
 assert.equal(new Set(after).size,50);
 for(const p of [proof.opening,...proof.latePages,...proof.successor,proof.variant.priorPhoto]){
  assert.match(p.sha256,/^[a-f0-9]{64}$/);
  assert.ok(p.url.startsWith('https://tncc.digital.th.gov.tw/application.php?act=getimg&file=009c-'));
 }
 const winners=county(a).flatMap(d=>d.candidates.filter(v=>v[5]).map(v=>v[1]));
 assert.deepEqual(winners.filter(n=>!after.includes(n)),['蔡登贏']);
 assert.deepEqual(after.filter(n=>!winners.includes(n)),['蔡登瀛']);
 const c=(await read('assets/history-local-1998.json')).candidacies.find(c=>c.candidacy_id===proof.variant.nextTermRecord);
 assert.deepEqual([c.candidate_name_official,c.birth_year,c.votes,c.party_name_official,c.incumbent_at_election],['蔡登瀛',1936,8369,'中國國民黨',true]);
});
test('Only 63 unresolved fields plus one documented display variant may change',async()=>{
 const a=await raw(),out=L.applyTainanCounty1994Roll(a);
 assert.deepEqual(a,await raw());
 assert.equal(new Set(proof.decisions.map(x=>x.taskId)).size,63);
 assert.equal(new Set(proof.decisions.map(x=>x.recordId)).size,63);
 assert.equal(proof.decisions.filter(x=>x.value).length,1);
 for(const x of proof.decisions){
  const d=county(out).find(d=>d.number===x.district),orig=county(a).find(t=>t.number===d.number);
  const [no,name,votes]=x.candidate,v=d.incumbent_sources[no];
  assert.equal(orig.incumbent_sources?.[no],undefined);
  assert.deepEqual(d.candidates.find(c=>c[0]===no),x.candidate);
  assert.deepEqual([v.original_name,v.votes,v.value],[name,votes,x.value]);
  if(x.value){
   assert.equal(name,'蔡登贏');
   assert.equal(d.name_sources[no].display_name,'蔡登瀛');
   assert.equal(v.source_sha256,proof.latePages[3].sha256);
   assert.equal(v.secondary_source_sha256,proof.successor.find(p=>p.names.includes('蔡登瀛')).sha256);
   delete d.name_sources;
  }else{
   assert.equal(v.source_sha256,proof.opening.sha256);
   assert.equal(proof.opening.names.some(n=>n.length===name.length&&[...n].filter((c,i)=>c!==name[i]).length<=1),false);
  }
  delete d.incumbent_sources[no];
  if(!orig.incumbent_sources&&!Object.keys(d.incumbent_sources).length)delete d.incumbent_sources;
 }
 assert.deepEqual(out,a);
});
test('Reject changed results, duplicate decisions or changed winner identities',async()=>{
 for(const alter of [d=>{d.incumbent_sources[7]={value:false}},d=>{d.candidates[0][2]++;d.candidates[1][2]--},d=>{d.candidates.find(v=>v[0]===7)[1]='蔡登瀛'},d=>{d.candidates.find(v=>v[0]===9)[1]='異名'}]){
  const a=await raw();alter(county(a)[0]);assert.throws(()=>L.applyTainanCounty1994Roll(a),/对账失败/);
 }
});
test('Native loader retains raw lettering and applies the district-specific name and incumbent decisions',async()=>{
 const s=await L.loadCycle(1994,'council',fetcher);
 const rows=s.rows.filter(r=>r.type==='council'&&r.county==='台南县');
 assert.deepEqual([true,false,null].map(v=>rows.filter(r=>r.incumbent===v).length),[27,70,0]);
 assert.equal(rows.reduce((n,r)=>n+r.votes,0),556192);
 assert.equal(rows.filter(r=>r.elected).length,50);
 for(const x of proof.decisions){
  const c=s.candidacies.find(c=>c.candidacy_id===x.recordId);
  assert.deepEqual([c.candidate_name_official,c.votes,c.elected_official,c.incumbent_at_election],[x.candidate[1],x.candidate[2],x.candidate[5],x.value]);
  if(x.value)assert.equal(c.candidate_name,'蔡登瀛');
 }
 assert.equal(rows.find(r=>r.number==='7'&&r.district==='第1选举区').name,'蔡登瀛');
});
