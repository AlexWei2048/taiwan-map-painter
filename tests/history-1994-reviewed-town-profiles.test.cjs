'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {apply}=require('../scripts/apply_1994_reviewed_town_profiles.cjs');
const archive=require('../sources/history-1994-township.json'),runtime=require('../assets/history-local-1994.json'),queue=require('../reports/1994-township-backfill-queue.json'),proof=require('../sources/history-1994-reviewed-town-profiles-20261202.json');
test('reviewed 1994 turnout remains partial and can be replayed without changing outcomes',()=>{
 const a=apply(archive,runtime,queue,proof);
 assert.equal(a.summary.newFields,0);assert.equal(a.summary.newProfiles,0);
 assert.deepEqual(a.archive,archive);assert.deepEqual(a.runtime,runtime);assert.deepEqual(a.queue,queue);
 assert.equal(a.queue.missing_complete_candidate_returns,223);
 for(const r of proof.records){
  const p=a.archive.partial_counties.filter(c=>c.county===r.county).flatMap(c=>c.profiles||[]).find(p=>p.town===r.town);
  assert(p&&p.ballots_cast===p.valid_votes+p.invalid_votes);
  const w=a.archive.partial_counties.filter(c=>c.county===r.county).flatMap(c=>c.winners||[]).find(w=>w.town===r.town);
  assert.equal(w.party_recommendation,null);assert.equal(w.ballot_number,null);
  assert.equal(w.votes,r.accepted.elected_votes??null);
 }
});
test('conflicting later turnout is rejected without mutating either archive',()=>{
 const source=structuredClone(archive),live=structuredClone(runtime);
 const p=source.partial_counties.find(c=>c.profiles?.some(p=>p.town==='麥寮鄉')).profiles[0];p.registered_voters++;
 live.partialTownshipReturns=structuredClone(source.partial_counties);
 const before=JSON.stringify({source,live});assert.throws(()=>apply(source,live,queue,proof),/refuse conflicting/);
 assert.equal(JSON.stringify({source,live}),before);
});
test('a rejected cross-year copied table is retained as research rather than published turnout',()=>{
 const r=proof.withheld_records.find(x=>x.town==='達仁鄉');assert(r);
 assert.equal(proof.records.some(x=>x.town==='達仁鄉'),false);
 assert.equal(archive.partial_counties.some(c=>c.county==='臺東縣'&&c.profiles?.some(p=>p.town==='達仁鄉')),false);
 assert.deepEqual(r.original_1994_cells.slice(6,9),r.original_1998_cells.slice(6,9));
});
