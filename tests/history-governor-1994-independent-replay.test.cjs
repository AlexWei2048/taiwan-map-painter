'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const proof=require('../sources/history-expansion/research/1994-governor-province-replay/evidence.json');
const snapshot=require('../assets/history-governor-1994.json');
const load=async data=>C.loadExpansionCoverage('governor',1994,norm,async p=>({ok:true,json:()=>p==='assets/history-governor-1994.json'?structuredClone(data):require('../'+p.split('?')[0])}));
test('1994 provincial bulletin, county codes and CEC town returns have separate source pins',()=>{
 assert.equal(proof.sources['gov.pdf'].sha256,'2ea440799d8a5f7c1dd3874584fa3ca7a080e2265880bd25f90b5765747bbbdb');
 assert.deepEqual(proof.independentRoll.names.map(n=>norm(n)),snapshot.candidacies.map(x=>x.candidate_name));
 assert.deepEqual(proof.independentRoll.partyPrinted.map(n=>norm(n)||'无党籍'),snapshot.candidacies.map(x=>x.party_name));
 assert.deepEqual(proof.independentRoll.gender,snapshot.candidacies.map(x=>x.gender));
 assert.equal(proof.excludedFields.profilesCandNumDifferentFromProvince.length,341);
 const urls=new Set(Object.values(proof.sources).map(s=>s.url));
 assert.equal([...urls].filter(u=>u.startsWith('https://db.cec.gov.tw/')&&u.includes('/D/')).length,42);
 for(const s of Object.values(proof.sources))assert.match(s.sha256,/^[0-9a-f]{64}$/);
 assert.deepEqual(proof.aliases,{'彰化縣員林市':'彰化縣員林鎮','苗栗縣頭份市':'苗栗縣頭份鎮'});
});
test('all 357 reporting units reconcile every ballot and four turnout fields without adding seats',()=>{
 const groups=new Map(proof.units.map(([c,d,county,town,...v])=>[norm(county+town),{c,d,v}]));
 assert.equal(groups.size,357);assert.equal(new Set(proof.units.map(u=>u[0]+u[1])).size,357);
 const zeros=[];
 for(const p of [...snapshot.countyProfiles,...snapshot.townProfiles]){
  const {d,v}=groups.get(norm(p.county+(p.town||'')));
  assert.equal(d==='000',!p.town);
  assert.deepEqual(v.slice(0,4),[p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes]);
  assert.ok(v[0]>=v[1]&&v[1]===v[2]+v[3]);
  assert.equal(v.slice(4).reduce((a,b)=>a+b,0),v[2]);
 }
 for(const r of snapshot.rows){
  const {v}=groups.get(norm(r.county+r.town));
  assert.equal(v[3+Number(r.number)],r.votes);
  if(!r.votes){assert.equal(r.number,'1');zeros.push(norm(r.county+r.town))}
 }
 assert.deepEqual(zeros.sort(),proof.omittedFirstCandidate.map(x=>norm(x)).sort());
 assert.deepEqual(proof.province,[11184258,8517124,8405930,111194,...snapshot.candidacies.map(x=>x.votes)]);
});
test('one provincial contest, 21 reporting counties, 336 towns and no promotion of boundaries',async()=>{
 const r=await load(snapshot);assert.equal(r.counties.length,21);assert.equal(r.all.contests,1);
 assert.equal(r.all.towns,336);assert.equal(r.all.verifiedFieldCount,3222);
 for(const e of [r.all,...r.counties]){
  assert.equal(e.status,'core');assert.equal(e.verificationStatus,'partial');
  assert.deepEqual(e.evidenceDimensions,{roster:true,source:true,geography:true,boundary:false});
  if(e!==r.all)assert.deepEqual([e.contests,e.candidates],[0,0]);
 }
});
test('reject even balanced vote swaps and valid-looking modifications to the roster',async()=>{
 for(const change of [
  d=>{d.rows.filter(r=>r.county==='宜兰县'&&r.town==='三星乡'&&Number(r.number)<=2).forEach(r=>r.votes+=r.number==='1'?1:-1);
      d.rows.filter(r=>r.county==='宜兰县'&&r.town==='宜兰市'&&Number(r.number)<=2).forEach(r=>r.votes+=r.number==='2'?1:-1)},
  d=>{d.candidacies[1].vote_share+=0.01},
  d=>{d.contests[0].invalid_votes++}
 ]){
  const d=structuredClone(snapshot);change(d);
  await assert.rejects(load(d));
 }
});
test('audit only separates boundary work when independent source checks are complete',async()=>{
 const {scanExpansionCoverage:scan}=require('../scripts/audit_data_completeness_expansion.cjs');
 const r=await load(snapshot),e=r.counties[0];
 assert.deepEqual(scan(r).issues.map(i=>i.fields),['historical_boundary']);
 const failed=()=>scan(r).issues.filter(i=>i.fields==='source_verification').map(i=>i.county);
 e.evidenceDimensions.source=false;assert.deepEqual(failed(),[e.county]);e.evidenceDimensions.source=true;
 for(const k of ['conflicts','unread','passed','total']){
  const value=e.verificationSummary[k];e.verificationSummary[k]++;
  assert.deepEqual(failed(),[e.county]);e.verificationSummary[k]=value;
 }
 e.verificationStatus='conflict';assert.deepEqual(failed(),[e.county]);
 assert.ok(scan(r).issues.some(i=>i.fields==='source_conflict'));
});
