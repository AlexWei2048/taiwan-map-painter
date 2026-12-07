'use strict';
/* 2005 task-based assembly: list votes only, one legal seat allocation. Shared historical workbench adapter. */
(function(root){
 const OFFICE='national-assembly',YEARS=Object.freeze([2005]),URL='assets/history-national-assembly-2005.json?v=20261207-final-nominations1';
 function validate(d){
 const err=[],fail=s=>err.push(s),sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),safe=x=>Number.isSafeInteger(x)&&x>=0,unique=a=>new Set(a).size===a.length,fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 if(!d||d.schemaVersion!==2||d.office!=='national-assembly'||d.year!==2005||d.electorate!=='party-list'||d.electionDate!=='2005-05-14'||d.seats!==300)return ['选举识别错误'];
 if(!Array.isArray(d.lists)||!Array.isArray(d.counties)||!Array.isArray(d.towns)||!d.national)return ['数据表缺失'];
 const ids=d.lists.map(l=>l.number),m=d.lists.flatMap(l=>l.members||[]);
 if(ids.length!==12||!unique(ids)||ids.some(i=>!Number.isInteger(i)||i<1||i>12)||sum(d.lists,l=>l.seats)!==300||m.length!==300||!unique(m.map(x=>x.name)))fail('名单或席次错误');
 if(d.lists.some(l=>!l.name||!safe(l.votes)||!safe(l.seats)||!Array.isArray(l.members)||l.members.length!==l.seats||l.members.some((x,i)=>!x.name||x.announcementOrder!==i+1||x.nominationRank!==null)))fail('当选名录错误');
 if(d.nominationRosterStatus==='final-gazette-transcribed-and-certified-winners-reconciled'){
  const counts=[50,22,4,30,83,26,1,150,3,147,150,20],aliases={"8|蔡豊武":"蔡豐武","8|溫永銘":"温永銘"};
  for(const l of d.lists){
   const ns=l.nominees;if(!Array.isArray(ns)||ns.length!==counts[l.number-1]||!unique(ns.map(n=>n.name))){fail('最终提名人数不符：'+l.number);continue}
   if(ns.some((n,i)=>!n.name||n.nominationRank!==i+1||!['男','女'].includes(n.gender)||typeof n.elected!=='boolean'||![134,136,138,140,141,143].includes(n.sourcePR)||!Number.isInteger(n.bulletinPdfPage)||n.bulletinPdfPage<1))fail('最终提名字段不符：'+l.number);
   const winners=ns.filter(n=>n.elected);if(winners.length!==l.seats||!unique(winners.map(n=>n.officialAnnouncementOrder))||ns.some(n=>{const m=l.members.find(x=>x.name===(aliases[l.number+'|'+n.name]||n.name));return n.elected?(!m||n.announcementName!==m.name||n.officialAnnouncementOrder!==m.announcementOrder||(n.gender==='女')!==(m.genderMarker==='女')):!!m||n.announcementName!==null||n.officialAnnouncementOrder!==null;}))fail('最终提名与公告当选人不符：'+l.number);
   if(l.reserved_seats!==Math.floor(l.seats/4)||l.minority_reserved_seats!==Math.floor(l.seats/30)||l.reserved_seats_source!=='https://www.president.gov.tw/Page/294/36434'||l.minority_reserved_seats_source!=='https://www.president.gov.tw/Page/294/36434')fail('名单法定保障席次不符：'+l.number);
  }
 }else if(d.lists.some(l=>l.nominees))fail('未核验的最终提名资料');
 if(d.counties.length!==25||d.towns.length!==368||!unique(d.counties.map(c=>c.county))||!unique(d.towns.map(t=>JSON.stringify([t.county,t.town]))))fail('地区覆盖错误');
 const countySet=new Set(d.counties.map(c=>c.county)),value=(p,n)=>p.votes?.find(v=>v.number===n)?.votes;
 if(d.towns.some(t=>!countySet.has(t.county)||!t.town)||d.counties.some(c=>!c.county||c.town))fail('地区层级错误');
 for(const p of [d.national,...d.counties,...d.towns])if(fields.some(f=>!safe(p[f]))||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters||!Array.isArray(p.votes)||p.votes.length!==12||!unique(p.votes.map(v=>v.number))||ids.some(n=>!safe(value(p,n)))||sum(p.votes,v=>v.votes)!==p.valid_votes)fail('投票统计错误：'+p.county+'/'+p.town);
 function rollup(p,children){if(!children.length||fields.some(f=>sum(children,c=>c[f])!==p[f])||ids.some(n=>sum(children,c=>value(c,n))!==value(p,n)))fail('逐级统计不符：'+p.county);}
 for(const c of d.counties)rollup(c,d.towns.filter(t=>t.county===c.county));rollup(d.national,d.counties);
 if(d.lists.some(l=>value(d.national,l.number)!==l.votes))fail('全域名单票不符');
 if(!err.length){const a=d.lists.map(l=>({number:l.number,seats:Math.floor(l.votes*300/d.national.valid_votes),remainder:l.votes*300%d.national.valid_votes})).sort((x,y)=>y.remainder-x.remainder);const n=300-sum(a,x=>x.seats);if(n<0||n>a.length||(n>0&&n<a.length&&a[n-1].remainder===a[n].remainder))fail('余数席次待裁定');else{for(let i=0;i<n;i++)a[i].seats++;if(a.some(x=>x.seats!==d.lists.find(l=>l.number===x.number).seats))fail('名单席次不符');}}
 return err;
}
 const listSnapshot=d=>d?.office===OFFICE&&d.year===2005&&Array.isArray(d.lists)&&Array.isArray(d.counties)&&Array.isArray(d.towns)&&!!d.national;
 function result(d,scope='all',county='',town='',normalize=x=>x){
 if(!listSnapshot(d))return null;
 if(!['all','county','town'].includes(scope))throw Error('不支持的报告范围');
 const norm=x=>normalize(String(x||'')),p=scope==='all'?d.national:scope==='county'?d.counties.find(c=>norm(c.county)===norm(county)):d.towns.find(t=>norm(t.county)===norm(county)&&norm(t.town)===norm(town));
 if(!p)return null;
 const lists=d.lists.map(l=>{const votes=p.votes.find(v=>v.number===l.number).votes;return{number:l.number,name:l.name,votes,vote_share:p.valid_votes?votes/p.valid_votes*100:0,seats:scope==='all'?l.seats:null,nationalSeats:l.seats,nationalVotes:l.votes}}).sort((a,b)=>b.votes-a.votes||a.number-b.number);
 const {votes,...statistics}=p;return {office:d.office,year:d.year,scope,statistics,lists,seatScope:'all',localSeatAllocation:null,leadingLists:lists.filter(l=>l.votes===lists[0].votes).map(l=>l.number)};
}
 let pending=null;
 async function load(year=2005,fetcher=root.fetch){if(Number(year)!==2005)throw Error('不支持的代表选举年份');if(!pending)pending=(async()=>{const r=await fetcher(URL,{cache:'default'});if(!r.ok)throw Error('代表选举资料 HTTP '+r.status);const d=await r.json();const errors=validate(d);if(errors.length)throw Error(errors[0]);return d;})().catch(e=>{pending=null;throw e});return pending;}
 function geometry(d,map,normalize=x=>x,mergePaths=a=>a.join(' '),shared=root.HistoryPresidential){const errors=validate(d);if(errors.length)throw Error(errors[0]);if(!shared?.geometry)throw Error('历史地图组件尚未载入');const g=shared.geometry({year:2005,contests:d.counties.map(c=>({county_name:normalize(c.county)})),rows:d.towns.map(t=>({level:'town',county:normalize(t.county),town:normalize(t.town)}))},map,normalize,mergePaths);if(g.counties.length!==25||g.towns.length!==368||g.missing.length||g.merges.length||new Set(g.towns.map(t=>t.sourceId)).size!==368)throw Error('2005名单票地图范围不完整');const rename=f=>({...f,id:String(f.id).replace(/^president:/,OFFICE+':'),historicalOffice:OFFICE,electorate:'party-list'});return {...g,counties:g.counties.map(rename),towns:g.towns.map(rename)};}
 function csv(d,scope='all',county='',town='',normalize=x=>x){const r=result(d,scope,county,town,normalize);if(!r)return null;const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';return '\uFEFF'+[['年份','选举类别','名单号次','政党或联盟','地区','得票数','得票率','全部地区席次'],...r.lists.map(l=>[2005,'“国大代表”名单票',l.number,normalize(l.name),scope==='all'?'全部地区（含金门、马祖）':[normalize(county),scope==='town'?normalize(town):''].filter(Boolean).join(' '),l.votes,l.vote_share.toFixed(4)+'%',l.nationalSeats])].map(a=>a.map(quote).join(',')).join('\r\n');}
 function mapRows(d){
  const errors=validate(d);if(errors.length)throw Error(errors[0]);
  const rows=[];for(const [level,profiles] of [['national',[d.national]],['county',d.counties],['town',d.towns]])for(const p of profiles)for(const v of p.votes){const l=d.lists.find(x=>x.number===v.number);rows.push({type:OFFICE,electorate:'party',level,county:level==='national'?'全部地区（含金门、马祖）':p.county,town:p.town||'',district:'',number:String(l.number),name:l.name,party:l.name,votes:v.votes,elected:false,gender:null,incumbent:null});}return rows;
 }
 function workspaceSnapshot(d){
  const rows=mapRows(d);
  // Do not invent local legal contests or personal candidacies for list votes.
  return {...d,elections:[{election_id:'2005-national-assembly-party-list',office:OFFICE,year:2005,electorate:'party',election_date:d.electionDate,source_name:'中选会资料及当选公告'}],contests:[],candidacies:[],rows};
 }
 function choices(d,county='',normalize=x=>x){
  if(!listSnapshot(d))return {counties:[],areas:[]};
  return {counties:d.counties.map(c=>normalize(c.county)),areas:d.towns.filter(t=>normalize(t.county)===county).map(t=>({value:normalize(t.town),label:normalize(t.town)})).sort((x,y)=>x.label.localeCompare(y.label,'zh'))};
 }
 function workspaceResult(d,selection={},normalize=x=>x){
  const scope=['all','county','town'].includes(selection.scope)?selection.scope:'all',county=selection.county||'',area=selection.area||'',r=result(d,scope,county,area,normalize);if(!r)return null;
  const p=r.statistics,group={electorate:'party',registeredVoters:p.registered_voters,ballotsCast:p.ballots_cast,validVotes:p.valid_votes,invalidVotes:p.invalid_votes,turnout:p.registered_voters?p.ballots_cast/p.registered_voters*100:null};
  return {result:{selection:{office:OFFICE,year:2005,electorate:'party'},contests:[],candidacies:[],summaries:[],lists:r.lists},overview:{...group,turnoutGroups:[group],candidateCount:null,electedCount:null,hidePeopleMetrics:scope!=='all',peopleComparison:false,peopleMetrics:[{label:'参选政党及联盟',value:12,detail:'全域名单数'},{label:'全域分配席次',value:300,detail:'非当地席次'}],peopleNote:'12组政党及联盟名单、300席仅在全部地区分配；县市及乡镇为报告范围。'},scope,county,area};
 }
 function exportSelection(d,selection={},normalize=x=>x){
  if(!listSnapshot(d))return null;
  const scope=selection.scope||'',county=selection.county||'',area=selection.area||selection.focus||'';
  const profiles=scope==='all'?[d.national]:scope==='county'?d.counties.filter(p=>normalize(p.county)===county):scope==='town'?d.towns.filter(p=>normalize(p.county)===county&&normalize(p.town)===area):(selection.level==='town'?d.towns:d.counties).filter(p=>(!county||normalize(p.county)===county)&&(!area||normalize(p.town)===area));
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"',table=[['年份','选举类别','县市','乡镇市区','名单号次','政党或联盟','得票数','得票率','全部地区席次']];
  for(const p of profiles){for(const l of d.lists.map(l=>({...l,localVotes:p.votes.find(v=>v.number===l.number).votes})).sort((a,b)=>b.localVotes-a.localVotes||a.number-b.number))table.push([2005,'“国大代表”名单票',p===d.national?'全部地区（含金门、马祖）':normalize(p.county),normalize(p.town||''),l.number,normalize(l.name),l.localVotes,p.valid_votes?(l.localVotes/p.valid_votes*100).toFixed(4)+'%':'—',l.seats]);}
  return '\uFEFF'+table.map(row=>row.map(quote).join(',')).join('\r\n');
 }
 const api={OFFICE,YEARS,validate,result,load,geometry,csv,mapRows,workspaceSnapshot,choices,workspaceResult,exportSelection,clearPending:()=>{pending=null}};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryNationalAssembly=api;
})(typeof globalThis!=='undefined'?globalThis:this);
