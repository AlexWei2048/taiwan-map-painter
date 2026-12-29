/* County-level historical seat archive; no reconstructed legal district boundaries. */
(function(root){
'use strict';
const norm=v=>String(v??'').trim().replaceAll('臺','台').replaceAll('縣','县').replaceAll('黨','党').replaceAll('無','无').replaceAll('選','选').replaceAll('區','区');
const safe=v=>Number.isSafeInteger(v)&&v>=0;
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
function provincial(raw,proofs=[],normalize=norm){
 if(raw?.office!=='provincial-council'||raw.year!==1989||raw.date!=='1989-12-02'||!Array.isArray(raw.contests))throw Error('1989省议员档案识别错误');
 const matched=new Map();
 for(const p of proofs){
  if(!p?.county||!Array.isArray(p.candidates))throw Error('省议员核验资料范围错误');
  const c=raw.contests.find(x=>x.electorate==='regional'&&x.county===p.county);
  if(!c||p.candidates.length!==c.candidates.length)throw Error('省议员原表名录不符');
  for(const a of p.candidates){
   const b=c.candidates.find(x=>x.number===a.number&&x.name===a.name&&x.votes===a.votes);
   if(!b||typeof a.elected!=='boolean'||a.elected!==b.elected)throw Error('省议员原表结果不符：'+a.name);
   matched.set(JSON.stringify([c.district,b.number]),a);
  }
 }
 const seen=new Set();
 return raw.contests.flatMap(c=>{
  if(seen.has(c.district)||!Array.isArray(c.candidates)||!safe(c.sourceSeats)||c.candidates.filter(p=>p.elected===true).length!==c.sourceSeats||sum(c.candidates,p=>p.votes)!==c.statistics?.valid_votes)throw Error('省议员选区票数或席次档案不符');
  seen.add(c.district);
  return c.candidates.map(p=>{
   const a=matched.get(JSON.stringify([c.district,p.number]));
   return {office:'provincial-council',year:1989,county:normalize(c.county),district:normalize(c.district),ballot:c.electorate,name:normalize(p.name),number:p.number,party:normalize(p.party_as_listed),listedParty:true,votes:p.votes,share:c.statistics.valid_votes>0?p.votes/c.statistics.valid_votes*100:null,elected:a?a.elected:null,reportedElected:p.elected,gender:a?.gender||null,statistics:c.statistics||null,sourceStatus:a?'原件核实姓名、票数及当选；推荐政党仍按表列':'二手票表，正式当选及推荐待核',archiveOnly:true};
  });
 });
}
function townKey(county,town,normalize=norm){const c=normalize(county),t=normalize(town).replace(/[乡鄉镇鎮市区區]$/u,'');return c+'|'+t}
function model(records,office,normalize=norm){
 const counties=new Map(),special=new Map(),seen=new Set();
 for(const r of records){
  if(r.office!==office||!r.name)throw Error('历史席次名录类别错误');
  const county=normalize(r.county),district=normalize(r.district),ballot=r.ballot;
  if(ballot==='regional'&&!county)throw Error('区域候选人缺少县市');
  const id=JSON.stringify([ballot,county,district,r.number===null&&r.unknownNumberEvidence?r.name:r.number]);if(seen.has(id))throw Error('历史席次名录重复：'+id);seen.add(id);
  const local=office==='council'||office==='township',town=office==='township',mapped=local||ballot==='regional';
  const groups=mapped?counties:special,key=town?townKey(county,district,normalize):mapped?county:ballot+'|'+district;
  if(!groups.has(key))groups.set(key,{name:town?county+' · '+district:mapped?county:district,ballot:mapped?'regional':ballot,geographicKey:town?key:null,rows:[]});
  groups.get(key).rows.push({...r,county,district,party:normalize(r.party)});
 }
 function group(g){
  const winners=g.rows.filter(r=>r.elected===true||r.elected===null&&r.reportedElected===true);
  const tally=new Map();
  for(const r of winners){const k=r.party||'政党待核',p=tally.get(k)||{party:k,seats:0,confirmed:0,confirmedParty:0};p.seats++;if(r.elected===true)p.confirmed++;if(r.elected===true&&!r.listedParty&&r.party)p.confirmedParty++;tally.set(k,p)}
  const parties=[...tally.values()].sort((a,b)=>b.seats-a.seats||a.party.localeCompare(b.party,'zh-CN')),max=parties[0]?.seats??0;
  return {...g,members:g.geographicKey?[g.geographicKey]:g.ballot==='regional'?g.name.split(/[、，,]/).map(s=>s.trim()).filter(Boolean):[],districts:new Set(g.rows.map(r=>r.district)).size,seats:winners.length,confirmed:winners.filter(r=>r.elected===true).length,confirmedParty:sum(parties,p=>p.confirmedParty),parties,leaders:parties.filter(p=>p.seats===max).map(p=>p.party)};
 }
 return {counties:[...counties.values()].map(group),special:[...special.values()].map(group)};
}
// A joint legal constituency can cover several counties. Associate each polygon
// with the same result group; never copy the group's votes or seats into totals.
function groupDisplayName(g){return g.members.length>1&&g.members.map(v=>norm(v).replaceAll('門','门').replaceAll('連','连')).sort().join('、')===['连江县','金门县'].sort().join('、')?'金门、马祖（共同选区）':g.name}
function geographicLookup(m){
 const lookup=new Map();
 for(const g of m.counties)for(const county of g.members){
  if(lookup.has(county))throw Error('区域档案县市重复归属：'+county);
  lookup.set(county,g);
 }
 return lookup;
}
// Reuse the already archived, individually matched evidence. The original
// legal district rows remain the only source of totals; local minority votes
// are never added to them, and registration evidence is not a final result.
// CEC initial-winner gazette: keep the original vote variant isolated, accept exact rows only.
function provincialInitialWinners(raw,rows){
 const p=raw?.localResearch?.initialWinnerNotice;if(!p)return rows;
 const fail=()=>{throw Error('1989省议员首次当选公告核验不符')};
 if(raw.office!=='provincial-council'||raw.date!=='1989-12-02'||p.schemaVersion!==1||p.office!==raw.office||p.pollingDate!==raw.date||p.noticeDate!=='1989-12-09'||p.noticeNumber!=='七十八中選一字第二七八二九號'||p.source?.catalogId!=='D8904193'||p.source.sha256!=='5090aa30b65c07e939bb9a3fe1d2defa39f3587de33185f74997c43df24ed6b6'||p.source.originalImageReviewed!==true||p.rows?.length!==77||p.sourceDistrictSequence?.length!==24)fail();
 const sequence=p.sourceDistrictSequence.flatMap(([district,count])=>Array(count).fill(district)),keys=new Map(),seen=new Set(),counts=new Map();
 if(sequence.length!==77||new Set(p.sourceDistrictSequence.map(x=>x[0])).size!==24)fail();
 for(const [i,x] of p.rows.entries()){
  const c=raw.contests.find(c=>c.district===x.district&&c.electorate===x.ballot&&(c.county||'')===x.county),v=c?.candidates.find(v=>v.name===x.name&&v.number===x.number),k=JSON.stringify([norm(x.district),x.number]);
  const page=i<18?1:i<42?2:i<66?3:4;
  if(!v||v.votes!==x.stagingVotes||x.initialElected!==true||v.elected!==true||!['男','女'].includes(x.gender)||x.district!==sequence[i]||x.pdfPage!==page||x.printedPage!==page+5||seen.has(k))fail();
  seen.add(k);counts.set(c.district,(counts.get(c.district)||0)+1);
  if(!x.accepted){if(x.name!=='曾華德'||x.ballot!=='mountain'||x.votes!==20567||x.stagingVotes!==20575||x.number!==5)fail();continue}
  if(x.votes!==v.votes)fail();keys.set(k,x);
 }
 if(keys.size!==76||raw.contests.some(c=>counts.get(c.district)!==c.sourceSeats))fail();
 let matched=0;
 const output=rows.map(r=>{const x=keys.get(JSON.stringify([r.district,r.number]));if(!x)return r;
  if(r.name!==norm(x.name)||r.county!==norm(x.county)||r.ballot!==x.ballot||r.votes!==x.votes||r.reportedElected!==true||r.elected===false||r.gender!=null&&r.gender!==x.gender)fail();
  matched++;
  return {...r,elected:true,gender:x.gender,initialElectedEvidence:p.source.url,initialElectedNotice:p.noticeNumber,sourceStatus:r.sourceStatus+'；初次当选公告及性别原印已核，其他字段原有口径保留'};
 });
 if(matched!==76)fail();
 return output;
}
function provincialEvidence(raw,k,y,t,b,h){
 const a=y.records.find(x=>x.date==='1989-12-02'&&x.nature==='regular'&&x.ballotType==='regional');
 if(k.office!=='provincial-council'||k.date!=='1989-12-02'||!a||
    t.office!=='provincial-council'||t.date!=='1989-12-02'||t.county!=='臺北縣'||t.source?.imageVerified!==true||
    b.date!=='1989-12-02'||b.county!=='臺北縣'||b.source?.kind!=='pre-election-bulletin'||
    h.office!=='provincial-council'||h.pollingDate!=='1989-12-02'||h.county!=='新竹市')throw Error('省议员逐人原件范围错误');
 const rows=provincial(raw,[{county:k.county,candidates:k.regional.verifiedCandidates},{county:a.county,candidates:a.candidates}]);
 const find=(district,x)=>{const rs=rows.filter(r=>r.district===norm(district)&&r.number===x.number&&r.name===norm(x.name));if(rs.length!==1)throw Error('省议员身份逐人对应失败：'+x.name);return rs[0]};
 const gender=(r,g)=>{if(!['男','女'].includes(g)||r.gender&&r.gender!==g)throw Error('省议员性别证据冲突：'+r.name);r.gender=g};
 const note=(r,s)=>{r.sourceStatus+='；'+s};
 const recommendation=(r,v)=>{if(typeof v!=='string'||!v||v==='無')throw Error('推荐证据无效');r.reportedParty=r.party;r.party=norm(v);r.listedParty=false};
 const taipei=b.provincialCouncil?.regional,north=b.provincialCouncil?.plainsNorth;
 if(taipei?.length!==19||north?.length!==2||t.regional?.candidates?.length!==19)throw Error('台北县省议员公报名录不符');
 for(const [district,ps] of [['臺北縣',taipei],['平地山胞（北區）',north]]){
  for(const x of ps){const r=find(district,x);gender(r,x.gender);if(x.nomination){if(x.nomination!==x.partyAsPrinted)throw Error('公报推荐栏不符');recommendation(r,x.nomination)}
   r.recommendationAsPrinted=x.partyAsPrinted??null;r.registrationRecommendationVerified=!!x.nomination;
   note(r,'原台北县公报核实登记性别及原印党籍／推荐栏'+(x.nomination?'，明确登记推荐':'，未推断正式推荐'));
   if(district==='臺北縣'){const z=t.regional.candidates.find(p=>p.number===x.number&&p.name===x.name);if(!z||z.votes!==r.votes)throw Error('台北县原票表不符');r.votesVerified=true;note(r,'原台北县原件核实县级候选人得票，正式当选仍待核')}
  }
 }
 for(const x of a.candidates){const r=find(a.county,x);if(r.votes!==x.votes||r.elected!==x.elected)throw Error('宜兰原件票表不符');r.votesVerified=true;r.recommendationAsPrinted=x.party??null;if(x.party&&x.party!=='無'){recommendation(r,x.party)}else if(x.party==='無'){r.reportedParty=r.party;r.party='无党籍';r.listedParty=false}r.sourceStatus='宜兰原件核实姓名、票数、性别、当选及推荐栏（原印无为无推荐）'}
 for(const g of k.minority?.districts||[]){for(const x of g.candidates){const r=find(g.district,x);if(!safe(x.countyVotes)||x.countyVotes>r.votes)throw Error('高雄县少数民族地方票不符');gender(r,x.gender);note(r,'高雄县地方原表核实性别，地方票不计入全区总票')}}
 if(h.groups?.length!==3)throw Error('新竹市省议员档案范围错误');
 for(const g of h.groups){if(!['legal_regional_contest','county_reporting_only'].includes(g.geographic_role)||g.roster?.length!==g.votes?.length)throw Error('新竹市票种范围错误');
  for(const x of g.roster){const r=find(g.legal_district,x),v=g.votes.find(p=>p.number===x.number&&p.name===x.name);if(!v||v.gender!==x.gender||!safe(v.votes)||v.votes>r.votes)throw Error('新竹市逐人证据不符');gender(r,x.gender);
   if(g.geographic_role==='legal_regional_contest'){if(v.votes!==r.votes||v.printedElected!==r.reportedElected)throw Error('新竹市区域票表不符');r.votesVerified=true;
    // The two explicit 否 entries in table 3-4 are independent of the winner notice.
    const expected=[['張蔡美',85391,true],['吳漢奇',3364,false],['魏秀珍',45941,false]][x.number-1];
    if(g.legal_district!=='新竹市'||g.ballot!=='regional'||g.votes.length!==3||
       h.sources?.chronicle_870?.sha256!=='1121d5bf0a5f38af51a27fec51d9037be1fb8438fe84a56ed18bfadc9e4810f6'||
       v.sourceKey!=='chronicle_870'||v.printedPage!==870||!expected||
       v.name!==expected[0]||v.votes!==expected[1]||v.printedElected!==expected[2])throw Error('新竹市志表3-4票表或当选栏不符');
    if(v.printedElected===false)r.elected=false;
    r.sourceStatus='《续修新竹市志》第870页表3-4逐人核对得票与当选栏，正式推荐另核'}else {if(v.printedElected!==null)throw Error('新竹市地方票不得确认全区当选');note(r,'市志地方票核实性别；不推断全区当选')}
   r.chronicleRecommendationAsPrinted=x.results_recommendation_as_printed??null;
  }
 }
 return provincialInitialWinners(raw,rows);
}
async function loadProvincial(fetcher=root.fetch){
 const read=async name=>{const r=await fetcher('sources/history-expansion/'+name+'.json',{cache:'no-cache'});if(!r.ok)throw Error('省议员档案读取失败：'+name);return r.json()};
 const [raw,k,y,t,b,h]=await Promise.all(['provincial-council-1989-secondary-staging','provincial-council-kaohsiung-1989-official','provincial-council-yilan-1989-1998-official','provincial-council-taipei-1989-official','taipei-1989-provincial-mayor-bulletin','provincial-council-1989-hsinchu-city-reporting'].map(read));
 return provincialEvidence(raw,k,y,t,b,h);
}
// The coverage audit has already checked source and statutory inputs.
// Match each shared county group to the legal regional result, never a polygon
// or the individual candidate. List totals stay separate from personal votes.
function assemblySummary(m,quota,lists,normalize=norm){
 if(!quota||!lists||quota.year!==1991||quota.regional?.length!==25||lists.groups?.length!==8||lists.officialRosterVerified!==false)throw Error('1991代表配额及名单汇总尚未载入');
 const byCounty=new Map();
 for(const q of quota.regional){
  const raw=q.group_id?.split(':').at(-1),key=normalize(raw),g=m.counties.find(g=>g.name===key);
  if(!raw||!g||byCounty.has(key)||q.seats!==g.seats||q.districts?.length!==g.districts||q.shared_across_districts!==(g.districts>1)||q.shared_across_districts&&q.districts.some(d=>d.reserved_seats!==null))throw Error('1991县市共享组与席次不符：'+key);
  byCounty.set(key,q);
 }
 if(m.counties.length!==25||sum(m.counties,g=>g.seats)!==219||sum(m.special,g=>g.seats)!==6||sum([...byCounty.values()],q=>q.reserved_seats??q.provisional_reserved_seats)!==19||sum([...byCounty.values()],q=>q.reserved_seats??0)!==19||[...byCounty.values()].some(q=>q.reserved_seats===null))throw Error('1991区域及少数民族席次汇总不符');
 if(!Array.isArray(quota.lists)||quota.lists.length!==4||new Set(quota.lists.map(q=>q.ballot+'|'+normalize(q.party))).size!==4)throw Error('1991名单配额与政党席次不符');
 const rows=lists.groups.map(g=>{
  const q=quota.lists.find(q=>q.ballot===g.ballot&&normalize(q.party)===normalize(g.party));
  if(g.seats>0&&(!q||q.seats!==g.seats)||g.seats===0&&q)throw Error('1991名单配额与政党席次不符');
  if(!q)return {...g,party:normalize(g.party),quotaValue:null,quotaKind:'na'};
  const certified=safe(q.reserved_seats)&&q.provisional_reserved_seats==null,provisional=q.reserved_seats==null&&safe(q.provisional_reserved_seats);
  if(certified===provisional||certified&&(quota.summary?.listsProvisional!==false||q.source_status!=='law-derived-from-original-elected-seat-input'||q.independent_quota_notice!==false||!q.original_seat_input?.startsWith('https://')||!/^[a-f0-9]{64}$/.test(q.original_seat_input_sha256))||provisional&&quota.summary?.listsProvisional===false)throw Error('1991名单配额来源状态不符');
  const quotaValue=certified?q.reserved_seats:q.provisional_reserved_seats;
  if(quotaValue!==(g.seats<5?0:Math.max(1,Math.floor(g.seats/10))))throw Error('1991名单法定配额与政党席次不符');
  return {...g,party:normalize(g.party),quotaValue,quotaKind:certified?'law-derived':'provisional'};
 });
 const applied=rows.filter(g=>g.quotaKind!=='na'),kinds=new Set(applied.map(g=>g.quotaKind));
 if(kinds.size!==1||applied.length!==4||sum(rows,g=>g.seats)!==100||sum(rows,g=>g.nominees)!==160||sum(rows.filter(g=>g.ballot==='national'),g=>g.quotaValue??0)!==8||sum(rows.filter(g=>g.ballot==='overseas'),g=>g.quotaValue??0)!==2)throw Error('1991名单汇总不闭合');
 return {byCounty,lists:rows,listQuotaKind:applied[0].quotaKind};
}
// Scope-safe by-election data: only a complete, reconciled local return
// supplies a town-level leading candidate. Never turn a partial county
// contest into a countywide victory or allocate a cross-county seat locally.
function specialByElectionModel(r,normalize=norm){
 if(!['provincial-council','national-assembly'].includes(r.office)||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Array.isArray(r.candidates))throw Error('专项补选档案类别错误');
 const county=normalize(r.county),cs=r.candidates,complete=cs.length>0&&safe(r.statistics?.valid_votes)&&r.statistics.valid_votes>0&&cs.every(c=>safe(c.votes))&&sum(cs,c=>c.votes)===r.statistics.valid_votes;
 const official=r.office==='provincial-council'&&r.tickets==='verified'||r.verification?.startsWith('official-votes-and-winners');
 // The 1993 winner notice verifies the two listed winners and recommendations,
 // not the full ballot roster, its totals or the legal geometry.
 const notice=r.winnerNotice,partialOfficial=r.office==='national-assembly'&&r.date==='1993-10-02'&&county===normalize('臺中縣')&&normalize(r.district)===normalize('第三選舉區')&&r.seats===2&&r.rosterComplete===false&&r.verification==='official-winner-announcement-image-rechecked; partial-candidate-returns'&&notice?.date==='1993-10-09'&&notice.number==='八十二中選二字第四八六三五號'&&notice.sha256==='b5092cb603edbbbf1134a59c993c24b6cd8ac9f13e2a14b5d917e1e2e610662d'&&r.sources?.includes('https://www.judicial.gov.tw/tw/communique/dl-48175-ae175dd061a741ff82e7492d591de5f0.html')&&cs.length===2&&JSON.stringify(cs.map(c=>[c.name,c.party,c.gender,c.votes,c.elected,c.number,c.incumbent]))===JSON.stringify([['蘇秀姃','中國國民黨','女',36278,true,null,null],['周家齊','民主進步黨','男',34566,true,null,null]]);
 const records=cs.map(c=>({office:r.office,year:Number(r.date.slice(0,4)),county,district:normalize(r.district),ballot:r.ballotType||'regional',name:normalize(c.name),number:c.number??null,party:normalize(c.party),listedParty:!!c.party&&!official&&!partialOfficial,votes:c.votes??null,share:complete?100*c.votes/r.statistics.valid_votes:null,gender:c.gender??null,incumbent:c.incumbent??null,elected:official||partialOfficial||r.partialRoster?c.elected:null,reportedElected:c.elected??null,sourceStatus:r.verification,archiveOnly:true}));
 let towns=[];
 if(r.office==='provincial-council'&&r.date==='1998-01-24'&&county===normalize('宜蘭縣')&&r.town==='verified'){
  if(!complete||r.townVotes?.length!==12||r.towns?.length!==12||new Set(r.towns.map(t=>townKey(county,t,normalize))).size!==12||cs.length!==2)throw Error('宜兰补选分乡镇范围不符');
  const keys=new Set(r.towns.map(t=>townKey(county,t,normalize))),seen=new Set();
  towns=r.townVotes.map(t=>{
   const key=townKey(county,t.town,normalize),v=t.votes;
   if(!keys.has(key)||seen.has(key)||v?.length!==cs.length||new Set(v.map(x=>x.number)).size!==cs.length||cs.some(c=>!v.some(x=>x.number===c.number&&safe(x.votes)))||!safe(t.valid_votes)||!t.valid_votes||sum(v,x=>x.votes)!==t.valid_votes)throw Error('宜兰补选乡镇票数不闭合');
   seen.add(key);const rows=records.map(c=>({...c,votes:v.find(x=>x.number===c.number).votes,share:100*v.find(x=>x.number===c.number).votes/t.valid_votes}));const max=Math.max(...rows.map(c=>c.votes));return {key,town:normalize(t.town),valid:t.valid_votes,rows,leaders:rows.filter(c=>c.votes===max)};
  });
  if(sum(towns,t=>t.valid)!==r.statistics.valid_votes||records.some(c=>sum(towns,t=>t.rows.find(x=>x.number===c.number).votes)!==c.votes))throw Error('宜兰补选县乡票数不闭合');
 }
 const reviewedYilanAssembly=r.office==='national-assembly'&&r.date==='1999-03-27'&&county===normalize('宜蘭縣')&&r.district==='第一選舉區'&&r.town==='verified'&&r.officialReturnEvidence?.sourceSha256==='471cff82df796effa15e2e9527d6e049cf978e59bd65b13081831ac3532184b7'&&r.officialReturnEvidence?.imageReview==='independently-rendered-and-reviewed';
 if(reviewedYilanAssembly){
  const scope=['宜蘭市','頭城鎮','礁溪鄉','壯圍鄉','員山鄉','大同鄉'],keys=new Set(scope.map(t=>townKey(county,t,normalize))),seen=new Set();
  if(!official||!complete||cs.length!==2||r.seats!==1||r.towns?.length!==6||r.townVotes?.length!==6||new Set(r.towns.map(t=>townKey(county,t,normalize))).size!==6||r.towns.some(t=>!keys.has(townKey(county,t,normalize))))throw Error('宜兰国大补选分乡镇范围不符');
  towns=r.townVotes.map(t=>{
   const key=townKey(county,t.town,normalize),v=t.candidates;
   if(!keys.has(key)||seen.has(key)||v?.length!==cs.length||new Set(v.map(c=>c.number)).size!==cs.length||cs.some(c=>!v.some(x=>x.number===c.number&&x.name===c.name&&safe(x.votes))))throw Error('宜兰国大补选乡镇票数不闭合');
   seen.add(key);const valid=sum(v,c=>c.votes);if(!valid)throw Error('宜兰国大补选乡镇有效票待核');
   const rows=records.map(c=>({...c,votes:v.find(x=>x.number===c.number).votes,share:100*v.find(x=>x.number===c.number).votes/valid}));
   const max=Math.max(...rows.map(c=>c.votes));return {key,town:normalize(t.town),valid,rows,leaders:rows.filter(c=>c.votes===max)};
  });
  if(sum(towns,t=>t.valid)!==r.statistics.valid_votes||records.some(c=>sum(towns,t=>t.rows.find(x=>x.number===c.number).votes)!==c.votes))throw Error('宜兰国大补选县乡票数不闭合');
 }
 return {county,records,towns,complete,official,reviewedYilanAssembly,locatable:!!county};
}
// A reviewed district subset maps only its explicitly printed township rows.
function matchArchiveTownShapes(features,m,normalize=norm){
 const names=new Set(m.towns.map(t=>t.key));
 const key=f=>townKey(normalize(f.county),normalize(f.name),normalize);
 const eligible=features.filter(f=>normalize(f.county)===m.county&&f.d&&f.box?.length===4);
 const selected=m.reviewedYilanAssembly?eligible.filter(f=>names.has(key(f))):eligible;
 if(selected.length!==names.size||selected.some(f=>!names.has(key(f)))||new Set(selected.map(key)).size!==names.size)throw Error('当届行政区匹配待核');
 return selected;
}
const api={matchArchiveTownShapes,provincial,provincialInitialWinners,provincialEvidence,model,geographicLookup,groupDisplayName,loadProvincial,townKey,assemblySummary,specialByElectionModel};if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
root.HistoryEarlySeatMap=api;
const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n};
const svg=(tag,attrs={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
function color(p){if(p==='政党待核')return '#9ca3af';if(typeof isIndependentParty==='function'&&isIndependentParty(p))return '#000000';return (typeof partyMatch==='function'?partyMatch(p)?.color:null)||'#87988e'}
function render(host,office,year,normalize=norm,context={}){
 const officeTitle=({'provincial-council':'台湾省议员',legislative:'立法机构民代',council:'县市议员',township:'乡镇市区长','national-assembly':'“国大代表”'})[office]||office;
 const local=['council','township'].includes(office),town=office==='township',section=el('section',undefined,'coverage-v2-panel'),status=el('p','正在读取逐人档案…','data-help');
 section.append(el('h5',year+'年'+(office==='provincial-council'?'台湾省议员':office==='legislative'?'立法机构民代':office==='council'?'县市议员':town?'乡镇市区长':'“国大代表”')+'席次档案地图'),el('p',local?'仅显示已取得逐人票表的县市或乡镇市；其他地区灰色表示未接入本图（不等于未举行或无席次）。任期名录、局部统计等证据仍见完整度，不自动算作当选。实色为已核当选与推荐，斜纹为表列政党，未知推荐留灰；边界沿用合并前行政区归属重建。':'区域票按当届县市或跨县法定选区汇总，斜纹表示表列席次领先政党（尚未全面核实），只有当选及推荐全部核实才使用实色。并列政党分别显示，不强行判定领先者。少数民族、职业团体等非单一县市票种单列，不分摊县市席次。跨县共同选区共享同一结果，席次只计一次。使用网站既有合并前县市几何重建，不是当届精确选区边界。','data-help'),status);
 host.append(section);
 (async()=>{
  const records=local?await root.HistoryEarlyLocalArchive.load(office,year):office==='provincial-council'?await loadProvincial():office==='legislative'?await root.HistoryCandidateArchive.records(office,year):await root.HistoryCandidateArchive.load1991();
  const m=model(records,office,normalize);if(!section.isConnected)return;
  const assembly=office==='national-assembly'&&year===1991;let supplementary=null;try{if(assembly)supplementary=assemblySummary(m,context.quota,context.listSummary,normalize)}catch(e){section.append(el('p','名单及妇保汇总暂不可用：'+e.message,'data-help'))}
  const quotaText=q=>!q?'待核':q.reserved_seats!==null?q.reserved_seats+'名（原件席次＋法条）':q.provisional_reserved_seats+'名（暂算）';
  const lookup=geographicLookup(m),graph=svg('svg',{role:'group','aria-label':year+'年区域席次档案地图',preserveAspectRatio:'xMidYMid meet'});graph.style.cssText='width:100%;height:clamp(300px,55vh,540px);display:block';
  const summary=el('p',lookup.size+(town?'个乡镇市':'个县市')+' · '+m.counties.length+'组'+(local?'已接入档案':'区域档案')+' · '+sum(m.counties,g=>g.districts)+(local?'个已接入选区 · 表列':'个区域选区 · 表列')+sum(m.counties,g=>g.seats)+'席，其中'+sum(m.counties,g=>g.confirmed)+'席当选身份有本查询所用档案佐证。'+(local?'并非全台总数。':'非区域档案另列。'),'data-help');
  const wrap=el('div',undefined,'coverage-scroll'),table=el('table',undefined,'history-candidate-table'),head=el('thead'),hr=el('tr'),body=el('tbody'),detail=el('div'),controls=new Map(),shapes=new Map();
  const badge=(p)=>{const x=el('span',p.party+' '+p.seats+'席');x.style.cssText='display:inline-block;margin:.15rem .4rem .15rem 0;padding-left:.35rem;border-left:4px solid '+color(p.party);return x};
  let selectedKey=null;
  function highlight(key){for(const [k,p] of shapes){const active=key!==null&&lookup.get(k)?.name===key;p.setAttribute('stroke-width',active?'2.5':'.8');p.setAttribute('stroke',active?'#182d26':'#546f62')}}
  function choose(g,key){
   selectedKey=key;highlight(key);
   for(const [k,b] of controls)b.setAttribute('aria-pressed',String(k===key));
   detail.replaceChildren(el('h5',groupDisplayName(g)+' · 候选人档案'),el('p',(g.members.length>1?'共同法定选区：'+groupDisplayName(g)+'；不拆分票数和席次。':'')+'表列'+g.seats+'席，其中'+g.confirmed+'席当选身份已由本查询原件佐证；表列政党不等于正式推荐。','data-help'));
   const w=el('div',undefined,'coverage-scroll'),t=el('table',undefined,'history-candidate-table'),h=el('thead'),r=el('tr'),b=el('tbody');
   for(const v of ['选区','号次','姓名','政党','登记公报推荐','性别','现任','得票数','得票率','当选','资料状态'])r.append(el('th',v));h.append(r);t.append(h,b);
   if(supplementary){const q=supplementary.byCounty.get(g.name);detail.append(el('p',g.ballot!=='regional'?'当届少数民族票种不适用妇女保障名额。':'法定妇保：'+quotaText(q)+(q?.shared_across_districts?'；各分区共享，不分配到单一选区。':''),'data-help'))}
   if(g.rows.length===1&&g.rows[0].derivedSingleCandidate){const r=g.rows[0];detail.append(el('p','选举人数 '+r.registeredVoters.toLocaleString('zh-CN')+' · 实投 '+r.ballotsCast.toLocaleString('zh-CN')+' · 有效 '+r.validVotes.toLocaleString('zh-CN')+' · 无效 '+r.invalidVotes.toLocaleString('zh-CN')+' · 投票率 '+(100*r.ballotsCast/r.registeredVoters).toFixed(2)+'%。票数为唯一候选人与有效票闭合归属，非原印逐人票。','data-help'));const a=el('a','查看统计原表');a.href=r.source;a.target='_blank';a.rel='noopener noreferrer';detail.append(a)}
   detail.append(root.HistoryExport.archiveControls({title:year+'年'+officeTitle+'-'+groupDisplayName(g),records:g.rows,normalize}));
   const sorted=[...g.rows].sort((a,b)=>a.district.localeCompare(b.district,'zh-CN',{numeric:true})||(b.votes??-1)-(a.votes??-1));
   for(const p of sorted){const tr=el('tr'),mark=el('td');
    if(p.elected===true){const img=el('img');img.src='assets/elected-mark.png';img.alt='当选';img.width=18;img.height=18;mark.append(img)}else if(p.elected===null)mark.textContent=p.reportedElected===true?'表列当选，待核':'待核';
    for(const v of [p.district,p.number??'—',p.name,(p.listedParty?'表列：':'')+(p.party||'待核'),p.bulletinSource?(p.bulletinNameVariant?'姓名异文，待核':p.bulletinRecommendation?(p.registrationRecommendationVerified?p.bulletinRecommendation:p.bulletinRecommendation+'（待核）'):p.recommendationAsPrinted||'原印空白'):'—',p.gender??'—',p.incumbent===true?'是':p.incumbent===false?'':'—',safe(p.votes)?p.votes.toLocaleString('zh-CN'):'—',Number.isFinite(p.share)?p.share.toFixed(2)+'%':'—'])tr.append(el('td',String(v)));tr.append(mark,el('td',p.sourceStatus||'待核'));b.append(tr);
   }w.append(t);detail.append(w);
  }
  for(const v of [town?'县市 · 乡镇市':'县市／票种','选区数','表列席次','当选已核席次',...(supplementary?['法定妇保（县市组）']:[]),'表列政党席次'])hr.append(el('th',v));head.append(hr);table.append(head,body);
  for(const g of [...m.counties,...m.special]){
   const key=g.ballot==='regional'?g.name:g.ballot+'|'+g.name,tr=el('tr'),td=el('td'),b=el('button',groupDisplayName(g),'button quiet'),p=el('td');b.type='button';b.setAttribute('aria-pressed','false');b.onclick=()=>choose(g,key);b.onmouseenter=()=>highlight(g.name);b.onmouseleave=()=>highlight(selectedKey);controls.set(key,b);td.append(b);p.append(...g.parties.map(badge));tr.append(td,el('td',String(g.districts)),el('td',String(g.seats)),el('td',String(g.confirmed)),...(supplementary?[el('td',g.ballot==='regional'?quotaText(supplementary.byCounty.get(g.name)):'不适用')]:[]),p);body.append(tr);
  }
  const legend=[...new Set(m.counties.flatMap(g=>g.leaders))].map(p=>({label:p,color:color(p)}));legend.push({label:'灰色：未接入／不适用／政党待核',color:'#d9dfdc'});
  if(supplementary){
   const verifiedLists=supplementary.listQuotaKind==='law-derived';
   const note=el('p','全域325席：区域219、少数民族6、不分区80、侨选20。区域妇保19名（25县市共享组，原件席次及法条核对；不重复计入分区）。','data-help');
   const extra=el('section',undefined,'coverage-v2-panel'),w=el('div',undefined,'coverage-scroll'),t=el('table',undefined,'history-candidate-table'),h=el('thead'),r=el('tr'),b=el('tbody');
   extra.append(el('h5','不分区及侨选政党席次（非地域票种）'),el('p','旧制名单没有独立个人得票。以下为当届160个提名位置、100席的政党汇总，不代表所有逐人原图均已复核。'+(verifiedLists?'不分区妇保8名、侨选2名，依据正式首次当选公告四组席次及法条计算；独立配额公告仍待核（0/4）。':'不分区妇保暂算8名、侨选暂算2名，正式席次来源待独立核实。'),'data-help'));
   for(const v of ['票种','政党','提名人数','分配席次',verifiedLists?'法定妇保（名额）':'妇保（暂算）','核验状态'])r.append(el('th',v));h.append(r);t.append(h,b);
   for(const g of supplementary.lists){const tr=el('tr'),status=g.quotaKind==='na'?'未分配席次；不适用':g.quotaKind==='law-derived'?'首次当选公告席次＋法条；独立配额公告待核':(g.ballot==='national'?'学术资料交叉核对，原件待核':'二手资料，原件待核');for(const v of [g.ballot==='national'?'不分区':'侨选',g.party,g.nominees,g.seats,g.quotaValue??'不适用',status])tr.append(el('td',String(v)));b.append(tr)}
   const link=el('a','查看席次汇总及来源');link.href=context.listSummary.source;link.target='_blank';link.rel='noopener noreferrer';
   w.append(t);extra.append(w,link);section.append(note,extra);
  }
  wrap.append(table);section.append(summary,root.HistoryExport.archiveControls({title:year+'年'+officeTitle+'档案地图',records,graph,legend,normalize,notes:['实色：已核当选及推荐；斜纹：表列席次领先政党。并列保留。共同选区不重复计席，非地域票种不分摊。历史行政归属重建，非当届精确测绘边界。']}),graph,wrap,detail);status.textContent='档案已载入；正在核对县市几何…';
  if(typeof data==='undefined'||!data?.counties)throw Error('基础地图尚未载入');
  const reference=await root.HistoryPresidential.load(2008),geo=root.HistoryLocal.geometry({year,rows:[],contests:[]},data,reference,normalize,root.HistoryCore.mergePaths,root.HistoryPresidential.modernCounty,root.HistoryPresidential.baseTown);
  if(!section.isConnected)return;
  const featureKey=f=>town?townKey(f.county,f.name,normalize):normalize(f.name),fs=(town?geo.towns:geo.counties).filter(f=>Array.isArray(f.box)&&f.box.length===4&&f.d),mapped=fs.filter(f=>lookup.has(featureKey(f)));
  if(mapped.length!==lookup.size||new Set(mapped.map(featureKey)).size!==lookup.size){graph.remove();status.textContent='县市几何对应待核，暂不绘制地图；下方档案表仍可查询。';return}
  const x=Math.min(...fs.map(f=>f.box[0])),y=Math.min(...fs.map(f=>f.box[1])),x2=Math.max(...fs.map(f=>f.box[2])),y2=Math.max(...fs.map(f=>f.box[3])),pad=Math.max(x2-x,y2-y)*.04;
  graph.setAttribute('viewBox',[x-pad,y-pad,x2-x+2*pad,y2-y+2*pad].join(' '));const defs=svg('defs');graph.append(defs);
  for(const f of fs){
   const key=featureKey(f),g=lookup.get(key),ps=g?.leaders||[];let fill='#d9dfdc';
   if(ps.length===1&&g.confirmedParty===g.seats&&g.seats>0)fill=color(ps[0]);
   else if(ps.length&&ps.some(p=>p!=='政党待核')){
    const id='early-seat-'+year+'-'+defs.childElementCount,p=svg('pattern',{id,width:8*(ps.length+1),height:8,patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'});
    p.append(svg('rect',{width:8*(ps.length+1),height:8,fill:'#f3f3ef'}));ps.forEach((v,i)=>p.append(svg('rect',{x:i*8,width:5,height:8,fill:color(v)})));defs.append(p);fill='url(#'+id+')';
   }
   const label=(town?normalize(f.county)+' · '+normalize(f.name):key)+' · '+(g?(g.members.length>1?groupDisplayName(g)+'（不分别计席）；':'')+'表列'+g.seats+'席；'+ps.join('、')+'；原件核实当选'+g.confirmed+'席':local?'未接入本图／适用范围待核':'当届区域票不适用');
   const p=svg('path',{d:f.d,fill,stroke:'#546f62','stroke-width':'.8','vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd','aria-label':label,...(g?{tabindex:0,role:'button'}:{})});const t=svg('title');t.textContent=label;p.append(t);graph.append(p);
   if(g){shapes.set(key,p);p.style.cursor='pointer';p.onclick=()=>choose(g,g.name);p.onmouseenter=()=>highlight(g.name);p.onmouseleave=()=>highlight(selectedKey);p.onfocus=()=>highlight(g.name);p.onblur=()=>highlight(selectedKey);p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(g,g.name)}}}
  }
  root.HistoryExport.archiveMapFurniture(graph);
  status.textContent=(town?'乡镇市':'县市')+'几何对应通过；点击地图或表格查看档案。';
 })().catch(e=>{if(section.isConnected){section.querySelector('svg')?.remove();status.textContent='部分档案或地图暂不可用：'+e.message}});
}
function renderByElection(host,r,normalize=norm){
 const m=specialByElectionModel(r,normalize),section=el('section',undefined,'coverage-v2-panel'),title=r.date+' '+(r.office==='provincial-council'?'台湾省议员':'“国大代表”')+'补选';
 if(!m.locatable){if(m.records.length)section.append(root.HistoryExport.archiveControls({title,records:m.records,normalize}));section.append(el('p','跨县市票种：法定范围原件待核，不绘制推定边界或地方席次。','data-help'));host.append(section);return}
 const graph=svg('svg',{role:'group','aria-label':title+(m.towns.length?'乡镇得票地图':'县市位置示意'),preserveAspectRatio:'xMidYMid meet'});graph.style.cssText='width:100%;height:clamp(260px,42vh,430px);display:block';
 const status=el('p','正在核对历史行政区几何…','data-help'),details=el('div'),legend=m.towns.length?[...new Set(m.records.map(c=>c.party))].filter(Boolean).map(p=>({label:p+'候选人领先',color:color(p)})):[{label:'补选所属县市（位置，不代表全县选区）',color:'#8bb4a2'}];
 section.append(el('h5',m.towns.length?'乡镇得票领先地图':'补选所属县市位置'),el('p',m.towns.length?'按各乡镇最高票候选人所属政党填色，不表示乡镇独立当选或席次。'+(m.reviewedYilanAssembly?'仅列第一选区六乡镇；已复阅原表图像，几何为历史行政区重建参考。':'官方PDF文字票表闭合，原页图像待核。'):'仅标示补选所属县市，未核定当届选区精确边界，不按当选政党给整个县市填色。灰色不等于未举行补选。','data-help'),status,root.HistoryExport.archiveControls({title,records:m.records,graph,legend,normalize,notes:[m.towns.length?(m.reviewedYilanAssembly?'乡镇参考地图。不代表地方席次；原页图像已复核。':'乡镇领先，不代表地方席次；原页图像待核。'):'县市位置示意，非选区法定边界。', '历史行政区归属重建。']}),graph,details);host.append(section);
 (async()=>{
  if(typeof data==='undefined'||!data?.counties)throw Error('基础地图尚未载入');
  const ref=await root.HistoryPresidential.load(2008),geo=root.HistoryLocal.geometry({year:Number(r.date.slice(0,4)),rows:[],contests:[]},data,ref,normalize,root.HistoryCore.mergePaths,root.HistoryPresidential.modernCounty,root.HistoryPresidential.baseTown);
  if(!section.isConnected)return;
  const fs=m.towns.length?matchArchiveTownShapes(geo.towns,m,normalize):geo.counties.filter(f=>f.d&&f.box?.length===4),key=f=>townKey(normalize(f.county),normalize(f.name),normalize),lookup=new Map(m.towns.map(t=>[t.key,t]));
  if(!m.towns.length&&fs.filter(f=>normalize(f.name)===m.county).length!==1)throw Error('当届行政区匹配待核');
  const x=Math.min(...fs.map(f=>f.box[0])),y=Math.min(...fs.map(f=>f.box[1])),x2=Math.max(...fs.map(f=>f.box[2])),y2=Math.max(...fs.map(f=>f.box[3])),pad=Math.max(x2-x,y2-y)*.05;
  graph.setAttribute('viewBox',[x-pad,y-pad,x2-x+2*pad,y2-y+2*pad].join(' '));
  const paths=new Map(),buttons=new Map();let selected=null;
  const highlight=k=>{for(const [v,p] of paths)p.setAttribute('stroke-width',v===k?'2.5':'.8')};
  function choose(t){selected=t.key;highlight(selected);for(const [k,b] of buttons)b.setAttribute('aria-pressed',String(k===selected));const table=el('table',undefined,'history-candidate-table'),h=el('thead'),hr=el('tr'),b=el('tbody');
   for(const v of ['候选人','政党','得票数','得票率'])hr.append(el('th',v));h.append(hr);table.append(h,b);for(const c of [...t.rows].sort((a,b)=>b.votes-a.votes)){const tr=el('tr');for(const v of [c.name,c.party,c.votes.toLocaleString('zh-CN'),c.share.toFixed(2)+'%'])tr.append(el('td',v));b.append(tr)}
   const w=el('div',undefined,'coverage-scroll');w.append(table);details.replaceChildren(el('h5',t.town+' · 有效票 '+t.valid.toLocaleString('zh-CN')),w);
  }
  for(const f of fs){const t=lookup.get(key(f)),active=normalize(f.name)===m.county,fill=t?t.leaders.length===1&&t.leaders[0].party?color(t.leaders[0].party):'#d9dfdc':active?'#8bb4a2':'#d9dfdc',label=t?t.town+' · '+t.leaders.map(c=>c.name+' '+c.votes.toLocaleString('zh-CN')+'票').join('、'):normalize(f.name)+(active?' · 补选所属县市':'');
   const p=svg('path',{d:f.d,fill,stroke:'#546f62','stroke-width':'.8','vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd','aria-label':label,...(t?{tabindex:0,role:'button'}:{})}),ttl=svg('title');ttl.textContent=label;p.append(ttl);graph.append(p);
   if(t){paths.set(t.key,p);p.style.cursor='pointer';p.onclick=()=>choose(t);p.onmouseenter=()=>highlight(t.key);p.onmouseleave=()=>highlight(selected);p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(t)}}}
  }
  if(m.towns.length){const townRows=m.towns.flatMap(t=>t.rows.map(c=>({...c,district:t.town,elected:null,reportedElected:null,sourceStatus:m.reviewedYilanAssembly?'乡镇地方得票；原表图像核实；不表示乡镇独立当选或席次':'乡镇地方票；不表示当地当选或席次；官方PDF文字与县级票表闭合，图像待核'})));section.insertBefore(root.HistoryExport.archiveControls({title:title+'-分乡镇得票',records:townRows,normalize}),details);const wrap=el('div',undefined,'coverage-scroll'),t=el('table',undefined,'history-candidate-table'),h=el('thead'),hr=el('tr'),b=el('tbody');for(const v of ['乡镇市','有效票',...m.records.map(c=>c.name+'得票')])hr.append(el('th',v));h.append(hr);t.append(h,b);for(const a of m.towns){const tr=el('tr'),td=el('td'),button=el('button',a.town,'button quiet');button.type='button';button.setAttribute('aria-pressed','false');button.onclick=()=>choose(a);button.onmouseenter=()=>highlight(a.key);button.onmouseleave=()=>highlight(selected);buttons.set(a.key,button);td.append(button);tr.append(td,el('td',a.valid.toLocaleString('zh-CN')),...a.rows.map(c=>el('td',c.votes.toLocaleString('zh-CN')+'（'+c.share.toFixed(2)+'%）')));b.append(tr)}wrap.append(t);section.insertBefore(wrap,details)}
  root.HistoryExport.archiveMapFurniture(graph,m.towns.length?m.county:'');
  status.textContent=m.towns.length?m.towns.length+'个乡镇参考范围与原票表对应；点击乡镇查看候选人结果。':'县市位置对应通过；法定范围仍以原件为准。';
 })().catch(e=>{graph.remove();status.textContent='地图暂不可用：'+e.message+'；候选人表仍可查询。'});
}
api.render=render;api.renderByElection=renderByElection;
})(typeof globalThis!=='undefined'?globalThis:this);
