'use strict';
// Candidate only. Initial returns remain the official published series; the court
// series is shown beside it and cannot provide a new precinct row or elected flag.
const contestId='1998-township:新竹县:regional:尖石乡';
const names=['曾效忠','謝應隆','江瑞乾'];
const opening=[1424,935,1422], revised=[1422,931,1423];
const decision='https://web.cec.gov.tw/api/file/9d96673d-a43b-4396-911b-e1249d531936.pdf#page=6';
const confirmation='https://web.cec.gov.tw/api/file/30a0f6ad-1863-466e-8fff-f3e0745b9688.pdf#page=12';
function comparison(snapshot,proof,scope){
 if(scope?.contestId!==contestId||scope.level!=='town'||snapshot?.year!==1998||proof?.contestId!==contestId||proof?.electionDate!=='1998-01-24')return null;
 const c=snapshot.contests.find(r=>r.contest_id===contestId), summary=proof.courtRevision;
 const round=summary?.statistics, raw=summary?.ballotVotes;
 if(!c||c.election_date!=='1998-01-24'||c.valid_votes!==3781||c.ballots_cast!==3879||c.invalid_votes!==98||round?.reproclamationDate!==null||round?.reproclamationSource!==null||
    !Array.isArray(raw)||raw.length!==3||round?.validVotes!==3776||round?.ballotsCast!==3879||round?.invalidVotes!==103||
    proof.cecDecision?.sha256!=='822d24ed41778ffea3144e7ce89f2edc7cccc17d5e8da516d3506f8c2ba5206d')return null;
 const rs=snapshot.candidacies.filter(r=>r.contest_id===contestId);
 if(rs.length!==3)return null;
 const rows=[];
 for(let i=0;i<3;i++){const number=i+1,x=rs.find(a=>a.candidacy_id===contestId+':'+number);if(!x||Number(x.ballot_number)!==number||x.candidate_name_official!==names[i]||x.votes!==opening[i]||raw[i][0]!==number||raw[i][1]!==revised[i])return null;
  rows.push({number,name:x.candidate_name||names[i],initial:opening[i],recount:revised[i]});
 }
 return {rows,decision,confirmation,sourceType:'court_recount_confirms_town_totals_only',appealDate:'1998-10-20',reproclamationConfirmed:false,stats:{ballotsCast:3879,validVotes:3776,invalidVotes:103}};
}
module.exports={comparison};
