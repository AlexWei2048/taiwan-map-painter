'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),C=require('../history-by-election-core.js');
const pack=require('../assets/by-election-combined-village-returns.json'),by=require('../assets/history-by-elections.json'),proof=require('../reports/research-handoffs/20261224-four-by-election-whole-group-maps/whole-group-reference-proof.json');
test('eleven whole reporting area reference shapes, two include all held member stations without vote allocation',()=>{
 const rows=[],seen=[];
 for(const [id,p] of Object.entries(proof)){
  const c=C.combinedVillageCase(pack,by.contests.find(x=>x.id===id)),m=require('../'+c.groupReference.file),g=C.combinedVillageReferenceRows(c,m);
  A.ok(g);A.equal(g.length,p.accepted.length);A.equal(m.exactElectionDayBoundary,false);
  A.equal(g.reduce((n,x)=>n+x.memberIds.length,0),m.memberCount);rows.push(...g);seen.push(...g.flatMap(x=>x.memberIds));
  for(const edit of [x=>x.groups[0].ballotVotes[0]++,x=>x.groups[0].stations.reverse().push('999'),x=>x.groups[0].members[0][0]='00000000000',x=>x.exactElectionDayBoundary=true,x=>x.groups[0].derivedWholeGroup=!x.groups[0].derivedWholeGroup]){
   const r=structuredClone(m);edit(r);A.equal(C.combinedVillageReferenceRows(c,r),null);
  }
 }
 A.equal(rows.length,11);A.equal(seen.length,37);A.equal(new Set(seen).size,37);
 const d=rows.filter(x=>x.unit.derivedWholeGroup);
 A.deepEqual(d.map(x=>[x.stations,x.unit.ballotVotes,x.unit.turnout]),[
  [['325','326','327','328','329','330'],[847,636],{valid:1483,invalid:48,ballots:1531,electorate:2327}],
  [['234','242','243'],[335,486,7],{valid:828,invalid:5,ballots:833,electorate:2420}]
 ]);
});
