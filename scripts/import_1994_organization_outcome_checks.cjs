'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const report='reports/1994-local-election-organization-outcome-crosscheck-20261203.json',ep='reports/coverage-evidence-v2.json';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const ev=read(report),a=read('assets/history-local-1994-council.json'),t=read('assets/history-local-1994.json'),e=read(ep);
assert.equal(ev.matches.length,22);assert.equal(ev.unmatched.length,3);assert.equal(ev.matches.filter(m=>m.reported_elected).length,7);
assert.equal(new Set(ev.matches.map(m=>m.contest_id+':'+m.ballotNumber)).size,22);
let n=0;
for(const m of ev.matches){
 if(m.office==='council'){
  const cs=a.districts.filter(d=>d.county===m.originalCounty).flatMap(d=>d.candidates.filter(c=>c[1]===m.originalName).map(c=>({d,c})));
  assert.equal(cs.length,1,m.name);const {d,c}=cs[0];assert.equal(d.number,m.district);assert.equal(d.electorate,m.electorate);assert.equal(c[0],m.ballotNumber);assert.equal(c[2],m.archiveVotes);assert.equal(c[5],m.reported_elected);
 }else{
  const cs=t.candidacies.filter(c=>c.contest_id===m.contest_id&&c.candidate_name_official===m.originalName);assert.equal(cs.length,1);assert.equal(Number(cs[0].ballot_number),m.ballotNumber);assert.equal(cs[0].votes,m.archiveVotes);assert.equal(cs[0].elected_official,m.reported_elected);
 }
 const old=e.verifiedChecks.filter(c=>c.year===1994&&c.office===m.office&&c.county===m.county&&c.kind.startsWith('candidate_elected:')&&(c.originalName===m.originalName||c.kind==='candidate_elected:'+m.name));
 assert(old.every(c=>c.expected===m.reported_elected),m.name);
 if(old.length)continue;
 e.verifiedChecks.push({year:1994,office:m.office,county:m.county,kind:'candidate_elected:'+m.name,expected:m.reported_elected,electorate:m.electorate,contest_id:m.contest_id,ballotNumber:m.ballotNumber,source:ev.source,report,label:m.name+'：1994年1月29日团体回顾胜负一致',originalName:m.originalName,note:ev.limitations});n++;
}
if(n){e.verificationUpdated=ev.checked;fs.writeFileSync(ep,JSON.stringify(e,null,2)+'\n');}
console.log('NEW_OUTCOME_CHECKS='+n+'; NEW_ELECTION_VALUES=0; MATCHED=22');
