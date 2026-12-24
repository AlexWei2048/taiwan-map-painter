const assert=require('node:assert/strict');
const {test}=require('node:test');
const crypto=require('node:crypto');
const archive=require('../assets/history-local-1994-council.json');
const proof=require('../sources/history-expansion/research/1994-nantou-council-gender-exhaustion/evidence.json');
const original=require('../sources/history-expansion/research/1990-1994-nantou-council-county-profile/county-profiles.json');
const districts=archive.districts.filter(d=>d.county==='南投縣');
const count=(rows,g)=>rows.filter(c=>c[4]===g).length;
test('1994 Nantou county official candidate and elected gender counts uniquely exhaust all unknown losing candidates',()=>{
 const profile=archive.verified_county_profiles.find(p=>p.county==='南投縣');
 const orig=original.records.find(p=>p.election_date==='1994-01-29');
 assert.deepEqual(orig.raw_cells,proof.source_original_row);
 assert.equal(original.source.member_sha256,proof.source_sha256);
 assert.equal(original.source.archive_sha256,proof.source_archive_sha256);
 for(const k of ['registered_voters','candidate_count','male_candidates','female_candidates','ballots_cast','valid_votes','invalid_votes','elected_count','male_elected','female_elected'])assert.equal(profile[k],orig.statistics[k],k);
 assert.equal(districts.length,7);
 for(const d of districts){
  assert.equal(new Set(d.candidates.map(c=>c[0])).size,d.candidates.length);
  assert.equal(d.candidates.reduce((n,c)=>n+c[2],0),d.valid_votes);
  assert.equal(d.candidates.filter(c=>c[5]).length,d.seats);
  assert.equal(d.ballots_cast,d.valid_votes+d.invalid_votes);
 }
 for(const k of ['registered_voters','valid_votes','invalid_votes','ballots_cast'])assert.equal(districts.reduce((n,d)=>n+d[k],0),profile[k]);
 const rows=districts.flatMap(d=>d.candidates),lost=rows.filter(c=>!c[5]),elected=rows.filter(c=>c[5]);
 assert.equal(rows.length,73);assert.equal(elected.length,37);assert.equal(lost.length,36);
 assert.deepEqual([count(rows,'男'),count(rows,'女')],[64,9]);
 assert.deepEqual([count(elected,'男'),count(elected,'女')],[31,6]);
 assert.deepEqual(lost.filter(c=>c[4]==='女').map(c=>c[1]),['簡慈慧','張文霙','莊顏金鶯']);
 assert.equal(profile.female_candidates-profile.female_elected,3);
 assert.equal(profile.male_candidates-profile.male_elected,33);
 assert.equal(proof.targets.length,19);
 let derived=0;
 for(const d of districts)for(const c of d.candidates){
  const t=proof.targets.find(t=>t.district===d.number&&t.ballot_number===c[0]);
  const evidence=d.gender_sources?.[c[0]];
  if(t){
   assert.equal(t.previous_gender,'');assert.equal(t.name,c[1]);assert.equal(t.votes,c[2]);assert.equal(t.party,c[3]);assert.equal(c[4],'男');assert.equal(c[5],false);
   assert.equal(evidence.method,proof.method);assert.equal(evidence.source_sha256,proof.source_sha256);assert.equal(evidence.value,'男');derived++;
  }else assert.notEqual(evidence?.method,proof.method);
 }
 assert.equal(derived,19);
 assert.equal(lost.filter(c=>c[4]==='男').length-derived,14);
 assert.equal(rows.some(c=>!c[4]),false);
 const projection=districts.map(d=>({number:d.number,electorate:d.electorate,scope:d.scope,candidates:d.candidates.map(c=>c.map((v,i)=>i===4?null:v)),incumbent_sources:d.incumbent_sources}));
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(projection)).digest('hex'),proof.integrity.immutable_candidate_projection_sha256);
});
test('1994 Nantou derived values and per-candidate provenance are loaded by the formal runtime',async()=>{
 const Local=require('../history-local.js');
 const data=year=>require('../assets/history-local-'+year+'.json');
 const fetcher=async url=>({ok:true,json:async()=>url.includes('history-1994-changhua-council-profile')?require('../sources/history-1994-changhua-council-profile.json'):
  url.includes('supplement')?require('../assets/history-local-council-supplement.json'):
  url.includes('1994-council')?archive:data(Number(url.match(/local-(\d{4})/)[1]))});
 const cycle=await Local.loadCycle(1994,'council',fetcher);
 const actual=cycle.candidacies.filter(c=>c.contest_id.startsWith('1994-council-counties:南投县:'));
 assert.equal(actual.length,73);
 assert.equal(actual.filter(c=>c.gender==='女').length,9);
 const derived=actual.filter(c=>c.gender_source?.method===proof.method);
 assert.equal(derived.length,19);
 for(const c of derived){assert.equal(c.gender,'男');assert.equal(c.elected_official,false);assert.equal(c.gender_source.source_sha256,proof.source_sha256);}
});
