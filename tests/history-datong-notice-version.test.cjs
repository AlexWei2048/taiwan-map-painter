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

test('Datong source note separates the signed winner-only correction from court and opening returns',async()=>{
 const manifest=require('../assets/history-2026-availability.json');
 const amend=snapshot.provenance.datongCourtRecount20261207.countyAmendment;
 assert.equal(amend.documentNumber,'宜選一字第1153150248號');
 assert.equal(amend.correctedVotes,official.votes);
 assert.equal(amend.priorVotes,notice.votes);
 assert.equal(amend.fullRevisedReturnAvailable,false);
 assert.match(manifest.sha256,/^[a-f0-9]{64}$/);
 assert.match(snapshot.provenance.datongCourtRecount20261207.notes,/完整修订票表尚未取得/);
 const opts=await Cover.prepareOptions(Core.attach2026WinnerNotices(snapshot,original),'township',{evidence:{entries:[],verifiedChecks:[]},fetcher:async p=>p==='assets/history-2026-winner-notices.json'?{ok:true,json:async()=>original}:{ok:false}});
 const check=opts.evidence.verifiedChecks.find(c=>c.county==='宜兰县'&&c.kind==='formal_winner_roster');
 assert.match(check.note,/仅更正赖正兰得票为1,934票/);
 assert.match(check.note,/完整修订票表尚未取得/);
 assert.doesNotMatch(check.note,/领票未投|已领未投/);
});
