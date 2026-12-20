const a=require('node:assert/strict'),test=require('node:test'),{contests}=require('../assets/history-by-elections.json');
test('2007 Xianxi stamped original supplements only the verified winner',()=>{
 const c=contests.find(r=>r.id==='by:township:2007-04-15:彰化县:線西鄉');
 a.equal(c.status,'catalog-only');a.equal(c.turnout,null);a.equal(c.candidates,null);
 const p=c.partial_candidate_returns;const [w,r]=p.rows;
 a.deepEqual([w.name,w.votes,w.elected,w.number],['蔡麗娟',4520,true,null]);
 a.deepEqual([r.name,r.votes,r.party,r.number],['黃寶川',null,null,null]);
 const n=p.verifiedWinnerVoteEvidence.winnerNotice;
 a.deepEqual([n.date,n.number,n.sha256],['2007-04-20','彰選一字第0961250223號','2f9589ffd945bdb0a282d02fa07a8a4e477b3accc754265cb59e5b2b17c6036d']);
 a.equal(w.winnerSource,n.source);
 a.equal(p.verifiedWinnerVoteEvidence.meeting,244);
 a.equal(p.verifiedWinnerVoteEvidence.recordedTurnoutPercent,57.46);
});
