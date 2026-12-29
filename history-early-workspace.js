/* Regular history surface for early cycles. Missing values never become zero. */
(function(root){
'use strict';
const safe=v=>Number.isSafeInteger(v)&&v>=0,finite=v=>typeof v==='number'&&Number.isFinite(v),sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const key=r=>JSON.stringify([r.year??null,r.ballot||'regional',r.county||'',r.district||'']);
const Core=typeof module!=='undefined'&&module.exports?require('./history-core.js'):root.HistoryCore;
const cleanParty=(p,normalize=String)=>Core.archiveParty(p,normalize);
function contests(rows){const groups=new Map();for(const r of rows){const k=key(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 return [...groups.values()].map(rs=>{const stats={},conflicts=[];for(const f of fields){const values=[...new Set(rs.map(r=>r.statistics?.[f]).filter(safe))];stats[f]=values.length===1?values[0]:null;if(values.length>1)conflicts.push(f)}return {rows:rs,statistics:stats,conflicts,county:rs[0].county,district:rs[0].district,ballot:rs[0].ballot}});}
function overview(rows){const cs=contests(rows),stats={};for(const f of fields){const known=cs.filter(c=>safe(c.statistics[f]));stats[f]={value:known.length?sum(known,c=>c.statistics[f]):null,known:known.length,total:cs.length,conflicts:cs.filter(c=>c.conflicts.includes(f)).length}}
 const elected=rows.filter(r=>r.elected===true),listed=rows.filter(r=>r.elected===true||r.elected==null&&r.reportedElected===true),parties=new Map();for(const r of listed){const p=cleanParty(r.party)||'政党待核',q=parties.get(p)||{party:p,listed:0,confirmed:0};q.listed++;if(r.elected===true)q.confirmed++;parties.set(p,q)}
 const pair=(a,b)=>cs.length>0&&cs.every(c=>safe(c.statistics[a])&&safe(c.statistics[b])&&c.statistics[a]<=c.statistics[b])&&stats[b].value>0?100*stats[a].value/stats[b].value:null;
 return {contests:cs.length,candidates:rows.length,confirmed:elected.length,listed:listed.length,statistics:stats,turnout:pair('ballots_cast','registered_voters'),validRate:cs.every(c=>safe(c.statistics.invalid_votes)&&safe(c.statistics.valid_votes)&&safe(c.statistics.ballots_cast)&&c.statistics.valid_votes+c.statistics.invalid_votes===c.statistics.ballots_cast)?pair('valid_votes','ballots_cast'):null,parties:[...parties.values()].sort((a,b)=>b.listed-a.listed||a.party.localeCompare(b.party,'zh-CN'))};}
// Adapt archived statistics to the common overview without promoting
// partially known sums or table-listed winners into certified totals.
function earlyOverviewModel(rows){
 const o=overview(rows),keys={registered_voters:'registeredVoters',ballots_cast:'ballotsCast',valid_votes:'validVotes',invalid_votes:'invalidVotes'};
 const stats=q=>{
  const fieldsOut={},partial={};
  for(const [key,name] of Object.entries(keys)){const s=q.statistics[key];fieldsOut[name]=s.value;if(s.known&&s.known<s.total)partial[name]=s.known+'/'+s.total+'个已收录选区（部分合计）';if(s.conflicts)partial[name]=(partial[name]?partial[name]+'；':'')+s.conflicts+'个选区统计值冲突，待核';}
  if(partial.registeredVoters||partial.ballotsCast||q.turnout===null&&q.statistics.registered_voters.value!==0)partial.turnout='资料缺失、冲突或分母为零，不计算汇总投票率';
  if(partial.validVotes||partial.ballotsCast||partial.invalidVotes||q.validRate===null&&q.statistics.ballots_cast.value!==0)partial.validRate='资料缺失、冲突或分母为零，不计算汇总有效率';
  return {...fieldsOut,turnout:q.turnout,partial};
 };
 const direct=rows.filter(r=>!r.selectionOnly),names={regional:'区域选举',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）',occupation:'职业团体',party:'名单',unknown:'选区类型待核'};
 const voting=rows.filter(r=>!r.selectionOnly&&r.ballot!=='overseas'),groups=[...new Set(voting.map(r=>r.ballot||'regional'))].map(b=>({electorate:b,title:names[b]||b,...stats(overview(voting.filter(r=>(r.ballot||'regional')===b)))}));
 const separated=groups.length>1;
 return {...stats(overview(voting)),...(separated?{registeredVoters:null,ballotsCast:null,validVotes:null,invalidVotes:null,turnout:null}:{}),turnoutGroups:groups,separateBallots:separated,hidePeopleMetrics:false,peopleComparison:false,candidateCount:direct.length,electedCount:o.listed,peopleMetrics:[{label:'候选人数',value:direct.length,detail:'已收录直选候选人'},{label:'表列当选人数',value:o.listed,detail:'已独立核实 '+o.confirmed+'席；非正式完整名录'}]};
}
// Only closed candidate tallies support quantitative coloring. A known
// independent valid-vote total takes precedence over rounded row shares.
// Province election coverage comes from the complete regional contest directory,
 // not the current administrative map or availability of individual votes.
function earlyGeographicFeatures(features,rows,{office,county='',normalize=String}={}){
 const allowed=office==='provincial-council'?new Set(rows.filter(r=>r.ballot==='regional').flatMap(r=>String(r.county||'').split(/[、，,]/)).filter(Boolean).map(normalize)):null;
 return (features||[]).filter(f=>{
  const name=normalize(f.county||f.name);
  return (!allowed||allowed.has(name))&&(!county||name===county)&&f.d&&Array.isArray(f.box)&&f.box.length===4;
 });
}
function earlyMapBounds(features,frames=[]){
 const boxes=[...features,...frames].map(f=>f.box).filter(b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite));
 if(!boxes.length)return null;
 return [Math.min(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1])),Math.max(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))];
}
function earlyMapFrames(features,definitions,county='',normalize=String){
 if(county){const items=features.filter(f=>normalize(f.county||f.name)===county);if(!['金门县','连江县','澎湖县'].includes(county)||!items.length)return [];const b=[Math.min(...items.map(f=>f.box[0])),Math.min(...items.map(f=>f.box[1])),Math.max(...items.map(f=>f.box[2])),Math.max(...items.map(f=>f.box[3]))],p=Math.max(b[2]-b[0],b[3]-b[1],1)*.05;return [{name:county,county,box:[b[0]-p,b[1]-p,b[2]+p,b[3]+p]}]}
 const names=new Set(features.map(f=>normalize(f.county||f.name)));
 return (definitions||[]).filter(q=>q.county&&names.has(normalize(q.county))||q.town&&names.has(normalize('金门县')));
}
function earlyVoteLead(rows,{aggregateParty=false,allowUnknownNonLeader=false}={}){
 rows=rows.map(r=>({...r,party:cleanParty(r.party)}));
 const unknown=r=>!r.party||/^(政党待核|政党资料缺失|待核|未知|—)$/.test(r.party);
 if(!rows.length||rows.some(r=>!safe(r.votes)||r.selectionOnly||((aggregateParty||!allowUnknownNonLeader)&&unknown(r))))return null;
 const groups=contests(rows);
 if(!aggregateParty&&groups.length!==1||new Set(groups.map(g=>g.ballot)).size!==1)return null;
 for(const g of groups){
  const total=sum(g.rows,r=>r.votes),valid=g.statistics.valid_votes;
  if(!total||g.conflicts.includes('valid_votes'))return null;
  if(valid!==null){if(total!==valid)return null;}
  else if(!g.rows.every(r=>finite(r.share)&&r.share>=0&&r.share<=100&&Math.abs(r.share-100*r.votes/total)<=.011)||Math.abs(sum(g.rows,r=>r.share)-100)>.011*g.rows.length)return null;
 }
 const counts=new Map();
 const ranked=aggregateParty?(rows.forEach(r=>counts.set(r.party,(counts.get(r.party)||0)+r.votes)),[...counts].map(([party,votes])=>({party,name:party,votes}))):rows;
 const max=Math.max(...ranked.map(r=>r.votes)),leaders=ranked.filter(r=>r.votes===max),total=sum(rows,r=>r.votes);if(leaders.some(unknown))return null;
 return {leaders:[...new Set(leaders.map(r=>r.party))],names:leaders.map(r=>r.name),votes:max,share:100*max/total};
}
// Early archives distinguish absence of any record from existing records
// that cannot support the selected map metric. Do not infer no election.
const EARLY_MAP_STATES=Object.freeze({
 missing:{label:'暂无地区资料',color:'#e3e8e3'},
 partial:{label:'已有资料，当前结果待核',color:'#cbd3ce'},
 na:{label:'当批未举行选举',color:'#f4f3ef'}
});
function earlyMapStatus(rows,usable){return usable?'result':rows.length?'partial':'missing';}
function earlyStatusEntries(statuses){const found=new Set(statuses);return Object.entries(EARLY_MAP_STATES).filter(([k])=>found.has(k)).map(([status,v])=>({status,label:v.label,color:v.color}));}
function earlyExportViewBox(fit,current){return Array.isArray(fit)&&fit.length===4&&fit.every(Number.isFinite)&&fit[2]>0&&fit[3]>0?fit.join(' '):current;}
// Rectangles in map coordinates. Never silently overlap after exhausting
// local candidates: use a separate column beyond the fitted map instead.
function earlyRectOverlap(a,b,gap=0){return a[0]<b[2]+gap&&a[2]+gap>b[0]&&a[1]<b[3]+gap&&a[3]+gap>b[1];}
function earlyBadgePlacement(anchor,width,height,occupied,bounds,gap){
 const [cx,cy]=anchor,[x,y,w,h]=bounds,rect=(a,b)=>[a,b,a+width,b+height];
 const free=r=>!occupied.some(b=>earlyRectOverlap(r,b,gap));
 const inside=r=>r[0]>=x&&r[1]>=y&&r[2]<=x+w&&r[3]<=y+h;
 const choices=[];
 for(const distance of [gap,2*gap,4*gap,8*gap]){
  choices.push(rect(cx-width/2,cy+distance),rect(cx-width/2,cy-height-distance),rect(cx+distance,cy-height/2),rect(cx-width-distance,cy-height/2));
  for(const sign of [-1,1])choices.push(rect(cx-width/2+sign*(width/2+distance),cy+distance));
 }
 const local=choices.find(r=>inside(r)&&free(r));if(local)return {rect:local,outside:false};
 const column=x+w+2*gap;let top=y+gap;
 // Every prior rectangle is finite and the loop strictly advances.
 while(true){const r=rect(column,top),blockers=occupied.filter(b=>earlyRectOverlap(r,b,gap));if(!blockers.length)return{rect:r,outside:true};top=Math.max(...blockers.map(b=>b[3]+gap));}
}
function earlyExpandedFit(fit,rects,pad){
 if(!rects.length)return [...fit];
 const [x,y,w,h]=fit,minX=Math.min(x,...rects.map(b=>b[0]-pad)),minY=Math.min(y,...rects.map(b=>b[1]-pad)),maxX=Math.max(x+w,...rects.map(b=>b[2]+pad)),maxY=Math.max(y+h,...rects.map(b=>b[3]+pad));
 return[minX,minY,maxX-minX,maxY-minY];
}
function earlyVoteRange(metric,values){return {min:0,max:metric==='votes'?Math.max(1,...values.filter(v=>finite(v)&&v>=0)):metric==='share'?(typeof module!=='undefined'&&module.exports?require('./election-core.js'):root.ElectionCore).shareCeiling(values):100};}
function earlyVoteTone(color,value,range,metric='share'){
 const scale=typeof module!=='undefined'&&module.exports?require('./election-core.js'):root.ElectionCore;
 return scale.shade(color,value,range.min,range.max,metric);
}
// A missing winner party is not an independent party or a known plurality.
function earlySeatLeaders(o){return o.parties.some(p=>p.party==='政党待核')?[]:o.parties.filter(p=>p.listed===o.parties[0]?.listed&&p.listed>0).map(p=>p.party);}
function seatPresentation(rows,{office,ballot='all',county='',metric='party'}={}){
 const o=overview(rows),leaders=earlySeatLeaders(o);
 const multi=['legislative','council','national-assembly','provincial-council'].includes(office);
 return {leaders,parties:o.parties,seats:o.listed,confirmed:o.confirmed,badges:metric==='party'&&multi&&(!!county||office==='legislative'&&ballot==='all'),hasData:rows.length>0};
}
// 1989 overseas seats are selected, not votes. Secondary roster kept distinct from the archived vote table.
// Source: https://zh.wikipedia.org/wiki/1989年中華民國立法委員選舉 (侨选遴选名单); official selection announcement pending.
const overseas1989=[
 ['东北亚地区','薛國梁 許禎祥','',''],
 ['港澳地区','黎嘉潮 黃興邦 馮彥 陳恩賜','','陳耀南'],
 ['亚洲其他地区','張立明 蔡文曲 覺安慈仁 李碧祥 馬國祥','','林空'],
 ['北美洲地区','陳歷健 朱辛流 莫翔興 張蓀甫 許之遠','','蔡奮鬥'],
 ['中南美洲地区','曾芙美','',''],
 ['欧洲地区','王鼎熹 姚舜','',''],
 ['非洲地区','歐忠男','',''],
 ['大洋洲地区','楊雪峯','',''],
 ['侨选不分区','馬克任','左光煊','牟宗燦 高資敏 史振茂']
];
function selected1989(){return overseas1989.flatMap(([district,...groups])=>groups.flatMap((names,i)=>names.split(' ').filter(Boolean).map(name=>({office:'legislative',year:1989,routeYear:1989,ballot:'overseas',county:'',district,name,party:['中國國民黨','中國青年黨','無黨籍'][i],number:null,votes:null,share:null,elected:null,reportedElected:true,listedParty:true,gender:null,incumbent:null,selectionOnly:true,sourceStatus:'二手遴选名单，正式公告待核'}))))}
// County selection is drill-down, not a toggle. Clicking the selected
// county again opens its results; only explicit navigation may clear it.
function countyClick1989(currentCounty,targetCounty,{town=false}={}){
 if(town||!targetCounty)return 'none';
 return currentCounty===targetCounty?'detail':'drilldown';
}
function representativeSeatLegend(office){return ['council','legislative','national-assembly','provincial-council'].includes(office);}
function historicalPrecinctDownload({year,office,county,ballot,level}={}){
 if(year!==1989||county!=='澎湖县'||ballot!=='regional'||level!=='county'||!['legislative','provincial-council'].includes(office))return null;
 return {count:64,path:'assets/historical-election-returns/1989-penghu-'+office+'-regional-partial.json',revision:'20261228-penghu1989-printed-replay-v1',label:'下载逐所候选人票数（JSON，仅五乡）'};
}
// Exact 1991 Lienchiang four-town contemporaneous subtotals; not four separate elections.
// Geometry uses the already verified 2011 whole-town member union only as a historical reference.
function lienchiang1991TownData(proof,countyRows,features,normalize=String){
 const expected=[['南竿鄉','09007010',[854,256,223],1333,1727],['北竿鄉','09007020',[117,347,33],497,670],['莒光鄉','09007030',[107,101,34],242,316],['東引鄉','09007040',[198,126,19],343,449]],members=[9,6,5,2],order=[2,3,1],names=['楊綏生','王慈官','劉秋貴'],county=normalize('連江縣');
 const fail=()=>{throw Error('1991连江乡镇原组及历史参考范围核验失败')};
 if(proof?.contest?.office!=='national-assembly'||proof.contest.date!=='1991-12-21'||proof.contest.county!=='連江縣'||proof.contest.ballot!=='regional'||proof.contest.seats!==2||proof.towns?.length!==4||proof.registeredVoterSource?.originalTownTotalVerified!==true||proof.registeredVoterSource?.officialTownTotalVerified!==false||JSON.stringify(proof.registeredVoterSource?.originalPrintedTownElectorates)!=='[1727,670,316,449]'||proof.county?.registeredVoters!==3162||proof.county?.validVotes!==2415||JSON.stringify(proof.county.candidateVotes)!=='[1276,830,309]'||countyRows.length!==3||features.length!==17)fail();
 const candidates=order.map((n,i)=>countyRows.find(r=>r.number===n&&r.name===normalize(names[i])&&r.county===county&&r.ballot==='regional'&&r.votes===proof.county.candidateVotes[i]));
 if(candidates.some(r=>!r))fail();const rows=[],towns=[],allCodes=[];
 for(const [i,[town,code,votes,valid,registered]] of expected.entries()){
  const t=proof.towns.find(t=>t.town===town);
  if(!t||JSON.stringify(t.candidateVotes)!==JSON.stringify(votes)||t.validVotes!==valid||t.registeredVoters!==registered||t.ballotsCast!==null||t.invalidVotes!==null||votes.reduce((n,v)=>n+v,0)!==valid)fail();
  const fs=features.filter(f=>f.townId===code),codes=fs.flatMap(f=>f.wholeGroupOnly===true?f.memberIds||[]:[f.id]);
  if(codes.length!==members[i]||new Set(codes).size!==codes.length||!codes.every(c=>c.startsWith(code))||fs.some(f=>f.county!==county||f.townOfficial!==town||!f.d||f.box?.length!==4)||fs.filter(f=>f.wholeGroupOnly===true).length!==(i===0?1:0))fail();
  for(let j=1;j<=members[i];j++)if(!codes.includes(code+String(j).padStart(3,'0')))fail();
  allCodes.push(...codes);const box=[0,1,2,3].map(j=>(j<2?Math.min:Math.max)(...fs.map(f=>f.box[j]))),center=fs[0].center;
  towns.push({id:code,county,name:normalize(town),town:normalize(town),box,center,labelAnchor:fs[0].labelAnchor,d:fs.map(f=>f.d).join(' '),fillRule:'evenodd',historicalReferenceDate:'2011-01-01',exactElectionDayBoundary:false});
  for(const [j,r] of candidates.entries())rows.push({...r,district:normalize(town),town:normalize(town),votes:votes[j],share:100*votes[j]/valid,elected:null,reportedElected:null,initialElectedEvidence:undefined,initialElectedNotice:undefined,statistics:{registered_voters:registered,ballots_cast:null,valid_votes:valid,invalid_votes:null},sourceStatus:'当届马祖日报分乡票；全组候选票闭合；乡镇不是独立当选选区，实投及无效票待核'});
 }
 if(allCodes.length!==22||new Set(allCodes).size!==22)fail();return {rows,towns,source:'https://client.matsu.idv.tw/literature/matsunews/1991_12.pdf#page=43'};
}
// Hsinchu 1991: city chronicle pages 843–845 independently reopened. The third district's effective vote conflict stays unresolved.
function official1991CountyTownData(proof,archive,scope,countyRows,features,normalize=String){
 const fail=()=>{throw Error('1991两县乡级官方票表或历史参考范围核验失败')},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const configs={
  '臺北縣':{candidateCount:64,townCount:29,voteCount:225,countyTotal:1262475,members:1032,first:1,id:'65000',sha:'c6895e74e23bf28c061a5679cb45dce87a6f2d5aded74aae451866637c0f6a75',sourceGeo:'d05e6c85821f6e8f7adfa1f170e5f4e5fad0a40b622b54147df977ea002ad21d',asset:'8035125bcf0807ff8c43144b1c8112ae78841288f705917505c34c5e5c3dcfcd',names:'板橋市 三重市 中和市 永和市 新莊市 新店市 樹林鎮 鶯歌鎮 三峽鎮 淡水鎮 汐止鎮 瑞芳鎮 土城鄉 蘆洲鄉 五股鄉 泰山鄉 林口鄉 深坑鄉 石碇鄉 坪林鄉 三芝鄉 石門鄉 八里鄉 平溪鄉 雙溪鄉 貢寮鄉 金山鄉 萬里鄉 烏來鄉'.split(' ')},
  '高雄縣':{candidateCount:25,townCount:27,voteCount:172,countyTotal:512774,members:440,first:12,id:'64000',sha:'2820e0893a9d9d592733c6dd292abde390c0bfca5aaf2a2e3d8d573df5d67203',sourceGeo:'d2870865b34a18cf0a5108c95ace73ca72c27b381c532b79035156c69e4c6595',asset:'a53ec3b49c20dabc6af4e585c5805f05fbca67cf20245a7e9be236f6de89f534',names:'鳳山市 林園鄉 大寮鄉 大樹鄉 大社鄉 仁武鄉 鳥松鄉 岡山鎮 橋頭鄉 燕巢鄉 田寮鄉 阿蓮鄉 路竹鄉 湖內鄉 茄萣鄉 永安鄉 彌陀鄉 梓官鄉 旗山鎮 美濃鎮 六龜鄉 甲仙鄉 杉林鄉 內門鄉 茂林鄉 桃源鄉 三民鄉'.split(' ')}
 };
 const cfg=configs[archive?.county],county=normalize(archive?.county),raw=archive?.sources?.townReturns;
 if(!cfg||proof?.county!==archive.county||archive.office!=='national-assembly'||proof.office!==archive.office||proof.date!=='1991-12-21'||archive.electionDate!==proof.date||proof.ballot!=='regional'||raw?.sha256!==cfg.sha||!eq(proof.original,raw)||scope?.office!=='national-assembly'||scope.year!==1991||proof.reference?.sourceSha256!==cfg.sourceGeo||proof.reference?.assetSha256!==cfg.asset||proof.reference?.shapeDate!=='2011-01-01'||proof.reference?.exactElectionDayBoundary!==false||proof.reference?.members!==cfg.members||features.length!==cfg.townCount||countyRows.length!==cfg.candidateCount||proof.districts.length!==archive.districts.length)fail();
 const rows=[],towns=[],members=new Set(),whole=new Set(),countyStats=Object.fromEntries(fields.map(k=>[k,0]));
 for(const [i,name] of cfg.names.entries()){
  const code=cfg.id+String(cfg.first+i).padStart(2,'0')+'0',f=features.find(x=>x.id===code),r=proof.reference.towns.find(x=>x[0]===code);
  if(!f||!r||r[1]!==name||f.county!==archive.county||f.townOfficial!==name||f.historicalReferenceDate!=='2011-01-01'||f.exactElectionDayBoundary!==false||!f.d||f.box?.length!==4||f.memberIds?.length!==r[2]||f.memberIds.some(x=>!x.startsWith(code)||members.has(x)))fail();
  f.memberIds.forEach(x=>members.add(x));towns.push({...f,county,name:normalize(name),town:normalize(name),fillRule:'evenodd'});
 }
 for(const d of archive.districts){
  const p=proof.districts.find(x=>x.number===d.number),legal=scope.districts.find(x=>x.county===archive.county&&x.number===d.number);
  if(!p||!legal||!eq([...legal.official1991OriginalScope.townNames].sort(),d.towns.map(x=>x.town).sort())||!eq(p.candidates,d.candidates.map(c=>[c.number,c.name,c.votes]))||p.towns.length!==d.towns.length)fail();
  const candidate=d.candidates.map((x,i)=>countyRows.find(r=>r.county===county&&r.ballot==='regional'&&r.district==='第'+d.number+'选区'&&r.number===x.number&&x.number===i+1&&r.name===normalize(x.name)&&r.votes===x.votes));
  if(candidate.some(x=>!x))fail();
  const districtStats=Object.fromEntries(fields.map(k=>[k,0])),totals=d.candidates.map(()=>0);
  for(const t of d.towns){
   const pt=p.towns.find(x=>x.name===t.town),f=towns.find(x=>x.townOfficial===t.town),st=Object.fromEntries(fields.map(k=>[k,t.statistics[k]]));
   if(!pt||!f||f.districtNumber!==d.number||whole.has(t.town)||t.votes.length!==candidate.length||!eq(pt.votes,t.votes)||!eq(pt.statistics,st)||!Object.values(st).every(safe)||!t.votes.every(safe)||sum(t.votes,v=>v)!==st.valid_votes||st.valid_votes+st.invalid_votes!==st.ballots_cast||st.ballots_cast>st.registered_voters)fail();
   whole.add(t.town);fields.forEach(k=>{districtStats[k]+=st[k];countyStats[k]+=st[k]});
   candidate.forEach((r,i)=>{totals[i]+=t.votes[i];const original=d.candidates[i],party=original.recommendedParty||original.printedParty?cleanParty(normalize(original.recommendedParty||original.printedParty)):null;rows.push({...r,district:normalize(t.town),town:normalize(t.town),officialDistrict:'第'+d.number+'选区',party,votes:t.votes[i],share:100*t.votes[i]/st.valid_votes,elected:null,reportedElected:null,initialElectedEvidence:undefined,initialElectedNotice:undefined,statistics:{...st},sourceStatus:'官方当届乡级原表，与本选区及全县闭合；推荐政党留空者待核；2011历史参考非当届法定边界'});});
  }
  if(!eq(totals,d.candidates.map(c=>c.votes))||fields.some(k=>districtStats[k]!==d.statistics[k]))fail();
 }
 if(members.size!==cfg.members||whole.size!==cfg.townCount||rows.length!==cfg.voteCount||countyStats.valid_votes!==cfg.countyTotal||fields.some(k=>countyStats[k]!==archive.countyRegionalStatistics[k]))fail();
 return {rows,towns,source:raw.url,stats:countyStats};
}
function taipei1989ProvincialData(proof,archive,countyRows,features,normalize=String){
 const fail=()=>{throw Error('1989台北县省议员官方乡镇票表核验失败')},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),county=normalize('臺北縣'),source=archive?.source,r=archive?.regional;
 if(!r||archive.office!=='provincial-council'||archive.date!=='1989-12-02'||archive.county!=='臺北縣'||proof?.office!==archive.office||proof.date!==archive.date||proof.ballot!=='regional'||proof.county!==archive.county||source?.sha256!=='36482787e73f63b02b29757b0efa7139a33c4608936681a9c7792632c6221d49'||!eq(source,proof.source)||!eq(r,proof.regional)||!eq(archive.registeredVotersReview,proof.registeredVotersReview)||archive.registeredVotersReview.official!==1762958||archive.registeredVotersReview.secondary!==1762968||r.candidates.length!==19||r.towns.length!==29||countyRows.length!==19||features.length!==29||proof.reference?.exactElectionDayBoundary!==false||proof.reference?.assetSha256!=='8035125bcf0807ff8c43144b1c8112ae78841288f705917505c34c5e5c3dcfcd'||proof.reference?.sourceSha256!=='d05e6c85821f6e8f7adfa1f170e5f4e5fad0a40b622b54147df977ea002ad21d'||proof.reference?.date!=='2011-01-01')fail();
 const names='板橋市 三重市 中和市 永和市 新莊市 新店市 樹林鎮 鶯歌鎮 三峽鎮 淡水鎮 汐止鎮 瑞芳鎮 土城鄉 蘆洲鄉 五股鄉 泰山鄉 林口鄉 深坑鄉 石碇鄉 坪林鄉 三芝鄉 石門鄉 八里鄉 平溪鄉 雙溪鄉 貢寮鄉 金山鄉 萬里鄉 烏來鄉'.split(' '),members=new Set(),rows=[],towns=[],totals=r.candidates.map(()=>0),stats=Object.fromEntries(fields.map(k=>[k,0]));
 const candidates=r.candidates.map((c,i)=>countyRows.find(x=>x.county===county&&x.ballot==='regional'&&x.number===i+1&&c.number===i+1&&x.name===normalize(c.name)&&x.votes===c.votes));if(candidates.some(x=>!x))fail();
 for(const [i,name] of names.entries()){
  const code='65000'+String(i+1).padStart(2,'0')+'0',f=features.find(x=>x.id===code),pr=proof.reference.towns.find(x=>x[0]===code),t=r.towns.find(x=>x.town===name),st=Object.fromEntries(fields.map(k=>[k,t?.statistics?.[k]]));
  if(!f||!pr||!t||f.county!==archive.county||f.townOfficial!==name||pr[1]!==name||f.exactElectionDayBoundary!==false||f.historicalReferenceDate!=='2011-01-01'||!f.d||f.box?.length!==4||f.memberIds?.length!==pr[2]||f.memberIds.some(x=>!x.startsWith(code)||members.has(x))||t.votes.length!==19||!t.votes.every(safe)||!Object.values(st).every(safe)||sum(t.votes,v=>v)!==st.valid_votes||st.valid_votes+st.invalid_votes!==st.ballots_cast||st.ballots_cast>st.registered_voters)fail();
  f.memberIds.forEach(x=>members.add(x));towns.push({...f,county,name:normalize(name),town:normalize(name),fillRule:'evenodd'});
  fields.forEach(k=>stats[k]+=st[k]);candidates.forEach((c,i)=>{totals[i]+=t.votes[i];rows.push({...c,district:normalize(name),town:normalize(name),votes:t.votes[i],share:100*t.votes[i]/st.valid_votes,elected:null,reportedElected:null,statistics:{...st},sourceStatus:'官方原乡级票表与县级闭合；候选政党沿用现有档案证据（表列与正式推荐区分）；2011历史参考非当届法定边界'});});
 }
 if(members.size!==1032||rows.length!==551||stats.registered_voters!==1762958||stats.valid_votes!==1265561||fields.some(k=>stats[k]!==r.statistics[k])||!eq(totals,r.candidates.map(x=>x.votes)))fail();
 return{rows,towns,stats,source:source.url};
}

