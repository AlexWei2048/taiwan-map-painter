'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const L=require('../history-local.js'),source=read('sources/history-1994-official-term-nonmatches-20261201.json');
const archive=read('assets/history-local-1994-council.json');
const nantouEvidencePath='sources/history-1994-nantou-incumbency-alias-20261217.json';
const nantouAliasEvidence=read(nantouEvidencePath);
test('62 official-roster nonmatches fill only reviewed missing identities; held incumbents remain unknown unless individually resolved by later reviewed evidence',()=>{
 assert.deepEqual(source.counties.map(c=>[c.rosterCount,c.newRecords.length,c.heldRecords.length]),[[37,43,17],[25,19,10]]);
 const consumedAliases=new Set();
 for(const county of source.counties){
  assert.equal(new Set(county.officialRosterNames).size,county.rosterCount);
  assert.deepEqual(county.pages.flatMap(p=>p.names),county.officialRosterNames);
  for(const row of [...county.newRecords,...county.heldRecords]){
   const d=archive.districts.find(d=>d.county===row.county&&d.number===row.district),c=d.candidates.find(c=>c[0]===row.ballot),proof=d.incumbent_sources?.[String(row.ballot)];
   assert.deepEqual([c[1],c[2]],[row.name,row.votes]);
   if(county.heldRecords.includes(row)){
    const reviewed=read('reports/research-handoffs/20261208-three-county-incumbency-nantou-turnout-acceptance.json').applied.find(x=>x.county===row.county&&x.number===row.district&&x.ballot===row.ballot&&x.name===row.name&&x.votes===row.votes);
    const alias=row.county===nantouAliasEvidence.county&&nantouAliasEvidence.rows.find(x=>x.district===row.district&&x.ballot===row.ballot&&x.officialName===row.name&&x.votes===row.votes);
    if(reviewed||alias){
     assert.ok(!(reviewed&&alias),row.name);
     if(reviewed)assert.equal(reviewed.n,409);
     assert.equal(proof.value,true);
     assert.equal(proof.original_name,row.name);
     assert.equal(proof.votes,row.votes);
     assert.equal(proof.source_report,alias?nantouEvidencePath:'sources/history-expansion/research/1994-nantou-council-incumbency/evidence.json');
     assert.match(proof.source_sha256,/^[a-f0-9]{64}$/);
     if(alias){
      assert.equal(proof.source_sha256,nantouAliasEvidence.evidence[alias.evidence[0]].sha256);
      consumedAliases.add(alias.recordId);
     }
    }else assert.equal(proof,undefined,row.name);
    continue;
   }
   assert.equal(proof.value,false);assert.equal(proof.confidence,'inferred_from_official_complete_prior_term_roster');
   assert.equal(proof.source_report,'sources/history-1994-official-term-nonmatches-20261201.json');
   assert.equal(proof.election_date,'1994-01-29');assert.equal(county.officialRosterNames.includes(row.name),false);
  }
  for(const row of county.existingIdentityCrosschecks){
   const d=archive.districts.find(d=>d.county===row.county&&d.number===row.district);
   assert.equal(d.incumbent_sources[String(row.ballot)].value,row.value);
  }
 }
 assert.deepEqual([...consumedAliases].sort(),[
  '1994-council-counties:南投县:regional:第1选举区:16',
  '1994-council-counties:南投县:regional:第4选举区:9'
 ]);
});
test('2002 district electorate correction preserves every candidate and all other statistics, and updates bound archive hash',async()=>{
 const shard=read('assets/history-local-2002.json'),proof=read('reports/2002-taipei-district10-original-electorate-20261201.json');
 const d=shard.contests.find(c=>c.contest_id===proof.contestId);
 assert.deepEqual(proof.fields.map(f=>d[f]),[227486,92788,91663,1125]);
 assert.equal(d.registered_voters_source.previous_value,227304);assert.equal(d.registered_voters_source.source_url,proof.sourceUrl);
 const towns=read('assets/history-council-town-2002.json');
 assert.equal(towns.baseSnapshotSha256,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'assets/history-local-2002.json'))).digest('hex'));
 const fetched=await L.loadCouncilTownArchive(shard,async url=>({ok:true,json:async()=>read(url.split('?')[0])}));
 const ps=fetched[proof.contestId].town_profiles;
 assert.equal(ps.length,5);
 for(const t of proof.towns){const p=ps.find(p=>p.town===t.town);assert.ok(p);for(const f of proof.fields)assert.equal(p[f],t[f]);assert.equal(p.registered_voters_corroboration_url,proof.sourceUrl);assert.equal(p.source_conflict,false)}
 assert.deepEqual(proof.fields.map(f=>ps.reduce((n,p)=>n+p[f],0)),proof.originalDistrictRow);
 const altered=structuredClone(shard);altered.contests.find(c=>c.contest_id===proof.contestId).registered_voters++;
 const base=L.validateCouncilTownArchive(altered,towns);assert.equal(L.mergeConflictTownProfiles(altered,base),base);
 const evidence=read('reports/coverage-evidence-v2.json').entries.find(e=>e.year===2002&&e.office==='council'&&e.county==='台北县');
 assert.equal(evidence.sourceConflict,false);assert.equal(evidence.electorateResolutionReport,'reports/2002-taipei-district10-original-electorate-20261201.json');
});
test('62 conservative identities reach the public historical loader with inference provenance',async()=>{
 const shard=await L.loadCycle(1994,'council',async url=>({ok:true,json:async()=>read(url.split('?')[0])}));
 const convert=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 for(const county of source.counties)for(const row of county.newRecords){
  const id='1994-council-counties:'+convert(row.county)+':regional:第'+row.district+'选举区';
  const hits=shard.candidacies.filter(c=>c.contest_id===id&&c.ballot_number===String(row.ballot));
  // Indigenous contests have a different electorate key, but still require county/district/ballot identity.
  const c=hits[0]||shard.candidacies.find(c=>c.contest_id.startsWith('1994-council-counties:'+convert(row.county)+':')&&c.contest_id.endsWith(':第'+row.district+'选举区')&&c.ballot_number===String(row.ballot));
  assert.ok(c,row.name);assert.equal(c.votes,row.votes);assert.equal(c.incumbent_at_election,false);assert.equal(c.incumbent_source.confidence,source.confidence);
 }
});
