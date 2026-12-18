'use strict';
// Staged research contract only. Never writes production files, nor replaces raw original notices.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'), crypto=require('node:crypto');
const [git,live,staged]=process.argv.slice(2).map(x=>path.resolve(x));
assert.equal(process.argv.length,5,'Usage: node verify-recount-layer-contract.cjs <pinned Git root> <Pages root> <staged preview>');
const bytes=(root,file)=>fs.readFileSync(path.join(root,file));
const read=(root,file)=>JSON.parse(bytes(root,file));
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const A='assets/history-2026.json', N='assets/history-2026-winner-notices.json', V='assets/village-elections/2026-township-regional/10002.json', M='assets/history-2026-availability.json';
for(const f of [A,N,V,M]) assert.deepEqual(bytes(git,f),bytes(live,f),f);
const old=read(git,A), proof=read(git,N), village=read(git,V), next=read(staged,'history-2026.json'), m=read(staged,'history-2026-availability.json');
assert.equal(hash(bytes(staged,'history-2026.json')),m.sha256);
const E=read(__dirname,'amendment-evidence.json'), S=E.sources.find(x=>x.id==='county-amendment');
assert.equal(hash(bytes(__dirname,S.path)),S.sha256);
assert.equal(E.reconciliation.recount.votes.join(','),'1932,1934');
const cid=E.contestId, winner=cid+':002', staleDoc=E.countyAmendment.supersedesFieldFrom;
const key='datongCourtRecount20261207';
const raw=proof.winnerNotices.find(x=>x.county==='宜兰县'&&x.office==='township');
const pick=n=>n.winners.find(x=>x.candidateId===winner);
assert.equal(raw.documentNumber,staleDoc);
assert.equal(pick(raw).votes,1936);
const amendment={contestId:cid,candidateId:winner,document:E.countyAmendment.documentNumber,supersedes:staleDoc,priorVotes:1936,amendedVotes:1934,sha256:S.sha256,url:S.url,page:1};
function projections(mode,snapshot,rawRegistry,a) {
 if(mode==='opening') {assert.equal(snapshot.provenance[key],undefined);return rawRegistry}
 assert.equal(mode,'court-recount'); assert.deepEqual(a,amendment);
 const court=snapshot.provenance[key];
 assert.equal(court.scope,a.contestId);assert.equal(court.countyAmendment.onlyCorrectsWinnerVotes,true);
 assert.deepEqual(court.countyAmendment,E.countyAmendment);
 assert.deepEqual(court.signedSource,S);
 const stated=snapshot.candidacies.filter(x=>x.contest_id===cid).find(x=>x.candidacy_id===a.candidateId);
 assert.equal(String(stated.ballot_number),'2');assert.equal(stated.elected_official,true);assert.equal(stated.votes,a.amendedVotes);
 const effective=structuredClone(rawRegistry);
 const fixed=effective.winnerNotices.find(x=>x.county==='宜兰县'&&x.office==='township');
 assert.equal(fixed.documentNumber,a.supersedes);
 const row=pick(fixed);assert.equal(row.contestId,a.contestId);assert.equal(row.votes,a.priorVotes);
 row.votes=a.amendedVotes;
 row.voteAmendment=structuredClone(a);
 return effective;
}
const units=village.units.filter(u=>u.contestId===cid);
const stationIds=units.flatMap(x=>x.stationIds).sort();
assert.equal(units.length,10);assert.deepEqual(stationIds,Array.from({length:10},(_,i)=>'0'+(420+i)));
const totals=E.reconciliation.order.map(f=>units.reduce((t,x)=>t+x.statistics[f],0));
const votes=E.reconciliation.initial.votes.map((_,i)=>units.reduce((acc,u)=>acc+(u.votes.find(([k])=>k===cid+':00'+(i+1))||[])[1],0));
assert.deepEqual(totals,E.reconciliation.initial.statistics);assert.deepEqual(votes,E.reconciliation.initial.votes);
const scoped=(mode,contestId)=>{
 if(contestId!==cid) return null;
 if(mode==='court-recount') return {tag:'court-recount',villageRows:null,stationRows:null,reason:'no_recount_village_or_station_returns'};
 assert.equal(mode,'opening');return {tag:'opening',villageRows:units,stationRows:null};
};
assert.equal(scoped('court-recount',cid).villageRows,null);
assert.equal(scoped('court-recount',cid).stationRows,null);
assert.equal(scoped('opening',cid).villageRows.length,10);
assert.equal(scoped('court-recount','township:10002:10002100'),null);
const C=require(path.join(git,'history-coverage.js')), normalize=require(path.join(git,'assets/opencc.js')).Converter({from:'t',to:'cn'});
async function audits(snapshot,registry) {
 const evidence={entries:[],verifiedChecks:[]};
 const options=await C.prepareOptions(snapshot,'township',{evidence,fetcher:async p=>p===N?{ok:true,json:async()=>registry}:{ok:false}});
 return C.analyze(snapshot,'township',normalize,options).all.verificationChecks.filter(x=>x.kind==='formal_winner_roster');
}
(async()=>{
 const failures=a=>a.filter(x=>!x.passed).map(x=>x.county);
 const opening=await audits(old,projections('opening',old,proof));
 const inconsistent=await audits(next,proof);
 const view=projections('court-recount',next,proof,amendment);
 const effective=await audits(next,view);
 assert.equal(opening.length,17);assert.equal(opening.reduce((t,x)=>t+x.expected.length,0),204);
 assert.deepEqual(failures(opening),[]);assert.deepEqual(failures(inconsistent),['宜兰县']);assert.deepEqual(failures(effective),[]);
 assert.deepEqual(failures(await audits(old,view)),['宜兰县']);
 assert.equal(hash(bytes(git,N)),hash(bytes(live,N)));
 const restored=structuredClone(view);const w=pick(restored.winnerNotices.find(x=>x.office==='township'&&x.county==='宜兰县'));
 delete w.voteAmendment;w.votes=1936;assert.deepEqual(restored,proof);
 const rejects=['contestId','candidateId','supersedes','document','sha256','page','amendedVotes'];
 for(const f of rejects) assert.throws(()=>projections('court-recount',next,proof,{...amendment,[f]:null}));
 assert.throws(()=>projections('court-recount',old,proof,amendment));
 assert.throws(()=>projections('opening',next,proof,amendment));
 const report={schemaVersion:1,mode:'detached research only',baseline:'34ceb74dca41409d255fe4306c119ff4fe60f720',contestId:cid,sourceInputs:Object.fromEntries([A,N,V,M].map(f=>[f,hash(bytes(git,f))])),previewSha256:m.sha256,amendment,affectedNoticeCounty:failures(inconsistent),rosterChecks:17,certifiedWinnerRows:204,opening:{stations:stationIds,villages:units.length,votes,turnout:totals},courtRecount:{...scoped('court-recount',cid),votes:E.reconciliation.recount.votes,turnout:E.reconciliation.recount.statistics},rejections:[...rejects,'wrong snapshot mode (both directions)']};
 process.stdout.write(JSON.stringify(report,null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1});