function yilan1989ProvincialData(proof,archive,countyRows,features,normalize=String){
 const a=archive?.records?.find(x=>x.date==='1989-12-02'),county=normalize('宜蘭縣'),fail=()=>{throw Error('1989宜兰省议员十二乡票表核验失败')},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(!a||proof?.date!==a.date||proof.office!=='provincial-council'||proof.ballot!=='regional'||proof.county!==a.county||proof.original?.url!==a.sources[0]||proof.original.sha256!=='b043a85edcfd3a104dc9d50c6c5fe10f4fc257caf70cb3840eb99853a069ad5b'||!eq(proof.candidates,a.candidates)||!eq(proof.townVotes,a.townVotes)||proof.reference?.sha256!=='be8e47631b8aa9a90ba24a423f4004a49ca3bf7a9f5b089b7fb98d24b6d8f317'||proof.reference?.exactElectionDayBoundary!==false||proof.reference?.sourceDate!=='2011-01-01'||a.candidates.length!==6||a.townVotes.length!==12||features.length!==12||countyRows.length!==6||a.statistics.valid_votes!==214141)fail();
 const candidates=a.candidates.map((x,i)=>countyRows.find(r=>r.county===county&&r.ballot==='regional'&&r.number===i+1&&r.number===x.number&&r.name===normalize(x.name)&&r.votes===x.votes));if(candidates.some(x=>!x))fail();
 const towns=[],rows=[],members=new Set(),totals=candidates.map(()=>0),seen=new Set();
 for(const t of a.townVotes){
  const f=features.find(x=>x.townOfficial===t.town),p=proof.reference.towns.find(x=>x[1]===t.town),valid=sum(t.votes,x=>x.votes);
  if(!f||!p||f.id!==p[0]||f.county!==county||f.exactElectionDayBoundary!==false||f.historicalReferenceDate!=='2011-01-01'||!f.d||f.box?.length!==4||f.memberIds?.length!==p[2]||f.memberIds.some(x=>!x.startsWith(f.id)||members.has(x))||seen.has(t.town)||t.votes.length!==6||t.votes.some((v,i)=>v.number!==i+1||!safe(v.votes))||valid!==t.valid_votes||valid<=0)fail();
  seen.add(t.town);f.memberIds.forEach(x=>members.add(x));towns.push({...f,name:normalize(t.town),town:normalize(t.town),fillRule:'evenodd'});
  candidates.forEach((r,i)=>{const v=t.votes[i].votes;totals[i]+=v;rows.push({...r,district:normalize(t.town),town:normalize(t.town),party:cleanParty(normalize(a.candidates[i].party)),votes:v,share:100*v/valid,elected:null,reportedElected:null,statistics:Object.fromEntries(fields.map(k=>[k,null])),sourceStatus:'官方十二乡候选人原票，逐人县级闭合；得票率按候选票和，独立投票统计待核；2011历史参考非当届法定边界'});});
 }
 if(members.size!==235||rows.length!==72||!eq(totals,a.candidates.map(x=>x.votes))||sum(rows,r=>r.votes)!==214141)fail();
 return{rows,towns,source:proof.original.url};
}

function yilan1991TownData(proof,archive,countyRows,features,normalize=String){
 const fail=()=>{throw Error('1991宜兰两选区分乡原表及历史参考范围核验失败')},county='宜兰县',a=archive?.archive1991,sha='f66cb196fef6f416350af47f3c2b5af842510280c2bf90187766aa781bd71314';
 const names=['宜蘭市','羅東鎮','蘇澳鎮','頭城鎮','礁溪鄉','壯圍鄉','員山鄉','冬山鄉','五結鄉','三星鄉','大同鄉','南澳鄉'],counts=[40,23,26,24,18,14,16,24,15,18,10,7];
 const expected=[[['文祖湘','張文鵠','尤松雄','黃玲娜','吳煥輝'],[10184,537,29160,27468,24421],['宜蘭市','頭城鎮','壯圍鄉','員山鄉','礁溪鄉','大同鄉'],[[5924,180,7717,11633,11824],[718,82,8797,2576,2246],[811,65,3179,3501,2929],[1221,83,4207,4518,2978],[1460,123,5081,5112,4257],[50,4,179,128,87]]],[['游能勇','王秋郎','林逸民','張瓊文','陳金德','黃義聯'],[1969,4147,16115,21016,26653,26424],['羅東鎮','蘇澳鎮','冬山鄉','三星鄉','五結鄉','南澳鄉'],[[293,916,6382,2696,5059,12550],[986,1777,1282,4706,8301,3383],[389,647,3884,4883,6094,5171],[128,282,1630,1930,2895,2744],[157,503,2890,6640,4214,2444],[16,22,47,161,90,132]]]];
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 if(proof?.office!=='national-assembly'||proof.date!=='1991-12-21'||proof.ballot!=='regional'||proof.county!==county||proof.sha256!==sha||a?.sha256!==sha||a.date!==proof.date||proof.source!==a.source||!eq(proof.pages,[1,2,3])||proof.reference?.sha256!=='fa8e489fe3d4fccb5a4d4616effbe8a78014a3744783662578a7fda033a558dc'||proof.reference?.outputSha256!=='be8e47631b8aa9a90ba24a423f4004a49ca3bf7a9f5b089b7fb98d24b6d8f317'||proof.reference.exactElectionDayBoundary!==false||proof.reference.date!=='2011-01-01'||a.districts?.length!==2||proof.districts?.length!==2||countyRows.length!==11||features.length!==12)fail();
 const rows=[],towns=[],members=new Set();
 for(const [i,name] of names.entries()){
  const code='10002'+String(i+1).padStart(2,'0')+'0',f=features.find(x=>x.id===code);
  if(!f||f.county!==county||f.townOfficial!==name||f.exactElectionDayBoundary!==false||f.historicalReferenceDate!=='2011-01-01'||!f.d||f.box?.length!==4||f.memberIds?.length!==counts[i]||f.memberIds.some(x=>!x.startsWith(code)||members.has(x)))fail();
  f.memberIds.forEach(x=>members.add(x));towns.push({...f,name:normalize(name),town:normalize(name),fillRule:'evenodd'});
 }
 for(const [i,[cn,cv,tn,votes]] of expected.entries()){
  const d=a.districts[i],p=proof.districts[i],district='第'+(i+1)+'选区';
  if(d.county!=='宜蘭縣'||d.number!==i+1||p.number!==d.number||!eq(p.candidates,d.candidates)||!eq(p.towns,d.towns)||!eq(d.candidates.map(x=>x.name),cn)||!eq(d.candidates.map(x=>x.votes),cv)||!eq(d.towns.map(x=>x.town),tn)||!eq(d.towns.map(t=>t.votes.map(x=>x.votes)),votes))fail();
  const candidates=cn.map((name,k)=>countyRows.find(r=>r.county===county&&r.ballot==='regional'&&r.district===district&&r.number===k+1&&r.name===normalize(name)&&r.votes===cv[k]));
  if(candidates.some(x=>!x)||d.candidates.some((r,k)=>r.number!==k+1)||d.towns.some(t=>t.votes.some((r,k)=>r.number!==k+1)))fail();
  const sums=cv.map((_,k)=>votes.reduce((s,v)=>s+v[k],0)),target=cv.map((v,k)=>v-(i===0&&k===4?100:0));if(!eq(sums,target)||!eq(sums,p.candidateTotals))fail();
  for(const [j,town] of tn.entries()){
   const total=votes[j].reduce((s,v)=>s+v,0);
   candidates.forEach((r,k)=>rows.push({...r,district:normalize(town),town:normalize(town),party:d.candidates[k].party?cleanParty(normalize(d.candidates[k].party)):null,votes:votes[j][k],share:i===1?100*votes[j][k]/total:null,elected:null,reportedElected:null,initialElectedEvidence:undefined,initialElectedNotice:undefined,statistics:Object.fromEntries(fields.map(k=>[k,null])),mapBlocked:i===0,sourceStatus:i===0?'第一选区官方原印，吴焕辉县级24421与六乡24321差100；原表保留，不着色、不推补、不算已验收。':'第二选区官方原表与县级逐人闭合；得票率按候选票和，未证独立投票统计；2011参考非当届法定边界'}));
  }
 }
 if(members.size!==235||rows.length!==66)fail();return {rows,towns,source:proof.source};
}

