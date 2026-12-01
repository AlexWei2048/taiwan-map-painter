const test=require('node:test');
const assert=require('node:assert/strict');
const source=require('../sources/history-1994-township.json');
const data=require('../assets/history-local-1994.json');
test('1994 partial township returns retain all source evidence without fabricating complete results',()=>{
 assert.deepEqual(data.partialTownshipReturns,source.partial_counties);
 const find=(town)=>data.partialTownshipReturns.find(x=>x.winners?.some(w=>w.town===town));
 const head=find('頭份鎮');assert.equal(head.winners[0].party_membership,'中國國民黨');assert.equal(head.winners[0].party_recommendation??null,null);
 for(const [town,names] of [['新營市',['鄭天德','顏東義']],['西港鄉',['曾丁財']]]){
  const x=find(town);assert.equal(x.candidate_roster_complete,false);assert.equal(x.individual_votes_complete,false);
  for(const name of names){const n=x.other_candidates.find(c=>c.name===name);assert.ok(n,name);assert.equal(n.votes,null);assert.equal(n.ballot_number,null);assert.equal(n.party_recommendation,null);}
 }
});
