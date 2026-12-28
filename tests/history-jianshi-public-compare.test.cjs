const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-jianshi-recount.js');
const s=require('../assets/history-local-1998.json'),e=require('../sources/history-1998-jianshi-township-final-third-vote-20261228.json');
const contestId=e.contestId,scope={level:'town',year:1998,contestId};
test('judicial comparison matches pinned evidence without inventing a published winner or mixing valid-vote counts',()=>{
 const x=C.verified(s,scope);
 a.deepEqual(x.rows.map(y=>[y.number,y.initial,y.judicial,y.elected]),[[1,1424,1422,false],[2,935,931,null],[3,1422,1423,null]]);
 a.deepEqual(x.originalStatistics,{registeredVoters:5301,ballotsCast:3879,validVotes:3781,invalidVotes:98});
 a.deepEqual(x.finalStatistics,{validVotes:null,invalidVotes:null});
 a.equal(x.originalWinnerInvalidated,true);a.equal(x.newWinnerAnnouncement,null);
 a.match(x.source,/9d96673d.*#page=6/);
});
test('absent in other years/geographies and when the exact historical record changed',()=>{
 for(const ob of [{year:1996},{level:'county'},{level:'village'},{contestId:'other'}])a.equal(C.verified(s,{...scope,...ob}),null);
 const q=structuredClone(s);q.candidacies.find(r=>r.candidacy_id===contestId+':1').votes++;
 a.equal(C.verified(q,scope),null);
 const z=structuredClone(s);z.contests.find(r=>r.contest_id===contestId).invalid_votes++;
 a.equal(C.verified(z,scope),null);
});
