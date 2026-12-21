(function(root){
 'use strict';
 const contestId='1998-township:新竹县:regional:尖石乡';
 const source='https://web.cec.gov.tw/api/file/9d96673d-a43b-4396-911b-e1249d531936.pdf#page=6';
 const resolution='https://web.cec.gov.tw/api/file/9d96673d-a43b-4396-911b-e1249d531936.pdf#page=13';
 const supplied=[['曾效忠',1424,1422],['謝應隆',935,931],['江瑞乾',1422,1423]];
 function verified(snapshot,scope){
  if(Number(scope?.year)!==1998||Number(snapshot?.year)!==1998||scope.level!=='town'||scope.contestId!==contestId)return null;
  const c=snapshot.contests?.find(x=>x.contest_id===contestId),original=(snapshot.candidacies||[]).filter(r=>r.contest_id===contestId);
  if(!c||c.election_date!=='1998-01-24'||c.valid_votes!==3781||c.ballots_cast!==3879||c.invalid_votes!==98||original.length!==3)return null;
  const rows=[];
  for(const [i,[name,initial,judicial]] of supplied.entries()){
   const number=i+1,r=original.find(x=>x.candidacy_id===contestId+':'+number);
   if(!r||Number(r.ballot_number)!==number||r.candidate_name_official!==name||r.votes!==initial)return null;
   rows.push({number,name:r.candidate_name||name,initial,judicial});
  }
  return {source,resolution,rows,stats:{ballots:3879,valid:3776,invalid:103}};
 }
 function clear(doc,id){doc.getElementById(id)?.remove();}
 function render(doc,{id,anchor,snapshot,scope}){
  clear(doc,id);
  const x=verified(snapshot,scope);if(!x||!anchor?.parentElement)return false;
  const el=(tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
  const box=el('section');box.id=id;box.className='history-recount-comparison';box.setAttribute('aria-label','尖石乡司法重验对照');
  box.append(el('h3','1998 年尖石乡长选举：司法重验对照'));
  const note=el('p','二审重验仅列全乡合计；未核到重行公告，不据此标记当选，也不拆到村里。地图及原结果仍按初次开票。');
  const fmt=n=>n.toLocaleString('zh-CN');
  for(const [title,url] of [['中选会会议原件',x.source],['审定处理决议',x.resolution]]){
   const link=el('a',title);link.href=url;link.target='_blank';link.rel='noopener';note.append(' ',link);
  }
  box.append(note,el('p','重验投票 '+fmt(x.stats.ballots)+' · 有效票 '+fmt(x.stats.valid)+' · 无效票 '+fmt(x.stats.invalid)));
  const wrap=el('div');wrap.className='history-table-wrap';
  const table=el('table'),thead=el('thead'),head=el('tr'),body=el('tbody');
  for(const label of ['号次','候选人','初次开票','二审重验']){const h=el('th',label);h.scope='col';head.append(h);}
  thead.append(head);table.append(thead);
  for(const r of x.rows){const row=el('tr');for(const v of [r.number,r.name,fmt(r.initial),fmt(r.judicial)])row.append(el('td',v));body.append(row);}
  table.append(body);wrap.append(table);box.append(wrap);anchor.after(box);return true;
 }
 const api={verified,render,clear};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(root)root.HistoryJianshiRecount=api;
})(typeof window==='undefined'?null:window);
