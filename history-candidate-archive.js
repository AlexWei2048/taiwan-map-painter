/* Read-only candidate records; staged votes and formally certified results are separate. */
(function(root){
'use strict';
const catalog=typeof module!=='undefined'&&module.exports?require('./history-election-catalog.js'):root.HistoryElectionCatalog;
const valid=v=>Number.isSafeInteger(v)&&v>=0;
const yesno=v=>typeof v==='boolean'?v:null;
const text=v=>String(v??'').trim();
// Single-day regular elections whose archived snapshots omit the date.
// Sources: https://db.cec.gov.tw/ElecTable/Election?type=President
// https://db.cec.gov.tw/ElecTable/Election?type=Legislator
// https://web.cec.gov.tw/central/article/18789 (1990 council/township)
// https://web.cec.gov.tw/central/article/18801 (1989 municipal council)
// Early 1989, 1991, 1996 and 2005 archives contain the same polling dates.
const regularPollingDates=Object.freeze({
 president:{1996:'1996-03-23',2000:'2000-03-18',2004:'2004-03-20',2008:'2008-03-22',2012:'2012-01-14',2016:'2016-01-16',2020:'2020-01-11',2024:'2024-01-13'},
 legislative:{1989:'1989-12-02',1992:'1992-12-19',1995:'1995-12-02',1998:'1998-12-05',2001:'2001-12-01',2004:'2004-12-11',2008:'2008-01-12',2012:'2012-01-14',2016:'2016-01-16',2020:'2020-01-11',2024:'2024-01-13'},
 mayor:{1989:'1989-12-02'},council:{1989:'1989-12-02',1990:'1990-01-20'},township:{1990:'1990-01-20'},
 'provincial-council':{1989:'1989-12-02',1994:'1994-12-03'},governor:{1994:'1994-12-03'},'national-assembly':{1991:'1991-12-21',1996:'1996-03-23',2005:'2005-05-14'}
});
function validPollingDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value?value:null;
}
function withPollingDates(rows,office,year,snapshot=null){
 const elections=new Map((snapshot?.elections||[]).filter(e=>e.office===office).map(e=>[e.election_id,e]));
 const contests=new Map((snapshot?.contests||[]).filter(c=>elections.has(c.election_id)).map(c=>[c.contest_id,c]));
 // Never substitute a different county's polling date in a multi-date local cycle.
 const singleDay=regularPollingDates[office]?.[year]||null;
 return rows.map(r=>{
  const c=contests.get(r.contestId),e=c&&elections.get(c.election_id);
  const date=validPollingDate(r.date)||validPollingDate(c?.election_date)||validPollingDate(e?.election_date)||(r.nature!=='by-election'?singleDay:null);
  return {...r,...(date?{year:Number(date.slice(0,4))}:{}),date};
 });
}
function candidateDateLabel(r){return validPollingDate(r.date)||(r.year?String(r.year)+' · 投票日期待核':'投票日期待核')}
const stagePaths={'legislative|1989':'sources/history-expansion/legislative-1989-secondary-staging.json','provincial-council|1989':'sources/history-expansion/provincial-council-1989-secondary-staging.json'};
function stagedRecords(raw,office,year){
 if(raw?.office!==office||raw.year!==year||!Array.isArray(raw.contests))throw Error('档案类别或年份不符');
 return raw.contests.flatMap(c=>{
  if(!Array.isArray(c.candidates))throw Error('候选人表缺失');
  const total=c.statistics?.valid_votes,ok=valid(total)&&total>0&&c.candidates.every(p=>valid(p.votes))&&c.candidates.reduce((n,p)=>n+p.votes,0)===total;
  return c.candidates.filter(p=>text(p.name)).map(p=>({office,year,routeYear:year,date:validPollingDate(c.election_date||c.date||raw.date),ballot:c.electorate,county:c.county||'',district:c.district||c.county||'',name:p.name,party:p.party_as_listed||'',number:valid(p.number)?p.number:null,votes:valid(p.votes)?p.votes:null,share:ok?p.votes/total*100:null,elected:null,incumbent:null,gender:null,archiveOnly:true,listedParty:true,statistics:c.statistics||null,sourceStatus:'二手表列记录，未作正式裁定'+(ok?'':'；票数合计待核'),reportedElected:yesno(p.elected_as_listed??p.elected)}));
 });
}
// County election commission PDF text is a corroboration, not a reviewed page image.
// Only the Yilan regional candidates represent the full legal district; the other
// ballots in that county are local breakdowns and cannot certify national winners.
function annotateLegislative1989(rows,proof){
 if(proof?.office!=='legislative'||proof.year!==1989||proof.date!=='1989-12-02'||proof.county!=='宜蘭縣'||proof.source?.verification!=='official-text-extracted; screenshot-unavailable')throw Error('1989宜兰民代文字档案识别错误');
 const local=rows.filter(r=>r.office==='legislative'&&r.ballot==='regional'&&r.county===proof.county&&r.district===proof.regional?.district),cs=proof.regional?.candidates;
 if(local.length!==4||cs?.length!==4||new Set(cs.map(c=>c.number)).size!==4)throw Error('1989宜兰民代名录不符');
 const matches=new Map();
 for(const c of cs){
  const r=local.find(x=>x.number===c.number&&x.name===c.name&&x.votes===c.votes&&x.reportedElected===c.elected);
  if(!r||c.recommendation_blank!==(c.recommended_party===null))throw Error('1989宜兰民代文字核对不符：'+c.name);
  matches.set(r,c);
 }
 return rows.map(r=>{const c=matches.get(r);return c?{...r,sourceStatus:'宜兰县选委会PDF文字与表列姓名、票数及当选一致；原页图像待核，未提升正式状态',officialTextCorroborated:true,recommendationText:c.recommended_party,genderText:c.gender}:r});
}
// Overlay only the independently reviewed original-bulletin fields. Never promote vote, winner or incumbency status.
function annotateLegislative1989Bulletins(rows,proof,raw){
 if(proof?.schemaVersion!==1||proof.office!=='legislative'||proof.date!=='1989-12-02'||proof.researchPR!==176||
    proof.researchHead!=='62f75db416c1af5d9c95cb56f47ae2fa4d73cbbf'||raw?.office!==proof.office||raw.date!==proof.date||
    proof.rows?.length!==71||proof.rows.filter(x=>x.nomination!==null).length!==25||proof.sources?.length!==2)
  throw Error('1989民代公报元数据不符');
 const sources=new Map(proof.sources.map(x=>[x.id,x]));
 if(sources.size!==2||![1,2].every(i=>{const x=sources.get(i);return x?.page===1&&/^https:\/\/web\.cec\.gov\.tw\/api\/file\/[0-9a-f-]+\.pdf$/.test(x.url)&&/^[0-9a-f]{64}$/.test(x.sha256)}))
  throw Error('1989民代公报来源不符');
 const key=(district,ballot,number)=>JSON.stringify([district,ballot,number]);
 const official=new Map(raw.contests.flatMap(c=>c.candidates.map(p=>[key(c.district,c.electorate,p.number),p])));
 const byKey=new Map(rows.map(r=>[key(r.district,r.ballot,r.number),r]));
 const reviews=new Map();
 for(const x of proof.rows){
  const k=key(x.district,x.ballot,x.number),p=official.get(k),r=byKey.get(k);
  if(!r||!p||r.name!==x.name||p.name!==x.name||!['男','女'].includes(x.gender)||p.gender!==x.gender||
     !(x.nomination===null||typeof x.nomination==='string'&&x.nomination.trim()&&p.nomination===x.nomination)||
     !sources.has(x.source)||reviews.has(k))throw Error('1989民代公报候选范围或字段不符');
  reviews.set(k,x);
 }
 return rows.map(r=>{
  const x=reviews.get(key(r.district,r.ballot,r.number));
  if(!x)return r;
  return {...r,gender:x.gender,bulletinName:x.name,bulletinGender:x.gender,bulletinRecommendation:x.nomination,
    bulletinSource:sources.get(x.source).url,sourceStatus:r.sourceStatus+'；性别与明印推荐已核公报，票数及当选口径不变'};
 });
}
// Apply the initial winner notice only after existing bulletin/tenure proof overlays.
function annotateLegislative1989InitialWinners(rows,raw){
 const coverage=typeof module!=='undefined'&&module.exports?require('./history-coverage.js'):root.HistoryCoverage;
 if(!raw?.localResearch?.initialWinnerNotice)return rows;
 const proof=coverage.legislative1989InitialWinners(raw),notice=raw.localResearch.initialWinnerNotice,matched=new Set();
 const out=rows.map(r=>{
  const x=proof.get(r.district+':'+r.number);
  if(!x)return r;
  if(r.office!=='legislative'||r.year!==1989||r.date!==notice.pollingDate||r.name!==x.name||r.votes!==x.votes||r.ballot!==x.ballot||r.county!==x.county||r.reportedElected!==true||r.elected!==null||r.gender!=null&&r.gender!==x.gender||matched.has(x))throw Error('1989民代首次当选候选核验不符');
  matched.add(x);
  return {...r,gender:x.gender,elected:true,initialElectedEvidence:notice.source.url,initialElectedNotice:notice.noticeNumber,sourceStatus:r.sourceStatus+'；首次当选公告及性别原印已核，其他字段原有口径保留'};
 });
 if(matched.size!==proof.size)throw Error('1989民代首次当选覆盖不完整');
 return out;
}
// The 1989 joint Kinmen/Lienchiang candidate has a single positive identity finding.
function annotateLegislative1989PR294Incumbent(rows,proof,raw){
 const fail=()=>{throw Error('1989金马共同选区现任证据不符')};
 if(proof?.schemaVersion!==1||proof.researchPR!==294||proof.fixedHead!=='89b6620d60a8d330f163f0b5c936a8441fcace34'||
    raw?.office!=='legislative'||raw.year!==1989||raw.date!=='1989-12-02'||proof.formalMatches?.huangWurenIncumbentRaw!==true||
    JSON.stringify(proof.formalMatches?.jointDistrictVotes)!=='[2109,10736,6463,560]')fail();
 const origins=proof.sourceControls||[],press=origins.find(x=>x.id==='matsuPress'),chronicle=origins.find(x=>x.id==='kinmenChronicle');
 if(origins.length!==4||press?.sha256!=='d8e4c6dbbaf2dc67c67f852f25d4f145fb0ba76f8f1d497ad9cd7b18a77fc6ca'||
    chronicle?.sha256!=='c5fb8171b136cf0e83a63a8c0f5b862eb0cc18b9ed34ea85e88add848e72de59'||
    press.url!=='https://client.matsu.idv.tw/literature/matsunews/1989_12.pdf'||
    chronicle.url!=='https://cabkc.kinmen.gov.tw/uploads/files/202304/ddcac480-e969-4887-89bb-91898049b65e.pdf')fail();
 const key=x=>x.electorate==='regional'&&x.district==='福建省選舉區'&&x.county==='金門縣、連江縣';
 const scope=raw.contests.filter(key);if(scope.length!==1||scope[0].candidates.length!==4)fail();
 const c=scope[0].candidates.find(x=>x.number===2);
 if(!c||c.name!=='黃武仁'||c.votes!==10736||c.incumbent!==true||c.elected_as_listed!==true)fail();
 const matches=rows.filter(r=>r.office==='legislative'&&r.year===1989&&r.date==='1989-12-02'&&r.ballot==='regional'&&r.district===scope[0].district&&r.county===scope[0].county&&r.number===2);
 if(matches.length!==1||matches[0].name!==c.name||matches[0].votes!==c.votes||matches[0].incumbent!==null||matches[0].elected!==null||matches[0].reportedElected!==true)fail();
 return rows.map(r=>r===matches[0]?{...r,incumbent:true,incumbentSource:chronicle.url+'#page=103',sourceStatus:r.sourceStatus+'；选前县志及同期报纸明载现任'}:r);
}
// Same-election city chronicle transcribes the plains ballot's candidate register.
function annotateLegislative1989PR291Incumbent(rows,proof,raw,original){
 const fail=()=>{throw Error('1989教育团体现任证据不符')};
 const x=proof?.row,t=proof?.registration,e=original?.evidence?.find(z=>z.pr===291);
 const o=e?.roster?.find(z=>z.district==='教育團體'&&z.ballot==='5');
 if(proof?.schemaVersion!==1||proof.researchPR!==291||proof.researchHead!=='ac7bb56e960e1466e39229c12ab4f602cc8486d6'||proof.office!=='legislative'||proof.date!=='1989-12-02'||
 x?.district!=='教育團體'||x.electorate!=='occupation'||x.county!==null||x.number!==5||x.name!=='陳哲男'||x.votes!==9368||x.rawIncumbent!==true||x.previousRuntime!==null||x.incumbent!==true||x.printedOccupation!=='立法委員'||x.electedAsListed!==true||
 t?.sha256!=='03f31eecac791e7893968b33b4a37ce2d782f4a08dbe791f196743cfaead4ebd'||t.source!=='https://web.cec.gov.tw/api/file/88e03215-1d7c-4a0e-adbe-1b20481d5b3c.pdf'||t.page!==1||
 e?.head!==proof.researchHead||e.source?.sha256!==t.sha256||o?.name!==x.name||o.gender!=='男'||o.printed_public_office!=='立法委員'||o.physical_page!=='1'||o.staged_recommendation!=='中國國民黨'||o.party_evidence!=='explicit_recommendation'||
 !proof.independentCorroboration?.some(c=>c.url==='https://ppg.ly.gov.tw/ppg/publications/official-gazettes/78/56/01/details'&&c.actualOnlineText===true)||
 raw?.office!==proof.office||raw.year!==1989||raw.date!==proof.date)fail();
 const scopes=raw.contests.filter(c=>c.electorate===x.electorate&&c.district===x.district&&c.county===null),c=scopes[0]?.candidates?.find(c=>c.number===x.number);
 if(scopes.length!==1||scopes[0].candidates.length!==6||c?.name!==x.name||c.votes!==x.votes||c.incumbent!==true||c.nomination!=='中國國民黨'||c.gender!=='男'||c.elected_as_listed!==true)fail();
 const matches=rows.filter(r=>r.office===proof.office&&r.year===1989&&r.date===proof.date&&r.ballot===x.electorate&&r.district===x.district&&r.county===''&&r.number===x.number);
 if(matches.length!==1||matches[0].name!==x.name||matches[0].votes!==x.votes||matches[0].incumbent!==null||matches[0].elected!==null||matches[0].reportedElected!==true||matches[0].bulletinSource!==t.source||matches[0].bulletinRecommendation!=='中國國民黨'||matches[0].bulletinGender!=='男')fail();
 return rows.map(r=>r===matches[0]?{...r,incumbent:true,incumbentSource:t.source,sourceStatus:r.sourceStatus+'；当届公报职业栏明载立法委员，同年院会质询记录佐证'}:r);
}
function annotateLegislative1989PR96Incumbent(rows,proof,raw){
 const fail=()=>{throw Error('1989平地原住民现任证据不符')};
 const x=proof?.incumbent,t=proof?.sourceControls?.find(p=>p.printed_page===818),p=proof?.independentCorroboration;
 if(proof?.schemaVersion!==1||proof.researchPR!==96||proof.fixedHead!=='b00c657a0a14fc864ba6fda7c4c4e3c3af76c618'||proof.date!=='1989-12-02'||proof.office!=='legislative'||
 raw?.office!==proof.office||raw.year!==1989||raw.date!==proof.date||
 x?.electorate!=='plains'||x.district!=='平地山胞選舉區'||x.county!==null||x.number!==2||x.name!=='蔡中涵'||x.votes!==10947||x.previous!==null||x.value!==true||x.electedAsListed!==true||x.page!==818||x.exactPrintedProfession!=='立法委員'||
 t?.sha256!=='9950d9d1f5ac38dcb561b4cdad1b0e6fe3c41851524593f273b7713bb0bd45fe'||t.url!=='https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/0f610b50-3cab-487b-8429-7bbb33fbd7ab/84fc6e5b-38b6-476d-a778-7dbd829e356b.jpg'||
 p?.url!=='https://www.ly.gov.tw/EngPages/List.aspx?nodeid=1268'||p.sha256!=='288159a5bc9410209cb68d98e30d5df8713d21c8d5538a334e73544a74a9d5c7'||p.exactText!=='立法委員（連任五屆）')fail();
 const scopes=raw.contests.filter(c=>c.electorate===x.electorate&&c.district===x.district&&c.county===null);
 const c=scopes[0]?.candidates?.find(c=>c.number===x.number);
 if(scopes.length!==1||scopes[0].candidates.length!==5||c?.name!==x.name||c.votes!==x.votes||c.incumbent!==true||c.nomination!==null||c.elected_as_listed!==true)fail();
 const matches=rows.filter(r=>r.office===proof.office&&r.year===1989&&r.date===proof.date&&r.ballot===x.electorate&&r.district===x.district&&r.county===''&&r.number===x.number);
 if(matches.length!==1||matches[0].name!==x.name||matches[0].votes!==x.votes||matches[0].incumbent!==null||matches[0].elected!==null||matches[0].reportedElected!==true)fail();
 return rows.map(r=>r===matches[0]?{...r,incumbent:true,incumbentSource:t.url,sourceStatus:r.sourceStatus+'；当届公报名册市志转录明载现任，立法院履历佐证'}:r);
}
// The prior and subsequent terms of one exact same candidate are explicitly documented by the legislature.
function annotateLegislative1989PR295Incumbent(rows,raw){
 const proof=raw?.localResearch?.pr295IncumbencyEvidence;if(!proof)return rows;
 const fail=()=>{throw Error('1989原台中县刘松藩现任证据不符')},x=proof.incumbent,s=proof.sourceControls||[];
 if(proof.schemaVersion!==1||proof.researchPR!==295||proof.fixedHead!=='f8515481b5506ef53408d9bef0d1ca711fd862df'||proof.date!=='1989-12-02'||proof.office!=='legislative'||raw.office!=='legislative'||raw.year!==1989||raw.date!==proof.date||proof.taskId!=='35b9dc2eb5a099eebc39f09f'||x?.county!=='臺中縣'||x.district!=='臺灣省第六選舉區'||x.electorate!=='regional'||x.number!==4||x.name!=='劉松藩'||x.votes!==87946||x.previous!==null||x.value!==true||x.electedAsListed!==true||x.rawInitialWinnerNoticeAlreadyEstablished!==true||s.length!==5||s[0].url!=='https://aam.ly.gov.tw/PWFILE.do/59273'||s[0].sha256!=='796975979f8b207cc4184f0fbb7e24cc2bad7fcff27fd764ae9d0952ce7881b3'||s[0].bytes!==5138114||JSON.stringify(s[0].pages)!=='[34,37,177,178]'||s[1].url!=='https://aam.ly.gov.tw/PWFILE.do/58555'||s[1].sha256!=='26027140f79093d38520b634bee86396b45006f460b87915c3ce20da8c18a507'||s[1].bytes!==661986||JSON.stringify(s[1].pages)!=='[3]'||s[2].url!=='https://aam.ly.gov.tw/P000011_02.do/52'||s[2].textExcerpt!=='中華民國立法院第1屆（第1~6次增額立委）、第2、3、4、5屆立法委員'||s[3].url!=='https://aam.ly.gov.tw/P000061_02.do/92'||s[3].textExcerpt!=='從第一屆增額立開始到第五屆立委，總共32年立委資歷'||s[4].url!=='https://aam.ly.gov.tw/P000011_02.do/6'||s[4].textExcerpt!=='75年12月6日、78年12月2日舉行6次立法委員增額選舉')fail();
 const cs=raw.contests.filter(c=>c.electorate===x.electorate&&c.district===x.district&&c.county===x.county),c=cs[0]?.candidates.find(p=>p.number===4),m=rows.filter(r=>r.office===proof.office&&r.year===1989&&r.date===proof.date&&r.ballot===x.electorate&&r.district===x.district&&r.county===x.county&&r.number===x.number),winner=raw.localResearch.initialWinnerNotice?.rows?.find(r=>r.district===x.district&&r.number===x.number);
 if(cs.length!==1||cs[0].candidates.length!==12||!c||c.name!==x.name||c.votes!==x.votes||c.incumbent!==true||c.elected_as_listed!==true||c.nomination!==null||m.length!==1||m[0].name!==x.name||m[0].votes!==x.votes||m[0].incumbent!==null||m[0].elected!==null||m[0].reportedElected!==true||(raw.localResearch.initialWinnerNotice&&(winner?.name!==x.name||winner.votes!==x.votes||winner.initialElected!==true)))fail();
 return rows.map(r=>r===m[0]?{...r,incumbent:true,incumbentSource:s[0].url+'#page=177',sourceStatus:r.sourceStatus+'；立法院官方履历明确第一至第六次增额连续在任，1989年同年院会提案及前后任职佐证'}:r);
}
// Two explicit positive recommendations: the city chronicle names each sole
// party nominee and an independent same-election study corroborates candidacies.
// The city source transcribes the bulletin; it is not a signed registration image.
function annotateLegislative1989PR96Recommendations(rows,proof,raw){
 const fail=()=>{throw Error('1989新竹市两明确推荐证据不符')};
 const n=proof?.nominationEvidence,t=proof?.sourceControls?.find(p=>p.printed_page===817),a=n?.independentAcademic;
 if(proof?.schemaVersion!==1||proof.researchPR!==96||proof.fixedHead!=='b00c657a0a14fc864ba6fda7c4c4e3c3af76c618'||proof.date!=='1989-12-02'||proof.office!=='legislative'||raw?.office!==proof.office||raw.year!==1989||raw.date!==proof.date||
 n?.printedColumn!=='黨籍'||n.page!==817||n.printedNarrative!=='中國國民黨與民進黨各推薦一人參與選舉，其餘四位均屬無黨籍者'||
 t?.sha256!=='2b719d41e461e176afa755bd1263f74610e83add141ca24b2e65a9b6e8b839d2'||t.url!=='https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/fddc350e-8401-40db-9820-afdfb053776b/c9d3ee88-5f82-4a7b-aaa6-01600b9095ff.jpg'||
 a?.url!=='https://ntupoli.s3.amazonaws.com/wp-content/uploads/2014/07/finalP01322008.pdf#page=35'||a.sha256!=='92d4070818644b538783b9a48f6c49df4fee0757a694dcfd10ef32cf959733b6'||a.pdfPage!==35||
 JSON.stringify(n.rows?.map(c=>[c.number,c.name,c.party,c.previous,c.formalNomination]))!==JSON.stringify([[2,'蔡仁堅','民主進步黨',null,'民主進步黨'],[5,'許武勝','中國國民黨',null,'中國國民黨']]))fail();
 const district='臺灣省第十八選舉區',county='新竹市',scopes=raw.contests.filter(c=>c.electorate==='regional'&&c.district===district&&c.county===county);
 if(scopes.length!==1||scopes[0].candidates.length!==6||!scopes[0].candidates.filter(c=>![2,5].includes(c.number)).every(c=>c.nomination===null))fail();
 const reviews=new Map();
 for(const [i,entry] of n.rows.entries()){
  const c=scopes[0].candidates.find(c=>c.number===entry.number),m=rows.filter(r=>r.office===proof.office&&r.year===1989&&r.date===proof.date&&r.ballot==='regional'&&r.district===district&&r.county===county&&r.number===entry.number);
  if(!c||c.name!==entry.name||c.votes!==[52898,55174][i]||c.elected_as_listed!==[false,true][i]||c.nomination!==entry.formalNomination||m.length!==1||m[0].name!==c.name||m[0].votes!==c.votes||m[0].elected!==null||m[0].reportedElected!==c.elected_as_listed||m[0].bulletinRecommendation!=null)fail();
  reviews.set(m[0],entry);
 }
 return rows.map(r=>reviews.has(r)?{...r,bulletinRecommendation:reviews.get(r).formalNomination,nominationSource:t.url,nominationCorroboration:a.url,sourceStatus:r.sourceStatus+'；市志明载两党各推荐一人，独立同届研究互证（非签章公报）'}:r);
}
function assemblyLists(s){
 if(s.year===2005){
  const stats=g=>({national:true,partyVotes:valid(g.votes)?g.votes:null,partyShare:valid(g.votes)&&valid(s.national?.valid_votes)&&s.national.valid_votes>0?g.votes/s.national.valid_votes*100:null,partySeats:valid(g.seats)?g.seats:null,partyNominations:s.nominationRosterStatus==='final-gazette-transcribed-and-certified-winners-reconciled'&&Array.isArray(g.nominees)?g.nominees.length:null,partyVoteBasis:'party'});
  if(s.nominationRosterStatus==='final-gazette-transcribed-and-certified-winners-reconciled')return (s.lists||[]).flatMap(g=>g.nominees.map(p=>({office:'national-assembly',year:2005,routeYear:2005,ballot:'party',listCandidate:true,...stats(g),county:'',district:'正式提名名单',name:p.name,party:g.name,number:p.nominationRank,votes:null,share:null,elected:p.elected,incumbent:null,gender:p.gender,archiveOnly:false,sourceStatus:'最终公报提名与正式当选公告核对'})));
  return (s.lists||[]).flatMap(g=>(g.members||[]).filter(p=>text(p.name)).map(p=>({office:'national-assembly',year:2005,routeYear:2005,ballot:'party',listCandidate:true,...stats(g),county:'',district:'名单当选公告',name:p.name,party:g.name,number:p.nominationRank??null,votes:null,share:null,elected:true,incumbent:null,gender:p.genderMarker||null,archiveOnly:false,sourceStatus:'正式当选公告；最终提名顺序及原件仍需逐项核验'})));
 }
 const evidence=s.listEvidence?.groups||[];
 return (s.listGroups||[]).flatMap(g=>(g.candidates||[]).filter(p=>text(p.name)).map(p=>{
  const proof=evidence.find(e=>e.ballot===g.ballot&&e.party===g.party)?.checks?.find(e=>e.rank===p.rank&&e.stagedName===p.name&&e.nameDirectlyConfirmed===true);
  return {office:'national-assembly',year:1996,routeYear:1996,ballot:'party',listCandidate:true,county:'',district:g.ballot==='overseas'?'侨选代表':'不分区代表',name:p.name,party:g.party,number:p.rank??null,votes:null,share:null,elected:proof?yesno(proof.originalElected):null,incumbent:null,gender:proof?.gender||null,archiveOnly:true,sourceStatus:proof?'当届会议文本明确姓名及当选状态；最终公告待核':'旧制提名名录暂存，正式当选待核'};
 }));
}
// The 1991 inventory selects one source per legal district; do not merge duplicate mirrors.
const inventory1991='reports/history-expansion-national-assembly-1991-roster-inventory.json';
const minority1991='sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json';
function source1991(raw){return raw?.archive1991||raw}
function assemble1991(inventory,files){
 if(inventory?.office!=='national-assembly'||inventory.year!==1991||!Array.isArray(inventory.districts))throw Error('1991代表名录索引错误');
 const seen=new Set(),out=[];
 function add(d,county,ballot,official,path,expected){
  const key=JSON.stringify([ballot,county,d.number??null]);
  if(seen.has(key)||!Array.isArray(d.candidates)||d.candidates.length!==expected)throw Error('1991代表重复选区或名录与索引不符：'+key);
  seen.add(key);
  const total=d.statistics?.valid_votes;
  const ok=valid(total)&&total>0&&d.candidates.every(p=>valid(p.votes))&&d.candidates.reduce((n,p)=>n+p.votes,0)===total;
  for(const p of d.candidates){
   if(!text(p.name))throw Error('1991代表名录姓名缺失');
   const cancelled=p.eligibilityStatus==='reported-cancelled-before-voting-unverified';
   const recommendation=text(p.recommendedParty);
   const listed=text(p.printedParty||p.reportedParty||p.party);
   out.push({office:'national-assembly',year:1991,routeYear:1991,ballot,county,district:ballot==='regional'?(d.number==null?county:'第'+d.number+'选区'):ballot==='plains'?'平地少数民族':'山地少数民族',name:p.name,party:recommendation||listed,listedParty:!recommendation&&!!listed,number:valid(p.number)?p.number:null,votes:!cancelled&&valid(p.votes)?p.votes:null,share:!cancelled&&ok?p.votes/total*100:null,elected:official&&!cancelled?yesno(p.elected):null,reportedElected:yesno(p.elected),incumbent:official?yesno(p.incumbent):null,gender:official&&['男','女'].includes(p.gender)?p.gender:null,archiveOnly:true,statistics:d.statistics||null,sourcePath:path,sourceStatus:(official?'当届选委会原件；其余字段按原表保留':'二手票表；正式当选及推荐待核')+(cancelled?'；据报投票前撤销登记，资格待核，未列有效候选票':'')+(!ok?'；完整有效票或票数对账待核':'')});
  }
 }
 for(const x of inventory.districts){
  const raw=source1991(files[x.sourceFile]);
  if(raw?.office!=='national-assembly'||!Array.isArray(raw.districts))throw Error('1991代表来源不存在或类别错误：'+x.sourceFile);
  const date=raw.date||raw.electionDate;if(date!=='1991-12-21')throw Error('1991代表投票日期错误');
  const ds=raw.districts.filter(d=>(d.ballot||'regional')==='regional'&&(d.county||raw.county)===x.county&&(d.number??null)===(x.number??null));
  if(ds.length!==1)throw Error('1991代表选区与索引不符：'+x.county+' '+x.number);
  add(ds[0],x.county,'regional',x.sourceTier==='official-archive',x.sourceFile,x.rosterRows);
 }
 const m=source1991(files[minority1991]);
 if(m?.date!=='1991-12-21'||!Array.isArray(m.districts))throw Error('1991少数民族票表缺失');
 for(const ballot of ['plains','mountain']){
  const ds=m.districts.filter(d=>d.ballot===ballot);if(ds.length!==1)throw Error('1991少数民族选区重复或缺失');
  add(ds[0],'',ballot,false,minority1991,ds[0].candidates.length);
 }
 if(out.length!==inventory.totals.regionalRosterRows+inventory.totals.minorityRows)throw Error('1991代表名录总数与索引不符');
 return out;
}
// Official pre-election bulletins corroborate registration fields, not final
// eligibility, polling-day recommendation, votes, incumbency or elected status.
const bulletins1991=['east-islands','keelung-hsinchu-chiayi','miaoli-nantou-yunlin','taichung','taoyuan-changhua','tainan','pingtung-kaohsiung-city'].map(x=>'sources/history-expansion/research/1991-assembly-'+x+'-bulletins/evidence.json');
function annotateAssembly1991(rows,proofs){
 if(proofs.length!==bulletins1991.length)throw Error('1991代表公报批次缺失');
 const result=rows.map(r=>({...r})),seen=new Set();
 for(const [i,proof] of proofs.entries()){
  const sources=proof.official_bulletins||proof.sources;
  if(proof.schema_version!==1||!Array.isArray(proof.records)||proof.records.length!==[37,40,43,45,54,37,50][i]||!sources)throw Error('1991代表公报档案范围错误');
  for(const x of proof.records){
   const county=x.electorate==='regional'?(x.county||x.reporting_county):'',district=x.electorate==='regional'?(x.district_number==null?county:'第'+x.district_number+'选区'):x.electorate==='plains'?'平地少数民族':'山地少数民族';
   const name=x.name_as_printed||x.candidate_name,existing=x.existing_name||name,g=x.gender_as_printed||x.gender,src=sources[x.bulletin_source],rec=x.formal_recommendation_as_printed??x.recommended_party??null,printed=x.party_as_printed??x.party_raw??null;
   const matches=result.filter(r=>r.ballot===x.electorate&&r.county===county&&r.district===district&&r.number===x.ballot_number&&r.name===existing);
   if(x.office!=='national-assembly'||x.election_date!=='1991-12-21'||x.nature!=='regular'||matches.length!==1||!['男','女'].includes(g)||!src||!/^https:\/\//.test(src.url||'')||!(/^[a-f0-9]{64}$/).test(src.sha256||'')||seen.has(matches[0]))throw Error('1991代表公报逐人对应失败：'+name);
   const r=matches[0];seen.add(r);
   r.bulletinSourcePath=bulletins1991[i];r.bulletinSource=src.url;r.bulletinName=name;r.bulletinGender=g;r.recommendationAsPrinted=printed;r.bulletinRecommendation=rec;
   r.bulletinNameVariant=name!==existing;
   if(r.bulletinNameVariant){r.sourceStatus+='；公报名姓名异文，身份字段暂不合并';continue}
   if(r.gender&&r.gender!==g)throw Error('1991代表公报性别冲突：'+name);
   r.gender=g;
   const conflict=!!x.explicit_endorsement_conflicts_with_secondary_value||!!rec&&rec!==r.party;
   r.registrationRecommendationVerified=!!rec&&!conflict&&!x.needs_post_bulletin_eligibility_review;
   r.sourceStatus+='；当届公报登记性别已核'+(conflict?'；推荐与结果表异文，待裁定':r.registrationRecommendationVerified?'；登记推荐与表列党别一致':'；登记推荐原印另存')+(x.needs_post_bulletin_eligibility_review?'；刊后资格待核':'');
  }
 }
 return result;
}
// Exact, individually adjudicated initial-election fields; never promote a secondary archive as a whole.
const initialWinnerReview1991='sources/history-expansion/national-assembly-1991-initial-winner-runtime-review.json';
function annotateAssembly1991InitialWinners(rows,proof){
 if(proof?.schemaVersion!==1||proof.office!=='national-assembly'||proof.date!=='1991-12-21'||proof.ballot!=='regional'||proof.noticeDate!=='1991-12-28'||proof.noticeNumber!=='八十中選一字第三八一五七號'||proof.entries?.length!==43)throw Error('1991首次当选核验范围错误');
 const result=rows.map(r=>({...r})),seen=new Set(),counts={};
 for(const x of proof.entries){
  const city=['臺北市','高雄市'].includes(x.county),central=x.county==='臺中縣'&&x.district===3;
  if(!(city&&x.elected===true&&x.sourcePath==='sources/history-expansion/national-assembly-1991-taipei-kaohsiung-cities-secondary-staging.json'&&x.proofPath==='sources/history-expansion/national-assembly-1991-city-winner-review.json'||central&&[3,4].includes(x.number)&&x.elected===(x.number===3)&&x.sourcePath==='sources/history-expansion/national-assembly-1991-taoyuan-taichung-changhua-secondary-staging.json'&&x.proofPath==='sources/history-expansion/national-assembly-1991-central-winner-review.json')||!Number.isSafeInteger(x.votes))throw Error('1991首次当选核验键错误');
  const hits=result.filter(r=>r.ballot==='regional'&&r.county===x.county&&r.district==='第'+x.district+'选区'&&r.number===x.number&&r.name===x.name&&r.votes===x.votes&&r.sourcePath===x.sourcePath);
  if(hits.length!==1||seen.has(hits[0])||hits[0].elected!==null||hits[0].reportedElected!==x.elected||!hits[0].sourceStatus.startsWith('二手票表'))throw Error('1991首次当选核验不符：'+x.name);
  const r=hits[0];seen.add(r);counts[x.county]=(counts[x.county]||0)+1;r.elected=x.elected;r.initialElectedEvidence=x.proofPath;r.initialElectedNotice=proof.noticeNumber;r.sourceStatus=r.sourceStatus.replace('正式当选及推荐待核','首次当选公告逐人核验；正式推荐仍待核');
 }
 if(counts['臺北市']!==27||counts['高雄市']!==14||counts['臺中縣']!==2)throw Error('1991首次当选核验计数错误');
 return result;
}
function annotateAssembly1991Central169(rows,s){
 if(!s||s.researchHead!=='ff517bf72b373acff18f676221075c94ddd1ca09'||s.sourceSha256!=='a6bc1c0073cdd08521f45735bf06dcc9c2c631078917ea01ff880bd37d7f18bb'||s.entries?.length!==74||s.held?.length!==4)throw Error('1991中央首次当选补件口径错误');
 const out=rows.map(r=>({...r})),used=new Set(),counts={};
 const sources={
 'sources/history-expansion/national-assembly-1991-taoyuan-taichung-changhua-secondary-staging.json':36,
 'sources/history-expansion/national-assembly-1991-central-four-counties-secondary-staging.json':25,
 'sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json':7,
 'sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json':6};
 const allow={'sources/history-expansion/national-assembly-1991-central-winner-review.json':48,'sources/history-expansion/research/1991-assembly-gazette-winners-page49/evidence.json':23,'reports/research-handoffs/20261218-515-chiayi-initial-winners.json':3},e={};
 for(const x of s.entries){
  const label=x.district===null?x.county:'第'+x.district+'选区';
  if(!Object.hasOwn(sources,x.sourcePath)||!Object.hasOwn(allow,x.proofPath)||x.elected!==true||!Number.isInteger(x.number)||x.number<1||!Number.isSafeInteger(x.votes)||x.votes<=0||!(x.proofPath==='reports/research-handoffs/20261218-515-chiayi-initial-winners.json'?x.pdfPage===8&&x.county==='嘉義市'&&x.district===null:[3,4,5,6].includes(x.pdfPage))||x.printedPage!==x.pdfPage+46)throw Error('1991中央首次当选补件键错误');
  const hit=out.filter(r=>r.ballot==='regional'&&r.county===x.county&&r.district===label&&r.number===x.number&&r.name===x.name&&r.votes===x.votes&&r.sourcePath===x.sourcePath);
  if(hit.length!==1||used.has(hit[0])||hit[0].elected!==null||hit[0].reportedElected!==true||!hit[0].sourceStatus.startsWith('二手票表'))throw Error('1991中央首次当选补件核验不符：'+x.name);
  const r=hit[0];used.add(r);counts[x.sourcePath]=(counts[x.sourcePath]??0)+1;e[x.proofPath]=(e[x.proofPath]??0)+1;
  r.elected=true;r.initialElectedEvidence=x.proofPath;r.initialElectedNotice='八十中選一字第三八一五七號';r.sourceStatus=r.sourceStatus.replace('正式当选及推荐待核','首次当选公告逐人核验；正式推荐仍待核');
 }
 if(Object.entries(sources).some(([k,v])=>counts[k]!==v)||Object.entries(allow).some(([k,v])=>e[k]!==v))throw Error('1991中央首次当选补件计数错误');
 return out;
}
function annotateAssembly1991Central169Variants(rows,s){
 const v=s?.variantAdjudication, entries=v?.entries;
 const expected=[["桃園縣",3,3,"林熺厚",29772,"林厚",4,"sources/history-expansion/national-assembly-1991-taoyuan-taichung-changhua-secondary-staging.json","sources/history-expansion/research/1991-assembly-taoyuan-changhua-bulletins/evidence.json","9382dd0f455ee68aae1e6c606e92d2e5cf56f9912b119e10478ecc7e606a344a"],["臺中縣",3,5,"楊嘉猷",38472,"楊嘉猷",4,"sources/history-expansion/national-assembly-1991-taoyuan-taichung-changhua-secondary-staging.json","sources/history-expansion/research/1991-assembly-taichung-bulletins/evidence.json","800b4c2f7cf695b4a4f4933eae171f6e068fbe1a501cd599bc8d1c401cbbf3f3"],["臺中縣",4,2,"林金泗",37346,"林金洒",5,"sources/history-expansion/national-assembly-1991-taoyuan-taichung-changhua-secondary-staging.json","sources/history-expansion/research/1991-assembly-taichung-bulletins/evidence.json","7859438fb60a88fa09eb514206cd5df75f5b9df9bfd73375cd33f19caac38783"],["南投縣",1,5,"陳啟吉",39755,"陳啓吉",5,"sources/history-expansion/national-assembly-1991-central-four-counties-secondary-staging.json","sources/history-expansion/research/1991-assembly-miaoli-nantou-yunlin-bulletins/evidence.json","261f48045c637956b302d118109d4a98449254cdb06ddff6c19c5ee0858a27fa"]];
 if(v?.noticeSha256!=='a6bc1c0073cdd08521f45735bf06dcc9c2c631078917ea01ff880bd37d7f18bb'||v.originalImageReopened!==true||entries?.length!==4)throw Error('1991中央首次当选异文补件口径错误');
 const out=rows.map(r=>({...r})),seen=new Set();
 for(const x of entries){
  if(!expected.some(t=>JSON.stringify(t)===JSON.stringify([x.county,x.district,x.number,x.name,x.votes,x.announcementName,x.pdfPage,x.sourcePath,x.registrationPath,x.registrationSource?.sha256]))||x.elected!==true||x.registrationOriginalImageReopened!==true||x.printedPage!==x.pdfPage+46||x.proofPath!=='sources/history-expansion/national-assembly-1991-central-winner-review.json'||!s.held.some(h=>h.county===x.county&&h.n===x.district&&h.rosterName===x.name&&h.votes===x.votes))throw Error('1991中央首次当选异文补件键错误');
  const hit=out.filter(r=>r.ballot==='regional'&&r.county===x.county&&r.district==='第'+x.district+'选区'&&r.number===x.number&&r.name===x.name&&r.votes===x.votes&&r.sourcePath===x.sourcePath);
  if(hit.length!==1||seen.has(hit[0])||hit[0].elected!==null||hit[0].reportedElected!==true||!hit[0].sourceStatus.startsWith('二手票表'))throw Error('1991中央首次当选异文核验不符：'+x.name);
  const r=hit[0];seen.add(r);r.elected=true;r.initialElectedEvidence=x.proofPath;r.initialElectedNotice='八十中選一字第三八一五七號';r.sourceStatus=r.sourceStatus.replace('正式当选及推荐待核','首次当选公告逐人核验；正式推荐仍待核');
 }
 return out;
}
function annotateAssembly1991CityVariant170(rows,proof){
 const v=proof?.cityVariantAdjudication170,x=v?.entries?.[0];
 if(v?.researchHead!=='ee2b4bef683662308167a1b47c11c11053070f6a'||v?.noticeSha256!=='a6bc1c0073cdd08521f45735bf06dcc9c2c631078917ea01ff880bd37d7f18bb'||v.originalImageReopened!==true||v.entries?.length!==1||v.registrationDownloadedSHA256!=='93834a56d9c7525edfc040675e17d414b226a99e4ef0b160b1a0e613da32f32f'||!x||JSON.stringify([x.county,x.district,x.number,x.name,x.votes,x.announcementName,x.pdfPage,x.printedPage,x.sourcePath,x.proofPath,x.registrationPath,x.registrationSource?.sha256])!=="[\"臺北市\",1,2,\"曾憲棨\",38611,\"曾憲棨\",1,47,\"sources/history-expansion/national-assembly-1991-taipei-kaohsiung-cities-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-city-winner-review.json\",\"sources/history-expansion/research/1991-assembly-taipei-city-d1-d3-bulletins/evidence.json\",\"93834a56d9c7525edfc040675e17d414b226a99e4ef0b160b1a0e613da32f32f\"]"||x.elected!==true||x.registrationOriginalImageReopened!==true)throw Error('1991台北首次当选异文核验键错误');
 const out=rows.map(r=>({...r})),hit=out.filter(r=>r.ballot==='regional'&&r.county===x.county&&r.district==='第1选区'&&r.number===x.number&&r.name===x.name&&r.votes===x.votes&&r.sourcePath===x.sourcePath);
 if(hit.length!==1||hit[0].elected!==null||hit[0].reportedElected!==true||!hit[0].sourceStatus.startsWith('二手票表'))throw Error('1991台北首次当选异文核验不符');
 const r=hit[0];r.elected=true;r.initialElectedEvidence=x.proofPath;r.initialElectedNotice=proof.noticeNumber;r.sourceStatus=r.sourceStatus.replace('正式当选及推荐待核','首次当选公告逐人核验；正式推荐仍待核');return out;
}
const lienchiangInitialWinner1991='reports/research-handoffs/20261223-lienchiang1991-original-winners.json';
function annotateAssembly1991Lienchiang(rows,p){
 const expected=[[1,'劉秋貴',309,'男','無',false],[2,'楊綏生',1276,'男','中國國民黨推薦',true],[3,'王慈官',830,'男','中國國民黨推薦',true]];
 if(!p||p.schemaVersion!==1||p.office!=='national-assembly'||p.date!=='1991-12-21'||p.county!=='連江縣'||p.ballot!=='regional'||p.seats!==2||p.noticeDate!=='1991-12-28'||p.noticeNumber!=='八十中選一字第三八一五七號'||p.source?.sha256!=='a6bc1c0073cdd08521f45735bf06dcc9c2c631078917ea01ff880bd37d7f18bb'||p.source.pdfPage!==8||p.source.printedPage!==54||p.source.originalImageReopenedByReviewer!==true||p.registration?.sha256!=='4e71671099c305f0673842c8ae213c293f8047a29eff7f0661e6b23e7c962d16'||p.registration.registered!==3||p.records?.length!==3||!expected.every((t,i)=>JSON.stringify(t)===JSON.stringify([p.records[i].number,p.records[i].name,p.records[i].votes,p.records[i].gender,p.records[i].registrationRawParty,p.records[i].elected])))throw Error('1991连江首次当选原件范围不符');

 const out=rows.map(r=>({...r})),cohort=out.filter(r=>r.ballot==='regional'&&r.county==='連江縣'&&r.district==='連江縣');
 if(cohort.length!==3)throw Error('1991连江登记名册不完整');
 for(const x of p.records){const r=cohort.find(r=>r.number===x.number&&r.name===x.name&&r.votes===x.votes&&r.gender===x.gender&&r.recommendationAsPrinted===x.registrationRawParty);
 if(!r||r.elected!==null||r.reportedElected!==x.elected)throw Error('1991连江首次当选核验不符：'+x.name);r.elected=x.elected;r.initialElectedEvidence=lienchiangInitialWinner1991;r.initialElectedNotice=p.noticeNumber;r.sourceStatus+='；当届登记全名册与首次当选公告印54页逐人核验';}
 return out;
}
function annotateAssembly1991Southeast168(rows,s){
 if(!s||s.researchHead!=="712fd1ace3c405b4f50a1587bc6094f6a7f369e1"||s.source?.sha256!=="a6bc1c0073cdd08521f45735bf06dcc9c2c631078917ea01ff880bd37d7f18bb"||s.noticeNumber!=='八十中選一字第三八一五七號'||s.entries?.length!==50||Object.keys(s.held||{}).length!==6)throw Error('1991东南首次当选补件口径错误');
 const keys=new Set(["[\"regional\",\"臺南縣\",\"第2选区\",7,\"謝文彬\",40829,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",6,52]","[\"regional\",\"臺南縣\",\"第2选区\",4,\"李宗藩\",36823,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",6,52]","[\"regional\",\"臺南縣\",\"第2选区\",5,\"黃來鎰\",32894,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",6,52]","[\"regional\",\"臺南縣\",\"第2选区\",9,\"王振廷\",30664,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",6,52]","[\"regional\",\"屏東縣\",\"第1选区\",9,\"伍澤元\",47262,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",7,53]","[\"regional\",\"屏東縣\",\"第1选区\",4,\"蘇明南\",30737,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",7,53]","[\"regional\",\"屏東縣\",\"第1选区\",1,\"林淵熙\",29588,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",7,53]","[\"regional\",\"屏東縣\",\"第1选区\",7,\"邱子正\",28776,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",7,53]","[\"regional\",\"屏東縣\",\"第1选区\",10,\"李增昌\",23247,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",7,53]","[\"regional\",\"屏東縣\",\"第2选区\",2,\"陳義雄\",28330,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",7,53]","[\"regional\",\"屏東縣\",\"第2选区\",1,\"徐炳豐\",28074,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",7,53]","[\"regional\",\"屏東縣\",\"第2选区\",7,\"廖婉汝\",26895,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",7,53]","[\"regional\",\"臺東縣\",\"臺東縣\",2,\"蘇玉龍\",20011,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"臺東縣\",\"臺東縣\",5,\"賴坤成\",18259,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"臺東縣\",\"臺東縣\",3,\"唐明超\",14944,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"花蓮縣\",\"花蓮縣\",1,\"陳清水\",22433,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"花蓮縣\",\"花蓮縣\",10,\"虞會璋\",22282,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"花蓮縣\",\"花蓮縣\",4,\"蔡運煌\",18194,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"花蓮縣\",\"花蓮縣\",8,\"張福興\",15966,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"澎湖縣\",\"澎湖縣\",3,\"鄭光博\",15201,\"sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"澎湖縣\",\"澎湖縣\",4,\"吳萬等\",14770,\"sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"基隆市\",\"基隆市\",8,\"王拓\",34463,\"sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"基隆市\",\"基隆市\",2,\"楊思勤\",32972,\"sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"基隆市\",\"基隆市\",1,\"陳亦文\",30624,\"sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"基隆市\",\"基隆市\",4,\"柯水源\",29738,\"sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"新竹市\",\"新竹市\",3,\"蔡仁堅\",40309,\"sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"新竹市\",\"新竹市\",4,\"張一熙\",36275,\"sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"新竹市\",\"新竹市\",5,\"任富勇\",20138,\"sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"新竹市\",\"新竹市\",2,\"呂學樟\",18395,\"sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",7,53]","[\"regional\",\"臺中市\",\"第1选区\",4,\"林俊義\",31712,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺中市\",\"第1选区\",5,\"朱麗玲\",26338,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺中市\",\"第1选区\",7,\"林國華\",25345,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺中市\",\"第1选区\",8,\"張光輝\",24483,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺中市\",\"第1选区\",2,\"許榮淑\",23857,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺中市\",\"第2选区\",3,\"黃顯洲\",40551,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺中市\",\"第2选区\",1,\"廖文章\",37096,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺中市\",\"第2选区\",2,\"余松俊\",30345,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺南市\",\"第1选区\",8,\"杜振榮\",29699,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺南市\",\"第1选区\",5,\"黃昭凱\",26645,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺南市\",\"第2选区\",6,\"吳再福\",33312,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺南市\",\"第2选区\",2,\"劉偉達\",28945,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"臺南市\",\"第2选区\",3,\"蔡文斌\",27194,\"sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-south-winner-review.json\",8,54]","[\"regional\",\"金門縣\",\"金門縣\",3,\"陳允火\",5921,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",8,54]","[\"regional\",\"金門縣\",\"金門縣\",4,\"楊肅元\",5139,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",8,54]","[\"plains\",\"\",\"平地少数民族\",2,\"林榮輝\",16935,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",8,54]","[\"plains\",\"\",\"平地少数民族\",3,\"林正二\",13343,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",8,54]","[\"plains\",\"\",\"平地少数民族\",4,\"林忠信\",8010,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",8,54]","[\"mountain\",\"\",\"山地少数民族\",5,\"陳正德\",19436,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",9,55]","[\"mountain\",\"\",\"山地少数民族\",1,\"江吉明\",17006,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",9,55]","[\"mountain\",\"\",\"山地少数民族\",3,\"翁文德\",14859,\"sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json\",\"sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json\",9,55]"]),out=rows.map(r=>({...r}));
 for(const x of s.entries){
  const k=JSON.stringify([x.ballot,x.county,x.district,x.number,x.name,x.votes,x.sourcePath,x.proofPath,x.pdfPage,x.printedPage]);
  if(x.elected!==true||!keys.delete(k))throw Error('1991东南首次当选补件键错误');
  const hit=out.filter(r=>r.ballot===x.ballot&&r.county===x.county&&r.district===x.district&&r.number===x.number&&r.name===x.name&&r.votes===x.votes&&r.sourcePath===x.sourcePath);
  if(hit.length!==1||hit[0].elected!==null||hit[0].reportedElected!==true||!hit[0].sourceStatus.includes('正式当选及推荐待核'))throw Error('1991东南首次当选补件核验不符：'+x.name);
  const r=hit[0];r.elected=true;r.initialElectedEvidence=x.proofPath;r.initialElectedNotice=s.noticeNumber;r.sourceStatus=r.sourceStatus.replace('正式当选及推荐待核','首次当选公告逐人核验；正式推荐仍待核');
 }
 if(keys.size)throw Error('1991东南首次当选补件计数错误');
 return out;
}
async function load1991(fetcher=root.fetch){
 const read=async path=>{const res=await fetcher(path,{cache:'no-cache'});if(!res.ok)throw Error('1991代表档案读取失败：'+path);return res.json()};
 const inventory=await read(inventory1991);
 const paths=[...new Set([...(inventory.districts||[]).map(d=>d.sourceFile),minority1991])];
 if(paths.some(p=>typeof p!=='string'||!/^sources\/history-expansion\/national-assembly-[a-z0-9-]+\.json$/.test(p)))throw Error('1991代表来源路径错误');
 const files=Object.fromEntries(await Promise.all(paths.map(async p=>[p,await read(p)])));
 const rows=annotateAssembly1991(assemble1991(inventory,files),await Promise.all(bulletins1991.map(read)));
 const proof=await read(initialWinnerReview1991), certified=annotateAssembly1991InitialWinners(rows,proof);
 const final=annotateAssembly1991Lienchiang(proof.centralSupplement169?annotateAssembly1991CityVariant170(annotateAssembly1991Central169Variants(annotateAssembly1991Central169(certified,proof.centralSupplement169),proof.centralSupplement169),proof):certified,await read(lienchiangInitialWinner1991));
 return annotateAssembly1991Southeast168(final,await read("sources/history-expansion/research/1991-assembly-original-elected-south-east/runtime-adoption-review.json"));
}
function years(office,published2026=false){const base=catalog.mapYears(office,published2026);return office==='council'?[1989,1990,...base]:office==='township'?[1990,...base]:office==='national-assembly'?[1991,...base]:office==='mayor'||Object.hasOwn(stagePaths,office+'|1989')?[1989,...base]:base}
async function snapshot(office,year){
 if(office==='governor')return root.HistoryGovernor.load(year);
 if(office==='provincial-council')return root.HistoryProvincialCouncil.workspaceSnapshot(await root.HistoryProvincialCouncil.load(year),root.simplify||String);
 if(office==='national-assembly')return year===1996?root.HistoryAssembly1996.workspaceSnapshot(await root.HistoryAssembly1996.load(),root.simplify||String):root.HistoryNationalAssembly.workspaceSnapshot(await root.HistoryNationalAssembly.load(year));
 return root.HistoryQuery.snapshot(office,year);
}
// One legal constituency: use the reconciled national totals shared with search.
function nationalCandidateRecords(local,nationalRows){
 if(!nationalRows.length)throw Error('全区候选人总票表未能对账');
 return nationalRows.map(r=>{
  const matches=local.filter(p=>String(p.number)===String(r.number)&&p.name===r.name);
  const common=k=>matches.length&&matches.every(p=>p[k]===matches[0][k])?matches[0][k]??null:null;
  return {...r,date:validPollingDate(r.date)||common('date'),county:'',district:'所有县市汇总',reportingCounties:[...new Set(matches.map(p=>p.county).filter(Boolean))],incumbent:common('incumbent'),evidence:common('evidence'),evidenceMethod:common('evidenceMethod'),sourceStatus:'全区总票表；核验见完整度'};
 });
}
async function undatedRecords(office,year){
 if(office==='council'&&[1989,1990].includes(year)||office==='township'&&year===1990)return (await root.HistoryEarlyLocalArchive.load(office,year)).filter(p=>!p.nameUnclear);
 if(office==='national-assembly'&&year===1991)return load1991();
 if(office==='provincial-council'&&year===1989)return root.HistoryEarlySeatMap.loadProvincial();
 if(office==='mayor'&&year===1989){const c=await root.HistoryCoverage.loadEarlyLocalCoverage(office,year,typeof simplify==='function'?simplify:String);return root.HistoryEarlyMayorMap.records(c.all.earlyMayor1989,typeof simplify==='function'?simplify:String)}
 const source=stagePaths[office+'|'+year];if(source){const res=await root.fetch(source,{cache:'no-cache'});if(!res.ok)throw Error('历史档案读取失败');const raw=await res.json();const rows=stagedRecords(raw,office,year);if(office==='legislative'&&year===1989){const p=await root.fetch('sources/history-expansion/legislative-1989-yilan-official-text.json',{cache:'no-cache'});if(!p.ok)throw Error('宜兰民代文字档案读取失败');let contextual=annotateLegislative1989(rows,await p.json());try{const e=await root.fetch('assets/legislative-1989-bulletin-metadata-176.json',{cache:'no-cache'});if(e.ok)contextual=annotateLegislative1989Bulletins(contextual,await e.json(),raw)}catch{/* preserve the existing archive view */}try{const e=await root.fetch('reports/research-handoffs/20261224-pr294-scope-replay/review.json',{cache:'no-cache'});if(e.ok)contextual=annotateLegislative1989PR294Incumbent(contextual,await e.json(),raw)}catch{/* do not promote unpinned incumbent evidence */}try{const e=await root.fetch('sources/history-expansion/research/1989-legislative-hsinchu-city/20261225-incumbent-replay.json',{cache:'no-cache'});if(e.ok){const proof=await e.json();contextual=annotateLegislative1989PR96Incumbent(contextual,proof,raw);contextual=annotateLegislative1989PR96Recommendations(contextual,proof,raw)}}catch{/* preserve unknown field on missing or invalid proof */}try{const [e,o]=await Promise.all([root.fetch("reports/research-handoffs/20261226-pr291-chen-incumbent-runtime-proof.json",{cache:'no-cache'}),root.fetch('reports/research-handoffs/20261207-legislative1989-registration-291-292.json',{cache:'no-cache'})]);if(e.ok&&o.ok)contextual=annotateLegislative1989PR291Incumbent(contextual,await e.json(),raw,await o.json())}catch{/* preserve unknown on missing evidence */}try{contextual=annotateLegislative1989PR295Incumbent(contextual,raw)}catch{/* preserve unknown on invalid continuous-service proof */}try{return annotateLegislative1989InitialWinners(contextual,raw)}catch{/* do not change fields when the notice fails strict original matching */return contextual}}return rows}
 const s=await snapshot(office,year),core=root.HistoryObservationCore;
 let rows=core.candidateRecords(s,office);
 if(office==='president')return withPollingDates(nationalCandidateRecords(withPollingDates(rows,office,year,s),root.HistoryDiscovery.presidentSearchRecords(s)),office,year,s);
 if(office==='governor')rows=rows.map(r=>({...r,county:'',district:'台湾省',sourceStatus:'全省法定选区'}));
 if(office==='provincial-council'||office==='national-assembly')rows=rows.map(r=>({...r,archiveOnly:r.ballot!=='regional',sourceStatus:'已收录结果；独立来源核验见完整度'}));
 if(office==='national-assembly')rows.push(...assemblyLists(s));
 if(office==='legislative'){
  rows=rows.map(r=>['plains','mountain'].includes(r.ballot)?{...r,national:true,county:'',district:'所有县市汇总',reportingCounties:[...new Set((s.rows||[]).filter(p=>p.level==='county'&&p.electorate===r.ballot&&String(p.number)===String(r.number)&&p.name===r.name).map(p=>p.county).filter(Boolean))]}:r);
  rows.push(...core.listCandidateRecords(root.HistoryLegislativeParty.build(year,s),root.HistoryLegislativeParty.nominationCount(year)));
 }
 return withPollingDates(rows,office,year,s);
}
async function records(office,year){return withPollingDates(await undatedRecords(office,year),office,year)}
const api={years,withPollingDates,validPollingDate,candidateDateLabel,nationalCandidateRecords,stagedRecords,annotateLegislative1989,annotateLegislative1989Bulletins,annotateLegislative1989InitialWinners,annotateLegislative1989PR294Incumbent,annotateLegislative1989PR291Incumbent,annotateLegislative1989PR96Incumbent,annotateLegislative1989PR96Recommendations,annotateLegislative1989PR295Incumbent,assemblyLists,assemble1991,annotateAssembly1991,load1991,records,offices:catalog.offices};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryCandidateArchive=api;
})(typeof globalThis!=='undefined'?globalThis:this);
