(function(root){
 'use strict';
 const contestId='1994-council-counties:云林县:regional:第6选举区';
 const proclaimed='1998-02-13';
 const links=[
  ['法院重验票数（中选会第231次会议）','https://web.cec.gov.tw/api/file/bf63867b-58d1-42fc-b2f3-d07b74b3db2f.pdf#page=6'],
  ['重行公告与抽签结果（中选会第278次会议）','https://web.cec.gov.tw/api/file/30a0f6ad-1863-466e-8fff-f3e0745b9688.pdf#page=12']
 ];
 const provided=[[4,'許振明',6448,false,6448,true],[10,'徐忠徹',6449,true,6448,false]];
 function verified(snapshot,scope){
  if(Number(snapshot?.year)!==1994||Number(scope?.year)!==1994||scope?.level!=='district'||scope.contestId!==contestId)return null;
  const c=snapshot.contests?.find(x=>x.contest_id===contestId);
  const list=snapshot.candidacies?.filter(x=>x.contest_id===contestId)||[];
  if(!c||c.election_id!=='1994-council-counties'||c.election_date!=='1994-01-29'||c.district_number!==6||c.seats!==7||list.length!==10||list.filter(x=>x.elected_official===true).length!==7)return null;
  const rows=[];
  for(const [number,officialName,openingVotes,openingWinner,finalVotes,finalWinner] of provided){
   const found=list.filter(r=>r.candidacy_id===contestId+':'+number&&Number(r.ballot_number)===number);
   if(found.length!==1||found[0].candidate_name_official!==officialName||found[0].votes!==openingVotes||found[0].elected_official!==openingWinner)return null;
   rows.push({number,name:found[0].candidate_name||officialName,openingVotes,openingWinner,finalVotes,finalWinner});
  }
  return {contestId,proclaimed,rows,complete:false,ballotsCast:null,validVotes:null,invalidVotes:null};
 }
 function clear(doc,id){doc.getElementById(id)?.remove();}
 function render(doc,{id,anchor,snapshot,scope}){
  clear(doc,id);
  const x=verified(snapshot,scope);
  if(!x||!anchor?.parentElement)return false;
  const e=(name,text)=>{const n=doc.createElement(name);if(text!==undefined)n.textContent=text;return n};
  const box=e('section');box.id=id;box.className='history-recount-comparison';box.setAttribute('aria-label','重验及末席最终公告');
  box.append(e('h3','1994 年云林县议员第 6 选区：末席最终结果'));
  const note=e('p','法院重验确认两人同票，许振明经抽签获末席，1998 年 2 月 13 日重行公告。仅两人的修订票数有正式依据；全区完整修订票表及投票统计未取得，原公告票表仅作对照。');
  for(const [label,url] of links){const link=e('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';note.append(' ',link)}
  box.append(note);
  const wrap=e('div');wrap.className='history-table-wrap';
  const table=e('table'),head=e('thead'),tr=e('tr'),body=e('tbody');
  for(const name of ['号次','候选人','重验票数','末席最终结果']){const cell=e('th',name);cell.scope='col';tr.append(cell);}
  head.append(tr);
  for(const row of x.rows){
   const tr=e('tr');
   for(const value of [row.number,row.name,row.finalVotes.toLocaleString('zh-CN'),row.finalWinner?'抽签当选':'未获末席'])tr.append(e('td',String(value)));
   body.append(tr);
  }
  table.append(head,body);wrap.append(table);box.append(wrap);anchor.after(box);
  return true;
 }
 const api={verified,render,clear};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(root)root.HistoryYunlin1994Recount=api;
})(typeof window==='undefined'?null:window);
