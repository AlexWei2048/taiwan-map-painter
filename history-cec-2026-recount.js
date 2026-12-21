'use strict';
(function(root){
 const data={
  "mayor:10009": {
    "level": "county",
    "rows": [
      [
        1,
        "mayor:10009:003",
        "吳炳輝",
        3103,
        3110,
        false
      ],
      [
        2,
        "mayor:10009:001",
        "張嘉郡",
        178184,
        178188,
        false
      ],
      [
        3,
        "mayor:10009:002",
        "劉建國",
        178357,
        178338,
        true
      ],
      [
        4,
        "mayor:10009:004",
        "林佳瑜",
        2829,
        2814,
        false
      ]
    ]
  },
  "mayor:10015": {
    "level": "county",
    "rows": [
      [
        1,
        "mayor:10015:004",
        "魏嘉賢",
        41013,
        41006,
        false
      ],
      [
        2,
        "mayor:10015:003",
        "張峻",
        62656,
        62548,
        false
      ],
      [
        3,
        "mayor:10015:001",
        "游淑貞",
        63013,
        62786,
        true
      ],
      [
        4,
        "mayor:10015:002",
        "羅佩秦",
        620,
        621,
        false
      ]
    ]
  },
  "council:66000:04": {
    "level": "district",
    "rows": [
      [
        1,
        "council:66000:04:007",
        "黃朝淵",
        5144,
        5139,
        false
      ],
      [
        2,
        "council:66000:04:003",
        "連佳振",
        9789,
        9791,
        false
      ],
      [
        3,
        "council:66000:04:005",
        "蔡怡萱",
        22826,
        22816,
        true
      ],
      [
        4,
        "council:66000:04:001",
        "邱愛珊",
        18427,
        18428,
        true
      ],
      [
        5,
        "council:66000:04:008",
        "劉和豐",
        215,
        216,
        false
      ],
      [
        6,
        "council:66000:04:006",
        "連小華",
        13352,
        13348,
        true
      ],
      [
        7,
        "council:66000:04:004",
        "謝志忠",
        24643,
        24644,
        true
      ],
      [
        8,
        "council:66000:04:009",
        "王朝坤",
        11070,
        11068,
        false
      ],
      [
        9,
        "council:66000:04:002",
        "陳本添",
        11368,
        11383,
        true
      ]
    ]
  }
};
 const source='https://web.cec.gov.tw/central/article/66717',date='2026-12-18';
 function verified(snapshot,{year,level,contestId}){
  if(Number(year)!==2026||Number(snapshot?.year)!==2026||!Object.hasOwn(data,contestId)||data[contestId].level!==level)return null;
  const contest=snapshot.contests?.find(x=>x.contest_id===contestId);
  const base=(snapshot.candidacies||[]).filter(x=>x.contest_id===contestId),s=data[contestId];
  if(!contest||(contest.election_date||snapshot.elections?.find(e=>e.election_id===contest.election_id)?.election_date)!=='2026-11-28'||base.length!==s.rows.length)return null;
  const rows=[];
  for(const [number,id,name,openingVotes,recountVotes,elected] of s.rows){
   const x=base.find(r=>r.candidacy_id===id);
   if(!x||Number(x.ballot_number)!==number||x.candidate_name_official!==name||x.votes!==openingVotes||x.elected_official!==elected)return null;
   rows.push({number,id,name:x.candidate_name,openingVotes,recountVotes,elected});
  }
  if(rows.reduce((n,r)=>n+r.openingVotes,0)!==contest.valid_votes)return null;
  return {date,source,rows,level,contestId,derived:rows.reduce((n,r)=>n+r.recountVotes,0)};
 }
 function clear(doc,id){doc.getElementById(id)?.remove();}
 function render(doc,{id,anchor,snapshot,scope}){
  clear(doc,id);
  const x=verified(snapshot,scope);
  if(!x||!anchor?.parentElement)return false;
  const e=(tag,txt)=>{const n=doc.createElement(tag);if(txt!==undefined)n.textContent=txt;return n};
  const box=e('section');box.id=id;box.className='history-recount-comparison';box.setAttribute('aria-label','中选会重计票');
  box.append(e('h3','中选会重行审定结果'));
  const note=e('p','中选会12月18日重行审定的结果适用于本'+(x.level==='county'?'县':'选区')+'，当选人不变。地图及原有结果、投票统计仍按投票日初次开票；未公布下级重计明细。');
  const link=e('a','查看中选会说明');link.href=x.source;link.target='_blank';link.rel='noopener';note.append(' ',link);box.append(note);
  const wrap=e('div');wrap.className='history-table-wrap';const tbl=e('table'),head=e('thead'),h=e('tr');
  for(const l of ['号次','候选人','初次开票','重计后票数','重计得票率','当选']){const t=e('th',l);t.scope='col';h.append(t);}
  head.append(h);tbl.append(head);const tbody=e('tbody');
  for(const r of x.rows){
   const tr=e('tr');for(const t of [r.number,r.name,r.openingVotes.toLocaleString('zh-CN'),r.recountVotes.toLocaleString('zh-CN'),(100*r.recountVotes/x.derived).toFixed(2)+'%',r.elected?'当选':''])tr.append(e('td',t));
   tbody.append(tr);
  }
  tbl.append(tbody);wrap.append(tbl);box.append(wrap);
  anchor.after(box);return true;
 }
 const api={verified,render,clear};if(typeof module!=='undefined'&&module.exports)module.exports=api;if(root)root.HistoryCEC2026Recount=api;
})(typeof window==='undefined'?null:window);
