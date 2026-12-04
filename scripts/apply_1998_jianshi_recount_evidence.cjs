'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const file='sources/history-1998-jianshi-township-recount-20261204.json';
const evidenceFile='reports/coverage-evidence-v2.json';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
function apply1998JianshiRecount(){
 const data=read('assets/history-local-1998.json'),proof=read(file),ev=read(evidenceFile);
 const contest=data.contests.filter(c=>c.contest_id===proof.contestId);
 assert.equal(contest.length,1);const [d]=contest;
 assert.equal(d.election_date,proof.electionDate);assert.equal(d.county_name,'新竹县');assert.equal(d.election_id,'1998-township');
 const roster=data.candidacies.filter(c=>c.contest_id===proof.contestId);
 assert.equal(roster.length,3);
 for(const row of proof.original){
  const c=roster.find(c=>Number(c.ballot_number)===row.ballotNumber);assert.ok(c);
  assert.deepEqual([c.candidate_name,c.votes,c.elected_official],[row.siteName,row.votes,row.elected]);
 }
 const rev=proof.courtRevision.ballotVotes;
 assert.deepEqual(rev.map(x=>x[0]),[1,2,3]);assert.equal(proof.courtRevision.invalidatesOriginalWinner,1);
 assert.equal(proof.successorEvidence.number,rev.reduce((a,b)=>a[1]>b[1]?a:b)[0]);
 assert.equal(proof.successorEvidence.name,proof.original.find(x=>x.ballotNumber===proof.successorEvidence.number).originalName);
 assert.equal(proof.reproclamationDate,null,'do not invent the formal re-proclamation date');
 const entries=ev.entries.filter(x=>x.office==='township'&&x.county===d.county_name&&x.year===1998);
 assert.equal(entries.length,1);
 const entry=entries[0];
 const note='1998年新竹县尖石乡：现表保留初次开票票数与当选标记。二审判决重验1号曾效忠1422票、2号谢应隆931票、3号江瑞乾1423票，原当选无效。中选会第250次会议要求重行审定公告；县志第13届列江瑞乾。重行公告日期、原件及全乡修订票券统计待查，不混写两版票数。';
 const scopeNote='此处政大名录核验针对初次开票记录，非司法重验结果。';
 if(!(entry.note||'').includes(scopeNote))entry.note=[entry.note,scopeNote].filter(Boolean).join('');
 entry.sourceConflict=true;
 entry.recountEvidence=file;
 if(!(entry.conflictNote||'').includes(note))entry.conflictNote=[entry.conflictNote,note].filter(Boolean).join('；');
 entry.source=[...new Set([...(entry.source||'').split('；'),proof.cecDecision.source,proof.cecDecision.decisionSource,proof.successorEvidence.source].filter(Boolean))].join('；');
 const changed=JSON.stringify(ev,null,2)+'\n';
 fs.writeFileSync(path.join(root,evidenceFile),changed);
 return {contestId:proof.contestId,originalCandidates:roster.length,courtCandidates:rev.length,retainedElectionVersion:true};
}
if(require.main===module)console.log(JSON.stringify(apply1998JianshiRecount()));
module.exports={apply1998JianshiRecount};
