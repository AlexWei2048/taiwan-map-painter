const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),G=require('../assets/village-geography.json'),s=require('../assets/village-elections/2009-mayor-regional/10013.json');
const id='10:013:00:170:0311', second='10:013:00:040:0114',p='assets/village-history/2011-01-01/10013-2009-xinyuan-supplement.json';
const plan=C.shardGeometrySelection(G,s), baseline=plan.files.slice(0,2).flatMap(f=>require('../'+f)), extra=require('../'+p);
test('Xinyuan licensed historical reference adds only two sourced villages and keeps all official results',()=>{
 a.equal(plan.status,'historical_reference');a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.files.at(-1),p);a.equal(plan.scopedReferenceSHA256,crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'));
 const old=C.shardReferenceMatches(s,baseline),n=C.shardReferenceMatches(s,[...baseline,...extra]);a.equal(old.size,436);a.equal(n.size,438);a.deepEqual([...n].filter(([k])=>k!==id&&k!==second),[...old]);a.equal(n.get(id).id,'10013170001');a.equal(n.get(second).id,'10013040004');a.deepEqual(s.units.find(u=>u.id===second).votes.map(x=>x[1]),[893,821]);a.deepEqual(C.shardCombinedReferences(s,[...baseline,...extra]),C.shardCombinedReferences(s,baseline));const row=s.units.find(u=>u.id===id);a.equal(row.nameOfficial,'瓦磘村');a.deepEqual(row.votes.map(x=>x[1]),[881,453]);a.deepEqual(row.statistics,{registered_voters:1627,ballots_cast:1373,valid_votes:1334,invalid_votes:39});
});
test('Wrong geometry, duplicate shapes or changed source row cannot add a historical reference',()=>{
 for(const f of [[...extra,...extra],[{...extra[0],d:extra[0].d+'M0,0Z'}]])a.equal(C.shardReferenceMatches(s,[...baseline,...f]).has(id),false);
 const b=structuredClone(s);b.units.find(u=>u.id===id).votes[0][1]++;a.equal(C.shardGeometrySelection(G,b).files.includes(p),false);a.equal(C.shardReferenceMatches(b,[...baseline,...extra]).has(id),false);
});