function hsinchu1991TownData(proof,archive,countyRows,features,normalize=String){
 const fail=()=>{throw Error('1991新竹市三区地方票表及参考范围核验失败')},county='新竹市',names=['東區','北區','香山區'],counts=[52,44,24],cn=["郭方修","呂學樟","蔡仁堅","張一熙","任富勇","謝治"],cv=[16233,18395,40309,36275,20138,4143],raw=[[6125,12839,17137,19510,7347,2333],[6835,4031,16328,14035,6999,1336],[3265,1525,6844,2730,5792,474]],votes=[[6125,12839,17137,19510,7347,2333],[6839,4031,16328,14035,6999,1336],[3269,1525,6844,2730,5792,474]],stats=[[100028,66440,65291,1149],[76477,50487,49568,919],[31281,21037,null,403]],hashes=["1a4b44c53ba261280e66b3646cf01421994cb2f6ffb4ff28a73cf5d200b17380","12144969de75ba4ef2b2b4239f9aaf5ad2bd23c55dcdb2324d9fce96c223e452","594f19e1c6cd1fa65e870ce236307e3274c7caf279b0f9fdd5c6a60853dcc4e5"];
 if(proof?.sourcePR!==99||proof.office!=='national-assembly'||proof.date!=='1991-12-21'||proof.ballot!=='regional'||proof.county!==county||proof.towns?.length!==3||JSON.stringify(proof.candidateNames)!==JSON.stringify(cn)||JSON.stringify(proof.countyVotes)!==JSON.stringify(cv)||JSON.stringify(proof.source?.scans?.map(x=>x.sha256))!==JSON.stringify(hashes)||proof.source?.tier!=='municipal_chronicle_not_original_election_record'||proof.reference?.exactElectionDayBoundary!==false||proof.reference?.date!=='2011-01-01'||proof.reference?.sha256!=="cc0159a4e810e225964316d504a4baeff81e9fd6e8857dc15b2ca58d36331aba"||proof.reference?.sourceSHA256!=="12fd73532ef534ea2c261e5143f9ad19a44aa4c009bc6bd9850b22226e445c33"||archive?.sourcePR!==99||archive.independent20261223?.year!==1991||JSON.stringify(archive.independent20261223?.sha256)!==JSON.stringify(hashes)||countyRows.length!==6||features.length!==3)fail();
 const candidates=cn.map((name,i)=>countyRows.find(x=>x.county===county&&x.ballot==='regional'&&x.name===normalize(name)&&x.number===i+1&&x.votes===cv[i]));if(candidates.some(x=>!x))fail();
 const rows=[],towns=[],members=new Set(),sumCV=[0,0,0,0,0,0];
 for(const [i,name] of names.entries()){
  const t=proof.towns[i],code='100180'+(i+1)+'0',f=features.find(x=>x.id===code),ar=archive.acceptedVotes.filter(x=>x.year===1991&&x.ballot==='regional'&&x.town===name),st=archive.acceptedStatistics.filter(x=>x.year===1991&&x.ballot==='regional'&&x.town===name),den=votes[i].reduce((a,b)=>a+b,0);
  if(!f||f.county!==county||f.townOfficial!==name||f.exactElectionDayBoundary!==false||f.historicalReferenceDate!=='2011-01-01'||!f.d||f.box?.length!==4||f.memberIds?.length!==counts[i]||f.memberIds.some(x=>!x.startsWith(code)||members.has(x))||t.name!==name||JSON.stringify(t.rawTableVotes)!==JSON.stringify(raw[i])||JSON.stringify(t.acceptedVotes)!==JSON.stringify(votes[i])||JSON.stringify(fields.map(k=>t.statistics?.[k]))!==JSON.stringify(stats[i])||t.printedValidVotes!==(i===2?20643:stats[i][2])||t.candidateSum!==den||ar.length!==6||ar.some((x,k)=>x.number!==k+1||x.acceptedValue!==votes[i][k]||x.value!==raw[i][k])||JSON.stringify(fields.map(k=>st.find(x=>x.field===k)?.value??null))!==JSON.stringify(stats[i])||stats[i][1]-stats[i][3]!==den)fail();
  f.memberIds.forEach(x=>members.add(x));towns.push({...f,name:normalize(name),town:normalize(name),fillRule:'evenodd'});
  candidates.forEach((r,k)=>{sumCV[k]+=votes[i][k];rows.push({...r,district:normalize(name),town:normalize(name),votes:votes[i][k],share:100*votes[i][k]/den,elected:null,reportedElected:null,initialElectedEvidence:undefined,initialElectedNotice:undefined,statistics:{...t.statistics},sourceStatus:i===2?'市志正文与市级候选票闭合；得票率按已列候选人票和20634，原印有效20643待核，不填正式值；2011参考非当届法定边界':'市志原页票表与投票统计闭合；非当届选务实录；2011参考非当届法定边界'});});
 }
 if(members.size!==120||JSON.stringify(sumCV)!==JSON.stringify(cv))fail();return {rows,towns,source:proof.source.url};
}
// 1989 金马共同选区内的连江四乡原报票数，不能分摊为县级独立选举或地方席次。
function lienchiang1989TownData(proof,jointRows,features,normalize=String){
 const fail=()=>{throw Error('1989连江乡镇历史参考范围核验失败')},county=normalize('連江縣'),names=['陳永財','黃武仁','楊成家','翁明志'],joint=[2109,10736,6463,560],local=[188,1611,94,172],expected=[['南竿鄉','09007010',[155,834,60,86],[1,2,3,4,5,6,7]],['北竿鄉','09007020',[13,368,30,28],[8,9,10,11,12]],['莒光鄉','09007030',[16,126,2,12],[13,14]],['東引鄉','09007040',[4,283,2,46],[15]]],members=[9,6,5,2];
 if(proof?.election!=='1989-12-02 legislative regional 福建省選舉區 / 連江縣 local subtotal'||proof.baselineBlob!=='f674b8ea6c64bb85ed0934ac6d2857ac51ad2603'||proof.sources?.length!==2||proof.sources[0].sha256!=='d8e4c6dbbaf2dc67c67f852f25d4f145fb0ba76f8f1d497ad9cd7b18a77fc6ca'||proof.sources[1].sha256!=='e896b979a42ffb60122fc439caa18cb6ca7f4b9d052db59bc06530fa542bd502'||proof.towns?.length!==4||proof.countyPrintedRegistered!==2846||proof.countyPrintedCast!==2101||JSON.stringify(proof.countyPrintedCandidateVotes)!==JSON.stringify(local)||proof.countyDerivedCandidateSum!==2065||proof.unclassifiedDifference!==36||jointRows.length!==4||features.length!==17)fail();
 const candidates=names.map((name,i)=>jointRows.find(r=>r.number===i+1&&r.name===normalize(name)&&r.ballot==='regional'&&r.county.split('、').includes(county)&&r.votes===joint[i]));
 if(candidates.some(r=>!r))fail();
 const rows=[],towns=[],allCodes=[],aggregate=[0,0,0,0];
 for(const [i,[town,code,votes,stations]] of expected.entries()){
  const t=proof.towns[i],valid=votes.reduce((n,v)=>n+v,0);
  if(t.town!==town||t.code!==code||JSON.stringify(t.votes)!==JSON.stringify(votes)||JSON.stringify(t.stations)!==JSON.stringify(stations)||t.derivedValidVotes!==valid)fail();
  const fs=features.filter(f=>f.townId===code),codes=fs.flatMap(f=>f.wholeGroupOnly===true?f.memberIds||[]:[f.id]);
  if(codes.length!==members[i]||new Set(codes).size!==codes.length||!codes.every(c=>c.startsWith(code))||fs.some(f=>f.county!==county||f.townOfficial!==town||!f.d||f.box?.length!==4)||fs.filter(f=>f.wholeGroupOnly===true).length!==(i===0?1:0))fail();
  for(let j=1;j<=members[i];j++)if(!codes.includes(code+String(j).padStart(3,'0')))fail();
  allCodes.push(...codes);const box=[0,1,2,3].map(j=>(j<2?Math.min:Math.max)(...fs.map(f=>f.box[j])));
  towns.push({id:code,county,name:normalize(town),town:normalize(town),box,center:fs[0].center,labelAnchor:fs[0].labelAnchor,d:fs.map(f=>f.d).join(' '),fillRule:'evenodd',historicalReferenceDate:'2011-01-01',exactElectionDayBoundary:false});
  for(const [j,r] of candidates.entries()){aggregate[j]+=votes[j];rows.push({...r,county,district:normalize(town),town:normalize(town),votes:votes[j],share:100*votes[j]/valid,elected:null,reportedElected:null,statistics:{registered_voters:null,ballots_cast:null,valid_votes:valid,invalid_votes:null},sourceStatus:'共同选区连江分乡原报票；候选票和作有效票分母，未证乡镇实投、选举人数、无效票；非独立当选选区；2011历史参考。'});}
 }
 if(allCodes.length!==22||new Set(allCodes).size!==22||JSON.stringify(aggregate)!==JSON.stringify(local))fail();
 const countyReport={statistics:{registered_voters:proof.countyPrintedRegistered,ballots_cast:proof.countyPrintedCast,valid_votes:null,invalid_votes:null},turnout:Math.round(10000*proof.countyPrintedCast/proof.countyPrintedRegistered)/100,candidateVoteSum:proof.countyDerivedCandidateSum,candidates:candidates.map((r,i)=>({...r,county,district:county,votes:local[i],share:100*local[i]/proof.countyDerivedCandidateSum,elected:null,reportedElected:null,statistics:null})),source:proof.sources[0].url};
 return {rows,towns,countyReport,source:proof.sources[0].url};
}
// Existing adopted five-town press returns, with complete six-town 2011 reference geometry.
function penghu1989TownData(raw,features,office,countyRows,normalize=String){
 const scoped=office==='legislative'?{names:['陳癸淼','洪條根'],county:[19516,6210],votes:[[3768,574],[1927,632],[1197,399],[798,113],[524,127]],oldBlob:'8c9ac0fbe7e4cf2aa2dd9ec7461b3de8e012b9f9',changes:[['七美鄉',102,2,'洪條根',12,22,'二二'],['七美鄉',103,2,'洪條根',22,23,'二三']]}:office==='provincial-council'?{names:['許素葉','許麗音'],county:[25657,13348],votes:[[4748,1369],[2392,1999],[2922,1071],[1243,308],[799,398]],oldBlob:'6f04d8ebdfedf9c0fce79fdd4e1b44c32d5f9fff',changes:[['西嶼鄉',81,2,'許麗音',216,226,'二二六'],['西嶼鄉',83,1,'許素葉',223,233,'二三三'],['西嶼鄉',85,1,'許素葉',210,220,'二二〇'],['西嶼鄉',87,2,'許麗音',131,132,'一三二']]}:null;
 const fail=()=>{throw Error('1989澎湖五乡原票及历史参考范围核验失败')},county=normalize('澎湖縣'),names=['馬公市','湖西鄉','白沙鄉','西嶼鄉','望安鄉','七美鄉'],counts=[33,22,15,11,9,6],bounds=[[42,63],[64,78],[79,90],[91,99],[100,105]];
 if(!scoped||raw?.electionDate!=='1989-12-02'||raw.office!==office||raw.ballot!=='regional'||raw.county!==county||raw.countyCoverage!=='partial'||raw.sources?.returns?.sha256!=='1a5e21539c97b4c28b3cb90ab602c4dbc5c0c313aeaa83175629cdfc52332c81'||raw.precincts?.length!==64||JSON.stringify(raw.candidates?.map(x=>x.nameAsPrinted))!==JSON.stringify(scoped.names)||countyRows.length!==2||features.length!==6)fail();
 const proof=raw.sourceCorrectionEvidence;if(proof?.sourcePR!==186||proof.researchHead!=='ed3f3512d4810cce45f2492393b0d65e430c9217'||proof.proofPath!=='reports/research-handoffs/20261227-186-penghu-1989-printed-town-corrections/proof.json'||proof.oldArchiveBlob!==scoped.oldBlob||proof.scope!=='contemporary-press-transcription-correction-only'||proof.independentOfficialReturn!==false||JSON.stringify(proof.cells?.map(x=>[x.town,x.station,x.number,x.name,x.old,x.next,x.printed]))!==JSON.stringify(scoped.changes))fail();
 for(const [town,station,num,name,old,next] of scoped.changes){const r=raw.precincts.find(x=>x.townAsPrinted===town&&Number(x.station)===station);if(!r||raw.candidates[num-1].nameAsPrinted!==name||r.votes[num-1]!==next)fail();}
 const base=scoped.names.map((name,i)=>countyRows.find(r=>r.name===normalize(name)&&r.number===i+1&&r.ballot==='regional'&&r.county===county&&r.votes===scoped.county[i]));
 if(base.some(r=>!r))fail();const rows=[],towns=[],members=new Set(),stations=new Set();
 for(const [i,town] of names.entries()){
  const id='100160'+(i+1)+'0',f=features.find(x=>x.id===id);
  if(!f||f.county!==county||f.townOfficial!==town||f.exactElectionDayBoundary!==false||f.historicalReferenceDate!=='2011-01-01'||!f.d||f.box?.length!==4||f.memberIds?.length!==counts[i]||f.memberIds.some(k=>!k.startsWith(id)||members.has(k)))fail();
  for(const k of f.memberIds)members.add(k);
  towns.push({...f,name:normalize(town),town:normalize(town),fillRule:'evenodd'});
  const ps=raw.precincts.filter(x=>x.townAsPrinted===town);if(i===0){if(ps.length)fail();continue}
  const [lo,hi]=bounds[i-1],votes=[0,0];if(ps.length!==hi-lo+1)fail();
  for(const q of ps){const n=Number(q.station);if(!Number.isSafeInteger(n)||n<lo||n>hi||stations.has(n)||q.scope!=='polling-place-only'||q.votes?.length!==2||q.votes.some(v=>!Number.isSafeInteger(v)||v<0))fail();stations.add(n);q.votes.forEach((v,j)=>votes[j]+=v)}
  if(JSON.stringify(votes)!==JSON.stringify(scoped.votes[i-1]))fail();const total=votes[0]+votes[1];
  base.forEach((r,j)=>rows.push({...r,district:normalize(town),town:normalize(town),votes:votes[j],share:100*votes[j]/total,elected:null,reportedElected:null,initialElectedEvidence:undefined,initialElectedNotice:undefined,statistics:null,sourceStatus:'同期报载五乡候选票合计；得票率按已列两候选人票数计算，非独立核验有效票；2011参考边界'+(scoped.changes.some(x=>x[0]===town&&x[2]===j+1)?'；报刊读值已复核':'')}));
 }
 if(members.size!==96||stations.size!==64)fail();return {rows,towns,source:raw.sources.returns.url};
}
// Existing adopted 1989 Taoyuan six-town absolute votes, not the publication's faulty ratios.
function taoyuan1989TownData(raw,features,countyRows,normalize=String){
 const county=normalize('桃園縣'),fail=()=>{throw Error('1989桃园六乡原票及历史参考范围核验失败')},names=['桃園市','中壢市','大溪鎮','楊梅鎮','蘆竹鄉','大園鄉','龜山鄉','八德鄉','龍潭鄉','平鎮鄉','新屋鄉','觀音鄉','復興鄉'],counts=[76,85,27,41,26,18,30,48,30,46,23,23,10],candidates=['林熺模','陳益男','劉興善','朱鳳芝','楊敏盛','余惠南','許國泰','黃主文'],ct=[53298,5598,69697,115971,58573,4053,112314,94333],expected={中壢:[3038,908,26465,26999,5435,650,29913,13536],楊梅:[1139,574,6876,7784,2262,268,14302,5940],龍潭:[1027,203,3101,14498,3498,141,6669,3622],平鎮:[1470,588,12341,15704,3127,383,17852,6680],新屋:[534,378,3204,1555,1516,189,8791,3312],觀音:[1255,237,2514,1448,1944,159,8169,2568]};
 const src=raw?.localResearch?.townGroups?.filter(r=>r.county==='桃園縣'&&r.district==='臺灣省第三選舉區');
 if(raw?.date!=='1989-12-02'||raw.office!=='legislative'||src?.length!==1||src[0].pr!==298||src[0].towns?.length!==6||src[0].derivedCandidateVoteSum!==274766||features.length!==13||countyRows.length!==8)fail();
 const base=candidates.map((name,i)=>countyRows.find(r=>r.name===normalize(name)&&r.number===i+1&&r.county===county&&r.ballot==='regional'&&r.votes===ct[i]));if(base.some(r=>!r))fail();
 const rows=[],towns=[],members=new Set();
 for(const [i,name] of names.entries()){
  const suffix=String(i+1).padStart(2,'0')+'0',f=features.find(x=>x.id==='10003'+suffix),prefix='68000'+suffix;
  if(!f||f.county!==county||f.townOfficial!==name||f.exactElectionDayBoundary!==false||f.historicalReferenceDate!=='2011-01-01'||!f.d||f.box?.length!==4||f.memberIds?.length!==counts[i]||f.memberIds.some(k=>!k.startsWith(prefix)||members.has(k)))fail();
  f.memberIds.forEach(k=>members.add(k));towns.push({...f,name:normalize(name),town:normalize(name),fillRule:'evenodd'});
  const key=name.slice(0,-1);if(!expected[key])continue;const t=src[0].towns.find(x=>x.town===key),vs=expected[key];
  if(!t||t.candidates?.length!==8||t.candidates.some((q,j)=>q.name!==candidates[j]||q.number!==j+1||q.votes!==vs[j]))fail();const total=vs.reduce((a,b)=>a+b,0);
  base.forEach((r,j)=>rows.push({...r,district:normalize(name),town:normalize(name),votes:vs[j],share:100*vs[j]/total,elected:null,reportedElected:null,initialElectedEvidence:undefined,initialElectedNotice:undefined,statistics:null,sourceStatus:'论文转录当届选务报告的绝对票；得票率按八候选人合计重新计算，原印比例不采用；2011参考边界'}));
 }
 if(members.size!==483||rows.length!==48||rows.reduce((n,r)=>n+r.votes,0)!==274766)fail();return {rows,towns,source:'https://www.hakka.gov.tw/File/Attach/42328/File_79012.pdf#page=155'};
}
// Taiwan provincial council, 1989 Taoyuan: separately pinned academic table originally from the election record.
function taoyuan1989ProvincialTownData(raw,features,countyRows,normalize=String){
 const county=normalize('桃園縣'),fail=()=>{throw Error('1989桃园省议员六乡原票及历史参考核验失败')},names=['桃園市','中壢市','大溪鎮','楊梅鎮','蘆竹鄉','大園鄉','龜山鄉','八德鄉','龍潭鄉','平鎮鄉','新屋鄉','觀音鄉','復興鄉'],counts=[76,85,27,41,26,18,30,48,30,46,23,23,10],expectedNames=["黃玉嬌","呂洪淑女","吳文妃","蕭永豐","呂進芳","卓慶東","邱創良","彭添富","陳進祥","龐靜芬","黃木添"],countyVotes=[61116,20036,43625,9095,77976,38964,80090,58532,77245,21777,82478],voteRows=[[14601,8126,3468,6452,4647,3811],[1378,351,300,498,189,381],[17209,3271,2475,3473,1802,1641],[1353,484,428,552,193,258],[4193,965,599,691,844,774],[1694,427,583,676,663,1319],[8480,2664,14723,2372,1952,2680],[18222,8995,4070,8305,6345,5461],[13280,11437,4358,33259,3154,1903],[6318,1521,1343,1845,585,504],[30726,5695,3771,5051,2959,2857]],selected=[1,3,8,9,10,11],sums=[117454,43936,36118,63174,23333,21589];
 if(raw?.office!=='provincial-council'||raw.year!==1989||raw.date!=='1989-12-02'||raw.county!=='桃園縣'||raw.electorate!=='regional'||raw.source?.screenshotVerified!==true||raw.source?.pdfPage!==152||raw.source?.sha256!=="11e39ec392ddca20a9ebbdb1d8352fcc3173a08b815969949441bd7bbe788369"||raw.totals?.voteCells!==66||raw.totals?.subsetCandidateVotes!==305604||raw.historicalReference?.sha256!=="f5552287d429729bd1d8e8556f289804e284ce666bcf6bc611d2894d3612c046"||raw.historicalReference?.exactElectionDayBoundary!==false||features.length!==13||countyRows.length!==11||raw.candidates?.length!==11||raw.towns?.length!==6)fail();
 const base=expectedNames.map((name,i)=>countyRows.find(r=>r.name===normalize(name)&&r.number===i+1&&r.county===county&&r.ballot==='regional'&&r.votes===countyVotes[i]));
 if(base.some(r=>!r)||raw.candidates.some((p,i)=>p.name!==expectedNames[i]||p.number!==i+1||p.countyVotesReference!==countyVotes[i]||JSON.stringify(p.townVotes)!==JSON.stringify(voteRows[i])||p.publishedSubsetTotal!==voteRows[i].reduce((a,b)=>a+b,0)))fail();
 const rows=[],towns=[],members=new Set();
 for(const [i,name] of names.entries()){
  const suffix=String(i+1).padStart(2,'0')+'0',f=features.find(x=>x.id==='10003'+suffix),prefix='68000'+suffix;
  if(!f||f.county!==county||f.townOfficial!==name||f.exactElectionDayBoundary!==false||f.historicalReferenceDate!=='2011-01-01'||!f.d||f.box?.length!==4||f.memberIds?.length!==counts[i]||f.memberIds.some(k=>!k.startsWith(prefix)||members.has(k)))fail();
  f.memberIds.forEach(k=>members.add(k));towns.push({...f,name:normalize(name),town:normalize(name),fillRule:'evenodd'});
  const j=selected.indexOf(i);if(j<0)continue;const t=raw.towns[j],vs=voteRows.map(q=>q[j]),total=vs.reduce((a,b)=>a+b,0);
  if(t.town!==name||t.candidateVoteSum!==sums[j]||total!==sums[j]||fields.some(k=>t[k]!==null))fail();
  base.forEach((r,k)=>rows.push({...r,district:normalize(name),town:normalize(name),votes:vs[k],share:100*vs[k]/total,elected:null,reportedElected:null,initialElectedEvidence:undefined,initialElectedNotice:undefined,statistics:null,sourceStatus:'学术论文附录原页复阅；得票率按11位候选人票和计算，不是独立核验有效票；2011历史参考边界'}));
 }
 if(members.size!==483||rows.length!==66||rows.reduce((n,r)=>n+r.votes,0)!==305604)fail();return {rows,towns,source:raw.source.url};
}
// Six 1990 county council constituencies correspond to six town names in county chronicle.
function penghu1990CouncilTownData(chronicle,period,features,countyRows,normalize=String){
 const county=normalize('澎湖縣'),fail=()=>{throw Error('1990澎湖议员分区与乡镇参考核验失败')},names=['馬公市','湖西鄉','白沙鄉','西嶼鄉','望安鄉','七美鄉'],counts=[33,22,15,11,9,6],seats=[10,3,2,2,1,1],candidateCounts=[15,3,3,4,2,2],totals=[[33900,25367,24868,499],[9499,6111,5812,299],[6693,4528,4457,71],[6675,4517,4446,71],[3097,1771,1504,267],[2594,1725,1698,27]];
 if(chronicle?.county!=='澎湖縣'||chronicle.council?.date!=='1990-01-20'||chronicle.council.districts?.length!==6||period?.election_date!=='1990-01-20'||period.county!=='澎湖縣'||period.council_candidate_count!==29||period.districts_and_towns?.length!==12||features.length!==6||countyRows.length!==29)fail();
 const rows=[],towns=[],members=new Set();
 for(const [i,town] of names.entries()){
  const id='100160'+(i+1)+'0',f=features.find(x=>x.id===id),d=chronicle.council.districts[i],t=period.districts_and_towns[i],rr=countyRows.filter(r=>r.district==='第'+(i+1)+'选区'),stat=d?.returns,vals=[stat?.electorate,stat?.ballots,stat?.valid,stat?.invalid];
  if(!f||f.county!==county||f.townOfficial!==town||f.exactElectionDayBoundary!==false||f.historicalReferenceDate!=='2011-01-01'||!f.d||f.box?.length!==4||f.memberIds?.length!==counts[i]||f.memberIds.some(k=>!k.startsWith(id)||members.has(k))||d.number!==i+1||d.town!==town||d.seats!==seats[i]||JSON.stringify(vals)!==JSON.stringify(totals[i])||t.office!=='council'||t.town!==town||t.candidates?.length!==candidateCounts[i]||rr.length!==candidateCounts[i]||rr.filter(r=>r.elected===true).length!==seats[i]||rr.reduce((n,r)=>n+r.votes,0)!==stat.valid)fail();
  f.memberIds.forEach(k=>members.add(k));towns.push({...f,name:normalize(town),town:normalize(town),district:'第'+(i+1)+'选区',fillRule:'evenodd'});
  for(const r of rr){const p=t.candidates.find(x=>x.ballot_number===r.number&&normalize(x.candidate_name)===r.name&&x.votes===r.votes&&x.period_result_elected_mark===r.elected);
   if(!p||r.county!==county||r.ballot!=='regional'||!fields.every((k,j)=>r.statistics?.[k]===vals[j]))fail();
   rows.push({...r,district:normalize(town),town:normalize(town),sourceStatus:'同期刊物候选票与县志第'+(i+1)+'选区四项统计、当选名录闭合；行政范围为县志对应，2011历史参考非当届法定边界'});
  }
 }
 if(members.size!==96||rows.length!==29||rows.filter(r=>r.elected===true).length!==19||rows.reduce((n,r)=>n+r.votes,0)!==42785)fail();return {rows,towns};
}
const api={taipei1989ProvincialData,official1991CountyTownData,yilan1989ProvincialData,yilan1991TownData,hsinchu1991TownData,taoyuan1989ProvincialTownData,penghu1990CouncilTownData,taoyuan1989TownData,penghu1989TownData,lienchiang1989TownData,lienchiang1991TownData,historicalPrecinctDownload,contests,overview,representativeSeatLegend,seatPresentation,earlySeatLeaders,selected1989,countyClick1989,earlyVoteLead,earlyVoteRange,earlyVoteTone,earlyGeographicFeatures,earlyMapBounds,earlyMapFrames,earlyOverviewModel,earlyMapStatus,earlyStatusEntries,earlyExportViewBox,earlyRectOverlap,earlyBadgePlacement,earlyExpandedFit};if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
const doc=root.document,$=id=>doc.getElementById(id),n=v=>typeof simplify==='function'?simplify(String(v??'')):String(v??''),fmt=v=>safe(v)?v.toLocaleString('zh-CN'):'—',pct=v=>finite(v)?v.toFixed(2)+'%':'—';
const el=(tag,t,cls)=>{const a=doc.createElement(tag);if(t!==undefined)a.textContent=t;if(cls)a.className=cls;return a},svg=(tag,attrs,t)=>{const a=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs||{}))a.setAttribute(k,String(v));if(t!==undefined)a.textContent=t;return a};
const partyColorOf=p=>p&&p!=='政党待核'?(typeof partyMatch==='function'?partyMatch(p)?.color:null)||((p==='无党籍'||p==='无')?'#333333':'#87988e'):'#d9dfdc';
const ballots={regional:'区域',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）',occupation:'职业团体',overseas:'侨选',unknown:'选区类型待核',party:'名单'};
let ctx=null,seq=0,graph=null,fit=null,geo=null,legend=[],voteLegend=null,saved=new Map(),page=0,drag=null;
const is1989=()=>ctx?.office==='legislative'&&ctx.year===1989;
const councilCycle=()=>ctx?.office==='council'&&ctx.year===1990;
const cycleLabel=()=>root.HistoryElectionCatalog.label(ctx.office,ctx.year);
const nongeo1989=()=>is1989()&&['occupation','overseas'].includes(ctx.ballot);
const minority1989=()=>is1989()&&['plains','mountain'].includes(ctx.ballot);
const earlyVillageScope=()=>ctx?.office==='national-assembly'&&ctx.year===1991&&(!ctx.county||ctx.county==='连江县')&&['regional','all'].includes(ctx.ballot);
const villageActive=()=>earlyVillageScope()&&ctx.level==='village';
const penghu1989Scope=()=>ctx?.year===1989&&['legislative','provincial-council'].includes(ctx.office)&&ctx.county==='澎湖县'&&ctx.ballot==='regional'&&!!ctx.penghuTownData;
const penghuTownScope=()=>penghu1989Scope()&&ctx.level==='town';
const taoyuan1989Scope=()=>ctx?.year===1989&&['legislative','provincial-council'].includes(ctx.office)&&ctx.county==='桃园县'&&ctx.ballot==='regional'&&!!ctx.taoyuanTownData;
const taoyuanTownScope=()=>taoyuan1989Scope()&&ctx.level==='town';
const yilan1989Scope=()=>ctx?.office==='provincial-council'&&ctx.year===1989&&ctx.county==='宜兰县'&&ctx.ballot==='regional'&&!!ctx.yilanProvTownData;
const yilanProvTownScope=()=>yilan1989Scope()&&ctx.level==='town';
const taipeiProv1989Scope=()=>ctx?.office==='provincial-council'&&ctx.year===1989&&ctx.county==='台北县'&&ctx.ballot==='regional'&&!!ctx.taipeiProvTownData;
const taipeiProvTownScope=()=>taipeiProv1989Scope()&&ctx.level==='town';
const early1989TownScope=()=>taipeiProv1989Scope()||yilan1989Scope()||taoyuan1989Scope()||penghu1989Scope()||is1989()&&ctx.county==='连江县'&&ctx.ballot==='regional'&&!!ctx.lienchiangTownData;
const penghu1990CouncilScope=()=>ctx?.office==='council'&&ctx.year===1990&&ctx.county==='澎湖县'&&['all','regional'].includes(ctx.ballot)&&!!ctx.penghu1990CouncilData;
const penghu1990CouncilMap=()=>penghu1990CouncilScope()&&['town','district'].includes(ctx.level);
const hsinchu1991Scope=()=>ctx?.office==='national-assembly'&&ctx.year===1991&&ctx.county==='新竹市'&&['regional','all'].includes(ctx.ballot)&&!!ctx.hsinchuTownData;
const hsinchuTownScope=()=>hsinchu1991Scope()&&ctx.level==='town';
const yilan1991Scope=()=>ctx?.office==='national-assembly'&&ctx.year===1991&&ctx.county==='宜兰县'&&['regional','all'].includes(ctx.ballot)&&!!ctx.yilanTownData;
const yilanTownScope=()=>yilan1991Scope()&&ctx.level==='town';
const twoCounty1991Scope=()=>ctx?.office==='national-assembly'&&ctx.year===1991&&['台北县','高雄县'].includes(ctx.county)&&['regional','all'].includes(ctx.ballot)&&!!ctx.county1991TownData?.[ctx.county];
const twoCountyTownScope=()=>twoCounty1991Scope()&&ctx.level==='town';
const earlyTownScope=()=>taipeiProvTownScope()||twoCountyTownScope()||yilanProvTownScope()||yilanTownScope()||hsinchuTownScope()||penghu1990CouncilMap()||taoyuanTownScope()||penghuTownScope()||(earlyVillageScope()||early1989TownScope())&&ctx.county==='连江县'&&ctx.level==='town'&&!!ctx.lienchiangTownData;
const active=()=>!!ctx,route=()=>ctx?{office:ctx.office,year:ctx.year,yearLabel:cycleLabel(),county:ctx.county,level:ctx.level,metric:ctx.metric,electorate:ctx.ballot,view:villageActive()?'map':ctx.view,...(villageActive()?root.HistoryVillages.route():{})}:null;
function renderVillage(){if(!ctx?.loaded||!villageActive())return false;$('scopeTitle').textContent=title()+' · '+(ctx.county||'全部地区')+' · 村里';root.HistoryVillages.render({office:ctx.office,year:ctx.year,county:ctx.county,ballot:'regional',referenceCounties:geo?.counties||[],referenceTowns:geo?.towns||[],referenceDistricts:[]});return true}
function setVillageRange({county='',town='',unit=''}={}){if(!villageActive()||county&&!['连江县'].includes(county))return false;ctx.county=county;root.HistoryVillages.setRange(town,unit,county);$('historyCounty').value=county;renderVillage();notify();return true}

const ready=r=>!!ctx?.loaded&&ctx.office===r.office&&ctx.year===root.HistoryLocal.cycleYear(Number(r.year),r.office);
const notify=()=>root.dispatchEvent(new Event('site-route-change'));
function hidden(id,value){const a=$(id);if(!a)return;if(!saved.has(a))saved.set(a,a.hidden);a.hidden=value}
function options(id,values,value){const a=$(id);if(!a)return;a.replaceChildren(...values.map(([v,t])=>new Option(t,v)));a.value=String(value??'');if(id==='historyMetric'){a.disabled=values.length<=1;a.title=a.disabled?'当前范围只有这一种地图显示内容':'';}}
function title(){return cycleLabel()+'年'+root.HistoryElectionCatalog.offices[ctx.office]+'选举结果'}
const scopeName=()=>ctx.county||(ctx.office==='provincial-council'?'台湾省':'所有县市');
const metricTitle=()=>ctx.metric==='share'?'得票率':ctx.metric==='votes'?'得票数':minority1989()?'得票领先政党':ctx.ballot==='overseas'?'遴选席次':'当选结果';
const visibleStatuses=()=>earlyStatusEntries([...graph?.querySelectorAll('[data-map-status]')||[]].map(p=>p.dataset.mapStatus));
const exportLegend=()=>[...legend.filter(x=>!x.status&&!/^灰色：/.test(x.label)),...visibleStatuses()];
const voteTitle=()=>is1989()&&!earlyTownScope()?'得票领先政党':'最高票候选人';
function matchingCounty(r,c){return !c||r.county===c||String(r.county||'').split(/[、，,]/).includes(c)}
function filtered(){if(taipeiProvTownScope())return ctx.taipeiProvTownData.rows;if(twoCountyTownScope())return ctx.county1991TownData[ctx.county].rows;if(yilanProvTownScope())return ctx.yilanProvTownData.rows;if(yilanTownScope())return ctx.yilanTownData.rows;if(hsinchuTownScope())return ctx.hsinchuTownData.rows;if(penghu1990CouncilMap())return ctx.penghu1990CouncilData.rows;if(taoyuanTownScope())return ctx.taoyuanTownData.rows;if(penghuTownScope())return ctx.penghuTownData.rows;if(earlyTownScope())return ctx.lienchiangTownData.rows;if(minority1989()&&ctx.county)return ctx.level==='town'?[]:(ctx.minorityLocal||[]).filter(r=>r.ballot===ctx.ballot&&r.county===ctx.county);return ctx.rows.filter(r=>matchingCounty(r,ctx.county)&&(ctx.ballot==='all'||r.ballot===ctx.ballot))}
function sorted(rows){return [...rows].sort((a,b)=>a.county.localeCompare(b.county,'zh-CN')||a.district.localeCompare(b.district,'zh-CN',{numeric:true})||(b.votes??-1)-(a.votes??-1)||(a.number??Infinity)-(b.number??Infinity))}
function table(headers,rows){const t=el('table',undefined,'history-candidate-table'),h=el('thead'),hr=el('tr'),b=el('tbody');for(const v of headers){const x=el('th',v);x.scope='col';hr.append(x)}h.append(hr);for(const row of rows){const tr=el('tr');for(const v of row){const td=el('td');if(v instanceof Node)td.append(v);else td.textContent=v??'—';tr.append(td)}b.append(tr)}t.append(h,b);const w=el('div',undefined,'history-table-wrap');w.append(t);return w}
function mark(r){if(r.selectionOnly)return '表列获选，待核';if(r.elected===true){const a=el('img');a.src='assets/elected-mark.png';a.alt='当选';a.width=18;a.height=18;return a}return r.elected==null?(r.reportedElected===true?'表列当选，待核':'待核'):''}
function countyLabel(s){return s?.includes('金门县')&&s?.includes('连江县')?'金门、马祖（共同选区）':s||'非地域票种'}
function candidateTableRaw(rs){if(minority1989()&&ctx.county)return table(['县市','号次','姓名','政党（全区表列）','得票数','得票率（已列票数）','核验情况'],rs.map(r=>[r.county,r.number??'—',r.name,r.party||'待核',fmt(r.votes),pct(r.share),r.sourceStatus]));if(is1989()&&ctx.ballot==='overseas')return table(['侨选地区','姓名','政党','遴选结果','核验情况'],rs.map(r=>[r.district,r.name,r.party||'待核','表列获选',r.sourceStatus]));return table([...(councilCycle()?['投票年份']:[]),'县市','选区','号次','姓名','政党','性别','现任','得票数','得票率','当选','核验情况'],rs.map(r=>[...(councilCycle()?[r.year]:[]),countyLabel(r.county),r.district,r.number??'—',r.name,r.bulletinRecommendation?(r.party?(r.party+(r.listedParty?'（表列）':''))+'；':'')+'正式推荐：'+n(r.bulletinRecommendation):r.party?(r.party+(r.listedParty?'（表列）':'')):'待核',r.gender||'—',r.incumbent===true?'是':r.incumbent===false?'':'—',fmt(r.votes),pct(r.share),mark(r),r.sourceStatus||'待核']))}
function earlyResultGroup(r){return JSON.stringify([r.year??ctx.year,r.county,r.district,r.ballot])}
function earlyResultHeading(r){return [...(councilCycle()?[r.year+'年']:[]),...(r.ballot==='overseas'?[r.district]:[countyLabel(r.county),r.district!==r.county?r.district:'']),ballots[r.ballot]||''].filter(Boolean).join(' · ')}
function candidateTable(rs){
 const wrap=candidateTableRaw(rs),t=wrap.querySelector('table'),remove=minority1989()&&ctx.county||is1989()&&ctx.ballot==='overseas'?1:councilCycle()?3:2;
 t.classList.add('history-grouped-results');for(let i=0;i<remove;i++)t.tHead.rows[0].deleteCell(0);
 const body=t.tBodies[0],rendered=[...body.rows];body.remove();let previous=null,group;
 for(const [i,r] of rs.entries()){
  const key=earlyResultGroup(r);if(key!==previous){group=t.createTBody();const divider=group.insertRow();divider.className='history-district-divider';const th=el('th',earlyResultHeading(r));th.scope='rowgroup';th.colSpan=t.tHead.rows[0].cells.length;divider.append(th);previous=key}
  const tr=rendered[i];for(let j=0;j<remove;j++)tr.deleteCell(0);group.append(tr)
 }
 return wrap;
}
function appendEarlyPrecinctDownload(target){
 const archive=historicalPrecinctDownload(ctx);if(!archive)return;
 const note=el('p','同期报纸列有五乡 '+archive.count+' 个投开票所，不含马公市。 ','data-help');
 const link=el('a',archive.label);link.href=archive.path+'?v='+archive.revision;link.target='_blank';link.rel='noopener noreferrer';
 note.append(link);target.append(note);
}
function drawCandidates(){if(!ctx?.loaded)return;const search=n($('historySearch').value).trim().toLowerCase(),party=$('historyResultParty')?.value||'',rs=sorted(filtered()).filter(r=>(!search||[r.name,r.county,r.district,r.party].join(' ').toLowerCase().includes(search))&&(!party||(r.party||'政党待核')===party));const groupedPages=root.HistoryCore.groupedResultPages(rs,earlyResultGroup,100),pages=Math.max(1,groupedPages.length);page=Math.min(page,pages-1);$('historyResults').replaceChildren(rs.length?candidateTable(groupedPages[page]):el('p','当前范围暂无可核实候选人资料。','data-help'));if(taipeiProvTownScope())$('historyResults').append(el('p','台北县官方29乡票及四统计；原印选举人数1762958、二手1762968异文保留。2011参考非当届法定边界。','data-help'));if(twoCountyTownScope())$('historyResults').append(el('p','官方当届乡级票及四项投票统计；每乡属于当届选区。原高雄县四乡最高票候选人正式推荐待核，不着色，不作无党籍。2011参考非当届法定边界。','data-help'));if(yilanProvTownScope())$('historyResults').append(el('p','宜兰官方十二乡候选票按候选和计算比率；独立投票统计待核，2011参考非当届法定边界。','data-help'));if(yilanTownScope())$('historyResults').append(el('p','第二选区六乡逐人闭合；第一选区吴焕辉原印差100，六乡原票表保留但不着色。村里及投票统计仍待核；2011参考非当届法定边界。','data-help'));if(hsinchuTownScope())$('historyResults').append(el('p','市志三区候选票；香山有效票原印20643与候选票和20634冲突，仍待核；2011历史参考非当届法定边界。','data-help'));if(penghu1990CouncilMap())$('historyResults').append(el('p','县志六乡对应六个议员选区，所列当选为实际选区当选；2011参考图非当届法定边界。','data-help'));if(taoyuanTownScope())$('historyResults').append(el('p',ctx.office==='provincial-council'?'六乡绝对票；七乡待核。得票率按11候选人票和计算，非独立官方有效票。2011参考图非当届法定边界。':'六乡绝对票；七乡待核。得票率仅按八候选人票和重新计算，原印比例不采用。2011参考图非当届法定边界。','data-help'));if(penghuTownScope())$('historyResults').append(el('p','同期报载五乡候选票；马公市与投票统计待核，得票率仅依两候选人票和。2011参考图非当届法定边界。','data-help'));appendEarlyPrecinctDownload($('historyResults'));$('historyPage').textContent=(page+1)+' / '+pages+' · '+rs.length+'条';$('historyPrev').disabled=page===0;$('historyNext').disabled=page>=pages-1;}
function card(label,value,detail,group='participation'){const a=el('article',undefined,'history-overview-card');a.dataset.group=group;a.append(el('span',label),el('strong',value),el('small',detail||''));return a}
function overviewHeading(){return cycleLabel()+'年 · '+scopeName()+' · '+root.HistoryElectionCatalog.offices[ctx.office]+(ctx.ballot==='all'?'':' · '+(ballots[ctx.ballot]||ctx.ballot))}
function partyLogo(p){return p!=='政党待核'&&typeof logoFor==='function'?logoFor({name:p}):''}
function badge(g,p,x,y,size){const logo=partyLogo(p);if(logo&&typeof appendCircularPartyLogo==='function')appendCircularPartyLogo(g,logo,x-size/2,y-size/2,size);else g.append(svg('circle',{cx:x,cy:y,r:size*.45,fill:partyColorOf(p),stroke:'#fff','stroke-width':size*.06}));}
function geographicFeatures(town=false,county=ctx.county){if(town&&taipeiProvTownScope())return ctx.taipeiProvTownData.towns;if(town&&twoCountyTownScope())return ctx.county1991TownData[ctx.county].towns;if(town&&yilanProvTownScope())return ctx.yilanProvTownData.towns;if(town&&yilanTownScope())return ctx.yilanTownData.towns;if(town&&hsinchuTownScope())return ctx.hsinchuTownData.towns;if(town&&penghu1990CouncilMap())return ctx.penghu1990CouncilData.towns;if(town&&taoyuanTownScope())return ctx.taoyuanTownData.towns;if(town&&penghuTownScope())return ctx.penghuTownData.towns;if(town&&earlyTownScope())return ctx.lienchiangTownData.towns;return earlyGeographicFeatures(town?geo?.towns:geo?.counties,ctx.rows,{office:ctx.office,county,normalize:n});}
function insetFramesFor(fs){return earlyMapFrames(fs,typeof insetDefinitions==='function'?insetDefinitions():[],ctx.county,n);}
function appendEarlyFrames(group,frames){
 for(const q of frames){const b=q.box,g=svg('g',{'data-inset':q.name,'pointer-events':'none'});g.append(q.d?svg('path',{d:q.d,...INSET_FRAME_STYLE}):svg('rect',{x:b[0],y:b[1],width:b[2]-b[0],height:b[3]-b[1],rx:0,...INSET_FRAME_STYLE}));group.append(g);}
}
// Use the existing county callout solver and the same typography in every
// early full-size map. Draw leaders in a separate layer behind place names.
function sharedEarlyCountyLabels(group,fs,t,font,area,town=false){
 const named=fs.map(f=>({...f,name:n(f.name),county:n(f.county||f.name),id:f.id||n(f.name),mapLabelText:n(f.name)}));
 const frames=insetFramesFor(fs);
 // Use the actual historical frame inventory, not the hidden regular map's scope.
 const layout={...t,area,insetFrames:frames};
 let placed=town?townNameLabelLayout(named,layout,font,area,null):uniformHistoricalCountyLayout(named,layout,font,area,null);
 function nearbyMissing(labels,size){
  if(typeof archiveNearbyNameFit!=='function')return labels;
  const known=new Set(labels.map(q=>q.f.id)),used=labels.map(q=>q.rect),routes=labels.filter(q=>q.leaderPoints).map(q=>q.leaderPoints);
  for(const f of named.filter(f=>!known.has(f.id))){const p=archiveNearbyNameFit(f,layout,f.name,size,used,area,null,named,routes);if(p){labels.push({f,...p,text:f.name});used.push(p.rect);if(p.leaderPoints)routes.push(p.leaderPoints)}}return labels;
 }
 placed=nearbyMissing(placed,font);
 // A dense early township view may need a slightly more compact uniform
 // font. Never shrink single labels, and only accept a revision that
 // restores actual names without losing any previously visible places.
 if(town&&placed.length<named.length){const initialFont=font;
  for(const size of [initialFont*.92,initialFont*.84,initialFont*.76,18].map(n=>Math.max(18,n)).filter(n=>n<initialFont)){
   const candidate=nearbyMissing(townNameLabelLayout(named,layout,size,area,null),size),seen=new Set(candidate.map(q=>q.f.id));
   if(candidate.length>placed.length&&placed.every(q=>seen.has(q.f.id))){placed=candidate;font=size}
   if(placed.length===named.length)break;
  }
 }
 // A county composed of detached islands may not have a polygon wide
 // enough for its county name. Label the verified inset frame in open
 // water, rather than pretending one island is the whole county.
 if(!town&&named.length===1&&!placed.length&&frames.length){
  const f=named[0],b=frames[0].box.map((v,i)=>v*t.scale+(i%2?t.ty:t.tx)),w=Array.from(f.name).length*font*1.04+8,h=font*1.5+5;
  for(const [x,y] of [[(b[0]+b[2])/2,b[3]-h/2-6],[(b[0]+b[2])/2,b[1]+h/2+6],[(b[0]+b[2])/2,(b[1]+b[3])/2]]){
   const rect=[x-w/2,y-h/2,x+w/2,y+h/2];if(rect[0]<area.left||rect[2]>area.right||rect[1]<area.top||rect[3]>area.bottom||mapLabelRectOnLand(f,rect,t))continue;
   placed.push({f,x,y,rect,font,text:f.name,insetBottom:true});break;
  }
 }
 const lines=svg('g',{'data-map-leader-layer':'true'}),texts=svg('g',{[town?'data-early-town-label-layer':'data-early-county-label-layer']:'true'});group.append(lines,texts);
 const rects=[];
 for(const q of placed){
  if(q.rect)rects.push(q.rect);
  if(q.leaderAnchor){const a=q.leaderAnchor,d=q.x<a.x?-1:1,ex=q.x-d*(Array.from(q.text).length*font*.52+5),elbow=a.x+d*12,path=q.leaderPath||'M'+a.x+','+a.y+'H'+elbow+'V'+q.y+'H'+ex;
   lines.append(svg('path',{d:path,fill:'none',stroke:'#fff','stroke-width':2.1,'vector-effect':'non-scaling-stroke','stroke-linecap':'round','stroke-linejoin':'round'}),svg('path',{d:path,fill:'none',stroke:'#537d6b','stroke-width':.9,'vector-effect':'non-scaling-stroke','stroke-linecap':'round','stroke-linejoin':'round','data-label-leader':q.f.id,'data-leader-points':JSON.stringify(q.leaderPoints||[[a.x,a.y],[elbow,a.y],[elbow,q.y],[ex,q.y]])}));
  }
  const label=svg('text',{x:q.x,y:q.y,'font-size':font,'font-weight':650,'text-anchor':'middle','dominant-baseline':'middle',fill:'#203d30',stroke:'#fff','stroke-width':Math.max(2.4,font*.14),'paint-order':'stroke','stroke-linejoin':'round','data-label':q.f.id,'data-placement':q.leaderAnchor?'outside':q.insetBottom?'inset-bottom':'inside',...(town?{}:{'data-history-county-name':q.text})});
  label.style.textAnchor='middle';
  if(q.lines?.length===2)q.lines.forEach((line,i)=>label.append(svg('tspan',{x:q.x,y:q.y+(i-.5)*font*1.08,'dominant-baseline':'middle'},line)));else label.textContent=q.text;
  texts.append(label);
 }
 // Never force a name across another polygon or leader. Preserve a readable
 // inventory of any names the common solver cannot safely place.
 const used=new Set(placed.map(q=>q.f.id)),missing=named.filter(f=>!used.has(f.id));
 if(missing.length)group.setAttribute('data-unplaced-map-names',JSON.stringify(missing.map(f=>f.name)));
 return rects;
}
// Normalize the independent 1989 panels into the same solver units as the
// regular nationwide map, while preserving their actual panel geometry.
function panelEarlyLabels(group,fs,t,area,town=false){
 const spec=standardGeographicScene(!ctx.county,town?fs.length:0),k=(spec.height-205)/Math.max(1,area.bottom-area.top);
 const a={left:area.left*k,right:area.right*k,top:area.top*k,bottom:area.bottom*k};
 const layer=svg('g',{transform:'scale('+(1/k)+')'});group.append(layer);
 return sharedEarlyCountyLabels(layer,fs,{scale:t.scale*k,tx:t.tx*k,ty:t.ty*k},spec.font,a,town);
}
function earlyScaleBar(group,scale,x,y,target=105,centerY=null){
 // Same projected geometry and kilometre conversion as drawMapFurniture.
 const px=scale*10000/6371.0088;if(!(px>0))return;
 const km=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100,200].reduce((a,b)=>Math.abs(b*px-target)<Math.abs(a*px-target)?b:a),length=km*px,font=10;
 const originY=({'澎湖县':500,'金门县':190,'连江县':80}[ctx.county]||300),calibrated=px*(centerY===null?1:Math.cosh((originY-centerY)/10000));
 const g=svg('g',{'data-decoration':'scale-bar','data-distance-km':km,'data-length':length,'data-pixels-per-km':calibrated,'pointer-events':'none'});
 g.append(svg('rect',{x:x-7,y:y-20,width:length+35,height:34,rx:3,fill:'#ffffffed'}));
 for(let i=0;i<2;i++)g.append(svg('rect',{x:x+i*length/2,y,width:length/2,height:5,fill:i?'#fff':'#365d49',stroke:'#365d49','stroke-width':.7}));
 for(let i=0;i<3;i++)g.append(svg('text',{x:x+i*length/2,y:y-5,'font-size':font,'text-anchor':'middle',fill:'#466253'},Number(((km<1?km*1000:km)*i/2).toFixed(2))+(i===2?(km<1?' m':' km'):'')));
 group.append(g);
}
// A geographic metric is available only when at least one visible feature
// has a closed tally. Mixed/non-geographic vote types remain seat displays.
function voteMapModel(){
 if(!geo||nongeo1989()||is1989()&&ctx.ballot==='all'||minority1989()&&ctx.level==='town')return null;
 const town=ctx.level==='town'||penghu1990CouncilMap(),rs=filtered(),mapRows=minority1989()?(ctx.minorityLocal||[]).filter(r=>r.ballot===ctx.ballot):
  is1989()?rs.filter(r=>r.ballot==='regional'):rs.filter(r=>ctx.office==='council'||ctx.office==='township'||r.ballot==='regional');
 if(!is1989()&&new Set(rs.map(r=>r.ballot)).size>1)return null;
 const fs=geographicFeatures(town);
 const values=new Map(),parties=new Set();
 for(const f of fs){
  const county=n(f.county||f.name),name=n(f.name);
  const fr=mapRows.filter(r=>matchingCounty(r,county)&&(!town||root.HistoryEarlySeatMap.townKey(r.county,r.district,n)===root.HistoryEarlySeatMap.townKey(county,name,n)));
  const v=fr.some(r=>r.mapBlocked)?null:earlyVoteLead(fr,{aggregateParty:is1989()&&!earlyTownScope(),allowUnknownNonLeader:penghu1990CouncilMap()||yilanTownScope()||twoCountyTownScope()||taipeiProvTownScope()});if(!v)continue;
  values.set(f,v);for(const p of v.leaders)parties.add(p);
 }
 if(!values.size)return null;
 const range=earlyVoteRange(ctx.metric,[...values.values()].map(v=>ctx.metric==='share'?v.share:v.votes));
 return{values,parties:[...parties].sort((a,b)=>a.localeCompare(b,'zh-CN')),range};
}
function voteTone(p,value,range){
 return earlyVoteTone(partyColorOf(p),value,range,ctx.metric);
}
function voteFill(defs,v,range,width){
 if(!v)return EARLY_MAP_STATES.missing.color;
 const value=ctx.metric==='votes'?v.votes:v.share,colors=v.leaders.map(p=>({id:p,color:voteTone(p,value,range)}));
 return colors.length>1&&typeof localTiePatternFill==='function'?localTiePatternFill(defs,colors,width):colors[0].color;
}
function voteTick(v){return ctx.metric==='share'?Math.round(v)+'%':Math.round(v).toLocaleString('zh-CN')+'票'}
function setVoteLegend(model){
 voteLegend=model;
 legend=model.parties.flatMap(p=>ElectionCore.bands(partyColorOf(p),0,model.range.max,ctx.metric).map(b=>({label:p+' · '+b.label,color:b.color})));
 legend.push(...visibleStatuses());
 const box=$('earlyHistoryLegend');box.replaceChildren(...legend.map(r=>{const a=el('span'),sw=el('i');sw.style.background=r.color;a.append(sw,doc.createTextNode(r.label));return a}),el('small',taipeiProvTownScope()?'官方29乡票及四项统计闭合；原印分母与二手异文保留。2011参考非当届法定边界。':twoCountyTownScope()?'当届乡级官方票表及四统计闭合；未知推荐的最高票不虚构政党着色。2011参考非当届法定边界。':yilanProvTownScope()?'十二乡官方候选票闭合，独立投票统计待核；2011参考非当届法定边界。':yilanTownScope()?'第二选区六乡官方票表闭合；第一选区差100票，保留原印、不着色。2011参考图非当届法定边界。':hsinchuTownScope()?'三区采用市志候选票；香山比例按候选票和20634，原印有效20643待核。2011参考非当届法定边界。':penghu1990CouncilMap()?'六乡对应六议员选区；2011参考图非当届法定边界。候选人最高票按已列政党着色。':taoyuanTownScope()?(ctx.office==='provincial-council'?'六乡绝对票、七乡缺失；2011参考图非当届法定边界。得票率按11候选人票和计算。':'六乡绝对票，七乡缺失；2011参考图非当届法定边界。原印比例不采用。'):penghuTownScope()?'五乡同期报载候选票；马公市待核。2011参考图非当届法定边界。得票率按两候选人票和计算。':earlyTownScope()?'四乡票表闭合；乡镇不是独立当选选区。2011参考图非当届法定边界。':'仅显示票数闭合的已收录地区。共同选区不分摊票数。'));
}
function drawVoteLegend(node,model){
 const statusRows=visibleStatuses(),w=340,h=64+model.parties.length*51+statusRows.length*20;
 node.dataset.historyBox=[0,0,w,h].join(',');
 node.append(svg('rect',{x:0,y:0,width:w,height:h,rx:12,fill:'#fff',stroke:'#dce5df'}),svg('text',{x:16,y:24,'font-size':15,'font-weight':700,fill:'#294a3a'},voteTitle()+' · '+metricTitle()));
 model.parties.forEach((p,i)=>{
  const y=42+i*51;
  node.append(svg('text',{x:16,y:y+10,'font-size':12,fill:'#426052'},p+(ctx.metric==='share'?' · 0%–100%':'')));
  ElectionCore.drawBands(svg,node,partyColorOf(p),model.range,ctx.metric,16,y+15,308,11,13);
 });
 statusRows.forEach((r,i)=>{const y=44+model.parties.length*51+i*20;node.append(svg('rect',{x:16,y,width:12,height:12,fill:r.color}),svg('text',{x:34,y:y+10,'font-size':11,fill:'#526c60'},r.label))});
}
function drawLegend(){
 if(!ctx?.loaded)return;const node=$('legend');if(!node)return;node.replaceChildren();delete node.dataset.historyBox;delete node.dataset.partyCollapseCount;
 if(typeof state!=='undefined'&&!state.legend.show){root.IslandMapLayout?.refresh();return}
 if(ctx.metric!=='party'&&voteLegend){drawVoteLegend(node,voteLegend);root.IslandMapLayout?.refresh();return}
 if(minority1989()&&ctx.county){const rows=filtered(),v=partyVoteLead(rows),w=340,h=126;node.dataset.historyBox=[0,0,w,h].join(',');node.append(svg('rect',{x:0,y:0,width:w,height:h,rx:12,fill:'#fff',stroke:'#dce5df'}),svg('text',{x:16,y:25,'font-size':16,'font-weight':700,fill:'#294a3a'},ctx.county+' · '+ballots[ctx.ballot]),svg('text',{x:16,y:47,'font-size':12,fill:'#526c60'},ctx.level==='town'?'乡镇市区票表尚未收录':'地方得票结果（原页待核）'));
 if(v){v.leaders.forEach((p,i)=>{badge(node,p,28+i*140,75,21);panelText(node,44+i*140,80,p,13,500)});panelText(node,16,106,'领先政党：'+fmt(v.votes)+'票 · '+pct(v.share),13,600)}
 else panelText(node,16,83,'暂无可用地方票数，不作填色。',13,400);
 root.IslandMapLayout?.refresh();return}
 const rs=filtered(),o=overview(rs),entries=o.parties.map(p=>({party:p.party,count:p.listed})),dock=typeof dockedLegendSize==='function'?dockedLegendSize():null,font=dock?.font||14,w=dock?.width||340;
 const titles=legendTextLines(title(),w-32,font+1),scopeLines=legendTextLines(scopeName()+' · '+(ctx.ballot==='all'?'全部票种':ballots[ctx.ballot]||ctx.ballot),w-32,font*.85);
 const seatChart=o.listed>0&&representativeSeatLegend(ctx.office),voteSegments=!representativeSeatLegend(ctx.office)&&earlyVoteLead(rs,{aggregateParty:true})?Core.voteLegendComposition(rs,entries):[],remainders=Core.voteLegendRemainders(voteSegments);
 const heading=17+(titles.length)*(font+1)*1.3+scopeLines.length*font*1.2,chartH=seatChart?Math.max(font*9,w*.40+font*3):voteSegments.length?font*2.25+12:0,top=heading+chartH+12;
 const statusRows=visibleStatuses(),canCollapse=!!dock&&o.parties.length>5,visible=canCollapse&&!root.IslandMapLayout?.showAllParties?.()?o.parties.slice(0,5):o.parties;
 if(canCollapse)node.dataset.partyCollapseCount=String(o.parties.length-5);
 const rowModels=[...visible.map(p=>{const share=voteSegments.length?Core.resultLegendShare(rs,p):null;const label=p.party+(share?'（'+share+'）':'');const lines=legendTextLines(label,w-82-font*4,font);return {...p,lines,height:Math.max(font*2.15,lines.length*font*1.35+10)}}),...remainders.map(r=>{const lines=legendTextLines(r.text,w-82,font);return {...r,lines,height:Math.max(font*2.15,lines.length*font*1.35+10)}})];
 const notes=legendTextLines(o.listed?'当选状态已核 '+o.confirmed+' / '+o.listed+' 席；政党及名录完整度另行核查。':'当前范围暂无当选记录；并非零席。',w-32,font*.8);
 const height=top+rowModels.reduce((n,p)=>n+p.height,0)+notes.length*font*1.2+22+statusRows.length*22;
 node.dataset.historyBox=[0,0,w,height].join(',');
 node.append(svg('rect',{x:0,y:0,width:w,height,rx:12,fill:'#fff',stroke:'#dce5df'}));
 appendLegendLines(node,svg('text',{x:16,y:font+12,'font-size':font+1,'font-weight':700,fill:'#294a3a'}),titles,16,(font+1)*1.3);
 appendLegendLines(node,svg('text',{x:16,y:font+14+titles.length*(font+1)*1.3,'font-size':font*.85,fill:'#526c60'}),scopeLines,16,font*1.2);
 if(seatChart&&typeof appendSeatLegendChart==='function')appendSeatLegendChart(node,entries,{x:10,y:heading,width:w-20,height:chartH,font,expected:null,color:partyColorOf,majorityApplicable:false,partyAttrs:p=>({'data-history-party-filter':p})});
 else if(voteSegments.length&&typeof appendVoteLegendBar==='function')appendVoteLegendBar(node,voteSegments,{x:16,y:heading+font*1.25,width:w-32,font,color:e=>partyColorOf(e.party),label:e=>e.party,attrs:e=>({'data-history-party-filter':e.party})});
 let y=top;
 for(const p of rowModels){if(p.kind){const g=svg('g',{'data-vote-remainder-legend':p.kind,'aria-label':p.text}),baseline=y+font+3;g.append(svg('rect',{x:16,y:baseline-font+1,width:font,height:font,rx:2,fill:p.color}));appendLegendLines(g,svg('text',{x:58+font*.2,y:baseline,'font-size':font,fill:'#426052'}),p.lines,58+font*.2,font*1.35);node.append(g);y+=p.height;continue;}const g=svg('g',{'data-history-party-filter':p.party,tabindex:0,'aria-label':p.party+' '+p.listed+'席'}),baseline=y+font+3;g.append(svg('rect',{x:16,y:baseline-font+1,width:font,height:font,rx:2,fill:partyColorOf(p.party)}));badge(g,p.party,40+font*.25,baseline-font*.38,font*1.35);appendLegendLines(g,svg('text',{x:58+font*.2,y:baseline,'font-size':font,fill:'#426052'}),p.lines,58+font*.2,font*1.35);g.append(svg('text',{x:w-16,y:baseline,'font-size':font,'text-anchor':'end',fill:'#426052'},p.listed+'席'));node.append(g);y+=p.height}
 appendLegendLines(node,svg('text',{x:16,y:y+font*.8+3,'font-size':font*.8,fill:'#526c60'}),notes,16,font*1.2);y+=notes.length*font*1.2+12;
 statusRows.forEach((r,i)=>{const yy=y+i*22;node.append(svg('rect',{x:16,y:yy,width:12,height:12,fill:r.color,stroke:'#9eaaa2'}),svg('text',{x:34,y:yy+11,'font-size':font*.82,fill:'#526c60'},r.label))});
 root.IslandMapLayout?.refresh();
}
function drawOverview(){const rows=filtered(),o=overview(rows),cs=$('historyOverviewCards'),ch=$('historyOverviewCharts');
 if(taipeiProvTownScope()){cs.replaceChildren(card('有效票',fmt(o.statistics.valid_votes.value),'29乡官方票表闭合'),card('选举人数',fmt(o.statistics.registered_voters.value),'原印1762958与二手1762968差10'));ch.replaceChildren(table(['乡镇市区','选举人数','投票人数','有效票','无效票'],contests(rows).map(g=>[g.district,...fields.map(k=>fmt(g.statistics[k]))])));$('historyCoverage').textContent='当届官方29乡候选票与四项统计闭合；官方选举人数1762958，二手1762968留档。2011参考非当届法定边界。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='乡镇市区得票与投票统计';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading());drawLegend();return}
 if(twoCountyTownScope()){cs.replaceChildren(card('有效票',fmt(o.statistics.valid_votes.value),'各乡官方票表逐区闭合'),card('选举人数',fmt(o.statistics.registered_voters.value),'各乡原印四统计与县计闭合'));ch.replaceChildren(table(['乡镇市区','选举人数','投票人数','有效票','无效票'],contests(rows).map(g=>[g.district,...fields.map(k=>fmt(g.statistics[k]))])));$('historyCoverage').textContent='当届官方分乡原表，逐人、逐乡、逐区、县四统计闭合；乡镇不是独立当选选区。原高雄县四乡最高票候选人推荐待核，不虚构政党色。2011参考非当届法定边界。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='乡镇市区得票与投票统计';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading());drawLegend();return}
 if(yilanProvTownScope()){cs.replaceChildren(card('候选票合计',fmt(sum(rows,r=>r.votes)),'十二乡逐人与县合计闭合'),card('投票统计','待核','候选票和非独立原表统计'));ch.replaceChildren(candidateTable(sorted(rows)));$('historyCoverage').textContent='中选会当届PDF三页，12乡72项候选票逐人闭合。独立四项投票统计待核；2011参考地图非当届法定边界。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='乡镇市区候选人票数';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading());drawLegend();return}
 if(yilanTownScope()){cs.replaceChildren(card('第二选区候选票合计',fmt(sum(rows.filter(r=>!r.mapBlocked),r=>r.votes)),'六乡候选票闭合'),card('第一选区候选票合计',fmt(sum(rows.filter(r=>r.mapBlocked),r=>r.votes)),'原印乡级合计与县级差100；未验收'));ch.replaceChildren(table(['乡镇市区','候选人票和','核验'],contests(rows).map(g=>[g.district,fmt(sum(g.rows,r=>r.votes)),g.rows.some(r=>r.mapBlocked)?'原印冲突':'逐人闭合'])));$('historyCoverage').textContent='中选会原PDF第1–3页，第二选区36格闭合；第一选区吴焕辉县级24421、原印乡级24321；不补100票。四项统计待核，2011参考非当届法定边界。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='分乡候选票与原印核验';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading());drawLegend();return}
 if(hsinchuTownScope()){cs.replaceChildren(card('已列候选人票数',fmt(sum(rows,r=>r.votes)),'三区候选票和与全市闭合'),card('投票统计','部分缺失','香山有效票20643原印异文保留'));ch.replaceChildren(table(['乡镇市区','选举人数','投票人数','有效票','无效票'],contests(rows).map(g=>[g.district,...fields.map(k=>fmt(g.statistics[k]))])));$('historyCoverage').textContent='新竹市志843–845原页复阅；三区候选票与县级闭合。香山原印有效20643，候选票和与实投减无效均为20634，仍不填正式有效票。2011参考非当届法定边界。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='三区得票及投票统计';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading());drawLegend();return}
 if(penghu1990CouncilMap()){cs.replaceChildren(card('有效票',fmt(o.statistics.valid_votes.value),'六区对账合计'),card('选举人数',fmt(o.statistics.registered_voters.value),'六区对账合计'));ch.replaceChildren(table(['乡镇市区（对应选区）','选举人数','投票人数','有效票','无效票'],contests(rows).map(g=>[g.district,...fields.map(k=>fmt(g.statistics[k]))])));$('historyCoverage').textContent='县志六乡对应六选区，29名候选人及19名当选人；六区有效票42785，原印县小计异文保留。2011参考图非当届法定边界。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='六区候选人票数及统计';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading());drawLegend();return}
 if(taoyuanTownScope()){cs.replaceChildren(card('已列候选人票数',fmt(sum(rows,r=>r.votes)),'六乡绝对票合计，非正式有效票'),card('乡镇覆盖','6 / 13','七乡仍待核；四项投票统计未核'));ch.replaceChildren(candidateTable(sorted(rows)));$('historyCoverage').textContent=ctx.office==='provincial-council'?'复阅论文原页六乡绝对票按11候选人合计计算得票率；四项投票统计待核。2011参考图非当届法定边界。七乡数据待核。':'六乡绝对票按八候选人合计重算得票率；原印比例分母错误不采用。2011参考图非当届法定边界。七乡数据待核。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='乡镇市区候选人票数';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading());drawLegend();return}
 if(penghuTownScope()){cs.replaceChildren(card('已列候选人票数',fmt(sum(rows,r=>r.votes)),'五乡报载票数合计，非正式有效票'),card('乡镇覆盖','5 / 6','马公市仍待核；四项投票统计未核'));ch.replaceChildren(candidateTable(sorted(rows)));$('historyCoverage').textContent='五乡原报逐所求和，未分配到村里；马公市及全县差异不反推。2011参考图非当届法定边界。乡镇非独立当选选区。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='乡镇市区候选人票数';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading());drawLegend();return}
 if(earlyTownScope()){cs.replaceChildren(card('有效票',fmt(o.statistics.valid_votes.value),'四乡原始票表合计'),card('投票统计','部分缺失','实投、无效票待核；不分摊县级数字'));ch.replaceChildren(table(['乡镇市区','选举人数','投票人数','有效票','无效票'],contests(rows).map(g=>[g.district,...fields.map(k=>fmt(g.statistics[k]))])));$('historyCoverage').textContent=''+(is1989()?'1989共同选区连江地方票，四乡候选票和2065；乡级选民、实投、无效待核。':'四乡候选票及有效票独立对账；四乡选举人数3162与县级闭合；原报实投口径冲突，实投及无效票待核。')+'乡镇非独立当选选区。2011参考图非当届法定边界。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='乡镇市区得票及投票统计';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading());drawLegend();return}
 if(is1989()&&ctx.county==='连江县'&&ctx.level==='county'&&ctx.ballot==='regional'&&ctx.lienchiangTownData?.countyReport){
  const q=ctx.lienchiangTownData.countyReport,st=q.statistics;
  cs.replaceChildren(card('选举人数',fmt(st.registered_voters),'连江县原报县级统计'),card('投票人数',fmt(st.ballots_cast),'连江县原报县级统计'),card('投票率',pct(q.turnout),'连江县原报县级统计'),card('有效票','待核','候选票和 '+fmt(q.candidateVoteSum)),card('无效票','待核','未取得县级原印数'));
  ch.replaceChildren(table(['号次','姓名','连江县得票','得票率（候选票和）'],q.candidates.map(r=>[r.number,r.name,fmt(r.votes),pct(r.share)])));
  $('historyCoverage').textContent='连江县地方小计；金马共同选区，不另设县级当选席次。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='连江县原印票务统计与地方得票';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading(),{peopleNote:'共同选区，不另设县级席次'});drawLegend();return
 }
 if(minority1989()&&ctx.county){const total=rows.length&&rows.every(r=>safe(r.votes))?sum(rows,r=>r.votes):null;cs.replaceChildren(card('已列候选人票数',fmt(total),rows.length?'原表文字记录，原页待核':'地方票表未收录'));ch.replaceChildren(rows.length?candidateTable(sorted(rows)):el('p','当前层级地方得票资料尚未收录。','data-help'));$('historyCoverage').textContent='县市、乡镇不是独立的少数民族民代当选选区。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='地方得票资料';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading(),{peopleNote:'地方票数不决定当选席次'});drawLegend();return}
 if(is1989()&&ctx.ballot==='overseas'){cs.replaceChildren(card('表列获选席次',String(o.listed),'遴选产生，非投票选举','people'),card('侨选地区',String(o.contests),'含侨选不分区','people'));ch.replaceChildren(table(['政党','表列获选席次'],o.parties.map(p=>[p.party,p.listed])),el('p','侨选不适用选举人数、得票数、得票率和投票率；正式遴定公告待核。','data-help'));$('historyCoverage').textContent='侨选名单据二手资料整理，原件待核。';$('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='侨选遴选结果';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading(),{peopleNote:'遴选产生'});drawLegend();return}const model=earlyOverviewModel(rows),W=root.HistoryWorkspace;
 if(councilCycle()&&!ctx.county){for(const x of [model,...model.turnoutGroups]){x.turnout=null;x.partial={...x.partial,turnout:'全批资料未齐，不计算全域投票率',validRate:'全批资料未齐，不计算全域有效率'};for(const field of ['registeredVoters','ballotsCast','validVotes','invalidVotes'])if(x[field]!=null)x.partial[field]='已收录选区部分合计；非全域总量';}}
 const cards=W.overviewCards(model);cs.replaceChildren(...cards.map(m=>card(m.label,m.value,m.detail,m.group)));
 W.renderSharedOverviewCharts(ch,model,{office:ctx.office,year:ctx.year});
 appendEarlyPrecinctDownload(ch);
 ch.append(table(['政党','表列当选席次','已核当选席次'],o.parties.map(p=>[p.party,p.listed,p.confirmed])));
 if(rows.some(r=>r.selectionOnly))ch.append(el('p','侨选为遴选产生，不适用投票统计；席次按表列记录另计。','data-help'));
 $('historyCoverage').textContent='仅汇总当前范围已收录选区；缺值不计为0，未收录地区不代表未举行选举。';
 $('historyOverviewTitle').textContent=overviewHeading();$('historyOverviewDescription').textContent='已收录资料的统计；完整度见对应届次。';root.IslandMapLayout?.updateOverview([...cs.children],overviewHeading(),{separateBallots:model.separateBallots,peopleNote:'仅已收录档案，非完整结果'});drawLegend();}
function setView(view){if(!ctx)return;ctx.view=['candidates','overview'].includes(view)?view:'candidates';for(const [v,id] of [['map','historyMapPanel'],['candidates','historyCandidatesPanel'],['overview','historyOverviewPanel']])$(id).hidden=ctx.view!==v;for(const [v,id] of [['candidates','historyViewCandidates'],['overview','historyViewOverview']]){$(id).classList.toggle('active',ctx.view===v);$(id).setAttribute('aria-pressed',String(ctx.view===v))}if(ctx.loaded){drawCandidates();drawOverview()}notify();}
function selectCounty(county){if(!ctx)return;ctx.county=county||'';if(is1989())ctx.level='county';if(is1989())$('historySearch').value='';page=0;$('historyCounty').value=ctx.county;draw();notify();}
function groupData(rs){const o=overview(rs),leaders=earlySeatLeaders(o),confirmed=rs.filter(r=>r.elected===true&&!r.listedParty&&r.party).length;return {o,leaders,confirmed};}
// Shared SVG: badges reuse existing party assets and remain included in exported SVG/PNG/PDF.
function panelText(g,x,y,t,size=16,weight=400,fill='#294a3a'){g.append(svg('text',{x,y,'font-size':size,'font-weight':weight,fill,'font-family':'Microsoft YaHei, sans-serif'},t))}
function seatCards1989(groups,heading,subtitle,{summary=false}={}){
 const w=summary?370:groups.length===1?420:860,cols=summary||groups.length===1?1:2,pad=16,gap=12,cw=(w-pad*2-gap*(cols-1))/cols,h=summary?92:Math.max(126,72+29*Math.max(1,...groups.map(g=>Math.ceil(overview(g.rows).listed/3))));
 const height=82+Math.ceil(groups.length/cols)*(h+gap)+pad;
 const g=svg('g',{'data-1989-results-panel':heading});
 g.append(svg('rect',{width:w,height,rx:14,fill:'#f8faf8',stroke:'#d5e1db'}));panelText(g,pad,32,heading,22,700);panelText(g,pad,56,subtitle,13,400,'#526c60');
 groups.forEach(({label,rows,ballot},i)=>{
  const x=pad+i%cols*(cw+gap),y=76+Math.floor(i/cols)*(h+gap),q=overview(rows),winners=rows.filter(r=>r.elected===true||r.reportedElected===true),card=svg('g',{role:'button',tabindex:0,'aria-label':label+' '+q.listed+'席','data-1989-group':label});
  card.append(svg('rect',{x,y,width:cw,height:h,rx:9,fill:'#fff',stroke:'#c8d9cf'}));panelText(card,x+12,y+25,label,16,700);
  const count=svg('text',{x:x+cw-12,y:y+25,'text-anchor':'end','font-size':17,'font-weight':700,fill:'#294a3a'},q.listed+'席');card.append(count);
  if(summary){let bx=x+20;for(const p of q.parties){badge(card,p.party,bx,y+50,23);panelText(card,bx+16,y+55,'×'+p.listed,14,600);bx+=p.listed>9?66:53}panelText(card,x+12,y+78,'点击查看详细结果',12,400,'#526c60')}
  else{winners.forEach((r,j)=>{const c=j%3,rr=Math.floor(j/3),xx=x+22+c*(cw-24)/3,yy=y+52+rr*29;badge(card,r.party,xx,yy,19);panelText(card,xx+15,yy+5,r.name,14,500)});panelText(card,x+12,y+h-10,ballot==='overseas'?'遴选名单 · 点击查看详情':'表列当选 · 点击查看候选人',11,400,'#526c60')}
  card.style.cursor='pointer';const choose=()=>{if(summary){ctx.ballot=ballot;ctx.county='';ctx.metric='party';$('historySearch').value='';draw()}else{$('historySearch').value=label;page=0;setView('candidates')}};card.onclick=choose;card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}};g.append(card)
 });return {g,w,height}
}
function finish1989Panel(rs){
 legend=overview(rs).parties.map(p=>({label:p.party+'（'+p.listed+'席）',color:partyColorOf(p.party)}));
 const box=$('earlyHistoryLegend');box.replaceChildren(...legend.map(p=>{const a=el('span'),sw=el('i');sw.style.background=p.color;a.append(sw,doc.createTextNode(p.label));return a}),el('small',ctx.ballot==='overseas'?'侨选由遴定产生，颜色仅表示政党席次。':'表列席次；缺少地理明细时不推算地区得票。'));
 $('returnTaiwanMap').hidden=true;$('returnParentMap').hidden=false;
}
function partyVoteLead(rows){return earlyVoteLead(rows,{aggregateParty:true});}
// 1992 overview layout: a regional map at left, two smaller minority maps
// stacked at right. Non-geographic ballots live outside this map canvas.
function open1989Category(ballot,county='',{clearCounty=false}={}){
 // A category header or stale click must never erase an active county drill-down.
 if(!county&&ctx.county&&ctx.ballot===ballot&&!clearCounty)return;
 if(county&&!geo?.counties?.some(f=>n(f.county||f.name)===county))return;
 ctx.ballot=ballot;ctx.county=county;ctx.level='county';ctx.metric='party';ctx.view='candidates';
 $('historySearch').value='';page=0;draw();notify();
}
function back1989(){
 if(ctx.county){ctx.county='';ctx.level='county';ctx.view='candidates';$('historySearch').value='';page=0;draw();notify()}
 else open1989Category('all','',{clearCounty:true});
}
function nav1989(){
 let nav=$('early1989SpecialNav');
 if(!is1989()){nav?.remove();return}
 if(!nav){nav=el('div',undefined,'early-1989-special-nav');nav.id='early1989SpecialNav';nav.setAttribute('role','group');nav.setAttribute('aria-label','其他民代类别');$('canvas').after(nav);
  Object.assign(nav.style,{display:'flex',gap:'8px',flexWrap:'wrap',padding:'8px 12px 12px'});
  for(const ballot of ['occupation','overseas']){const b=el('button',ballots[ballot]+' · '+overview(ctx.rows.filter(r=>r.ballot===ballot)).listed+'席 →','small-action');b.type='button';b.onclick=()=>open1989Category(ballot,'',{clearCounty:true});nav.append(b)}
 }
 nav.hidden=ctx.ballot!=='all'||!!ctx.county;nav.style.display=nav.hidden?'none':'flex';
}
function draw1989Combined(){
 const W=1000,H=800,gap=12,margin=10,left=620,smallW=W-left-gap-2*margin,smallH=(H-2*margin-gap)/2;
 const fs=geographicFeatures(false);
 graph.replaceChildren();if(!fs.length){fit=null;return}
 const defs=svg('defs');graph.append(defs);
 const frames=insetFramesFor(fs);
 const b=[Math.min(...fs.map(f=>f.box[0]),...frames.map(f=>f.box[0])),Math.min(...fs.map(f=>f.box[1]),...frames.map(f=>f.box[1])),Math.max(...fs.map(f=>f.box[2]),...frames.map(f=>f.box[2])),Math.max(...fs.map(f=>f.box[3]),...frames.map(f=>f.box[3]))];
 const layout=[{ballot:'regional',x:margin,y:margin,w:left,h:H-2*margin},{ballot:'plains',x:margin+left+gap,y:margin,w:smallW,h:smallH},{ballot:'mountain',x:margin+left+gap,y:margin+smallH+gap,w:smallW,h:smallH}];
 for(const {ballot,x,y,w,h} of layout){
  const main=ballot==='regional',rows=main?ctx.rows.filter(r=>r.ballot==='regional'):(ctx.minorityLocal||[]).filter(r=>r.ballot===ballot);
  const group=svg('g',{'data-1989-geographic-panel':ballot,'aria-label':ballots[ballot]+'地图'}),head=36,pad=main?48:16;
  group.append(svg('rect',{x,y,width:w,height:h,rx:7,fill:'#fbfdfb',stroke:'#d7e2d9','stroke-width':1}));
  const title=svg('g',{'data-1989-panel-title':ballot,'pointer-events':'none','aria-label':ballots[ballot]+'地图'});title.append(svg('text',{x:x+w/2,y:y+16,'text-anchor':'middle','font-size':14,'font-weight':700,fill:'#294a3a'},ballots[ballot]),svg('text',{x:x+w/2,y:y+29,'text-anchor':'middle','font-size':10,fill:'#52675a'},'已收录 '+root.HistoryCore.panelScopeCount(rows,{level:'county',electorate:ballot,normalize:n,splitJoint:true})+' 个县市'));group.append(title);
  const area={left:x+8,right:x+w-8,top:y+head,bottom:y+h-12},scale=Math.min((w-pad*2)/(b[2]-b[0]),(h-head-18)/(b[3]-b[1])),tx=x+w/2-(b[0]+b[2])*scale/2,ty=(area.top+area.bottom)/2-(b[1]+b[3])*scale/2,t={scale,tx,ty,area,labelLeft:area.left,labelRight:area.right},transform='translate('+tx+' '+ty+') scale('+scale+')';
  const shapes=svg('g',{transform}),labels=svg('g',{'pointer-events':'none'});group.append(shapes,labels);
  for(const q of frames){const z=q.box;shapes.append(q.d?svg('path',{d:q.d,...INSET_FRAME_STYLE}):svg('rect',{x:z[0],y:z[1],width:z[2]-z[0],height:z[3]-z[1],rx:0,...INSET_FRAME_STYLE}))}
  for(const f of fs){const county=n(f.county||f.name),fr=rows.filter(r=>matchingCounty(r,county)),v=main?null:partyVoteLead(fr),leaders=main?groupData(fr).leaders:(v?.leaders||[]);
   const status=earlyMapStatus(fr,leaders.length>0&&leaders.every(p=>p!=='政党待核')),fill=status!=='result'?EARLY_MAP_STATES[status].color:leaders.length>1&&typeof localTiePatternFill==='function'?localTiePatternFill(defs,leaders.map(p=>({id:p,color:partyColorOf(p)})),3/scale):partyColorOf(leaders[0]);
   const detail=fr.length?(main?groupData(fr).o.parties.map(p=>p.party+' '+p.listed+'席').join('、'):(v?v.leaders.join('、')+' · '+fmt(v.votes)+'票 · '+pct(v.share):'地方票数待核')):'暂无地方得票资料';
   const shape=svg('path',{d:f.d,fill,'data-map-status':status,stroke:boundaryStyle('county').color,'stroke-width':boundaryStyle('county').width,'data-early-boundary':'county','vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd',role:'button',tabindex:0,'data-1989-ballot':ballot,'data-1989-county':county,'aria-label':ballots[ballot]+' · '+county+' · '+detail});shape.append(svg('title',{},county+' · '+detail));shape.style.cursor='pointer';const choose=e=>{e?.stopPropagation();open1989Category(ballot,county)};shape.onclick=choose;shape.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();choose(e)}};shapes.append(shape)
  }
  // Identical typography and the same county label/callout solver used by
  // the later historical maps; small panels deliberately omit county names.
  if(main&&(typeof state==='undefined'||state.labels!==false)){
   panelEarlyLabels(labels,fs,t,area);
  }
  if(main){earlyScaleBar(group,scale,x+22,y+h-18,105,(b[1]+b[3])/2);group.append(svg('path',{d:'M'+(x+w-25)+' '+(y+head+9)+' l-6 17 6 -4 6 4 Z',fill:'#344c44','data-decoration':'north-arrow'}),svg('text',{x:x+w-25,y:y+head+5,'font-size':10,'text-anchor':'middle',fill:'#344c44'},'N'));}
  graph.append(group);
 }
 fit=[0,0,W,H];graph.setAttribute('viewBox',fit.join(' '));legend=overview(ctx.rows).parties.map(p=>({label:p.party+'（'+p.listed+'席）',color:partyColorOf(p.party)}));
 $('earlyHistoryLegend').replaceChildren(el('small','区域：席次最多政党；少数民族：地方得票领先政党。灰色表示缺少地方资料。金门、马祖共同选区只计一席。'));
 $('returnTaiwanMap').hidden=true;$('returnParentMap').hidden=true;
}
function drawLeg1989Geography(){
 if(ctx.ballot==='all'&&!ctx.county&&ctx.level!=='town'){draw1989Combined();return}
 const minority=minority1989(),town=minority&&ctx.level==='town',local=ctx.county,rs=filtered(),nationalMinority=minority?ctx.rows.filter(r=>r.ballot===ctx.ballot):[],mapRows=minority?(ctx.minorityLocal||[]).filter(r=>r.ballot===ctx.ballot):rs.filter(r=>r.ballot==='regional');
 const fs=geographicFeatures(town),frames=insetFramesFor(fs);
 graph.replaceChildren();fit=null;if(!fs.length)return;
 const W=900,H=680,allOverview=!minority&&!local&&ctx.ballot==='all',footer=allOverview?100:minority&&!local?104:0;
 const [x,y,x2,y2]=earlyMapBounds(fs,frames);
 const a={left:25,right:W-25,top:34,bottom:H-footer-24},t=standardGeographicTransform([x,y,x2,y2],a,local?42:60),{scale,tx,ty}=t;
 const defs=svg('defs'),shapeLayer=svg('g',{transform:'translate('+tx+' '+ty+') scale('+scale+')'}),labelLayer=svg('g',{'pointer-events':'none'}),cards=svg('g'),labelItems=[];
 graph.append(defs,shapeLayer,labelLayer,cards);appendEarlyFrames(shapeLayer,frames);
 const showNames=typeof state==='undefined'||state.labels!==false,regionalSeat=ctx.metric==='party'&&!minority;
 const pick=(county)=>{const action=countyClick1989(ctx.county,county,{town});if(action==='none')return;
  if(action==='detail'){$('historySearch').value='';page=0;setView('candidates');return}
  ctx.level='county';selectCounty(county);
 };
 const voteModel=ctx.metric!=='party'?voteMapModel():null;
 for(const f of fs){
  const county=n(f.county||f.name),name=n(f.name),fr=town?[]:mapRows.filter(r=>matchingCounty(r,county)),d=groupData(fr),v=voteModel? voteModel.values.get(f):partyVoteLead(fr);
  let fill='#e3e8e3',leaders=minority||ctx.metric!=='party'?(v?.leaders||[]):d.leaders;
  if(regionalSeat&&local&&fr.length)fill='#f0f3ed';
  else if(regionalSeat&&!local&&allOverview&&fr.length)fill='#f0f3ed';
  else if(ctx.metric!=='party'&&voteModel)fill=voteFill(defs,v,voteModel.range,4/scale);
  else if(leaders.length)fill=leaders.length>1&&typeof localTiePatternFill==='function'?localTiePatternFill(defs,leaders.map(p=>({id:p,color:partyColorOf(p)})),4/scale):partyColorOf(leaders[0]);
  const status=earlyMapStatus(fr,regionalSeat&&local?d.o.listed>0&&!d.o.parties.some(p=>p.party==='政党待核'):leaders.length>0);if(status!=='result')fill=EARLY_MAP_STATES[status].color;
  const detail=fr.length?(minority||ctx.metric!=='party'?(v?v.leaders.join('、')+' · '+fmt(v.votes)+'票 · '+pct(v.share):'地方票数待核'):d.o.parties.map(p=>p.party+' '+p.listed+'席').join('、')):'暂无该地区资料';
  const p=svg('path',{d:f.d,fill,'data-map-status':status,stroke:boundaryStyle(town?'town':'county').color,'stroke-width':boundaryStyle(town?'town':'county').width,'data-early-boundary':town?'town':'county','vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd',role:'button',tabindex:0,'data-1989-ballot':ctx.ballot,'data-1989-county':county,'aria-label':name+' · '+detail});p.append(svg('title',{},name+' · '+detail));p.style.cursor=town?'default':'pointer';p.onclick=e=>{e?.stopPropagation();pick(county)};p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();pick(county)}};shapeLayer.append(p);
  const center=f.center||[(f.box[0]+f.box[2])/2,(f.box[1]+f.box[3])/2];labelItems.push({name,cx:center[0]*scale+tx,cy:center[1]*scale+ty,box:f.box.map((v,i)=>v*scale+(i%2?ty:tx))});
 }
 // Match the 1992 county view: one equal-sized emblem per seat, centered in
 // the legal district, not in a giant detached panel. Split cities lack
 // verified historic district polygons, so keep their two groups separate.
 if(regionalSeat&&local){
  const groups=contests(mapRows),cardW= Math.max(118,Math.min(250,Math.max(1,...groups.map(c=>c.rows.filter(r=>r.reportedElected===true||r.elected===true).length))*33+20)),cardH=90;
  groups.forEach((g,i)=>{const winners=g.rows.filter(r=>r.reportedElected===true||r.elected===true).sort((a,b)=>a.party.localeCompare(b.party,'zh-CN')||(b.votes??0)-(a.votes??0)),cols=Math.min(5,Math.max(1,winners.length)),h=49+Math.ceil(winners.length/cols)*33,cx=W/2,cy=H/2+(i-(groups.length-1)/2)*(Math.max(cardH,h)+14),left=cx-cardW/2,top=cy-h/2;
   const card=svg('g',{'data-history-legislative-seats':'district','data-seat-count':winners.length,role:'button',tabindex:0,'aria-label':g.district+' '+winners.length+'席'});
   card.append(svg('rect',{x:left,y:top,width:cardW,height:h,rx:10,fill:'#ffffff',stroke:'#aac0b3'}));
   const districtNumber=g.district.match(/第(.+?)选举区/);const title=districtNumber?'第'+districtNumber[1]+'选区':g.district;
   card.append(svg('text',{x:cx,y:top+22,'text-anchor':'middle','font-size':17,'font-weight':700,fill:'#294a3a'},title));
   winners.forEach((r,j)=>{const xx=cx-(cols-1)*33/2+(j%cols)*33,yy=top+42+Math.floor(j/cols)*33,mark=svg('g');badge(mark,r.party,xx,yy,27);mark.append(svg('title',{},r.name+' · '+r.party));card.append(mark)});
   card.style.cursor='pointer';const choose=()=>{$('historySearch').value=g.district;page=0;setView('candidates')};card.onclick=choose;card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}};cards.append(card);
  });
  if(groups.length>1)panelText(cards,30,H-24,'当届分区边界待核，党徽分组不代表选区地理位置。',14,400,'#526c60');
 }else if(showNames&&!town){
  const area={left:12,right:W-12,top:30,bottom:H-footer-30};panelEarlyLabels(labelLayer,fs,{scale,tx,ty},area);
 }else if(showNames){
  const area={left:12,right:W-12,top:30,bottom:H-footer-30};panelEarlyLabels(labelLayer,fs,{scale,tx,ty},area,true);
 }

 if(allOverview){
  const groups=['plains','mountain','occupation','overseas'];groups.forEach((b,i)=>{const q=overview(rs.filter(r=>r.ballot===b)),left=22+i*216,top=H-84,g=svg('g',{role:'button',tabindex:0,'aria-label':ballots[b]+' '+q.listed+'席'});g.append(svg('rect',{x:left,y:top,width:205,height:66,rx:9,fill:'#f8faf8',stroke:'#d5e1db'}));panelText(g,left+10,top+22,ballots[b],15,700);g.append(svg('text',{x:left+194,y:top+22,'text-anchor':'end','font-size':15,'font-weight':700,fill:'#294a3a'},q.listed+'席'));let bx=left+19;for(const p of q.parties){badge(g,p.party,bx,top+46,19);panelText(g,bx+13,top+51,'×'+p.listed,12,600);bx+=53}g.style.cursor='pointer';const choose=()=>{ctx.ballot=b;ctx.county='';ctx.metric='party';ctx.level='county';$('historySearch').value='';draw()};g.onclick=choose;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}};cards.append(g)});
 }
 if(minority&&!local){const winners=nationalMinority.filter(r=>r.reportedElected===true||r.elected===true),g=svg('g'),top=H-88;g.append(svg('rect',{x:160,y:top,width:580,height:70,rx:10,fill:'#f8faf8',stroke:'#d5e1db'}));panelText(g,176,top+25,'全区当选席次 · '+winners.length+'席',16,700);winners.forEach((r,i)=>{const xx=430+i*135;badge(g,r.party,xx,top+23,24);panelText(g,xx+17,top+28,r.name,15,500)});panelText(g,176,top+53,'灰色地区缺地方得票明细，不表示零票。',13,400,'#526c60');cards.append(g)}
 if(minority&&local&&!town&&!rs.length)panelText(cards,30,H-24,'该县市地方票表尚未收录；不使用全区得票填色。',14,400,'#526c60');
 if(minority&&town)panelText(cards,30,local?H-24:H-111,'乡镇市区明细尚未收录；县市票数不分摊到乡镇。',14,400,'#526c60');
 earlyScaleBar(graph,scale,35,H-footer-34,105,(y+y2)/2);
 graph.append(svg('path',{d:'M 850 45 l -9 20 9 -5 9 5 Z',fill:'#344c44','data-decoration':'north-arrow'}),svg('text',{x:850,y:38,'font-size':12,'text-anchor':'middle',fill:'#344c44'},'N'));
 fit=[0,0,W,H];graph.setAttribute('viewBox',fit.join(' '));legend=overview(rs).parties.map(p=>({label:p.party+'（'+p.listed+'席）',color:partyColorOf(p.party)}));const box=$('earlyHistoryLegend');box.replaceChildren(el('small',minority?'地方地图仅依据实际收录的得票填色；当选席次属于整个少数民族选区。':local?'党徽表示表列当选席次；选区边界未经核实时不绘制。':allOverview?'区域为县市定位图，点击县市查看党徽；其他类别可单独查看。':'县市按席次最多政党填色；并列用斜纹。金门、马祖共同选区只计一席。'));$('returnTaiwanMap').hidden=!local;$('returnParentMap').hidden=!local&&ctx.ballot==='all';if(voteModel)setVoteLegend(voteModel);
}
function drawMap(){
 if(!graph||!geo||!ctx?.loaded)return;
 // This SVG owns its layout; modern map sizing flags must not leak across routes.
 const canvas=$('canvas');
 canvas.classList.remove('history-combined-mode','council-overview-mode','council-seats-mode');
 canvas.classList.toggle('county-mode',!!ctx.county);
 canvas.classList.toggle('nationwide-mode',!ctx.county);
 voteLegend=null;
 if(nongeo1989()){
  const rs=filtered(),groups=contests(rs).map(c=>({label:c.district,rows:c.rows,ballot:c.ballot})),heading=ballots[ctx.ballot]+'民代 · '+overview(rs).listed+'席';
  graph.replaceChildren();
  const p=seatCards1989(groups,heading,ctx.ballot==='overseas'?'八个侨选地区及侨选不分区 · 遴选而非投票':ctx.ballot==='occupation'?'六类职业团体 · 非行政区选举':'全区结果 · 县市、乡镇得票明细未收录');
  graph.append(p.g);fit=[-12,-12,p.w+24,p.height+24];
  graph.setAttribute('viewBox',fit.join(' '));finish1989Panel(rs);return;
 }
 if(is1989()&&!earlyTownScope()){drawLeg1989Geography();return}
 const town=ctx.level==='town'||penghu1990CouncilMap(),fs=geographicFeatures(town),frames=insetFramesFor(fs);
 graph.replaceChildren();fit=null;if(!fs.length)return;
 const rs=filtered(),mapRows=rs.filter(r=>ctx.office==='council'||ctx.office==='township'||r.ballot==='regional'),townKey=root.HistoryEarlySeatMap.townKey,drawnJoint=new Set(),seatLayer=svg('g',{'data-early-seat-layer':'','pointer-events':'none'}),seatBoxes=[],pendingBadges=[];
 const [x,y,x2,y2]=earlyMapBounds(fs,frames),spec=archiveGeographicScene(!ctx.county),height=spec.height+45,area=archiveGeographicArea(spec);
 const t=standardGeographicTransform([x,y,x2,y2],area,spec.pad),pad=40/t.scale;
 fit=[-t.tx/t.scale,-t.ty/t.scale,spec.width/t.scale,height/t.scale];graph.setAttribute('viewBox',fit.join(' '));const defs=svg('defs');graph.append(defs);appendEarlyFrames(graph,frames);legend=[];const used=new Set(),labels=svg('g',{'pointer-events':'none'}),placed=[];
 const voteModel=ctx.metric!=='party'?voteMapModel():null;
 const font=spec.font/t.scale;const showNames=typeof state==='undefined'||state.labels!==false;
 for(const f of fs){const county=n(f.county||f.name),name=n(f.name),fr=mapRows.filter(r=>matchingCounty(r,county)&&(!town||townKey(r.county,r.district,n)===townKey(county,name,n))),d=groupData(fr);
  const presentation=seatPresentation(fr,ctx);if(is1989())presentation.badges=false;let fill='#d9dfdc',ps=d.leaders.filter(p=>p!=='政党待核'),detail=fr.length?d.o.listed+'席（已核 '+d.o.confirmed+'） · '+d.o.parties.map(p=>p.party+' '+p.listed+'席').join('、'):'暂无可匹配的结果';
  const v=voteModel?.values.get(f);
  if(ctx.metric!=='party'){ps=v?.leaders||[];detail=v?v.names.join('、')+' · '+fmt(v.votes)+'票 · '+pct(v.share)+' · '+ElectionCore.band('#147d68',ctx.metric==='votes'?v.votes:v.share,0,voteModel.range.max,ctx.metric).label:'当前地区缺少完整可比较票表';}
  if(taipeiProvTownScope())detail+='；官方29乡逐人与县级闭合，2011参考非当届法定边界';
  if(twoCountyTownScope())detail+='；'+(fr[0]?.officialDistrict||'选区待核')+'乡级官方票表闭合'+(!v&&fr.length?'；最高票推荐政党待核，不着色':'')+'；2011参考非当届法定边界';
  if((taipeiProvTownScope()||twoCountyTownScope())&&fr.length){
   const st=fr[0].statistics;
   detail+='；选举人数 '+fmt(st.registered_voters)+'；投票人数 '+fmt(st.ballots_cast)+'；有效票 '+fmt(st.valid_votes)+'；无效票 '+fmt(st.invalid_votes);
  }
  if(yilanProvTownScope())detail+='；官方十二乡原表闭合，独立投票统计待核；2011参考非当届法定边界';
  if(yilanTownScope())detail+=fr.some(r=>r.mapBlocked)?'；第一选区原印差100票，票表保留、不着色；2011参考非当届法定边界':'；第二选区官方六乡逐人闭合；2011参考非当届法定边界；投票统计待核';
  if(hsinchuTownScope())detail+='；市志原页复阅，2011参考非当届法定边界'+(name==='香山区'?'；得票率按候选票和20634，原印有效20643待核':'');
  if(penghu1990CouncilMap())detail+='；县志'+f.district+'对应'+name+'，2011参考非当届法定边界';
  if(taoyuanTownScope())detail+=ctx.office==='provincial-council'?'；论文原页绝对票，2011参考非当届法定边界；得票率按11候选人票和计算':'；论文转录绝对票，2011参考非当届法定边界；原印比例不采用';
  if(penghuTownScope())detail+='；同期报载票，2011参考非当届法定边界；乡级投票统计待核';
  for(const p of ps)used.add(p);
  if(is1989()&&ctx.county&&ctx.metric==='party'&&fr.length)fill='#f0f3ed';else if(presentation.badges&&presentation.seats)fill='#f0f3ed';
  else if(voteModel)fill=voteFill(defs,v,voteModel.range,Math.max(2,font*.28));
  else if(ps.length===1)fill=partyColorOf(ps[0]);
  else if(ps.length>1)fill=typeof localTiePatternFill==='function'?localTiePatternFill(defs,ps.map(p=>({id:p,color:partyColorOf(p)})),Math.max(2,font*.28)):partyColorOf(ps[0]);
  const noElection=councilCycle()&&['金门县','连江县'].includes(county);const status=noElection?'na':earlyMapStatus(fr,ctx.metric==='party'?(presentation.badges&&presentation.seats>0&&!d.o.parties.some(p=>p.party==='政党待核')||ps.length>0):!!v);if(noElection)detail='当批未举行县议员普选';if(status!=='result')fill=EARLY_MAP_STATES[status].color;
  const a=svg('path',{d:f.d,fill,'data-map-status':status,stroke:boundaryStyle(town?'town':'county').color,'stroke-width':boundaryStyle(town?'town':'county').width,'data-early-boundary':town?'town':'county','vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd','aria-label':name+' · '+detail,tabindex:0,role:'button'});a.append(svg('title',{},name+' · '+detail));a.style.cursor='pointer';const choose=()=>{if(noElection)return;if(town&&!ctx.county){selectCounty(county);return}if(town){if(fr.length)root.History2022View.openByElectionResult({title:title()+' · '+name,message:detail,rows:fr.map(r=>({number:r.number,name:r.name,gender:r.gender,incumbent:r.incumbent,party:r.party||'待核',votes:r.votes,share:r.share,officialWinner:r.elected===true}))});}else selectCounty(ctx.county===county?'':county)};a.onclick=choose;a.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}};graph.append(a);
  if(presentation.badges&&presentation.seats){const joint=fr.find(r=>String(r.county).includes('、')),jointKey=joint?.county;if(!jointKey||!drawnJoint.has(jointKey)){if(jointKey)drawnJoint.add(jointKey);const center=f.center||[(f.box[0]+f.box[2])/2,(f.box[1]+f.box[3])/2];pendingBadges.push({center,county,jointKey,presentation});}}
 }
 if(showNames){
  const named=town&&!ctx.county?geographicFeatures(false):penghu1990CouncilMap()&&ctx.level==='district'?fs.map(f=>({...f,name:f.district+' · '+f.name})):fs;
  labels.setAttribute('transform','translate('+(-t.tx/t.scale)+' '+(-t.ty/t.scale)+') scale('+(1/t.scale)+')');
  const boxes=sharedEarlyCountyLabels(labels,named,t,spec.font,area,town&&!!ctx.county);
  placed.push(...boxes.map(b=>b.map((v,i)=>(v-(i%2?t.ty:t.tx))/t.scale)));
 }
 // Place badges after labels, reserving name rectangles and prior badges.
 const baseFit=[...fit];
 for(const {center,county,jointKey,presentation} of pendingBadges){
  const [cx,cy]=center,size=font*.96,pads=font*.28,cols=Math.min(5,Math.max(1,Math.ceil(Math.sqrt(presentation.seats)))),symbols=presentation.parties.flatMap(p=>Array.from({length:p.listed},()=>p.party)),bw=Math.min(cols,symbols.length)*(size+pads)+pads,bh=Math.ceil(symbols.length/cols)*(size+pads)+pads;
  const position=earlyBadgePlacement(center,bw,bh,[...placed,...seatBoxes],baseFit,font*.4),[bx,by]=position.rect;
  seatBoxes.push(position.rect);
  const g=svg('g',{'data-early-seat-badges':jointKey||county,'data-seat-total':presentation.seats,'data-badge-placement':position.outside?'external':'local'});
  if(Math.abs(bx+bw/2-cx)>font||Math.abs(by-cy)>font*2){const ex=Math.max(bx,Math.min(bx+bw,cx)),ey=Math.max(by,Math.min(by+bh,cy));g.append(svg('line',{x1:cx,y1:cy,x2:ex,y2:ey,stroke:'#81968a','stroke-width':font*.055}));}
  g.append(svg('rect',{x:bx,y:by,width:bw,height:bh,rx:pads,fill:'#fff',stroke:'#bdccc4','stroke-width':font*.05}));
  symbols.forEach((party,i)=>badge(g,party,bx+pads+size/2+(i%cols)*(size+pads),by+pads+size/2+Math.floor(i/cols)*(size+pads),size));seatLayer.append(g);
 }
 fit=earlyExpandedFit(fit,seatBoxes,font*.6);graph.setAttribute('viewBox',fit.join(' '));
 graph.append(seatLayer,labels);
 if(is1989()&&(ctx.ballot==='all'||ctx.county)&&ctx.metric==='party'){
  const groups=ctx.county?contests(mapRows).map(c=>({label:c.district,rows:c.rows,ballot:c.ballot})):['plains','mountain','occupation','overseas'].map(b=>({label:ballots[b],rows:rs.filter(r=>r.ballot===b),ballot:b}));
  if(groups.length){const panel=seatCards1989(groups,ctx.county?'选区席次':'其他类别',ctx.county?'按当届选区分列，不推测区界':'直选与侨选分开查看',{summary:!ctx.county});
   const scale=fit[3]/Math.max(520,panel.height),px=fit[0]+fit[2]+font,py=fit[1];panel.g.setAttribute('transform','translate('+px+' '+py+') scale('+scale+')');graph.append(panel.g);fit=[fit[0],fit[1],fit[2]+font+panel.w*scale+font,Math.max(fit[3],panel.height*scale)];graph.setAttribute('viewBox',fit.join(' '));}
 }else if(ctx.metric==='party'&&!is1989()&&['legislative','national-assembly','provincial-council'].includes(ctx.office)&&!ctx.county){
  const by=new Map();for(const r of rs.filter(r=>r.ballot!=='regional')){if(!by.has(r.ballot))by.set(r.ballot,[]);by.get(r.ballot).push(r)}
  if(by.size){const panel=svg('g',{'data-early-nongeographic-seats':'','pointer-events':'none'}),pw=font*11,px=fit[0]-font*12;let py=fit[1]+font*2;
   for(const [ballot,rows] of by){const o=overview(rows),symbols=o.parties.flatMap(p=>Array.from({length:p.listed},()=>p.party)),cols=8,size=font*.93,step=font*1.15,h=font*2.2+Math.max(1,Math.ceil(symbols.length/cols))*step;panel.append(svg('rect',{x:px,y:py,width:pw,height:h,rx:font*.3,fill:'#fff',stroke:'#bdccc4','stroke-width':font*.05}),svg('text',{x:px+font*.5,y:py+font*1.05,'font-size':font*.88,'font-weight':600,fill:'#294a3a'},(ballots[ballot]||ballot)+' · '+o.listed+'席'));
    symbols.forEach((party,i)=>badge(panel,party,px+font*.98+(i%cols)*step,py+font*2+Math.floor(i/cols)*step,size));py+=h+font*.35;
   }graph.append(panel);fit=[fit[0]-font*13,fit[1],fit[2]+font*13,Math.max(fit[3],py-fit[1]+font)];graph.setAttribute('viewBox',fit.join(' '));
  }
 }
 const barScale=680/fit[3],bar=svg('g',{transform:'translate('+fit[0]+' '+fit[1]+') scale('+(1/barScale)+')'});earlyScaleBar(bar,barScale,35,630,105,(y+y2)/2);graph.append(bar);
 const nx=is1989()&&ctx.metric==='party'&&(ctx.ballot==='all'||ctx.county)?x2-pad*.1:fit[0]+fit[2]*.92,ny=fit[1]+fit[3]*.07,sz=Math.min(fit[2],fit[3])*.033;graph.append(svg('path',{d:'M '+nx+' '+ny+' l '+(-sz*.45)+' '+sz+' '+(sz*.45)+' '+(-sz*.25)+' '+(sz*.45)+' '+(sz*.25)+' Z',fill:'#344c44','data-decoration':'north-arrow'}),svg('text',{x:nx,y:ny-sz*.2,'font-size':sz*.6,'text-anchor':'middle',fill:'#344c44'},'N'));
 legend=overview(rs).parties.map(p=>({label:p.party+'（'+p.listed+'席）',color:partyColorOf(p.party)}));legend.push(...visibleStatuses());const box=$('earlyHistoryLegend');box.replaceChildren(...legend.map(p=>{const a=el('span'),sw=el('i');sw.style.background=p.color;a.append(sw,doc.createTextNode(p.label));return a}),el('small',is1989()?'县市颜色表示席次最多政党；并列用斜纹。金门、马祖为共同选区，席次只计一次。非地域票种不分摊至县市。':'实色：席次最多政党；仅并列时使用斜纹。党徽表示表列席次；非地域票种不分摊到县市；边界依历史行政区归属重建。'));
 if(voteModel)setVoteLegend(voteModel);
 $('returnTaiwanMap').hidden=!ctx.county;$('returnParentMap').hidden=!ctx.county;
}
function sync(){if(ctx.office==='council'&&ctx.year===1990&&['town','district'].includes(ctx.level)&&!penghu1990CouncilMap())ctx.level='county';if(ctx.office==='provincial-council'&&ctx.year===1989&&ctx.level==='town'&&!penghuTownScope()&&!taoyuanTownScope()&&!yilanProvTownScope()&&!taipeiProvTownScope())ctx.level='county';if(ctx.office==='national-assembly'&&ctx.year===1991&&ctx.level==='town'&&!earlyTownScope())ctx.level='county';if(earlyTownScope()){ctx.ballot='regional';if(ctx.metric==='party')ctx.metric='share'}if(is1989()&&ctx.county&&ctx.ballot==='all')ctx.ballot='regional';if(nongeo1989()){ctx.county='';ctx.metric='party';ctx.level='county'}if(is1989()&&!minority1989()&&!early1989TownScope())ctx.level='county';const office=ctx.office,years=root.HistoryElectionCatalog.selectionYears(office,root.HISTORY_2026_RESULTS_AVAILABLE===true);$('historyOffice').value=office;options('historyYear',years.map(y=>[y,root.HistoryElectionCatalog.label(office,y)]),ctx.year);const counties=[...new Set(geographicFeatures(false,'').map(f=>n(f.name)))].filter(c=>!councilCycle()||!['金门县','连江县'].includes(c));if(!counties.length)counties.push(...new Set(ctx.rows.filter(r=>ctx.office!=='provincial-council'||r.ballot==='regional').flatMap(r=>String(r.county||'').split(/[、，,]/)).filter(Boolean)));const orderedCounties=root.HistoryCore.orderedCountyNames(counties);counties.splice(0,counties.length,...orderedCounties);if(ctx.county&&!counties.includes(ctx.county))ctx.county='';options('historyCounty',nongeo1989()?[['','全区']]:[['',ctx.office==='provincial-council'?'台湾省':'所有县市'],...counties.map(c=>[c,c])],ctx.county);
 const bs=[...new Set(ctx.rows.map(r=>r.ballot||'regional'))];hidden('historyElectorateBox',bs.length<=1);options('historyElectorate',[['all','全部票种'],...bs.map(v=>[v,ballots[v]||v])],ctx.ballot);hidden('historyLegislativeNote',true);
 options('historyScale',nongeo1989()?[['county','全区']]:penghu1990CouncilScope()?[['county','县市'],['district','选区'],['town','乡镇市区']]:(minority1989()||early1989TownScope()||hsinchu1991Scope()||yilan1991Scope()||twoCounty1991Scope())?[['county','县市'],['town','乡镇市区']]:ctx.office==='township'?[['town','乡镇市区']]:earlyVillageScope()?[['county','县市'],...(ctx.county==='连江县'&&ctx.lienchiangTownData?[['town','乡镇市区']]:[]),['village','村里']]:[['county','县市']],ctx.level);hidden('historyScaleBox',nongeo1989());const canVote=geo?!!voteMapModel():!nongeo1989()&&!(is1989()&&ctx.ballot==='all');if(geo&&!canVote)ctx.metric='party';const baseMetric=ctx.ballot==='overseas'?'遴选席次':minority1989()?'得票领先政党':['mayor','township'].includes(ctx.office)?'当选政党':'当选政党／席次';options('historyMetric',earlyTownScope()?[['share','得票率'],['votes','得票数']]:[['party',baseMetric],...(canVote?[['share','得票率'],['votes','得票数']]:[])],ctx.metric);for(const id of ['historyFocusBox','historyTownFocusBox','historyPartyBox','historyCandidateScopeBox','historyCandidateBox','historyLegislativeMapHint','districtReference','historyLegislativeSummary','historyOverviewScopeControls','historyCopyPaint','historyBoundaryNote','historyOverviewNote','regionArchiveOpen'])hidden(id,true);
 hidden('historyOpenTrends',false);
 $('historyOpenTrends').textContent='色谱 · 当届资料 →';
 const parties=[...new Set(filtered().map(r=>r.party||'政党待核'))].sort((a,b)=>a.localeCompare(b,'zh-CN')),prior=$('historyResultParty')?.value||'';options('historyResultParty',[['','全部政党'],...parties.map(p=>[p,p])],parties.includes(prior)?prior:'');$('historyResultSection').hidden=false;$('historyControls').hidden=false;$('scopeTitle').textContent=title()+' · '+scopeName()+(villageActive()?' · 村里':'');$('predictionScopeLabel').textContent='历史选举';$('progress').textContent=filtered().length+(is1989()&&ctx.ballot==='overseas'?'条表列获选记录':'条已收录记录');$('historySummary').textContent=councilCycle()?'1989年12月2日台北市、原高雄市；1990年1月20日其他21县市。仅显示已收录档案，金门、连江当批未举行县议员普选。':'当前范围已有结果；来源与缺项请查看数据完整度。';$('historyLoadStatus').hidden=true;$('historyWorkspaceTitle').textContent='选举结果';$('historyViewCandidates').textContent=is1989()&&ctx.ballot==='overseas'?'获选名单':'候选人结果';$('brushName').textContent='点击地图查询地区结果';$('historyExportCsv').textContent='导出当前结果 CSV';if($('historyExportExcel'))$('historyExportExcel').disabled=false;}
