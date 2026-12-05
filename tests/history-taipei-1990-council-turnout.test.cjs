const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-coverage.js');
const taipei=require('../sources/history-expansion/council-taipei-1990-turnout.json');
const yilan=require('../sources/history-expansion/council-yilan-1990-official.json');
test('1990 Taipei council archived statistics reconcile independently at every geographic level',()=>{
 const e=C.taipeiCouncil1990Coverage(taipei);
 const a=e.turnoutArchive;
 assert.deepEqual(Object.values(a.countyTotal.statistics),[1777087,1156535,1126306,30229]);
 assert.equal(e.contests,12);assert.equal(e.candidates,0);assert.equal(e.townRows,0);
 assert.equal(a.groups.flatMap(d=>d.towns).length,87);
 assert.deepEqual(a.groups.slice(-2).map(d=>d.electorate),['plains','mountain']);
 assert.deepEqual(Object.values(a.groups[11].towns.find(t=>t.town==='坪林鄉').statistics),[0,0,0,0]);
 assert.deepEqual(Object.values(a.groups[11].towns.find(t=>t.town==='烏來鄉').statistics),[907,687,677,10]);
 assert.equal(a.groups[5].towns[2].pdf_page,2);
 assert.equal(a.groups[9].towns[1].pdf_page,3);
 assert.equal(a.groups[11].towns[19].pdf_page,6);
 assert.equal(a.groups.reduce((n,d)=>n+d.statutory_seats,0),65);
 assert.equal(a.groups.reduce((n,d)=>n+d.women_reserved_seats,0),7);
 assert.equal(a.countyTotal.candidates.total,152);assert.equal(a.countyTotal.elected.total,65);
});
test('1990 council combines archived county scopes without converting official counts to candidate records',()=>{
 const r=C.council1990Coverage(yilan,taipei);
 assert.equal(r.counties.length,2);assert.equal(r.all.contests,21);assert.equal(r.all.candidates,60);
 assert.equal(r.counties[0].candidateArchive.groups.flatMap(d=>d.candidates).length,60);
 assert.equal(r.counties[1].candidateArchive,undefined);
 assert.equal(r.counties[1].status,'partial_verified');
});
test('1990 Taipei council rejects wrong scope, lost zeros and inconsistencies',()=>{
 for(const alter of [
   x=>x.date='1990-01-21',x=>x.districts[11].electorate='plains',
   x=>x.districts[11].towns.pop(),
   x=>x.districts[11].towns[18].statistics.valid_votes=null,
   x=>x.districts[1].towns[0].statistics.registered_voters++,
   x=>x.districts[1].elected.male++,
   x=>x.districts[9].towns[1].pdf_page=2,
 ]){const bad=structuredClone(taipei);alter(bad);assert.throws(()=>C.taipeiCouncil1990Coverage(bad));}
});
