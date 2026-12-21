const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-jianshi-recount.js');
const s=require('../assets/history-local-1998.json'),e=require('../sources/history-1998-jianshi-township-recount-20261204.json');
const contestId=e.contestId,scope={level:'town',year:1998,contestId};
test('judicial comparison matches pinned evidence without inventing a published winner or mixing valid-vote counts',()=>{
 const x=C.verified(s,scope);
 a.deepEqual(x.rows.map(y=>[y.number,y.initial,y.judicial]),e.original.map((r,i)=>[r.ballotNumber,r.votes,e.courtRevision.ballotVotes[i][1]]));
 a.deepEqual(x.stats,{ballots:3879,valid:3776,invalid:103});
 a.ok(x.rows.every(y=>!Object.hasOwn(y,'elected')));
 a.match(x.source,/9d96673d.*#page=6/);
});
test('absent in other years/geographies and when the exact historical record changed',()=>{
 for(const ob of [{year:1996},{level:'county'},{level:'village'},{contestId:'other'}])a.equal(C.verified(s,{...scope,...ob}),null);
 const q=structuredClone(s);q.candidacies.find(r=>r.candidacy_id===contestId+':1').votes++;
 a.equal(C.verified(q,scope),null);
 const z=structuredClone(s);z.contests.find(r=>r.contest_id===contestId).invalid_votes++;
 a.equal(C.verified(z,scope),null);
});
