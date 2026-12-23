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
 const courtStatistics=Object.freeze({"mayor:10015":{"invalidVotes":2993,"source":"https://www.judicial.gov.tw/tw/cp-1888-1667962-d4251-1.html","publicationDate":"2026-12-14","pdfSHA256":"bc9e8902afaa22607045e1c1cccf1b3c82eda7617a94da99cfa63def7f4d6bd5","candidateVotes":[41006,62548,62786,621],"scope":"county","actualBallotsCast":null},"council:66000:04":{"invalidVotes":1806,"source":"https://www.judicial.gov.tw/tw/cp-1888-1665964-d2623-1.html","publicationDate":"2026-12-11","pdfSHA256":"432984f740a4eced0e66adf154da068cd7a58ebdb0471a66d375d88d17711d19","candidateVotes":[5139,9791,22816,18428,216,13348,24644,11068,11383],"scope":"district","actualBallotsCast":null}});
 const originalByView=new WeakMap();
 function verified(snapshot,{year,level,contestId}){
  snapshot=originalByView.get(snapshot)||snapshot;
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
  const court=courtStatistics[contestId],courtInvalid=court&&court.scope===level&&JSON.stringify(court.candidateVotes)===JSON.stringify(rows.map(r=>r.recountVotes))?court:null;
  return {date,source,rows,level,contestId,derived:rows.reduce((n,r)=>n+r.recountVotes,0),courtInvalid};
 }
 // Only update complete, named jurisdictions published by CEC. The official
 // opening snapshot and all smaller-scope votes remain intact.
 function applyPublished(snapshot){
  if(Number(snapshot?.year)!==2026||!Array.isArray(snapshot.rows)||originalByView.has(snapshot))return snapshot;
  const byContest=new Map(), byCandidate=new Map();
  for(const [contestId,record] of Object.entries(data)){
   const x=verified(snapshot,{year:2026,level:record.level,contestId});
   if(!x||!x.derived)continue;
   const c=snapshot.contests.find(c=>c.contest_id===contestId);
   const matches=x.rows.every(r=>{
    const hits=snapshot.rows.filter(z=>z.level===x.level&&z.candidateId===r.id);
    return hits.length===1&&hits[0].county===c.county_name&&hits[0].votes===r.openingVotes&&String(hits[0].number)===String(r.number)&&hits[0].elected===r.elected;
   });
   if(!matches)continue;
   byContest.set(contestId,x);
   for(const r of x.rows)byCandidate.set(r.id,{x,r});
  }
  if(!byContest.size)return snapshot;
  const view={...snapshot,
   contests:snapshot.contests.map(c=>{
    const x=byContest.get(c.contest_id);
    return x?{...c,valid_votes:x.derived,ballots_cast:null,invalid_votes:x.courtInvalid?.invalidVotes??null,invalid_votes_source:x.courtInvalid?{kind:'court_recount_reported_invalid',url:x.courtInvalid.source,date:x.courtInvalid.publicationDate,pdfSHA256:x.courtInvalid.pdfSHA256}:null,turnout_source:null,tally_basis:'certified_recount',tally_date:date,tally_source:source}:c;
   }),
   candidacies:snapshot.candidacies.map(c=>{
    const item=byCandidate.get(c.candidacy_id);
    return item?{...c,votes:item.r.recountVotes,vote_share:100*item.r.recountVotes/item.x.derived,tally_basis:'certified_recount'}:c;
   }),
   rows:snapshot.rows.map(z=>{
    const item=byCandidate.get(z.candidateId);
    if(!item)return z;
    return z.level===item.x.level?{...z,votes:item.r.recountVotes,tally_basis:'certified_recount'}:{...z,tally_basis:'original_opening'};
   })
  };
  if(snapshot.councilTownData){
   const townData=snapshot.councilTownData;
   const opening=rows=>rows?.map(z=>byContest.has(z.contest_id)?{...z,tally_basis:'original_opening'}:z);
   view.councilTownData={...townData,rows:opening(townData.rows),districtRows:opening(townData.districtRows)};
  }
  originalByView.set(view,snapshot);
  return view;
 }
 function usesOpeningSnapshot(snapshot,sourceSnapshot){
  const opening=originalByView.get(snapshot)||snapshot;
  return !!sourceSnapshot&&!!opening&&(opening===sourceSnapshot||
   opening.year===2026&&opening.rows===sourceSnapshot.rows&&opening.candidacies===sourceSnapshot.candidacies);
 }
 function clear(doc,id){doc.getElementById(id)?.remove();}
 function render(doc,{id,anchor,snapshot,scope}){
  clear(doc,id);
  const x=verified(snapshot,scope);
  if(!x||!anchor?.parentElement)return false;
  const e=(tag,txt)=>{const n=doc.createElement(tag);if(txt!==undefined)n.textContent=txt;return n};
  const box=e('section');box.id=id;box.className='history-recount-comparison';box.setAttribute('aria-label','中选会重计票');
  box.append(e('h3','中选会重行审定结果'));
  const applied=snapshot.contests?.some(c=>c.contest_id===x.contestId&&c.tally_basis==='certified_recount');
  const note=e('p','中选会12月18日重行审定的结果适用于本'+(x.level==='county'?'县':'选区')+'，当选人不变。'+
   (applied?'有效票为本场候选人重计票数合计。未公布同口径实投及下级重计明细的，不与初次开票统计混用。':'初次开票与重计候选票分列。'));
  const link=e('a','查看中选会说明');link.href=x.source;link.target='_blank';link.rel='noopener';note.append(' ',link);box.append(note);
  if(x.courtInvalid){const proof=e('p','同次法院重计公告明确无效票 '+x.courtInvalid.invalidVotes.toLocaleString('zh-CN')+' 张；实投未单独公布，不将有效加无效推为正式实投。');proof.id=id+'CourtInvalid';const a=e('a','法院无效票原件');a.href=x.courtInvalid.source;a.target='_blank';a.rel='noopener';proof.append(' ',a);box.append(proof);}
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
 const api={verified,applyPublished,usesOpeningSnapshot,render,clear};if(typeof module!=='undefined'&&module.exports)module.exports=api;if(root)root.HistoryCEC2026Recount=api;
})(typeof window==='undefined'?null:window);
