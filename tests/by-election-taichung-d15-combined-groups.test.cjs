'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),C=require('../history-by-election-core.js');
const read=p=>JSON.parse(fs.readFileSync(p)), id='by:council:2024-04-13:台中市:15',c=read('assets/history-by-elections.json').contests.find(x=>x.id===id),pack=read('assets/by-election-combined-village-returns.json'),p=read('reports/research-handoffs/20261221-taichung-d15-original-scope-and-statistics.json');
test('2024 Taichung nine sub-town whole-village groups match the reviewed originals; no village allocation',()=>{
 const d=C.combinedVillageCase(pack,c);A.ok(d);A.equal(d.groups.length,9);
 A.deepEqual(d.groups.map(r=>r.sourceRow),[8,17,18,19,20,25,33,34,35]);
 for(const r of d.groups){const x=p.rows.find(x=>x.station===r.sourceRow);A.deepEqual([r.town,r.printedGroup,r.rawCombinedLabels,r.ballotVotes,r.turnout],[x.adoptedDistrict,x.scopeNotice,x.rawCombinedLabels,x.votes,x.turnout]);}
 A.equal(d.groups.reduce((n,r)=>n+r.turnout.valid,0),471);
 for(const mutate of [x=>x.groups[0].sourceRow=9,x=>x.groups[0].printedGroup='成功里',x=>x.groups[1].ballotVotes[0]++,x=>x.memberSha256='0'.repeat(64)]){const altered=structuredClone(pack);mutate(altered.cases[id]);A.equal(C.combinedVillageCase(altered,c),null);}
});

test('nine dated whole-group shapes preserve 112 unique members, separate from two single villages',()=>{
 const d=C.combinedVillageCase(pack,c),shapes=read(d.groupReference.file),rows=C.combinedVillageReferenceRows(d,shapes);
 A.ok(rows);A.equal(rows.length,9);A.equal(new Set(rows.flatMap(x=>x.memberIds)).size,112);
 A.ok(rows.every(r=>r.groupOnly&&r.shape.groupOnly));
 A.ok(rows.flatMap(x=>x.memberIds).every(x=>!['66000240012','66000030012'].includes(x)));
 const row=rows.find(x=>x.shape.id==='taichung-d15-group-8');A.deepEqual(row.unit.ballotVotes,[0,3,75,8,82]);A.equal(row.unit.turnout.electorate,599);
 for(const mutate of [d=>d.groups[0].members[0]=d.groups[1].members[0],d=>d.exactElectionDayBoundary=true,d=>d.groups[0].shape.groupOnly=false,d=>d.groups[0].scopeNotice='成功里']){const z=structuredClone(shapes);mutate(z);A.equal(C.combinedVillageReferenceRows(d,z),null);}
});
