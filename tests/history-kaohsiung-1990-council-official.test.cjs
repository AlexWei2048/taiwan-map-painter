const test=require('node:test'), assert=require('node:assert/strict');
const C=require('../history-coverage.js');
const k=require('../sources/history-expansion/council-kaohsiung-1990-official.json');
const y=require('../sources/history-expansion/council-yilan-1990-official.json');
const t=require('../sources/history-expansion/council-taipei-1990-turnout.json');
test('1990 former Kaohsiung County roster preserves printed marks and separates unresolved seated discrepancy',()=>{
 const e=C.kaohsiungCouncil1990Coverage(k);
 const all=e.candidateArchive.groups.flatMap(d=>d.candidates);
 assert.equal(e.status,'conflict');assert.equal(e.contests,10);assert.equal(all.length,116);
 assert.equal(all.reduce((n,r)=>n+r.votes,0),510665);
 assert.equal(all.filter(c=>c.elected_as_printed).length,53);
 assert.equal(all.filter(c=>c.elected===true).length,52);
 assert.equal(all.filter(c=>c.remark_as_printed==='保障名額當選').length,2);
 const d3=e.candidateArchive.groups[2].candidates;
 assert.deepEqual(d3.slice(6,8).map(r=>[r.name,r.votes,r.elected_as_printed,r.elected]),[['張漢清',6033,false,null],['張志錠',2184,true,null]]);
 assert.equal(e.candidateArchive.groups[9].candidates[2].name_as_printed,'趙樹寶');
 assert.equal(e.candidateArchive.groups[9].candidates[2].name,'趙樹寰');
});
test('1990 former Kaohsiung County does not count bare party or ambiguous cross-contest ditto as nomination',()=>{
 const r=C.kaohsiungCouncil1990Coverage(k),ds=r.candidateArchive.groups;
 assert.equal(r.candidates,116);assert.equal(r.townRows,0);
 assert.equal(ds[0].candidates[1].party_cell_as_printed,null);
 assert.equal(ds[0].candidates[3].party_cell_resolved,'中國國民黨');
 assert.equal(ds[0].candidates[3].nomination_as_printed,null);
 assert.equal(ds[0].candidates[42].nomination_as_printed,'民主進步黨');
 assert.equal(ds[1].candidates[0].party_cell_as_printed,'〃');
 assert.equal(ds[1].candidates[0].party_cell_resolved,null);
 assert.equal(ds.flatMap(d=>d.candidates).filter(c=>c.nomination_as_printed).length,31);
});
test('1990 council audit adds the archived county while preserving the earlier candidate count and turnout evidence',()=>{
 const r=C.council1990Coverage(y,t,undefined,k);
 assert.equal(r.counties.length,3);assert.equal(r.all.contests,31);assert.equal(r.all.candidates,176);
 assert.equal(r.counties[0].candidates,60);
 assert.equal(r.counties[1].turnoutArchive.groups.flatMap(d=>d.towns).length,87);
 assert.throws(()=>C.kaohsiungCouncil1990Coverage({...k,date:'1987-07-15'}));
 const bad=structuredClone(k);bad.districts[2].candidates[7].elected=true;
 assert.throws(()=>C.kaohsiungCouncil1990Coverage(bad));
});
