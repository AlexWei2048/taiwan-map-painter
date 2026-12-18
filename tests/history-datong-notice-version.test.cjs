const {test}=require('node:test'),assert=require('node:assert/strict'),Core=require('../history-core.js'),Cover=require('../history-coverage.js');
const snapshot=require('../assets/history-2026.json'),original=require('../assets/history-2026-winner-notices.json');
const id='township:10002:10002110:002',cid='township:10002:10002110';
const receipt=original.winnerNotices.find(x=>x.documentNumber==='宜選一字第1153150231號');
const notice=receipt.winners.find(x=>x.candidateId===id);
const official=snapshot.candidacies.find(x=>x.candidate_id===id);
test('signed winner notice preserves 1936 opening votes while court 1934 is current',()=>{
 assert.equal(notice.votes,1936);assert.equal(official.votes,1934);assert.equal(official.elected_official,true);
 const out=Core.attach2026WinnerNotices(snapshot,original);
 assert.equal(out.candidacies,snapshot.candidacies);
 assert.equal(out.provenance.winnerNotices.find(x=>x.documentNumber===receipt.documentNumber).winners.find(x=>x.candidateId===id).votes,1936);
});
test('version match requires exact court evidence, vote and signed document',()=>{
 const changed=structuredClone(snapshot);delete changed.provenance.datongCourtRecount20261207;
 assert.throws(()=>Core.attach2026WinnerNotices(changed,original),/票数或范围不一致/);
 const value=structuredClone(snapshot);value.candidacies.find(x=>x.candidate_id===id).votes=1933;
 assert.throws(()=>Core.attach2026WinnerNotices(value,original),/票数或范围不一致/);
 const digest=structuredClone(original);digest.winnerNotices.find(x=>x.documentNumber===receipt.documentNumber).sha256='a'.repeat(64);
 assert.throws(()=>Core.attach2026WinnerNotices(snapshot,digest),/票数或范围不一致/);
});
