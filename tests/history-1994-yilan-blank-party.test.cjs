'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const a=require('../sources/history-1994-township.json'),r=require('../assets/history-local-1994.json'),v=require('../sources/history-1994-township-reviewed-registers-20261202.json');
test('Yilan mixed official register resolves six recommendation blanks without treating all unknowns as independents',()=>{
 const y=a.counties.find(c=>c.county==='宜蘭縣'),p=v.counties.find(c=>c.county==='宜蘭縣').pages[0];
 const blanks=p.rows.filter(x=>x[5]===null);assert.equal(blanks.length,6);assert.equal(p.rows.filter(x=>x[5]!==null).length,19);
 for(const [town,n,name,votes,win] of blanks){const d=y.districts.find(d=>d.town===town),c=d.candidates.find(c=>c[0]===n);assert.deepEqual(c,[n,name,'無黨籍','男',votes,!!win]);const rr=r.candidacies.find(x=>x.candidate_name_official===name&&x.contest_id.startsWith('1994-township:宜兰县:')&&+x.ballot_number===n);assert.deepEqual([rr.party_name,rr.votes,rr.elected_official],['无党籍',votes,!!win]);assert.equal(rr.party_recommendation_evidence.original_party_recommendation,null)}
 assert.ok(r.candidacies.some(x=>x.contest_id.startsWith('1994-township:台东县:')&&x.party_name_official===null));
});