function draw(){if(!ctx?.loaded)return;sync();if(renderVillage())return;root.HistoryVillages?.deactivate();syncBorderControls();nav1989();drawMap();setView(ctx.view);}
function applyAppearance(){if(!graph||!ctx?.loaded)return;for(const p of graph.querySelectorAll('[data-early-boundary]')){const style=boundaryStyle(p.dataset.earlyBoundary);p.setAttribute('stroke',style.color);p.setAttribute('stroke-width',style.width)}}
function refreshAppearance(){if(ctx?.loaded){if(villageActive()){renderVillage();return}syncBorderControls();drawMap();}}
function close(){if(!ctx)return;if(villageActive())root.HistoryVillages?.deactivate();seq++;voteLegend=null;$('legend')?.replaceChildren();root.IslandMapLayout?.updateOverview([],'');ctx=null;geo=null;graph?.remove();graph=null;$('earlyHistoryLegend')?.remove();$('early1989SpecialNav')?.remove();doc.body.classList.remove('early-history-mode');for(const [a,h] of saved)a.hidden=h;saved.clear();$('historySearch').value='';}
async function open(r,isCurrent=()=>true){
 close();const token=++seq,office=r.office,year=root.HistoryLocal.cycleYear(Number(r.year),office);ctx={office,year,county:r.county||'',level:office==='council'&&year===1990&&r.county==='澎湖县'&&['town','district'].includes(r.level)?r.level:year===1989&&['legislative','provincial-council'].includes(office)&&(['澎湖县','桃园县'].includes(r.county)||office==='provincial-council'&&['宜兰县','台北县'].includes(r.county))&&r.electorate==='regional'&&r.level==='town'?'town':office==='national-assembly'&&year===1991&&r.level==='village'&&(!r.county||r.county==='连江县')?'village':office==='national-assembly'&&year===1991&&r.level==='town'&&['连江县','新竹市','宜兰县','台北县','高雄县'].includes(r.county)?'town':office==='township'||office==='legislative'&&year===1989&&(['plains','mountain'].includes(r.electorate)||r.electorate==='regional'&&r.county==='连江县')&&r.level==='town'?'town':'county',ballot:r.electorate||'all',metric:['party','share','votes'].includes(r.metric)?r.metric:'party',view:r.view||'candidates',rows:[],loaded:false};page=0;doc.body.classList.add('early-history-mode');graph=svg('svg',{id:'earlyHistoryMap',role:'group','aria-label':cycleLabel()+'年选举结果地图',preserveAspectRatio:'xMidYMid meet'});$('canvas').append(graph);const l=el('div',undefined,'early-history-legend');l.id='earlyHistoryLegend';$('canvas').after(l);$('historyOffice').value=office;options('historyYear',root.HistoryElectionCatalog.workspaceYears(office,root.HISTORY_2026_RESULTS_AVAILABLE===true).map(y=>[y,root.HistoryElectionCatalog.label(office,y)]),year);$('scopeTitle').textContent=title();$('historyLoadStatus').hidden=false;$('historyLoadStatus').textContent='正在载入选举资料…';$('historyResultSection').hidden=false;$('historySummary').textContent='正在载入 '+cycleLabel()+' 年资料…';$('historyResults').replaceChildren();$('historyOverviewCards').replaceChildren();$('historyOverviewCharts').replaceChildren();$('legend')?.replaceChildren();root.IslandMapLayout?.updateOverview([],cycleLabel()+'年 · '+root.HistoryElectionCatalog.offices[office]);
 try{const rows=office==='council'||office==='township'?await root.HistoryEarlyLocalArchive.loadCycle(office,year):await root.HistoryCandidateArchive.records(office,year);if(token!==seq||!isCurrent())return false;
  ctx.rows=(is1989()?[...rows,...selected1989()]:rows).map(r=>({...r,county:n(r.county),district:n(r.district),name:n(r.name),party:cleanParty(r.party,n),reportedParty:r.reportedParty??r.party}));if(!ctx.rows.length)throw Error('暂无候选人资料');
  if(ctx.ballot!=='all'&&!ctx.rows.some(r=>r.ballot===ctx.ballot))ctx.ballot='all';
  if(office==='council'&&year===1990){try{const responses=await Promise.all(['sources/history-expansion/penghu-1990-review.json','sources/history-expansion/research/1990-penghu-period-election-tables/candidate-return-tables.json','assets/village-history/2011-01-01/10016-six-town-reference.json'].map(u=>root.fetch(u,{cache:'no-cache'})));if(responses.every(x=>x.ok)){const [c,p,f]=await Promise.all(responses.map(r=>r.json()));if(token!==seq||!isCurrent())return false;ctx.penghu1990CouncilData=penghu1990CouncilTownData(c,p,f,ctx.rows.filter(r=>r.county==='澎湖县'&&r.ballot==='regional'),n)}}catch(e){/* county results remain available */}}
  if(office==='national-assembly'&&year===1991){try{const responses=await Promise.all([root.fetch('sources/history-expansion/research/1991-lienchiang-assembly-local-returns/evidence.json',{cache:'no-cache'}),root.fetch('assets/village-history/2011-01-01/09007-whole-six-village-union-reference.json',{cache:'no-cache'})]);if(responses.every(r=>r.ok)){const [proof,features]=await Promise.all(responses.map(r=>r.json()));if(token!==seq||!isCurrent())return false;ctx.lienchiangTownData=lienchiang1991TownData(proof,ctx.rows.filter(r=>r.county==='连江县'&&r.ballot==='regional'),features,n)}}catch(e){/* keep the county and village views available if this exact township reference is unavailable */}if(ctx.level==='town'&&ctx.county==='连江县'&&!ctx.lienchiangTownData)ctx.level='county';}
  if(office==='national-assembly'&&year===1991){ctx.county1991TownData={};try{const cross=await root.fetch('sources/history-expansion/national-assembly-1991-1996-regional-scope-crosswalk.json',{cache:'no-cache'});if(cross.ok){const scope=await cross.json();for(const [key,id,county] of [['taipei','65000','台北县'],['kaohsiung','64000','高雄县']]){const responses=await Promise.all(['reports/research-handoffs/20261223-1991-'+key+'-town-map.json','sources/history-expansion/national-assembly-'+key+'-1991-official.json','assets/village-history/2011-01-01/'+id+'-former-county-1991-town-reference.json'].map(u=>root.fetch(u,{cache:'no-cache'})));if(responses.every(x=>x.ok)){const [p,a,f]=await Promise.all(responses.map(x=>x.json()));if(token!==seq||!isCurrent())return false;try{ctx.county1991TownData[county]=official1991CountyTownData(p,a,scope,ctx.rows.filter(x=>x.county===county&&x.ballot==='regional'),f,n)}catch(e){/* keep county data on a mismatched source */}}}}}catch(e){/* preserve county view */}if(ctx.level==='town'&&['台北县','高雄县'].includes(ctx.county)&&!ctx.county1991TownData[ctx.county])ctx.level='county';}
  if(office==='provincial-council'&&year===1989){try{const rs=await Promise.all(['reports/research-handoffs/20261223-1989-taipei-provincial-town-map.json','sources/history-expansion/provincial-council-taipei-1989-official.json','assets/village-history/2011-01-01/65000-former-county-1991-town-reference.json'].map(u=>root.fetch(u,{cache:'no-cache'})));if(rs.every(x=>x.ok)){const [p,a,f]=await Promise.all(rs.map(x=>x.json()));if(token!==seq||!isCurrent())return false;ctx.taipeiProvTownData=taipei1989ProvincialData(p,a,ctx.rows.filter(x=>x.county==='台北县'&&x.ballot==='regional'),f,n)}}catch(e){/* preserve county view */}}
  if(office==='provincial-council'&&year===1989){try{const rs=await Promise.all(['reports/research-handoffs/20261223-1989-yilan-provincial-town-map.json','sources/history-expansion/provincial-council-yilan-1989-1998-official.json','assets/village-history/2011-01-01/10002-twelve-town-reference.json'].map(u=>root.fetch(u,{cache:'no-cache'})));if(rs.every(x=>x.ok)){const [p,a,f]=await Promise.all(rs.map(x=>x.json()));if(token!==seq||!isCurrent())return false;ctx.yilanProvTownData=yilan1989ProvincialData(p,a,ctx.rows.filter(x=>x.county==='宜兰县'&&x.ballot==='regional'),f,n)}}catch(e){/* preserve county view */}}
  if(office==='national-assembly'&&year===1991){try{const responses=await Promise.all(['reports/research-handoffs/20261223-yilan1991-town-map.json','sources/history-expansion/national-assembly-yilan-1991-1996-official.json','assets/village-history/2011-01-01/10002-twelve-town-reference.json'].map(u=>root.fetch(u,{cache:'no-cache'})));if(responses.every(x=>x.ok)){const [p,a,f]=await Promise.all(responses.map(r=>r.json()));if(token!==seq||!isCurrent())return false;ctx.yilanTownData=yilan1991TownData(p,a,ctx.rows.filter(x=>x.county==='宜兰县'&&x.ballot==='regional'),f,n)}}catch(e){/* keep county results if reference fails */}if(ctx.level==='town'&&ctx.county==='宜兰县'&&!ctx.yilanTownData)ctx.level='county';}
  if(office==='national-assembly'&&year===1991){try{const responses=await Promise.all(['reports/research-handoffs/20261223-hsinchu1991-three-district-map.json','sources/history-expansion/research/1991-1996-assembly-hsinchu-city/integrated-reporting.json','assets/village-history/2011-01-01/10018-three-district-reference.json'].map(u=>root.fetch(u,{cache:'no-cache'})));if(responses.every(x=>x.ok)){const [p,a,f]=await Promise.all(responses.map(r=>r.json()));if(token!==seq||!isCurrent())return false;ctx.hsinchuTownData=hsinchu1991TownData(p,a,ctx.rows.filter(x=>x.county==='新竹市'&&x.ballot==='regional'),f,n)}}catch(e){/* keep county results if reference fails */}if(ctx.level==='town'&&ctx.county==='新竹市'&&!ctx.hsinchuTownData)ctx.level='county';}
  if(year===1989&&['legislative','provincial-council'].includes(office)){try{const responses=await Promise.all([root.fetch('assets/historical-election-returns/1989-penghu-'+office+'-regional-partial.json?v=20261228-penghu1989-printed-replay-v1',{cache:'no-cache'}),root.fetch('assets/village-history/2011-01-01/10016-six-town-reference.json',{cache:'no-cache'})]);if(responses.every(x=>x.ok)){const [p,f]=await Promise.all(responses.map(r=>r.json()));if(token!==seq||!isCurrent())return false;ctx.penghuTownData=penghu1989TownData(p,f,office,ctx.rows.filter(r=>r.county==='澎湖县'&&r.ballot==='regional'),n)}}catch(e){/* retain county scope if reference cannot be confirmed */}}
  if(year===1989&&office==='provincial-council'){try{const responses=await Promise.all([root.fetch('sources/history-expansion/provincial-council-1989-taoyuan-town-secondary.json',{cache:'no-cache'}),root.fetch('assets/village-history/2011-01-01/10003-thirteen-town-reference.json',{cache:'no-cache'})]);if(responses.every(x=>x.ok)){const [p,f]=await Promise.all(responses.map(r=>r.json()));if(token!==seq||!isCurrent())return false;ctx.taoyuanTownData=taoyuan1989ProvincialTownData(p,f,ctx.rows.filter(r=>r.county==='桃园县'&&r.ballot==='regional'),n)}}catch(e){/* retain county view */}}
  if(is1989()){try{const responses=await Promise.all([root.fetch('sources/history-expansion/legislative-1989-secondary-staging.json',{cache:'no-cache'}),root.fetch('assets/village-history/2011-01-01/10003-thirteen-town-reference.json',{cache:'no-cache'})]);if(responses.every(x=>x.ok)){const [p,f]=await Promise.all(responses.map(r=>r.json()));if(token!==seq||!isCurrent())return false;ctx.taoyuanTownData=taoyuan1989TownData(p,f,ctx.rows.filter(r=>r.county==='桃园县'&&r.ballot==='regional'),n)}}catch(e){/* retain county view */}}
  if(is1989()){try{const x=await Promise.all([root.fetch('reports/research-handoffs/20261223-lienchiang1989-town-map.json',{cache:'no-cache'}),root.fetch('assets/village-history/2011-01-01/09007-whole-six-village-union-reference.json',{cache:'no-cache'})]);if(x.every(r=>r.ok)){const [p,f]=await Promise.all(x.map(r=>r.json()));if(token!==seq||!isCurrent())return false;ctx.lienchiangTownData=lienchiang1989TownData(p,ctx.rows.filter(r=>r.ballot==='regional'&&String(r.county).includes('金门县')&&String(r.county).includes('连江县')),f,n)}}catch(e){/* preserve existing joint district view */}if(ctx.level==='town'&&!minority1989()&&!early1989TownScope())ctx.level='county';}
  ctx.loaded=true;if(villageActive()){ctx.ballot='regional';root.HistoryVillages.restore({...r,villageBallot:'regional'})}if(is1989()){try{const proof=await root.fetch('sources/history-expansion/legislative-1989-yilan-official-text.json',{cache:'no-cache'});if(proof.ok){const q=await proof.json();if(token!==seq||!isCurrent())return false;if(q.year===1989&&q.county==='宜蘭縣')ctx.minorityLocal=q.otherElectorates.filter(g=>['plains','mountain'].includes(g.electorate)&&g.completeRoster).flatMap(g=>g.candidates.map(p=>{const base=ctx.rows.find(r=>r.ballot===g.electorate&&r.number===p.number);return {...base,...(p.nameMatchesArchive?{}:{gender:null,bulletinName:null,bulletinGender:null,bulletinRecommendation:null,bulletinSource:null}),county:n(q.county),name:n(p.name),votes:p.votes,share:g.reportedVoteSum>0?100*p.votes/g.reportedVoteSum:null,elected:null,reportedElected:null,statistics:null,sourceStatus:'宜兰原表文字；得票率按已列候选人票数计算，原页待核'+(p.nameMatchesArchive?'':'；姓名异文待核')}}))}}catch(e){/* optional local evidence; leave missing */}}sync();setView(ctx.view);
  try{const ref=await root.HistoryPresidential.load(2008);if(token!==seq||!isCurrent())return false;geo=root.HistoryLocal.geometry({year,rows:[],contests:[]},data,ref,n,root.HistoryCore.mergePaths,root.HistoryPresidential.modernCounty,root.HistoryPresidential.baseTown);draw();}
  catch(e){if(token===seq){$('historySummary').textContent='候选人结果可查；地图暂不可用：'+e.message;}}
  notify();return true;
 }catch(e){if(token===seq){$('historyLoadStatus').hidden=false;$('historyLoadStatus').textContent='资料暂未载入：'+e.message;$('historySummary').textContent='资料载入失败，请重新选择年份。';}return false;}
}
function download(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=root.HistoryExport.filename(name);doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function exportCsv(format){if(format==='xlsx'&&ctx?.loaded)return download(new Blob([root.HistoryObservationCore.resultWorkbook(root.HistoryExport.archiveCsv(filtered(),n))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),title()+'-'+scopeName()+'.xlsx');if(ctx?.loaded)download(new Blob([root.HistoryExport.archiveCsv(filtered(),n)],{type:'text/csv;charset=utf-8'}),title()+'-'+scopeName()+'.csv')}
async function exportMap(format){if(!ctx?.loaded||!graph?.hasAttribute('viewBox'))throw Error('地图尚未载入');const copy=graph.cloneNode(true);copy.setAttribute('viewBox',earlyExportViewBox(fit,graph.getAttribute('viewBox')));const {out,width,height}=root.HistoryExport.decorate(copy,{width:1080,prepareGraph:root.HistoryExport.normalizeMapAnnotations,title:title()+' · '+scopeName()+' · '+metricTitle(),legend:typeof state!=='undefined'&&state.legend.show===false?[]:exportLegend(),notes:[taipeiProvTownScope()?'官方29乡票及四统计闭合，2011参考非当届法定边界。':twoCountyTownScope()?'当届官方乡级票表；2011参考非当届法定边界；最高票推荐待核者不虚构颜色。':yilanProvTownScope()?'宜兰十二乡官方票表；投票统计待核，2011参考非当届法定边界。':yilanTownScope()?'第二选区六乡原表闭合，第一选区原印差100、未着色；2011参考非当届法定边界。':hsinchuTownScope()?'新竹三区市志票；香山有效票冲突保留，2011参考非当届法定边界。':penghu1990CouncilMap()?'县志六乡对应六选区，2011历史参考非当届法定边界。':taoyuanTownScope()?'六乡绝对票；七乡待核；2011历史参考非当届法定边界。':penghuTownScope()?'五乡报载票，马公市待核；2011历史参考非当届法定边界。':earlyTownScope()?'四乡原始得票；2011历史参考非当届法定边界，未核统计不填。':'缺失资料不按零计算；历史行政区边界为重建示意；核验状态见数据完整度。']});const source=new XMLSerializer().serializeToString(out),blob=format==='SVG'?new Blob([source],{type:'image/svg+xml'}):format==='PNG'?await root.HistoryExport.pngBlob(source,width,height,true):await root.HistoryExport.pdfBlob(source,width,height,true);download(blob,title()+'-'+scopeName()+'-'+metricTitle()+'.'+format.toLowerCase())}
function intercept(id,event,fn){$(id)?.addEventListener(event,e=>{if(!ctx)return;if(villageActive()&&['exportPng','exportSvg','exportPdf','zoomIn','zoomOut','fit'].includes(id))return;e.stopImmediatePropagation();fn(e)},true)}
for(const [id,field] of [['historyCounty','county'],['historyElectorate','ballot'],['historyMetric','metric'],['historyScale','level']])intercept(id,'change',e=>{const priorVillage=villageActive();ctx[field]=e.target.value;if(priorVillage&&field==='county'&&!earlyVillageScope()){root.HistoryVillages.deactivate();ctx.level='county'}if(field==='level'&&villageActive()){ctx.ballot='regional';root.HistoryVillages.restore({villageBallot:'regional'})}if(is1989()&&field==='ballot')ctx.view='candidates';if(is1989()&&['ballot','county'].includes(field)){$('historySearch').value='';if(nongeo1989()){ctx.county='';ctx.metric='party';ctx.level='county'}if(field==='ballot'&&!minority1989())ctx.level='county'}page=0;draw();notify()});
intercept('historySearch','input',()=>{page=0;drawCandidates()});intercept('historyResultParty','change',()=>{page=0;drawCandidates()});intercept('historyPrev','click',()=>{page=Math.max(0,page-1);drawCandidates()});intercept('historyNext','click',()=>{page++;drawCandidates()});
for(const [id,v] of [['historyViewCandidates','candidates'],['historyViewOverview','overview']])intercept(id,'click',()=>setView(v));intercept('historyExportCsv','click',exportCsv);intercept('returnTaiwanMap','click',()=>{if(is1989())open1989Category(ctx.county?ctx.ballot:'all','',{clearCounty:true});else selectCounty('')});intercept('returnParentMap','click',()=>{if(minority1989()&&ctx.county&&ctx.level==='town'){ctx.level='county';ctx.view='candidates';page=0;draw();notify()}else if(is1989())back1989();else selectCounty('')});intercept('historyResetFilters','click',()=>{ctx.county='';ctx.ballot='all';ctx.metric='party';if(is1989())ctx.level='county';if(is1989())$('historySearch').value='';draw();notify()});
for(const [id,f] of [['exportPng','PNG'],['exportSvg','SVG'],['exportPdf','PDF']])intercept(id,'click',()=>exportMap(f).catch(e=>toast(e.message)));
function zoom(factor){if(!graph||!fit)return;const v=graph.getAttribute('viewBox').split(' ').map(Number),w=v[2]*factor,h=v[3]*factor;if(w<fit[2]/30||w>fit[2]*4)return;graph.setAttribute('viewBox',[v[0]+(v[2]-w)/2,v[1]+(v[3]-h)/2,w,h].join(' '))}
intercept('zoomIn','click',()=>zoom(.8));intercept('zoomOut','click',()=>zoom(1.25));intercept('fit','click',()=>{if(fit)graph.setAttribute('viewBox',fit.join(' '))});
$('canvas').addEventListener('wheel',e=>{if(!ctx||!e.ctrlKey&&!e.metaKey)return;e.preventDefault();e.stopImmediatePropagation();zoom(e.deltaY>0?1.15:.87)},{capture:true,passive:false});
$('canvas').addEventListener('pointerdown',e=>{if(!ctx||!graph?.contains(e.target)||!fit||e.button!==0)return;drag={x:e.clientX,y:e.clientY,v:graph.getAttribute('viewBox').split(' ').map(Number),moved:false}},{capture:true});
$('canvas').addEventListener('pointermove',e=>{if(!drag||!ctx||!graph)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)<5&&!drag.moved)return;drag.moved=true;const b=graph.getBoundingClientRect(),scale=Math.min(b.width/drag.v[2],b.height/drag.v[3]);graph.setAttribute('viewBox',[drag.v[0]-dx/scale,drag.v[1]-dy/scale,drag.v[2],drag.v[3]].join(' '))});
$('canvas').addEventListener('click',e=>{if(ctx&&drag?.moved){e.stopImmediatePropagation();e.preventDefault()}drag=null},true);
root.addEventListener('pointerup',()=>{if(drag&&!drag.moved)drag=null});
root.HistoryEarlyWorkspace={...api,comparisonRows:()=>filtered().map(r=>({...r,electorateLabel:ballots[r.ballot]||r.ballot||''})),active,route,ready,open,close,setView,refreshAppearance,applyAppearance,drawLegend,exportCsv,villageActive,setVillageRange,renderVillage};
})(typeof globalThis!=='undefined'?globalThis:this);
