(function(root){
 'use strict';
 const contestId='1998-township:新竹县:regional:尖石乡';
 const source='https://web.cec.gov.tw/api/file/9d96673d-a43b-4396-911b-e1249d531936.pdf#page=6';
 const resolution='https://web.cec.gov.tw/api/file/9d96673d-a43b-4396-911b-e1249d531936.pdf#page=13';
 const corroboration='https://web.cec.gov.tw/api/file/30a0f6ad-1863-466e-8fff-f3e0745b9688.pdf#page=12';
 const proofPath='sources/history-1998-jianshi-township-final-third-vote-20261228.json';
 // Court result: three vote counts explicitly read from the reproduced final judgment, reasons IV.
 // CEC original p152 confirms first-instance third count and final other two; direct judicial domain unavailable, same-decision mirrors are not independent legal sources.
 const supplied=[['曾效忠','曾效忠',1424,true,1422,false],['謝應隆','谢应隆',935,false,931,null],['江瑞乾','江瑞乾',1422,false,1423,null]];
 const marker='judicial_final_partial';
 function originalVerified(snapshot){
  if(Number(snapshot?.year)!==1998)return null;
  const c=snapshot.contests?.find(x=>x.contest_id===contestId),cs=(snapshot.candidacies||[]).filter(r=>r.contest_id===contestId);
  const rs=(snapshot.rows||[]).filter(r=>r.type==='township'&&r.county==='新竹县'&&r.town==='尖石乡'&&r.level==='town');
  if(!c||c.election_date!=='1998-01-24'||c.seats!==1||c.registered_voters!==5301||c.valid_votes!==3781||c.ballots_cast!==3879||c.invalid_votes!==98||cs.length!==3||rs.length!==3)return null;
  for(const [i,[name,display,initial,elected]] of supplied.entries()){
   const number=i+1,x=cs.find(x=>x.candidacy_id===contestId+':'+number),r=rs.find(r=>Number(r.number)===number);
   if(!x||!r||Number(x.ballot_number)!==number||x.candidate_name_official!==name||x.candidate_name!==display||x.votes!==initial||x.elected_official!==elected||r.name!==display||r.electorate!=='regional'||r.votes!==initial||r.elected!==elected)return null;
  }
  return {c,cs,rs};
 }
 function adjudicate(snapshot){
  if(snapshot?.judicialJianshi?.proofPath===proofPath)return snapshot;
  const original=originalVerified(snapshot);
  if(!original)return snapshot; // fail closed: do not apply to another contest or altered inputs.
  const {c,cs,rs}=original;
  const court={proofPath,contestId,case:'臺灣高等法院87年度選上字第1號',originalWinnerInvalidated:true,newWinnerAnnouncement:null,source,resolution,corroboration,finalCourtText:'https://lawplayer.com/valuable-judgment/646b3ba1c3e2a9cc78b2dd10',originalStatistics:{registeredVoters:5301,ballotsCast:3879,validVotes:3781,invalidVotes:98},finalStatistics:{validVotes:null,invalidVotes:null},rows:supplied.map(([name,display,initial,initialElected,judicial,elected],i)=>({number:i+1,name:display,initial,initialElected,judicial,elected})),tally_basis:marker};
  const change=(r,number,isCandidate)=>{
   const entry=court.rows[number-1],common={...r,votes:entry.judicial,tally_basis:marker,judicial_result_pending:true,initial_opening_votes:r.votes,initial_opening_elected:isCandidate?r.elected_official:r.elected,judicial_source:proofPath};
   return isCandidate?{...common,vote_share:null,initial_opening_vote_share:r.vote_share,elected_official:entry.elected,elected_mark:'',initial_opening_elected_mark:r.elected_mark}:{...common,elected:entry.elected,electedMark:'',initial_opening_elected_mark:r.electedMark};
  };
  const adjusted={...c,valid_votes:null,invalid_votes:null,tally_basis:marker,judicial_result_pending:true,initial_opening_statistics:{registered_voters:c.registered_voters,ballots_cast:c.ballots_cast,valid_votes:c.valid_votes,invalid_votes:c.invalid_votes},judicial_source:proofPath};
  // Electorate/cast remain explicitly from the initial poll; no final-court denominator is supplied.
  return {...snapshot,judicialJianshi:court,contests:snapshot.contests.map(x=>x===c?adjusted:x),candidacies:snapshot.candidacies.map(x=>cs.includes(x)?change(x,Number(x.ballot_number),true):x),rows:snapshot.rows.map(x=>rs.includes(x)?change(x,Number(x.number),false):x)};
 }
 function verified(snapshot,scope){
  if(Number(scope?.year)!==1998||Number(snapshot?.year)!==1998||scope.level!=='town'||scope.contestId!==contestId)return null;
  const actual=snapshot?.judicialJianshi?.proofPath===proofPath?snapshot:adjudicate(snapshot),court=actual?.judicialJianshi;
  if(!court||court.contestId!==contestId||court.proofPath!==proofPath)return null;
  const c=actual.contests.find(x=>x.contest_id===contestId),cs=actual.candidacies.filter(x=>x.contest_id===contestId);
  if(!c||c.tally_basis!==marker||c.valid_votes!==null||c.invalid_votes!==null||cs.length!==3)return null;
  for(const [i,[name,,initial,initialElected,judicial,elected]] of supplied.entries()){
   const x=cs.find(x=>Number(x.ballot_number)===i+1);
   if(!x||x.candidate_name_official!==name||x.votes!==judicial||x.elected_official!==elected||x.initial_opening_votes!==initial||x.initial_opening_elected!==initialElected||x.vote_share!==null)return null;
  }
  return court;
 }
 function clear(doc,id){doc.getElementById(id)?.remove();}
 function render(doc,{id,anchor,snapshot,scope}){
  clear(doc,id);
  const x=verified(snapshot,scope);if(!x||!anchor?.parentElement)return false;
  const el=(tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
  const box=el('section');box.id=id;box.className='history-recount-comparison';box.setAttribute('aria-label','尖石乡司法终审结果与初次开票对照');
  box.append(el('h3','1998 年尖石乡长选举：司法终审已确定部分'));
  const note=el('p','曾效忠原当选已判决无效；江瑞乾终审票数领先曾效忠，但重行公告未核，不标记当选。谢应隆终审931票由终局判决全文明确重载（原935）；全乡终审有效／无效票仍待查，不拆到村里。');
  const fmt=n=>Number.isSafeInteger(n)?n.toLocaleString('zh-CN'):'待核';
  for(const [title,url] of [['中选会会议原件',x.source],['审定处理决议',x.resolution],['后续官方复述',x.corroboration],['终审判决全文转载（理由四）',x.finalCourtText]]){
   const link=el('a',title);link.href=url;link.target='_blank';link.rel='noopener';note.append(' ',link);
  }
  box.append(note,el('p','初次开票统计：选举人 '+fmt(x.originalStatistics.registeredVoters)+' · 实投 '+fmt(x.originalStatistics.ballotsCast)+' · 有效票 '+fmt(x.originalStatistics.validVotes)+' · 无效票 '+fmt(x.originalStatistics.invalidVotes)+'；终审有效／无效票待核。'));
  const wrap=el('div');wrap.className='history-table-wrap';
  const table=el('table'),thead=el('thead'),head=el('tr'),body=el('tbody');
  for(const label of ['号次','候选人','司法终审得票','初次开票','初次当选（历史对照）','终审后状态']){const h=el('th',label);h.scope='col';head.append(h);}
  thead.append(head);table.append(thead);
  for(const r of x.rows){const row=el('tr');for(const v of [r.number,r.name,fmt(r.judicial),fmt(r.initial),r.initialElected?'是':'否',r.elected===false?'原当选无效':'待核'])row.append(el('td',v));body.append(row);}
  table.append(body);wrap.append(table);box.append(wrap);anchor.after(box);return true;
 }
 const api={verified,adjudicate,render,clear};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(root)root.HistoryJianshiRecount=api;
})(typeof window==='undefined'?null:window);
