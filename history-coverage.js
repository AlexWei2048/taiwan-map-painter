/* Read-only historical archive coverage. No election values are inferred. */
(function(root){
 'use strict';
 const fields={registered_voters:'选举人数',ballots_cast:'投票人数',valid_votes:'有效票',invalid_votes:'无效票'};
 const officeNames={president:'台湾地区领导人',legislative:'立法机构民代',mayor:'县市长',council:'县市议员',township:'乡镇市区长',governor:'台湾省长','provincial-council':'台湾省议员','national-assembly':'“国大代表”'};
 const labels={recorded:'完整收录',core:'核心完整',partial:'部分缺失',missing:'缺档',conflict:'数据冲突',unknown:'待核实',partial_verified:'部分已核实',na:'不适用',error:'读取失败'};
 const valid=v=>Number.isSafeInteger(v)&&v>=0;
 // Keep ballot-accounting values in source records, not in visitor-facing coverage.
 const publicCoverageNote=value=>String(value??'').replace(/，已[领領]未投\d+[张張]不计入实投(?=。)/gu,'').replace(/概[况況][表]([\d,，]+)包含[已]?[领領]未投\d+张，实际投票([\d,，]+)；/gu,'实际投票$2；').split(/(?<=[。；;！？!?])/u).filter(part=>!/(?:[领領](?:[票取][的之]?)?\s*未投|[领領]票[、，\s]*(?:但|後|后)?未投)/u.test(part)).join('').trim().replace(/^[；;]+|[；;]+$/gu,'');
 const minorityVotingSummary=p=>({headers:['票种','选举人数','实投','有效票','无效票'],rows:[['平地',...p.plainsCityOnly.slice(0,4)],['山地',...p.mountainCityOnly.slice(0,4)]]});
 // Exact aliases confirmed in the original council town archives. Never infer a missing vote.
 const townArchiveAliases=Object.freeze({"石門区":"石门区","新莊区":"新庄区","蘆洲区":"芦洲区","板橋区":"板桥区","樹林区":"树林区","鶯歌区":"莺歌区","三峽区":"三峡区","烏來区":"乌来区","雙溪区":"双溪区","貢寮区":"贡寮区","萬里区":"万里区"});
 const canonicalTown=v=>{const t=String(v??'').trim().replace(/^[乌烏][丘坵][乡鄉]$/,'乌坵乡').replace(/[鄉鎮區]$/g,c=>({'鄉':'乡','鎮':'镇','區':'区'})[c]);return townArchiveAliases[t]||t;};
 const defaultNorm=v=>String(v||'').trim().replaceAll('臺','台').replaceAll('縣','县').replaceAll('蓮','莲').replaceAll('東','东').replaceAll('門','门').replaceAll('雲','云').replaceAll('連','连').replaceAll('園','园');
 // Administrative existence is not a vote result. Preserve each merger's old city/county.
 const mergedCities=['台中市','台南市','高雄市'];
 const formerCounties=['原台中县','原台南县','原高雄县'];
 const renamedPairs=[['台北县','新北市','新北市／台北县',2010],['桃园县','桃园市','桃园市／桃园县',2014]];
 // Same order as the site's COUNTY_ORDER, with former jurisdictions adjacent.
 const COUNTY_ORDER=['台北市','新北市／台北县','桃园市／桃园县','台中市','原台中市','原台中县','台南市','原台南市','原台南县','高雄市','原高雄市','原高雄县','新竹县','苗栗县','彰化县','南投县','云林县','嘉义县','屏东县','宜兰县','花莲县','台东县','澎湖县','基隆市','新竹市','嘉义市','金门县','连江县'];
 const order=new Map(COUNTY_ORDER.map((name,i)=>[name,i]));
 const rowKey=name=>{
  const pair=renamedPairs.find(([oldName,newName,label])=>[oldName,newName,label].includes(name));
  if(pair)return pair[2];
  if(['台中县','台南县','高雄县'].includes(name))return '原'+name;
  return name;
 };
 const countyKey=(name,year)=>mergedCities.includes(name)&&year<2010?'原'+name:rowKey(name);
 const isJointKinma=name=>/^金门县[、，,]\s*连江县$/.test(defaultNorm(name));
 const countyLabel=(name,year)=>{
  if(isJointKinma(name))return '金门、马祖（共同选区）';
  if(name==='全部地区'||name==='所有县市')return '所有县市';
  const pair=renamedPairs.find(p=>p[2]===name);
  return pair?(year<pair[3]?pair[0]:pair[1]):name;
 };
 const aggregateName=name=>/^(?:(?:全部地区(?:（含金门、马祖）)?|所有县市)|全国|全台|台闽地区|台湾地区|台湾省|福建省|不分区|全国不分区)$/.test(name);
 function countyRows(results){
  const names=new Set(COUNTY_ORDER);
  for(const r of results)for(const c of r?.counties||[])if(c.county&&!aggregateName(c.county))names.add(c.county);
  return [...names].sort((a,b)=>(order.get(a)??Infinity)-(order.get(b)??Infinity)||a.localeCompare(b,'zh-CN'));
 }
 function applicability(name,year,office){
  name=rowKey(name);year=Number(year);
  if(!order.has(name)||!Number.isInteger(year))return null;
  if((formerCounties.includes(name)||name.startsWith('原')&&mergedCities.includes(name.slice(1)))&&year>=2010)return {status:'na',reason:'当届已完成县市合并。'};
  if(mergedCities.includes(name)&&year<2010)return {status:'na',reason:'当届尚未合并，原县、市分别列示。'};
  if(['governor','provincial-council'].includes(office)&&['台北市','原高雄市','金门县','连江县'].includes(name))return {status:'na',reason:'不属于当届台湾省选举辖区。'};
  if(office==='council'&&year===1989&&!['台北市','原高雄市'].includes(name))return {status:'na',reason:'1989年12月2日仅台北市和原高雄市举行市议员选举；其他地区按实际投票批次核查。'};
  if(office==='council'&&year===1990&&['台北市','原高雄市','金门县','连江县'].includes(name))return {status:'na',reason:['台北市','原高雄市'].includes(name)?'该届市议员另于1989年12月2日投票，不属于1990年1月20日批次。':'当地首届县议员选举于1994年1月29日举行，不属于1990年批次。'};
  if(office==='township'){
   // The four merger counties did not hold the 2009 township chief election.
   if(year===2009&&['新北市／台北县','原台中县','原台南县','原高雄县'].includes(name))return {status:'na',reason:'当届因县市改制未举行乡镇市长选举。'};
   const always=['台北市','基隆市','新竹市','嘉义市','原台中市','原台南市','原高雄市','台南市'];
   const restructured=['新北市／台北县','台中市','高雄市'];
   if(always.includes(name)||restructured.includes(name)&&year>=2010&&year<2014)return {status:'na',reason:'当届该地区未举行乡镇市区长选举。'};
  }
  return null;
 }
 function matrixEntry(result,county,year,office){
  if(result?.error)return {status:'error'};
  if(result?.byElection)return county==='全部地区'||county==='所有县市'?result.all:result.counties.find(c=>c.county===rowKey(county))||{status:'na',byElection:true,directoryUnknown:true,dataStatus:'na',verificationStatus:'na',reason:'当前补选目录及已收录补充资料中无该县市该年份此类补选场次，故本表不适用，不计为数据缺口。历史目录尚未穷尽；若发现新场次，将纳入核查。'};
  if(county==='全部地区'||county==='所有县市')return result?.all||{status:'unknown'};
  county=rowKey(county);
  if(office==='legislative'&&Number(year)===1989){
   const joint=result?.counties?.find(x=>isJointKinma(x.county));
   if(joint&&['金门县','连江县'].includes(county))return {status:'na',dataStatus:'na',verificationStatus:'na',reason:'1989年两地共同组成一个区域民代选区，仅设1席；请查看金门、马祖（共同选区），不重复计算县级缺项。'};
   if(isJointKinma(county))return joint||{status:'unknown'};
  }
  if(office==='legislative'&&Number(year)!==1989&&isJointKinma(county))return {status:'na',dataStatus:'na',verificationStatus:'na',reason:'当届不适用1989年金门、马祖共同选区。'};
  const existing=result?.counties?.find(x=>x.county===county);
  if(existing&&existing.status!=='unknown')return existing;
  return applicability(county,year,office)||existing||{status:'unknown'};
 }
 // Province-wide contest and geographic reporting groups use distinct denominators.
 function governorCoverage(snapshot,normalize=defaultNorm,options={}){
  const validation=options.governorValidation||root.HistoryGovernor?.validate||(typeof module!=='undefined'&&module.exports?require('./history-governor.js').validate:null);
  if(!validation)throw Error('省长选举校验组件未载入');
  const errors=validation(snapshot),status=errors.length?'conflict':'core';
  const metric=(group,label,complete,total)=>({group,label,complete,total});
  function entry(county,profiles,province=false){
   const towns=province?snapshot.townProfiles:snapshot.townProfiles.filter(p=>normalize(p.county)===normalize(profiles[0].county));
   const n=towns.length,rows=province?snapshot.rows:snapshot.rows.filter(r=>normalize(r.county)===normalize(profiles[0].county));
   return {county,status,dataStatus:errors.length?'conflict':'complete',verificationStatus:errors.length?'conflict':'partial',sourceState:errors.length?'conflict':'archive_checked',rosterVerified:province&&!errors.length,
    contests:province?1:0,candidates:province?5:0,countyRows:rows.filter(r=>r.level==='county').length,townRows:rows.filter(r=>r.level==='town').length,towns:n,
    metrics:[...(province?[metric('coverage','全省法定选区',1,1),metric('coverage','全省候选人',5,5),metric('core','法定当选席次',1,1),...['号次','推荐政党','性别','现任','当选标记'].map(label=>metric('identity','候选人'+label,5,5))]:[]),
      metric('geography','县市得票资料',profiles.length,province?21:1),metric('geography','乡镇市区得票资料',n,province?336:n),metric('statistics','县市投票概况',profiles.length,province?21:1),metric('statistics','乡镇市区投票概况',n,province?336:n)],
    coverageNotes:[...(province?['全省唯一法定选区与一名当选人；不重复累计21县市为21场选举。']:['本县市是统计范围，不另设候选人或法定当选席次。']),'中选会与政大资料镜像交叉核对；三个被省略的零票由中选会镜像确认。','政大原网页独立核查及当届历史测绘边界仍待核实。台南市旧中区与西区票数分别保留，地图合并显示。',...errors.slice(0,5)]};
  }
  return {office:'governor',year:1994,all:entry('全部地区',snapshot.countyProfiles,true),counties:snapshot.countyProfiles.map(p=>entry(countyKey(normalize(p.county),1994),[p]))};
 }
function provincialCouncilCoverage(snapshot,normalize=defaultNorm,options={}){
 const provider=options.provincialCouncilProvider||root.HistoryProvincialCouncil||(typeof module!=='undefined'&&module.exports?require('./history-provincial-council.js'):null);
 if(!provider)throw Error('省议员选举校验组件未载入');
 const errors=provider.validate(snapshot);
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 function entry(county,contests,province=false){
  const ids=new Set(contests.map(c=>c.contest_id)),candidates=snapshot.candidacies.filter(c=>ids.has(c.contest_id)),towns=snapshot.townProfiles.filter(p=>ids.has(p.contest_id)),rows=snapshot.rows.filter(r=>ids.has(r.contest_id)),seats=contests.reduce((n,c)=>n+c.seats,0),minority=contests.filter(c=>c.electorate!=='regional').length;
  const taipei=county===countyKey('台北县',1994),yilan=county===countyKey(normalize('宜蘭縣'),1994),showTaipeiEvidence=province||taipei;
  const status=errors.length?'conflict':province?'partial':'core';
  return {county,status,dataStatus:errors.length?'conflict':province?'partial':'complete',verificationStatus:errors.length?'conflict':'partial',sourceState:errors.length?'conflict':'archive_checked',rosterVerified:(taipei||yilan)&&!errors.length,
   contests:contests.length,candidates:candidates.length,countyRows:rows.filter(r=>r.level==='district').length,townRows:rows.filter(r=>r.level==='town').length,towns:towns.length,
   metrics:[metric('coverage','法定选区',contests.length,province?24:1),metric('coverage','已存候选人名录',candidates.length,province?176:candidates.length),metric('core','法定当选席次',candidates.filter(c=>c.elected_official).length,seats),metric('statistics','选区投票概况',contests.filter(c=>Object.keys(fields).every(f=>valid(c[f]))).length,contests.length),...['号次','推荐政党','性别','现任','当选标记'].map(label=>metric('identity','候选人'+label,errors.length?0:candidates.length,candidates.length)),metric('geography','选区范围及乡镇候选人得票',contests.length-minority,contests.length),metric('geography','区域乡镇市区得票及投票统计',towns.length,province?336:towns.length)],
   coverageNotes:[province?'区域21区166人75席，平地少数民族北／南2区5人2席，山地少数民族1区5人2席；三类法定选区分别统计。':'本县市仅统计区域议员选区；少数民族跨县市选区仅计入全省，不按县市重复分配。',...(province?['少数民族三个选区的候选人票数、当选名单、选区级投票统计已收录；全省尚缺完整分县市、乡镇票数及投票统计；当届选区范围仍待核实。']:[]),'区域票经中选会及政大资料镜像交叉核对；政大独立政党汇总表的其余20县市及两类少数民族汇总均一致；平地北／南分区仍需独立原表。历史边界及尚未取得原表的县市仍待核实。旧台南市中区、西区原始统计各自保留。',...(showTaipeiEvidence?['台北县22位候选人票数及29个乡镇的四项投票统计已与县选委会原表核对。采用原件：有效票1,526,644、无党籍38,913票；政大汇总两项各多180票，差异保留在核验记录，不加回票数。','台北县平地少数民族北区及山地各29乡镇的票数和投票统计已收录在原表核验记录；仅为两法定选区在台北县的部分，不代表全省完整。']:[]),...(province||yilan?['宜兰县区域4名候选人和12乡镇48条候选人票与县选委会原表逐项一致。该原件未刊投票概况或现任身份。']:[]),...errors.slice(0,5)],
   verificationReports:['reports/history-expansion-provincial-council-1994-regional-nccu-mirror-audit.json','reports/history-expansion-provincial-council-1994-nccu-party-audit.json',...(showTaipeiEvidence?['reports/history-expansion-provincial-council-1994-taipei-original-audit.json','reports/history-expansion-provincial-council-1994-nccu-total-conflict.json']:[]),...(province||yilan?['reports/history-expansion-provincial-council-1994-yilan-original-audit.json']:[])]};
 }
 const out={office:'provincial-council',year:1994,all:entry('全部地区',snapshot.contests,true),counties:snapshot.contests.filter(c=>c.electorate==='regional').map(c=>entry(countyKey(normalize(c.county_name),1994),[c]))};
 return options.kaohsiungOriginal?applyKaohsiungProvincial1994(snapshot,out,options.kaohsiungOriginal,normalize):out;
}
const kaohsiungProvincial1994Path='reports/history-expansion-provincial-council-1994-kaohsiung-minority-original.json';
function applyKaohsiungProvincial1994(snapshot,out,archive,normalize=defaultNorm){
 const county=out.counties.find(c=>c.county===countyKey(normalize('高雄縣'),1994));
 const regional=snapshot.contests.find(c=>c.electorate==='regional'&&normalize(c.county_name)===normalize('高雄縣'));
 const towns=regional&&new Set(snapshot.townProfiles.filter(t=>t.contest_id===regional.contest_id).map(t=>normalize(t.town)));
 const source=archive.sources?.countyOriginal;
 if(!county||towns?.size!==27||archive.office!=='provincial-council'||archive.electionDate!=='1994-12-03'||archive.county!=='高雄縣'||source?.url!=='https://web.cec.gov.tw/api/file/246c4ebe-120f-4c39-a43d-4ce7c8b563b4.pdf'||!/^[a-f0-9]{64}$/.test(source.sha256)||archive.minority.length!==2)throw Error('高雄县1994少数民族原表范围或来源错误');
 const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),safe=n=>Number.isSafeInteger(n)&&n>=0,keys=[...Object.keys(fields),'received_not_cast'];
 const check=s=>s&&keys.every(f=>safe(s[f]))&&s.valid_votes+s.invalid_votes===s.ballots_cast&&s.ballots_cast+s.received_not_cast<=s.registered_voters;
 for(const [i,g] of archive.minority.entries()){
  const code=['plains-south','mountain'][i],p=9+i*2,contest=snapshot.contests.find(c=>c.contest_id==='provincial-council:1994:'+['plains','mountain'][i]+':'+code);
  const cs=contest&&snapshot.candidacies.filter(c=>c.contest_id===contest.contest_id);
  if(g.districtCode!==code||g.scope!=='kaohsiung-county-only'||!contest||g.pdfPages.join()!==[p,p+1].join()||g.candidates.length!==[3,5][i]||cs.length!==g.candidates.length||g.towns.length!==27||!check(g.countyStatistics)||Object.keys(fields).some(f=>g.countyStatistics[f]>contest[f])||Object.hasOwn(g,'seats'))throw Error('高雄县1994少数民族票种或县合计错误');
  const seen=new Set();
  for(const [j,t] of g.towns.entries()){
   const town=normalize(t.town);
   if(!towns.has(town)||seen.has(town)||t.sourcePage!==p+Number(j>=13)||!check(t.statistics)||t.votes.length!==cs.length||!t.votes.every(safe)||sum(t.votes,x=>x)!==t.statistics.valid_votes)throw Error('高雄县1994少数民族乡镇原表不符');
   seen.add(town);
  }
  if(keys.some(f=>sum(g.towns,t=>t.statistics[f])!==g.countyStatistics[f]))throw Error('高雄县1994少数民族县级统计不闭合');
  for(const [j,c] of g.candidates.entries()){
   const ref=cs.find(r=>Number(r.ballot_number)===c.number);
   if(c.number!==j+1||!ref||normalize(c.name)!==normalize(ref.candidate_name)||!safe(c.countyVotes)||c.countyVotes>ref.votes||sum(g.towns,t=>t.votes[j])!==c.countyVotes||Object.hasOwn(c,'elected'))throw Error('高雄县1994少数民族候选人原表不符');
  }
 }
 const rows=sum(archive.minority,g=>g.towns.length),votes=sum(archive.minority,g=>sum(g.towns,t=>t.votes.length)),note='原高雄县平地少数民族南区、山地各27乡镇计216笔候选人得票及54组投票统计已核入档。实投分别384、4,009。只涵盖原高雄县，不代表全省或当时高雄市，不重复分配席次。';
 for(const e of [county,out.all]){
  e.coverageNotes.push(note);e.verificationReports.push(kaohsiungProvincial1994Path);
  e.metrics.push({group:'geography',label:'原高雄县少数民族乡镇候选人票',complete:votes,total:votes},{group:'statistics',label:'原高雄县少数民族乡镇投票统计（按票种）',complete:rows,total:rows});
 }
 return out;
}

 function provincialCouncil1989Coverage(snapshot,aggregate,normalize=defaultNorm){
 const year=1989,office='provincial-council',cs=snapshot.contests||[],sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),metrics=(group,label,complete,total)=>({group,label,complete,total}),fieldsList=Object.keys(fields);
 const p=aggregate.elections?.find(e=>e.office===office&&e.date==='1989-12-02');
 if(!p||snapshot.year!==year||snapshot.office!==office||cs.length!==24||cs.filter(c=>c.electorate==='regional').length!==21||new Set(cs.map(c=>c.district)).size!==24)throw Error('1989省议员资料范围错误');
 for(const c of cs){if(!c.candidates.length||!fieldsList.every(f=>valid(c.statistics[f]))||c.statistics.valid_votes+c.statistics.invalid_votes!==c.statistics.ballots_cast||c.statistics.ballots_cast>c.statistics.registered_voters||c.candidates.some(r=>!valid(r.votes)||!r.name||!Number.isSafeInteger(r.number))||new Set(c.candidates.map(r=>r.number)).size!==c.candidates.length||sum(c.candidates,r=>r.votes)!==c.statistics.valid_votes||c.candidates.filter(r=>r.elected===true).length!==c.sourceSeats)throw Error('1989省议员选区对账错误：'+c.district);}
 const variants=snapshot.reportedSourceVariants||[],diff=fieldsList.map(f=>({field:f,archive:sum(cs,c=>c.statistics[f]),reference:p[f]})).filter(x=>x.archive!==x.reference);
 if(sum(cs,c=>c.sourceSeats)!==p.seats)throw Error('1989省议员席次合计不符');
 function entry(county,contests,all=false){
  const candidates=contests.flatMap(c=>c.candidates),seats=sum(contests,c=>c.sourceSeats),v=variants.filter(x=>contests.some(c=>c.district===x.district)),conflict=v.length>0||all&&diff.length>0;
  return {county,status:conflict?'conflict':'partial_verified',dataStatus:'partial',verificationStatus:conflict?'conflict':'partial',sourceState:conflict?'conflict':'archive_checked',contests:contests.length,candidates:candidates.length,townRows:0,towns:0,
   metrics:[metrics('coverage','已存选区票表',contests.length,all?24:1),metrics('coverage','已存候选人',candidates.length,null),metrics('core','选区内部有效票对账',contests.length,contests.length),metrics('core','表列当选人',candidates.filter(c=>c.elected===true).length,seats),metrics('identity','候选人号次',candidates.filter(c=>c.number!=null).length,candidates.length),metrics('identity','表列政党（不等同正式推荐）',candidates.filter(c=>c.party_as_listed&&!c.original_party_field_blank).length,candidates.length),metrics('identity','明确标注推荐',candidates.filter(c=>c.nomination_mark==='推薦').length,candidates.length),metrics('identity','候选人性别',candidates.filter(c=>c.gender!=null).length,candidates.length),metrics('identity','当届现任身份',candidates.filter(c=>c.incumbent!=null).length,candidates.length),metrics('statistics','选区四项投票统计',contests.length,contests.length),metrics('geography','分乡镇完整得票',0,null)],
   coverageNotes:['二手表逐选区内部对账通过；原始选务实录、正式当选名录及独立来源尚待核验。表列党籍不等同正式推荐。','少数民族跨县市选区只计入全省，不重复分配县市。未核实的性别、现任及分乡镇票仍待补。',...v.map(x=>normalize(x.district)+' · '+normalize(x.candidate)+'：'+x.tableVotes+'／'+x.alternateVotes+'票（来源异文，待原件裁定）'),...(all?diff.map(x=>fields[x.field]+'：选区汇总 '+x.archive.toLocaleString('zh-CN')+'，另一来源 '+x.reference.toLocaleString('zh-CN')+'，差 '+(x.archive-x.reference)):[])],
   verificationReports:['sources/history-expansion/provincial-council-1989-secondary-staging.json','sources/history-expansion/early-election-aggregate-staging.json']};
 }
 return {office,year,all:entry('全部地区',cs,true),counties:cs.filter(c=>c.electorate==='regional').map(c=>entry(countyKey(normalize(c.county),year),[c]))};
}
const taipei1989BulletinPath='sources/history-expansion/taipei-1989-provincial-mayor-bulletin.json';
function applyTaipei1989Bulletin(snapshot,out,b,normalize){
 const county=out.counties.find(c=>c.county===countyKey(normalize('臺北縣'),1989)),regional=snapshot.contests.find(c=>c.county==='臺北縣'),p=b.source;
 if(!county||!regional||b.date!=='1989-12-02'||b.county!=='臺北縣'||b.nature!=='regular'||p?.kind!=='pre-election-bulletin'||p.pdfPage!==1||p.url!=='https://web.cec.gov.tw/api/file/0664419f-e979-411d-9a39-8060e79dee2c.pdf'||!(/^[a-f0-9]{64}$/).test(p.sha256))throw Error('台北县1989公报范围错误');
 const metric=(row,label)=>row.metrics.find(m=>m.label===label),identity=(label,complete,total)=>({group:'identity',label,complete,total});
 const matches=(rows,records,count,mayor)=>{
  if(rows?.length!==count||records?.length!==count)throw Error('台北县1989公报名录数量错误');
  return rows.map((r,j)=>{
   const ref=mayor?records.find(c=>normalize(c.name)===normalize(r.name)):records.find(c=>c.number===r.number);
   if(!ref||r.number!==j+1||!r.name||normalize(r.name)!==normalize(ref.name)||!['男','女'].includes(r.gender)||Object.keys(r).some(k=>!['number','name','gender','partyAsPrinted','nomination'].includes(k))||
     (r.partyAsPrinted!==null&&(typeof r.partyAsPrinted!=='string'||!r.partyAsPrinted))||(r.nomination!==null&&(r.nomination!==r.partyAsPrinted||r.nomination==='無'))||
     (ref.gender!=null&&ref.gender!==r.gender))throw Error('台北县1989公报候选人范围错误');
   if(mayor?(ref.number!=null&&ref.number!==r.number)||(ref.party!=null&&ref.party!==r.nomination&&!(ref.party==='無'&&r.partyAsPrinted==='無')):
     (ref.nomination_mark==='推薦'?ref.party_as_listed:null)!==r.nomination)throw Error('台北县1989公报号次或推荐有异');
   return {ref,r};
  });
 };
 if(out.office==='mayor'){
  const a=matches(b.mayor,regional.candidates,6,true);
  if(new Set(a.map(x=>x.ref)).size!==a.length||a.filter(x=>x.r.nomination).length!==3||a.filter(x=>x.r.partyAsPrinted==='無').length!==3)throw Error('台北县1989县长公报名录不符');
  for(const e of [county,out.all]){
   metric(e,'号次').complete+=a.filter(x=>x.ref.number==null).length;
   metric(e,'性别').complete+=a.filter(x=>x.ref.gender==null).length;
   metric(e,'推荐政党').complete+=a.filter(x=>x.r.nomination&&x.ref.party==null).length;
   e.metrics.push(identity('原台北县县长公报名录',a.length,a.length));
   if(e===county){e.status='partial_verified';e.verificationStatus='partial';e.sourceState='archive_checked';e.coverageNotes=e.coverageNotes.filter(n=>n!=='完整候选人名录及官方票表待核。');}
   e.coverageNotes.push('原台北县公报核实县长6人号次及性别，3人明确推荐，另外3人原表为「无」。已有票数未由公报核实；当选、投票统计与现任待另查。');
   e.verificationReports.push(taipei1989BulletinPath);
  }
 }else if(out.office==='provincial-council'){
  const north=snapshot.contests.find(c=>c.district==='平地山胞（北區）'&&c.county===null);
  const a=matches(b.provincialCouncil?.regional,regional.candidates,19,false),n=matches(b.provincialCouncil?.plainsNorth,north?.candidates,2,false);
  if(a.filter(x=>x.r.nomination).length!==15||n.filter(x=>x.r.nomination).length!==1)throw Error('台北县1989省议员公报名录不符');
  for(const e of [county,out.all]){
   const records=e===county?a:[...a,...n];
   metric(e,'候选人性别').complete+=records.filter(x=>x.ref.gender==null).length;
   e.metrics.push(identity('原台北县公报候选人名录',records.length,records.length));
   e.coverageNotes.push(e===county?'原台北县省议员公报核实19名区域候选人性别及15条既有正式推荐。空栏与「无」分别保留；公报不核结果或县级统计。':'原台北县省议员公报核实19名区域及2名北区平地少数民族候选人性别、16条既有明确推荐；少数民族北区不重复计入原台北县区域范围。未变更票数、席次、当选或分乡数据。');
   e.verificationReports.push(taipei1989BulletinPath);
  }
 }else throw Error('不支持的台北县1989公报选举类别');
 return out;
}
const kaohsiungMayor1989Path='sources/history-expansion/mayor-kaohsiung-1989-official.json';
function adjudicateKaohsiungMayor1989(snapshot,b){
 const region=snapshot.contests.find(c=>c.county==='高雄縣'),src=b.sources,proof=src?.townReturns,r=b.countySourceRuling,stats=b.countyStatistics;
 const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),safe=n=>Number.isSafeInteger(n)&&n>=0,keys=[...Object.keys(fields),'received_not_cast'];
 const ok=x=>x&&keys.every(f=>safe(x[f]))&&x.valid_votes+x.invalid_votes===x.ballots_cast&&x.ballots_cast+x.received_not_cast<=x.registered_voters;
 if(!region||region.candidates.length!==3||b.office!=='mayor'||b.date!=='1989-12-02'||b.county!=='高雄縣'||b.nature!=='regular'||b.scope!=='former-kaohsiung-county-only'||src?.roster?.pdfPage!==1||src.roster.printedPage!==313||src.roster.url!=='https://web.cec.gov.tw/api/file/7e022d25-1e04-4059-865e-162727e62489.pdf'||proof?.url!=='https://web.cec.gov.tw/api/file/85779386-78a9-47b7-8600-dbe003e677c9.pdf'||proof.pdfPages?.join()!=='1,2'||proof.printedPages?.join()!=='323,324'||[src.roster,proof].some(v=>!(/^[a-f0-9]{64}$/).test(v.sha256)))throw Error('高雄县1989县长原件范围错误');
 if(!ok(stats)||r?.status!=='adjudicated'||r.pdfPage!==1||r.asPrinted!==146181||r.applied!==stats.ballots_cast||r.applied!==r.received-stats.received_not_cast||r.applied!==546181||stats.received_not_cast!==60||region.sourceVoteSum!==stats.valid_votes||b.towns?.length!==27||b.candidates?.length!==3)throw Error('高雄县1989县长总计裁定错误');
 const towns=new Set(),names=['鳳山市','林園鄉','大寮鄉','大樹鄉','仁武鄉','大社鄉','鳥松鄉','岡山鎮','橋頭鄉','燕巢鄉','田寮鄉','阿蓮鄉','路竹鄉','湖內鄉','茄萣鄉','彌陀鄉','永安鄉','梓官鄉','旗山鎮','美濃鎮','六龜鄉','甲仙鄉','杉林鄉','內門鄉','茂林鄉','桃源鄉','三民鄉'];
 for(const [i,t] of b.towns.entries()){
  if(t.name!==names[i]||towns.has(t.name)||t.pdfPage!==1+Number(i>=10)||!ok(t.statistics)||t.votes?.length!==3||!t.votes.every(safe)||sum(t.votes,x=>x)!==t.statistics.valid_votes)throw Error('高雄县1989县长乡镇票表错误');
  towns.add(t.name);
 }
 if(keys.some(f=>sum(b.towns,t=>t.statistics[f])!==stats[f]))throw Error('高雄县1989县长乡镇汇总不闭合');
 const aliases={蔡明曜:'蔡明耀',余陳月英:'余陳月瑛'},expected=['蔡明耀','陳義秋','余陳月瑛'],matched=new Set();
 const candidates=b.candidates.map((c,i)=>{
  const ref=region.candidates.find(x=>x.name===c.secondaryName);
  if(!ref||matched.has(ref)||c.name!==expected[i]||c.number!==i+1||(aliases[ref.name]??ref.name)!==c.name||c.votes!==ref.votes||c.votes!==sum(b.towns,t=>t.votes[i])||c.gender!==['男','男','女'][i]||c.nomination!==[null,'中國國民黨','民主進步黨'][i]||c.partyFieldBlank!==(i===0)||c.elected!==(i===2)||['number','gender','party','elected'].some(f=>ref[f]!=null&&ref[f]!==({number:c.number,gender:c.gender,party:c.nomination,elected:c.elected})[f]))throw Error('高雄县1989县长原件候选人错误');
  matched.add(ref);
  return {...ref,name:c.name,number:c.number,gender:c.gender,party:c.nomination,elected:c.elected};
 });
 const variants=(snapshot.conflicts||[]).filter(f=>f.county==='高雄縣'&&aliases[f.candidate]===f.otherName&&b.candidates.some(c=>c.secondaryName===f.candidate&&c.votes===f.votes));
 if(variants.length!==2||new Set(variants.map(v=>v.candidate)).size!==2||Object.keys(fields).some(f=>region[f]!=null&&region[f]!==stats[f]))throw Error('高雄县1989县长既有异文或统计不符');
 return {...snapshot,contests:snapshot.contests.map(c=>c===region?{...c,...stats,candidates}:c),conflicts:snapshot.conflicts.filter(x=>!variants.includes(x))};
}
function applyKaohsiungMayor1989Coverage(out,proof,normalize){
 const county=out.counties.find(c=>c.county===countyKey(normalize('高雄縣'),1989));
 if(!county)throw Error('高雄县1989县长完整度缺项');
 for(const e of [county,out.all]){
  if(e===county){if(e.status!=='conflict'){e.status='partial_verified';e.verificationStatus='partial';e.sourceState='archive_checked';}e.coverageNotes=e.coverageNotes.filter(n=>!['完整候选人名录及官方票表待核。','现有票表来自二手资料，票数合计不等同正式有效票；不根据得票高低擅自补当选标记。'].includes(n));}
  e.towns=proof.towns.length;e.townRows=proof.towns.reduce((n,t)=>n+t.votes.length,0);
  e.metrics.find(m=>m.label==='分乡镇票表').complete=e.towns;
  if(e===county)e.metrics.find(m=>m.label==='分乡镇票表').total=e.towns;
  e.metrics.push({group:'core',label:'原高雄县县长原件候选人票与当选',complete:proof.candidates.length,total:proof.candidates.length},{group:'statistics',label:'原高雄县县长乡镇四项投票统计',complete:e.towns,total:e.towns});
  e.coverageNotes.push('原高雄县县长3名候选人票及当选由原清册核实，补齐27乡镇81笔得票及27组投票统计；蔡明耀、余陈月瑛两条原库姓名异文已裁定。县总计栏原印146,181，27乡合计与有效加无效均为546,181实投，保留原印差异。此选务原件不用于核定现任身份；不包含原高雄市。');
  e.verificationReports.push(kaohsiungMayor1989Path);
 }
 return out;
}
const yilanMayor1989Path='sources/history-expansion/mayor-yilan-1989-official.json';
function adjudicateYilanMayor1989(snapshot,b){
 const county=snapshot.contests.find(x=>x.county==='宜蘭縣'),s=b?.source,t=b?.town_partial_statistics;
 const names='宜蘭市 羅東鎮 蘇澳鎮 頭城鎮 礁溪鄉 壯圍鄉 員山鄉 冬山鄉 五結鄉 三星鄉 大同鄉 南澳鄉'.split(' ');
 if(!county||county.candidates.length!==3||b?.schema_version!==1||b.office!=='mayor'||b.nature!=='regular'||b.date!=='1989-12-02'||b.county!==county.county||
 s?.url!=='https://web.cec.gov.tw/api/file/77cca0a0-89b7-40a8-8503-96b0474260f9.pdf'||s.sha256!=='72fa67319a01552c9ba32584641bc9b60cb79c38729f9dcfd8a2d7d36afbc832'||
 String(s.pdf_pages)!=='1,2'||b.candidates?.length!==3||b.towns?.length!==names.length||b.towns.some((r,i)=>r.name!==names[i]||r.votes?.length!==3||
 !r.votes.every(v=>Number.isSafeInteger(v)&&v>=0)||String(r.pdf_pages)!==(i===7?'1,1,2':i<7?'1,1,1':'2,2,2')))throw Error('宜兰县1989县长原件范围错误');
 if(t?.name!=='羅東鎮'||t.registered_voters!==40323||t.ballots_cast!==32204||t.published_turnout_percent!=='79.87'||
 (100*t.ballots_cast/t.registered_voters).toFixed(2)!==t.published_turnout_percent||t.valid_votes!==null||t.invalid_votes!==null||
 t.printed_page!==190||t.pdf_page!==42||!t.source?.startsWith('https://www.lotong.gov.tw/TW/')||!t.source.endsWith('.pdf#page=42'))
 throw Error('宜兰县1989县长罗东统计来源范围错误');
 const candidates=b.candidates.map((c,i)=>{
  const ref=county.candidates.find(x=>x.number===c.number),party=i===0?'無黨籍':c.printed_nomination;
  if(!ref||c.number!==i+1||c.name!==ref.name||c.votes!==ref.votes||party!==ref.party||
  c.printed_nomination!==['無','中國國民黨','民主進步黨'][i]||c.gender!=='男'||c.elected!==(i===2)||
  (ref.gender!=null&&ref.gender!==c.gender)||(ref.elected!=null&&ref.elected!==c.elected)||
  c.votes!==b.towns.reduce((n,r)=>n+r.votes[i],0))throw Error('宜兰县1989县长候选人或分乡票数无法对账');
  return {...ref,gender:c.gender,elected:c.elected};
 });
 return {...snapshot,contests:snapshot.contests.map(c=>c===county?{...c,candidates}:c)};
}
function applyYilanMayor1989Coverage(out,proof,normalize){
 const county=out.counties.find(c=>c.county===countyKey(normalize('宜蘭縣'),1989));
 for(const e of [county,out.all]){
  if(e===county){
   if(e.status!=='conflict'){e.status='partial_verified';e.verificationStatus='partial';e.sourceState='archive_checked';}
   e.rosterVerified=true;e.mayorYilanTownArchive=proof;
   e.coverageNotes=e.coverageNotes.filter(n=>!['完整候选人名录及官方票表待核。','现有票表来自二手资料，票数合计不等同正式有效票；不根据得票高低擅自补当选标记。'].includes(n));
  }
  e.towns+=proof.towns.length;e.townRows+=proof.towns.reduce((n,t)=>n+t.votes.length,0);
  const townMetric=e.metrics.find(m=>m.label==='分乡镇票表');
  townMetric.complete=e.towns;if(e===county)townMetric.total=proof.towns.length;
  e.metrics.push({group:'core',label:'宜兰县长原件候选人票与当选',complete:3,total:3},
   {group:'statistics',label:'罗东镇原件佐证四项投票统计',complete:2,total:4});
  e.coverageNotes.push('宜兰县长原件独立确认既有3人全县票、号次及推荐栏，补3人性别及当选标记、12乡镇36笔候选人票。罗东镇选举人数40,323、实投32,204、公布投票率79.87%；未以票差推算有效或无效票。与原高雄县分开计数，现任、县级四项统计及其他乡镇投票统计待查。');
  e.verificationReports.push(yilanMayor1989Path);
 }
}
const taipeiMayor1989OriginalPath='sources/history-expansion/mayor-taipei-1989-official.json';
function adjudicateTaipeiMayor1989(snapshot,a,bulletin){
 const region=snapshot.contests.find(c=>c.county==='臺北縣'),src=a?.sources,towns=a?.towns,stats=a?.county_statistics;
 const scope='板橋市 三重市 中和市 永和市 新莊市 新店市 樹林鎮 鶯歌鎮 三峽鎮 淡水鎮 汐止鎮 瑞芳鎮 土城鄉 蘆洲鄉 五股鄉 泰山鄉 林口鄉 深坑鄉 石碇鄉 坪林鄉 三芝鄉 石門鄉 八里鄉 平溪鄉 雙溪鄉 貢寮鄉 金山鄉 萬里鄉 烏來鄉'.split(' ');
 const paths={
  town_returns:['f5b7b1c1-cf33-42ad-b21b-de1b535caf15','f16565871911b6609656f7682e9a0350436b551d66f401844027a37c4b02e4b3',16543,2,454],
  profile_page1:['d479dbda-b19f-4231-86e7-bc91b8f769ff','6b016740e80f8001b7af230e7579ed7600148a80c07657ecd4257f804f8b2fd2',16541,1,437],
  profile_page2:['f5b7b1c1-cf33-42ad-b21b-de1b535caf15','f16565871911b6609656f7682e9a0350436b551d66f401844027a37c4b02e4b3',16543,1,438],
  provincial_winner:['6eec22c6-99c4-482b-94b5-7ee51e52cd41','992d741ed229789225bd34a0a953533d88f28658e05b1317810725e03432fca8',16539,1,411]};
 const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0),safe=x=>Number.isSafeInteger(x)&&x>=0,keys=[...Object.keys(fields),'received_not_cast'];
 const profile=p=>p&&keys.every(k=>safe(p[k]))&&p.ballots_cast===p.valid_votes+p.invalid_votes&&p.ballots_cast+p.received_not_cast<=p.registered_voters;
 if(!region||region.candidates.length!==6||a?.schema_version!==1||a.date!=='1989-12-02'||a.office!=='mayor'||a.county!==region.county||a.nature!=='regular'||
  towns?.length!==scope.length||a.candidates?.length!==6||bulletin?.mayor?.length!==6||
  Object.entries(paths).some(([key,[id,sha,article,pdf,printed]])=>{
   const s=src?.[key];return s?.url!=='https://web.cec.gov.tw/api/file/'+id+'.pdf'||s.catalog!=='https://web.cec.gov.tw/tpcec/article/'+article||s.sha256!==sha||s.pdf_page!==pdf||s.printed_page!==printed;
  }))throw Error('原台北县1989县长原件范围错误');
 if(!profile(stats)||keys.map(k=>stats[k]).join()!=='1771296,1319949,1284441,35508,46'||a.published_turnout_percent!=='74.52'||
  (100*stats.ballots_cast/stats.registered_voters).toFixed(2)!==a.published_turnout_percent||
  towns.some((t,i)=>t.name!==scope[i]||t.profiles_page!==(i<14?437:438)||!profile(t.statistics)||t.votes?.length!==6||
     !t.votes.every(safe)||sum(t.votes,x=>x)!==t.statistics.valid_votes)||
  keys.some(k=>sum(towns,t=>t.statistics[k])!==stats[k]))throw Error('原台北县1989县长投票概况无法对账');
 if(region.sourceVoteSum!==stats.valid_votes||keys.some(k=>region[k]!=null&&region[k]!==stats[k])||new Set(a.candidates.map(c=>c.name)).size!==6)throw Error('原台北县1989县长已有数据与原件不一致');
 const candidates=a.candidates.map((c,i)=>{
  const ref=region.candidates.find(r=>r.name===c.name),p=bulletin.mayor[i];
  if(!ref||c.number!==i+1||c.name!==p.name||c.votes!==ref.votes||c.votes!==sum(towns,t=>t.votes[i])||
   c.elected!==(i===5)||i===5&&(c.name!=='尤清'||c.votes!==626333)||ref.elected!=null&&ref.elected!==c.elected)throw Error('原台北县1989县长候选人无法对账');
  return {...ref,elected:c.elected};
 });
 return {...snapshot,contests:snapshot.contests.map(c=>c===region?{...c,...stats,candidates}:c)};
}
function applyTaipeiMayor1989Coverage(out,archive,bulletin,normalize){
 const county=out.counties.find(c=>c.county===countyKey(normalize('臺北縣'),1989));
 for(const e of [county,out.all]){
  if(e===county){
   e.rosterVerified=true;
   e.mayorTaipeiTownArchive={...archive,candidates:archive.candidates.map((c,i)=>({...c,gender:bulletin.mayor[i].gender,printed_nomination:bulletin.mayor[i].partyAsPrinted}))};
   e.coverageNotes=e.coverageNotes.filter(n=>!n.startsWith('原台北县公报核实县长')&&!n.startsWith('现有票表来自二手资料'));
  }
  e.towns+=archive.towns.length;e.townRows+=archive.towns.reduce((n,t)=>n+t.votes.length,0);
  const tm=e.metrics.find(x=>x.label==='分乡镇票表');tm.complete=e.towns;if(e===county)tm.total=e.towns;
  e.metrics.push({group:'core',label:'原台北县长逐人原件得票',complete:6,total:6},{group:'statistics',label:'原台北县长分乡镇四项投票统计',complete:29,total:29});
  e.coverageNotes.push('原台北县原表印454核对既有6人县票并新增29乡镇174笔候选人得票；两个概况页印437–438和乡镇结果表的四项统计一致。全县选民1,771,296、实投1,319,949、有效1,284,441、无效35,508。尤清626,333票当选由省选委会公告印411另证；候选人号次、性别及三项正式推荐按同届公报，现任待核。');
  e.verificationReports.push(taipeiMayor1989OriginalPath);
 }
}
const provincialMayor1989WinnerPath='sources/history-expansion/mayor-1989-provincial-winners-p411.json';
function adjudicateProvincialMayor1989Winners(snapshot,a){
 const src=a?.source,order='臺北縣 宜蘭縣 桃園縣 新竹縣 苗栗縣 臺中縣 彰化縣 南投縣 雲林縣 嘉義縣 臺南縣'.split(' ');
 if(a?.schema_version!==1||a.office!=='mayor'||a.date!=='1989-12-02'||a.nature!=='regular'||
  src?.url!=='https://web.cec.gov.tw/api/file/6eec22c6-99c4-482b-94b5-7ee51e52cd41.pdf'||
  src.catalog!=='https://web.cec.gov.tw/tpcec/article/16539'||src.sha256!=='992d741ed229789225bd34a0a953533d88f28658e05b1317810725e03432fca8'||
  src.announcement_date!=='1989-12-09'||src.printed_page!==411||src.pdf_page!==1||src.partial_edition!==true||
  a.winners?.map(r=>r.county).join(' ')!==order.join(' '))throw Error('1989县市长省当选公告原件范围错误');
 const updated=new Map();
 for(const [i,r] of a.winners.entries()){
  const region=snapshot.contests.find(c=>c.county===r.county),name=i===10?'李亞樵':r.name;
  const ref=region?.candidates.find(c=>c.name===name),actualGender=i===6?'女':'男';
  if(!ref||ref.votes!==r.votes||(ref.gender!=null&&ref.gender!==r.gender)||r.gender!==actualGender||
     ref.elected===false||region.candidates.some(c=>c!==ref&&c.elected===true)||
     i===10&&(r.name!=='李雅樵'||r.votes!==243766))throw Error('1989县市长省公告与已存当选范围不一致');
  updated.set(region,{...region,candidates:region.candidates.map(c=>c===ref?{...c,name:r.name,gender:r.gender,elected:true,...(i===10?{prior_name:ref.name}:null)}:c)});
 }
 const conflicts=snapshot.conflicts.filter(c=>!(c.county==='臺南縣'&&c.candidate==='李亞樵'&&c.otherName==='李雅樵'&&c.votes===243766));
 if(conflicts.length!==snapshot.conflicts.length-1)throw Error('1989县市长省公告缺台南姓名异文对照');
 return {...snapshot,contests:snapshot.contests.map(c=>updated.get(c)||c),conflicts};
}
function applyProvincialMayor1989WinnerCoverage(result,proof,normalize){
 const covered=proof.winners.slice(2);
 for(const r of covered){
  const row=result.counties.find(c=>c.county===countyKey(normalize(r.county),1989));
  if(!row)throw Error('1989县市长省公告所属县不在完整度表');
  if(row.status!=='conflict'){row.status='partial_verified';row.verificationStatus='partial';row.sourceState='archive_checked';}
  row.mayorWinnerProof={source:proof.source,winners:[r]};
  row.metrics.push({group:'core',label:'省公告明确当选结果',complete:1,total:1});
  row.coverageNotes.push('省选委会1989年12月9日正式当选公告印411，核实'+normalize(r.name)+'、'+r.gender+'、'+r.votes.toLocaleString('zh-CN')+'票当选；其余候选人号次、推荐、身份与投票统计不由当选公告推断。'+(r.county==='臺南縣'?'原暂存李亚樵，原公告为李雅樵；李宗潘／李宗藩姓名采用值另见独立裁定证据。':''));
  row.verificationReports.push(provincialMayor1989WinnerPath);
 }
 const all=result.all;
 all.mayorWinnerProof={source:proof.source,winners:proof.winners};
 all.metrics.push({group:'core',label:'省公告印411所列县的当选结果',complete:11,total:11});
 all.coverageNotes.push('取得省选委会正式当选公告印411的11个县：新增9名当选人标记及性别，原台北县、宜兰县已由其他原件确认，不重复计数。本页不是21个县市完整名单；其他来源异文与采用值分别留档。');
 all.verificationReports.push(provincialMayor1989WinnerPath);
}
const pingtungMayor1989Path='sources/history-expansion/mayor-pingtung-1989-official.json';
function adjudicatePingtungMayor1989(snapshot,a){
 const region=snapshot.contests.find(c=>c.county==='屏東縣'),stats=a?.county_statistics,s=a?.sources,towns=a?.towns;
 const fields5=[...Object.keys(fields),'received_not_cast'];
 const scope='屏東市 潮州鎮 東港鎮 恆春鎮 萬丹鄉 長治鄉 麟洛鄉 九如鄉 里港鄉 鹽埔鄉 高樹鄉 萬巒鄉 內埔鄉 竹田鄉 新埤鄉 枋寮鄉 新園鄉 崁頂鄉 林邊鄉 南州鄉 佳冬鄉 琉球鄉 車城鄉 滿州鄉 枋山鄉 三地門鄉 霧臺鄉 瑪家鄉 泰武鄉 來義鄉 春日鄉 獅子鄉 牡丹鄉'.split(' ');
 const sum=(rs,f)=>rs.reduce((n,r)=>n+f(r),0),safe=x=>Number.isSafeInteger(x)&&x>=0;
 const good=p=>p&&fields5.every(f=>safe(p[f]))&&p.valid_votes+p.invalid_votes===p.ballots_cast&&p.ballots_cast+p.received_not_cast<=p.registered_voters;
 if(!region||region.candidates.length!==2||a?.schema_version!==1||a.county!=='屏東縣'||a.date!=='1989-12-02'||a.office!=='mayor'||a.nature!=='regular'||
  towns?.length!==33||a.candidates?.length!==2||s?.town_returns?.url!=='https://web.cec.gov.tw/api/file/f1667f04-3ed0-4e3f-adb4-9e4a93e8fad3.pdf'||
  s.town_returns.sha256!=='363d1a6076c9b968ebf200fea30353eac158bf761c58b07bffd34043bc1be6f9'||s.town_returns.pdf_pages?.join()!=='1,2'||
  s.jurisdiction_name!=='https://tcmb.culture.tw/zh-tw/detail?id=624926&indexCode=Culture_Object'||
  s.winner_history!=='https://digitalarchive.cultural.pthg.gov.tw/muse_download/4d981d21ff18abb0bb417b09b89f946e?download=1#page=79'||
  s.winner_dated_tenure!=='https://www.ey.gov.tw/Page/9277F759E41CCD91/de1cb840-6392-4004-a852-42bfa3809553'||
  s.gender?.join()!=='https://www.ly.gov.tw/Pages/List.aspx?nodeid=849,https://www.ly.gov.tw/Pages/List.aspx?nodeid=1005')
    throw Error('屏东县1989县长原件范围错误');
 if(!good(stats)||fields5.map(k=>stats[k]).join()!=='575413,431078,420961,10117,86'||a.county_turnout_printed!=='74.92%'||
  towns.some((r,i)=>{
   const p=r.statistics;return r.name_as_printed!==scope[i]||r.name!==(i===25?'三地鄉':scope[i])||!good(p)||
    r.votes?.length!==2||!r.votes.every(safe)||sum(r.votes,x=>x)!==p.valid_votes||
    r.issued!==p.ballots_cast+p.received_not_cast||!safe(r.unused)||r.issued+r.unused!==p.registered_voters||
    (r.uncast_source_cell==='-'?p.received_not_cast!==0:String(p.received_not_cast)!==r.uncast_source_cell)||
    (100*p.ballots_cast/p.registered_voters).toFixed(2)+'%'!==r.published_turnout;
  })||fields5.some(k=>sum(towns,t=>t.statistics[k])!==stats[k])||region.sourceVoteSum!==stats.valid_votes||
  fields5.some(k=>region[k]!=null&&region[k]!==stats[k]))throw Error('屏东县1989县长县乡投票统计无法对账');
 const candidates=a.candidates.map((c,i)=>{
  const ref=region.candidates.find(r=>r.name===c.name);
  if(!ref||c.name!==['蘇貞昌','曾永權'][i]||c.gender!=='男'||c.number!==i+1||c.votes!==ref.votes||c.votes!==sum(towns,t=>t.votes[i])||c.elected!==(i===0)||
     (ref.elected!=null&&ref.elected!==c.elected)||(ref.number!=null&&ref.number!==c.number)||(ref.gender!=null&&ref.gender!==c.gender))
      throw Error('屏东县1989县长逐人数据不符');
  return {...ref,number:c.number,gender:c.gender,elected:c.elected};
 });
 return {...snapshot,contests:snapshot.contests.map(c=>c===region?{...c,...stats,candidates}:c)};
}
function applyPingtungMayor1989Coverage(out,a,normalize){
 const county=out.counties.find(c=>c.county===countyKey(normalize('屏東縣'),1989));
 if(!county)throw Error('1989屏东县长完整度范围错误');
 for(const row of [county,out.all]){
  if(row===county){
    if(row.status!=='conflict'){row.status='partial_verified';row.verificationStatus='partial';row.sourceState='archive_checked';}
    row.rosterVerified=true;row.mayorPingtungTownArchive=a;
    row.coverageNotes=row.coverageNotes.filter(n=>!n.startsWith('完整候选人名录')&&!n.startsWith('现有票表来自二手资料'));
  }
  row.towns+=33;row.townRows+=66;
  const tm=row.metrics.find(m=>m.label==='分乡镇票表');tm.complete=row.towns;if(row===county)tm.total=33;
  row.metrics.push({group:'statistics',label:'屏东县长分乡镇四项投票统计',complete:33,total:33});
  row.coverageNotes.push('屏东县官方两页核实既有2人县票及号次，补33乡镇66笔逐人得票与四项概况。全县选民575,413、实投431,078、有效420,961、无效10,117。两人性别由官方履历核实，苏贞昌胜选由同届任职的官方记载核实。三地乡按1989名称展示并保留表印三地门乡；不推现任、推荐或当届地图边界。');
  row.verificationReports.push(pingtungMayor1989Path);
 }
}
const incumbentMayor1989Path='sources/history-expansion/mayor-1989-incumbents-review.json';
function adjudicateMayor1989Incumbents(snapshot,proof){
 const expected=[['高雄縣','余陳月瑛',299713],['嘉義縣','何嘉榮',95721],['臺東縣','鄭烈',55193],['臺南縣','李雅樵',243766]];
 const s=proof?.source,rows=proof?.incumbents;
 if(proof?.schema_version!==1||proof.office!=='mayor'||proof.date!=='1989-12-02'||proof.nature!=='regular'||proof.evidence_scope!=='named positive incumbents only'||
   s?.sha256!=='b19420752a06c1b61d39afba16f42b25a822dfc2b0478b63f17adcbed847cbcf'||s.pdf_page!==14||s.printed_page!==14||
   s.url!=='https://jestw.nccu.edu.tw/uploads/paper/tw/%E7%B8%A3%E5%B8%82%E9%95%B7%E9%80%A3%E4%BB%BB%E9%97%9C%E9%8D%B5%E4%BD%95%E5%9C%A8%EF%BC%9F%E5%BD%B1%E9%9F%BF%E7%B8%A3%E5%B8%82%E9%95%B7%E9%81%B8%E8%88%89%E5%9B%A0%E7%B4%A0%E6%8E%A2%E8%A8%8E.pdf#page=14'||s.table!=='附錄二、尋求連任縣市長名單'||rows?.length!==expected.length)
     throw Error('1989县市长现任身份依据范围不符');
 const updates=new Map();
 rows.forEach((r,i)=>{
  const [county,name,votes]=expected[i],region=snapshot.contests.find(c=>c.county===county);
  const matches=region?.candidates.filter(c=>c.name===name&&c.votes===votes);
  if(r.county!==county||r.name!==name||r.incumbent!==true||matches?.length!==1||matches[0].incumbent===false)
    throw Error('1989县市长现任身份候选人对照错误');
  updates.set(region,{...region,candidates:region.candidates.map(c=>c===matches[0]?{...c,incumbent:true}:c)});
 });
 return {...snapshot,contests:snapshot.contests.map(c=>updates.get(c)??c)};
}
function applyMayor1989IncumbentCoverage(out,proof,normalize){
 const {incumbents,source}=proof;
 for(const r of incumbents){
  const row=out.counties.find(c=>c.county===countyKey(normalize(r.county),1989));
  if(!row)throw Error('1989县市长现任身份县市不在完整度表');
  row.mayorIncumbentProof={source,incumbents:[r]};
  row.coverageNotes.push('《选举研究》附录二明确列'+normalize(r.name)+'寻求连任；未列名者仍待核。');
  row.verificationReports.push(incumbentMayor1989Path);
 }
 out.all.mayorIncumbentProof={source,incumbents};
 out.all.coverageNotes.push('《选举研究》附录二明确列4人于1989年寻求连任，逐人核对既有县市及姓名；未用当选结果或上届结果推断现任身份，未列名者仍待核。');
 out.all.verificationReports.push(incumbentMayor1989Path);
}
const penghuMayorChroniclePath='sources/history-expansion/penghu-mayor-1989-and-1993-review.json';
function adjudicatePenghuMayor1989(snapshot,a){
 const r=snapshot.contests.find(c=>c.county==='澎湖縣'),e=a?.elections?.find(e=>e.date==='1989-12-02'),c=e?.candidates?.[0],t=e?.towns,s=e?.county_stats_as_printed;
 const fields5=[...Object.keys(fields),'received_not_cast'],names='馬公市 湖西鄉 白沙鄉 西嶼鄉 望安鄉 七美鄉'.split(' ');
 const votes=[19539,5443,3850,3292,1478,1186],expected=[62314,40605,34788,5817,2];
 const sum=(rows,f)=>rows.reduce((n,x)=>n+f(x),0),ok=x=>x&&fields5.every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)&&x.valid_votes+x.invalid_votes===x.ballots_cast&&x.ballots_cast+x.received_not_cast<=x.registered_voters;
 const bad=()=>{throw Error('1989澎湖县长县志资料无法对账');};
 if(a?.schema_version!==1||a.office!=='mayor'||a.county!=='澎湖縣'||a.source_tier!=='county-gazetteer-citing-county-election-commission'||
   a.sources?.map(x=>x.printed_page).join()!=='87,88,89,90'||a.sources[1].sha256!=='e451430e61d1f62df2119f9d287fc3dc408b800604696e83f1c6c85f0dbc9014'||
   a.sources[3].sha256!=='36b086b3b4e24943e88eb0322235e6a660b1ee918d5590ee3ca24a335feecd0f'||!r||r.candidates.length!==1||e?.nature!=='regular'||
   e.candidates.length!==1||c.name!=='王乾同'||c.elected!==true||c.number!==1||c.gender!=='男'||c.party_as_printed!=='中國國民黨'||
   c.county_votes_literal!=='3,4788'||c.county_votes!==34788||c.town_votes?.join()!==votes.join()||r.sourceVoteSum!==34788||!ok(s)||
   fields5.some((k,i)=>s[k]!==expected[i]||r[k]!=null&&r[k]!==s[k])||t?.length!==6||Object.keys(e.town_to_county_nonclosure??{}).length)bad();
 const ref=r.candidates[0];
 if(ref.name!==c.name||ref.votes!==c.county_votes||ref.elected===false||ref.number!=null&&ref.number!==c.number||ref.gender!=null&&ref.gender!==c.gender||
   t.some((x,i)=>x.name!==names[i]||!ok(x.stats_as_printed)||x.stats_as_printed.valid_votes!==votes[i])||
   fields5.some(k=>sum(t,x=>x.stats_as_printed[k])!==s[k])||sum(votes,v=>v)!==c.county_votes)bad();
 const county={...r,...s,candidates:[{...ref,number:c.number,gender:c.gender,elected:true}]};
 return {...snapshot,contests:snapshot.contests.map(x=>x===r?county:x)};
}
function applyPenghuMayor1989Coverage(out,a,normalize){
 const county=out.counties.find(c=>c.county===countyKey(normalize('澎湖縣'),1989)),e=a.elections.find(e=>e.date==='1989-12-02');
 if(!county)throw Error('1989澎湖县长完整度范围错误');
 for(const r of [county,out.all]){
  if(r===county){
   r.rosterVerified=true;r.mayorPenghuArchive={source:a.sources,election:e};
   if(r.status!=='conflict'){r.status='partial_verified';r.verificationStatus='partial';r.sourceState='archive_checked';}
   r.coverageNotes=r.coverageNotes.filter(n=>!n.startsWith('完整候选人名录')&&!n.startsWith('现有票表来自二手资料'));
  }
  r.towns+=6;r.townRows+=6;const m=r.metrics.find(m=>m.label==='分乡镇票表');m.complete=r.towns;if(r===county)m.total=6;
  r.metrics.push({group:'statistics',label:'澎湖县长分乡镇四项投票统计',complete:6,total:6});
  r.coverageNotes.push('澎湖县志印87–90载王乾同单独参选并当选，补6乡镇逐人票和投票统计；34,788张县有效票及六乡之和与既有县票相同，不重复录入。表列党籍不作正式推荐。县、马公、湖西公布率分别比实投÷选举人数高0.01个百分点，保留原印。');
  r.verificationReports.push(penghuMayorChroniclePath);
 }
}
const mayor1989LocalWinnerPath='sources/history-expansion/mayor-1989-four-local-winner-evidence.json';
function adjudicateMayor1989LocalWinners(snapshot,a){
 const expected=[
  ['花蓮縣','吳國棟',83975,'government-officeholder-registry','https://www.hl.gov.tw/cp.aspx?n=32742'],
  ['臺東縣','鄭烈',55193,'public-broadcaster-explicit-election','https://www.ner.gov.tw/Program/Episode/26062221212805416/'],
  ['臺南市','施治明',171630,'government-cultural-archive-explicit-election','https://tcmb.culture.tw/zh-tw/detail?id=615056&indexCode=Culture_Object'],
  ['新竹市','童勝男',76456,'election-commission-statistical-table','https://web.cec.gov.tw/api/file/2311111e-030d-450f-a4dc-d2b3648201dd.pdf#page=1']
 ];
 if(a?.schema_version!==1||a.office!=='mayor'||a.nature!=='regular'||a.date!=='1989-12-02'||a.records?.length!==4)throw Error('1989县市长地方当选佐证范围不符');
 const patched=new Map();
 for(const [i,r] of a.records.entries()){
  const [county,name,votes,kind,url]=expected[i],s=r.source,d=snapshot.contests.find(x=>x.county===county);
  const c=d?.candidates.find(x=>x.name===name&&x.votes===votes),p=r.profile;
  if(r.county!==county||r.name!==name||r.existing_votes!==votes||s?.kind!==kind||s.url!==url||
    !/^[a-f0-9]{64}$/.test(s.snapshot_sha256)||!s.locator||!s.title||!s.publisher||!c||c.elected===false||d.candidates.some(x=>x!==c&&x.elected===true)||
    (i!==3?Object.hasOwn(r,'profile'):p?.registered_voters!==198937||p.ballots_cast!==139340||p.published_turnout_percent!=='70.04'||p.valid_votes!==null||p.invalid_votes!==null||
      d.registered_voters!=null&&d.registered_voters!==p.registered_voters||d.ballots_cast!=null&&d.ballots_cast!==p.ballots_cast))throw Error('1989县市长地方当选佐证无法匹配');
  patched.set(d,{...d,...(p?{registered_voters:p.registered_voters,ballots_cast:p.ballots_cast}:{}),candidates:d.candidates.map(x=>x===c?{...x,elected:true}:x)});
 }
 return {...snapshot,contests:snapshot.contests.map(x=>patched.get(x)??x)};
}
function applyMayor1989LocalWinnerCoverage(out,a,normalize){
 const all=out.all;
 for(const r of a.records){
  const row=out.counties.find(c=>c.county===countyKey(normalize(r.county),1989));
  if(!row)throw Error('1989县市长地方当选佐证县市不匹配');
  if(row.status!=='conflict'){row.status='partial_verified';row.verificationStatus='partial';row.sourceState='archive_checked';}
  row.mayorLocalWinnerEvidence=[r];
  row.coverageNotes.push(normalize(r.name)+'的当选已核：'+normalize(r.source.publisher)+'《'+normalize(r.source.title)+'》。既有县市票仅用于候选人定位，不宣称由此资料复核得票。');
  if(r.profile)row.coverageNotes.push('新竹市选委会统计表列选举人数198,937、投票人数139,340和公布投票率70.04%；未公布有效或无效票，不以次级候选人总票反推，候选人姓名异文仍保留。');
  row.metrics.push({group:'identity',label:'地方资料佐证当选人',complete:1,total:1},...(r.profile?[{group:'statistics',label:'新竹市投票概况已核字段',complete:2,total:4}]:[]));
  row.verificationReports.push(mayor1989LocalWinnerPath);
 }
 all.mayorLocalWinnerEvidence=a.records;
 all.metrics.push({group:'identity',label:'地方资料佐证当选人',complete:4,total:4},{group:'statistics',label:'新竹市投票概况已核字段',complete:2,total:4});
 all.coverageNotes.push('新竹市以选委会概况明确当选；花莲县以县政府历任县长正式任职资料对应；台东县和原台南市分别以公营教育电台与国家文化档案明载当选佐证，非当届票表或公告。不重复录入既有县市票。');
 all.verificationReports.push(mayor1989LocalWinnerPath);
}
const mayor1989FinalWinnerPath='sources/history-expansion/mayor-1989-final-three-winner-evidence.json';
function adjudicateMayor1989FinalWinners(snapshot,a){
 const proof=[
  ['基隆市','林水木',88338,88338,'municipal-chronicle-election-result','https://tm.ncl.edu.tw/article?u=017_085_0000835774','https://tm.ncl.edu.tw/article?u=017_085_0000835802'],
  ['臺中市','林柏榕',207959,null,'government-gazetteer-officeholder-table','https://www.dali.taichung.gov.tw/media/324380/3369272371.pdf#page=6','https://irlib.pccu.edu.tw/bitstream/987654321/1097/1/RRPF890100.pdf#page=101'],
  ['嘉義市','張文英',57627,null,'contemporaneous-municipal-record-and-term-crosscheck','https://teric.naer.edu.tw/wSite/ct?ctNode=645&mp=teric_b&xItem=1849487','https://nhuir.nhu.edu.tw/retrieve/21073/101NHU05356015-001.pdf#page=141']
 ];
 if(a?.schema_version!==1||a.office!=='mayor'||a.nature!=='regular'||a.date!=='1989-12-02'||a.records?.length!==3)throw Error('1989三市当选资料范围不符');
 const updates=new Map();
 for(const [i,r] of a.records.entries()){
  const [county,name,votes,published,kind,url,second]=proof[i],s=r.source,d=snapshot.contests.find(x=>x.county===county);
  const c=d?.candidates.find(x=>x.name===name&&x.votes===votes);
  if(r.county!==county||r.name!==name||r.existing_votes!==votes||r.published_winner_votes!==published||s?.kind!==kind||s.url!==url||
    r.corroboration?.url!==second||!r.corroboration.title||!s.title||!s.locator||!s.publisher||Object.hasOwn(r,'profile')||
    i===0&&s.snapshot_sha256!=='9f2b2e7fe8cd23c954defd77ab8ec56d9d258d09f600af4fbf23a1d20198ad71'||
    !c||c.elected===false||d.candidates.some(x=>x!==c&&x.elected===true))throw Error('1989三市当选资料对象、来源或得票核对失败');
  updates.set(d,{...d,candidates:d.candidates.map(x=>x===c?{...x,elected:true}:x)});
 }
 return {...snapshot,contests:snapshot.contests.map(x=>updates.get(x)??x)};
}
function applyMayor1989FinalWinnerCoverage(out,a,normalize){
 for(const r of a.records){
  const row=out.counties.find(c=>c.county===countyKey(normalize(r.county),1989));
  if(!row)throw Error('1989三市当选资料县市不匹配');
  if(row.status!=='conflict'){row.status='partial_verified';row.verificationStatus='partial';row.sourceState='archive_checked';}
  row.mayorLocalWinnerEvidence=[r];
  row.metrics.push({group:'identity',label:'地方资料佐证当选人',complete:1,total:1});
  row.coverageNotes.push('据'+normalize(r.source.publisher)+'核实'+normalize(r.name)+'当选。'+(r.published_winner_votes!=null?'市志记载88,338票，与既有县市总票一致，不重复录入。':'来源为任职交叉记录，不替代选务机关原票表。'));
  row.verificationReports.push(mayor1989FinalWinnerPath);
 }
 const all=out.all;
 all.mayorLocalWinnerEvidence=[...(all.mayorLocalWinnerEvidence||[]),...a.records];
 const sum=all.mayorLocalWinnerEvidence.length;
 const metric=all.metrics.find(m=>m.label==='地方资料佐证当选人');
 if(metric){metric.complete=sum;metric.total=sum;}else all.metrics.push({group:'identity',label:'地方资料佐证当选人',complete:sum,total:sum});
 const winners=all.metrics.find(m=>m.label==='正式当选人');
 all.coverageNotes.push('目前已有'+winners.complete+'／'+winners.total+'县市当选身份有佐证。本批基隆用市志投票日实录，原台中市和嘉义市用正式任职与独立资料交叉；不表示已取到所有当届正式票表，其他字段和原有冲突继续保留。');
 all.verificationReports.push(mayor1989FinalWinnerPath);
}
const keelungEarlyYearbookPath='sources/history-expansion/keelung-1989-1990-profiles-review.json';
function keelungEarlyYearbookEvidence(a,office){
 const src=a?.source,r=a?.[office],p=r?.profile,mayor=office==='mayor';
 const eq=(a,b)=>Array.isArray(a)&&a.join()===b.join(),fields=['registered_voters','ballots_cast','valid_votes','invalid_votes','received_not_cast'];
 const expected=mayor?[224990,161099,156944,4155,9]:[225324,133107,130475,2632,2];
 if(a?.schema_version!==1||a.county!=='基隆市'||src?.url!=='https://www.klcg.gov.tw/wSite/public/Attachment/022/f1638788728150.pdf'||
   src.sha256!=='f1d9aaf6cc4639e496c692ca3e6b2908dcc8fc4eb49085ebe05a353094c313c8'||src.as_credited!=='中央選舉委員會'||r?.date!==(mayor?'1989-12-02':'1990-01-20')||
   !eq(r.source_pages,mayor?[31,32]:[33,34])||!eq(r.printed_pages,mayor?['3-30','3-31']:['3-32','3-33'])||r.table!==(mayor?'3-8':'3-9')||
   !p||!eq(fields.map(k=>p[k]),expected)||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast+p.received_not_cast>p.registered_voters||
   p.published_turnout_percent!==(mayor?'71.60':'59.07')||(100*p.ballots_cast/p.registered_voters).toFixed(2)!==p.published_turnout_percent||
   (mayor?r.winner!=='林水木'||r.candidate_count!==3||r.candidate_male_total!==3||r.candidate_female_as_printed!=='-'||!eq(r.candidate_votes_verified_elsewhere,['王拓:66152','金國凱:2454','林水木:88338']):
    r.candidate_count!==58||r.candidate_male_total!==50||r.candidate_female_total!==8||r.winners_count!==28||r.winners_male_count!==25||r.winners_female_count!==3))
     throw Error('1989—1990基隆市统计年报对账错误');
 return {source:src,archive:r,office};
}
function adjudicateKeelungMayor1989(snapshot,a){
 const e=keelungEarlyYearbookEvidence(a,'mayor'),d=snapshot.contests.find(c=>c.county==='基隆市'),p=e.archive.profile;
 const totals=e.archive.candidate_votes_verified_elsewhere;
 if(!d||d.candidates.length!==totals.length||d.sourceVoteSum!==p.valid_votes||d.candidates.reduce((n,c)=>n+c.votes,0)!==p.valid_votes||
   totals.some(x=>!d.candidates.some(c=>c.name+':'+c.votes===x))||d.candidates.some(c=>c.elected===true&&c.name!==e.archive.winner)||
   Object.keys(fields).some(k=>d[k]!=null&&d[k]!==p[k]))throw Error('1989基隆市长年报票数与旧候选人料不符');
 const updated={...d,registered_voters:p.registered_voters,ballots_cast:p.ballots_cast,valid_votes:p.valid_votes,invalid_votes:p.invalid_votes};
 return {...snapshot,contests:snapshot.contests.map(c=>c===d?updated:c)};
}
function applyKeelungMayor1989Profile(out,a,normalize){
 const row=out.counties.find(c=>c.county===countyKey(normalize('基隆市'),1989)),e=keelungEarlyYearbookEvidence(a,'mayor');
 if(!row)throw Error('1989基隆市长完整度县市不匹配');
 if(row.status!=='conflict'){row.status='partial_verified';row.verificationStatus='partial';row.sourceState='archive_checked';}
 row.keelungEarlyProfile=e;
 for(const t of [row,out.all]){
  t.metrics.push({group:'statistics',label:'基隆市长年报四项投票统计',complete:4,total:4});
  t.coverageNotes.push('基隆市统计要览表3-8（引中选会）：选举人数224,990、实投161,099、有效156,944、无效4,155。候选人旧票合计等于有效票；未填分区细目、性别或身份。');
  t.verificationReports.push(keelungEarlyYearbookPath);
 }
}
const keelung1990WinnersPath='sources/history-expansion/keelung-1990-council-winners-review.json';
function attachKeelungCouncil1990Winners(out,row,evidence,yearbook){
 const {archive:summary}=yearbook;
 const groups=['中正區','七堵區','暖暖區','仁愛區','中山區','安樂區','信義區','平地山胞'],counts=[5,4,2,5,4,4,3,1];
 const invalid=()=>{throw Error('1990基隆市议员市志当选名单对账错误')};
 const source=evidence?.source,name=evidence?.corroboration?.name,delimiter=evidence?.corroboration?.delimiter;
 if(!evidence||evidence.schema_version!==1||evidence.county!=='基隆市'||evidence.office!=='council'||
   evidence.date!==summary.date||evidence.term!==12||evidence.evidence_type!=='winner_names_only'||
   evidence.chronicle_turnout_percent!==summary.profile.published_turnout_percent||
   source?.id!=='017_085_0000835831'||source.url!=='https://tm.ncl.edu.tw/article?u=017_085_0000835831'||
   !Array.isArray(evidence.groups)||evidence.groups.length!==groups.length||
   delimiter?.source_fragment!=='謝建政郭民通'||!Array.isArray(delimiter.split)||delimiter.split.join('/')!=='謝建政/郭民通'||
   delimiter.chair_list!=='https://www.kmc.gov.tw/index.php/about-us/psads'||
   delimiter.later_candidacy!=='https://web.cec.gov.tw/api/file/95793944-58f1-4d17-b65d-c589b2bb5dea.pdf#page=5'||
   name?.source_name!=='社卻'||name.display_name!=='杜卻'||name.co_named_councillor!=='鄭林清良'||
   name.within_term!=='https://www.nlma.gov.tw/filesys/file/chinese/committee/cpc/record/370record.pdf#page=28')invalid();
 const observed=new Set();
 for(const [i,g] of evidence.groups.entries()){
  if(g?.source_group!==groups[i]||g.kind!==(i===7?'plain_indigenous':'regional')||!Array.isArray(g.winners)||g.winners.length!==counts[i])invalid();
  for(const w of g.winners){
   if(!w||typeof w.name!=='string'||!/^[\u3400-\u9fff]{2,5}$/.test(w.name)||observed.has(w.name)||
     Object.keys(w).some(k=>k!=='name'&&k!=='source_name')||
     (w.name==='杜卻'?(i!==5||w.source_name!=='社卻'):Object.hasOwn(w,'source_name')))invalid();
   observed.add(w.name);
  }
 }
 if(observed.size!==summary.winners_count||evidence.groups[0].winners.slice(0,2).map(x=>x.name).join('/')!=='謝建政/郭民通'||
    !evidence.groups[5].winners.some(x=>x.name==='杜卻')||!evidence.groups[5].winners.some(x=>x.name==='鄭林清良')||
    evidence.groups[7].winners[0].name!=='馬賢生')invalid();
 row.keelungCouncilWinnerChronicle=evidence;
 const metric={group:'identity',label:'基隆市志记载的当选人姓名',complete:observed.size,total:summary.winners_count};
 row.metrics.push(metric,{group:'coverage',label:'市志记录的当选名单分组（非完整票表）',complete:evidence.groups.length,total:null});
 row.coverageNotes.push('市志按七个地区及平地少数民族组列出28名当选人，与年报当选人数一致；非正式票表，不推定号次、个人性别、推荐政党、得票、应选名额或详细选区边界。');
 out.all.metrics.push(metric);
 out.all.coverageNotes.push('基隆市志另补28名当选人姓名（不计为完整候选人票表）。');
 for(const entry of [row,out.all])entry.verificationReports.push(keelung1990WinnersPath);
}
function appendKeelungCouncil1990Profile(out,a,normalize,winners=null){
 if(!a){if(winners)throw Error('1990基隆市议员缺年报核对');return out;}
 const office='council',e=keelungEarlyYearbookEvidence(a,office),county=countyKey(normalize('基隆市'),1990);
 if(out.counties.some(c=>c.county===county&&c.status!=='unknown'))throw Error('1990基隆市议员旧证据须先去重');
 const row={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,keelungEarlyProfile:e,
  metrics:[{group:'statistics',label:'基隆市议员年报四项投票统计',complete:4,total:4},{group:'coverage',label:'年报列参选人数（非候选人名录）',complete:58,total:null},{group:'identity',label:'年报列当选人数（非姓名或席额）',complete:28,total:null}],
  verificationReports:[keelungEarlyYearbookPath],coverageNotes:['基隆市统计要览表3-9（引中选会）：选举人数225,324、实投133,107、有效130,475、无效2,632。年报载58人参选、28人当选；仅全市统计，不能补列任一人姓名、得票、选区/法定席次或个人性别。']};
 out.all.metrics.push(row.metrics[0]);
 out.all.coverageNotes.push('另收录基隆市议员全市年报四项统计；不是按区结果或完整名录。');
 out.all.verificationReports.push(keelungEarlyYearbookPath);
 if(winners)attachKeelungCouncil1990Winners(out,row,winners,e);
 return {...out,counties:[...out.counties.filter(c=>c.county!==county),row]};
}
const tainanEarlyYearbookPath='sources/history-expansion/tainan-1989-and-1990-yearbook-review.json';
function tainanEarlyYearbookEvidence(a,office){
 const mayor=office==='mayor',src=a?.source,r=a?.[office],p=r?.profile,c=r?.chronicle;
 const eq=(left,right)=>Array.isArray(left)&&JSON.stringify(left)===JSON.stringify(right);
 const expected=mayor?[417636,313869,302371,11498,6]:[418597,304176,298328,5848,1];
 if(a?.schema_version!==1||a.county!=='臺南市'||a.geography!=='original-city-before-2010-merger'||
   src?.url!=='https://w3fs.tainan.gov.tw/001/Upload/2/attachment/9370/108/90totalstat.pdf'||
   src.sha256!=='346c522b72696b3110d734e9db04eab0e6afeaf58ad31281b144ed080a054aa1'||src.as_credited!=='本市選委會'||
   r?.date!==(mayor?'1989-12-02':'1990-01-20')||!eq(r.date_as_printed,mayor?[78,12,2]:[79,2,20])||
   !eq(r.source_pages,mayor?[107,108]:[109,110])||!eq(r.printed_pages,[94,95])||
   !p||!eq([...Object.keys(fields),'received_not_cast'].map(k=>p[k]),expected)||
   p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast+p.received_not_cast>p.registered_voters||
   p.published_turnout_percent!==(mayor?'75.15':'72.67')||(100*p.ballots_cast/p.registered_voters).toFixed(2)!==p.published_turnout_percent||
   (mayor?r.winner!=='施治明'||r.candidate_count!==4||r.candidate_male_total!==4||r.candidate_female_as_printed!=='-':
    !eq([r.candidate_count,r.candidate_male_total,r.candidate_female_total,r.winners_count,r.winners_male_count,r.winners_female_count],[91,79,12,40,35,5])||
    c?.url!=='https://tm.ncl.edu.tw/article?u=017_008_0000275556'||c.date!==r.date||c.winners_count!==r.winners_count||c.approximated_turnout_percent!=='73.01'||
    r.cycle_corroboration_url!=='https://web.cec.gov.tw/api/file/2060adba-8bf0-4186-9d09-80a09e64d852.pdf#page=1'))
  throw Error('原台南市历史年报范围或对账有误');
 return {source:src,archive:r,office};
}
function adjudicateTainanMayor1989(snapshot,a){
 const e=tainanEarlyYearbookEvidence(a,'mayor'),d=snapshot.contests.find(c=>c.county==='臺南市'),p=e.archive.profile;
 if(!d||d.candidates.length!==e.archive.candidate_count||d.sourceVoteSum!==p.valid_votes||
    d.candidates.reduce((n,c)=>n+c.votes,0)!==p.valid_votes||
    !d.candidates.some(c=>c.elected===true&&c.name===e.archive.winner)||
    Object.keys(fields).some(k=>d[k]!=null&&d[k]!==p[k]))
  throw Error('原台南市1989市长年报与既有候选人记录不符');
 const updated={...d,...Object.fromEntries(Object.keys(fields).map(k=>[k,p[k]]))};
 return {...snapshot,contests:snapshot.contests.map(c=>c===d?updated:c)};
}
function applyTainanMayor1989Profile(out,a,normalize){
 const row=out.counties.find(c=>c.county===countyKey(normalize('臺南市'),1989)),e=tainanEarlyYearbookEvidence(a,'mayor');
 if(!row||row.county!=='原台南市')throw Error('1989市长历史地理不匹配');
 if(row.status!=='conflict'){row.status='partial_verified';row.verificationStatus='partial';row.sourceState='archive_checked';}
 row.tainanEarlyProfile=e;
 for(const t of [row,out.all]){
  t.metrics.push({group:'statistics',label:'原台南市市长年报四项投票统计',complete:4,total:4});
  t.coverageNotes.push('原台南市统计要览（表3-8，引市选委会）：选举人数417,636、实投313,869、有效302,371、无效11,498。四位候选人旧票合计等于有效票，不重复入库，不外推分区或个人属性。');
  t.verificationReports.push(tainanEarlyYearbookPath);
 }
}
const tainan1990CouncilTermRosterPath='sources/history-expansion/tainan-1990-council-term-roster-review.json';
function attachTainanCouncil1990TermRoster(out,row,r,e){
 const fail=()=>{throw Error('原台南市1990市议员当届名册对账错误')},book='008c-12-01';
 const catalog='https://tncc.digital.th.gov.tw/application.php?act=',scanBase='https://digital.th.gov.tw/app.php?act=getimg&file=';
 const officialScan=(s,index)=>{
  const name=book+'-'+String(index).padStart(4,'0')+'.jpg';
  return s?.image_name===name&&s.url===scanBase+book+'/'+name&&/^[a-f0-9]{64}$/.test(s.sha256);
 };
 const source=r?.source,oath=r?.oath,note=r?.identity_notes,b=e.archive;
 if(!r||r.schema_version!==1||r.county!=='臺南市'||r.geography!=='original-city-before-2010-merger'||
   r.term!==12||r.election_date!==b.date||r.evidence_type!=='official_term_roster_only'||source?.book!==book||
   source.roster_id!=='00111756'||source.roster_dates?.join()!=='1990-03-16,1990-03-28'||
   source.catalog_url!==catalog+'meta_download&target='+book||source.image_index_url!==catalog+'imglink_download&target='+book||
   oath?.record_id!=='00111543'||oath.date!=='1990-03-01'||oath.printed_page!==5||oath.sworn_count!==40||oath.chair_vote_attendance!==38||
   !officialScan(oath.scan,39)||oath.scan.sha256!=='405e8a87c2db246f9772c3c8225e705c37c4e644f2360f2454f01d11ffc77884'||
   note?.name!=='蘇囿戩'||note.page!==199||note.corroboration_kind!=='later_identity_only'||note.url!=='https://www.tncc.gov.tw/2019/page.asp?nsub=C0A200'||
   !Array.isArray(r.pages)||r.pages.length!==20)fail();
 const names=new Set(),sex={'男':0,'女':0};
 for(const [i,p] of r.pages.entries()){
  if(p?.printed_page!==i+180||!officialScan(p.scan,i+230)||!Array.isArray(p.members)||p.members.length!==2)fail();
  for(const [j,m] of p.members.entries()){
   if(!m||Object.keys(m).some(k=>!['name','printed_sex','column'].includes(k))||typeof m.name!=='string'||
      !/^[\u3400-\u9fff]{2,5}$/.test(m.name)||names.has(m.name)||!Object.hasOwn(sex,m.printed_sex)||
      m.column!==(j===0?'right':'left'))fail();
   names.add(m.name);sex[m.printed_sex]++;
  }
 }
 if(names.size!==b.winners_count||names.size!==oath.sworn_count||sex['男']!==b.winners_male_count||sex['女']!==b.winners_female_count||
   r.pages[0].members.map(x=>x.name).join('/')!=='王建益/林南生'||
   !r.pages[19].members.some(x=>x.name==='蘇囿戩'))fail();
 row.tainan1990CouncilTermRoster=r;
 const metrics=[
  {group:'identity',label:'原台南市当届议员名册姓名',complete:names.size,total:b.winners_count},
  {group:'identity',label:'原台南市当届议员名册性别',complete:sex['男']+sex['女'],total:b.winners_count}
 ];
 for(const t of [row,out.all]){t.metrics.push(...metrics);t.verificationReports.push(tainan1990CouncilTermRosterPath);}
 row.coverageNotes.push('当届市议会名册印180–199页列40人，原印35男5女，与年报当选人数及性别合计一致。就职原册载40人宣誓；后续议长选举38人出席是另一统计。名册不是原始选举结果，不补当选票数、区划、号次、正式推荐或落选人。');
 out.all.coverageNotes.push('原台南市另有当届议会名册40名及原印性别，不能代替候选人或分区票表。');
}
function appendTainanCouncil1990Profile(out,a,normalize,termRoster=null){
 if(!a){if(termRoster)throw Error('原台南市1990名册缺年报核对');return out;}
 const e=tainanEarlyYearbookEvidence(a,'council'),county=countyKey(normalize('臺南市'),1990);
 if(county!=='原台南市'||out.counties.some(c=>c.county===county&&c.status!=='unknown'))throw Error('1990原台南市议员地理不符或须先去重');
 const row={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,tainanEarlyProfile:e,
  metrics:[{group:'statistics',label:'原台南市议员年报四项投票统计',complete:4,total:4},{group:'coverage',label:'年报列参选人数（非候选人名录）',complete:91,total:null},{group:'identity',label:'年报列当选人数（非姓名或席额）',complete:40,total:null}],
  verificationReports:[tainanEarlyYearbookPath],coverageNotes:['原台南市统计要览（表3-9，引市选委会）：选举人数418,597、实投304,176、有效298,328、无效5,848。年报记录91人参选、40人当选，不代表逐人或各区结果。','投票日按市志及中选会同期记录采用1990-01-20，保留年报误印2月20日。采用年报实投和选民数算得72.67%；市志记约73.01%，来源未给可复核分母，不混用。']};
 out.all.metrics.push(row.metrics[0]);
 out.all.coverageNotes.push('另收录原台南市议员全市年报四项统计，非分区和候选人结果。');
 out.all.verificationReports.push(tainanEarlyYearbookPath);
 if(termRoster)attachTainanCouncil1990TermRoster(out,row,termRoster,e);
 return {...out,counties:[...out.counties.filter(c=>c.county!==county),row]};
}
const changhuaEarlyPath='sources/history-expansion/changhua-1989-1990-yearbook-review.json';
function appendChanghuaEarly(out,a,office,normalize,snapshot=null){
 if(!a)return out;
 const y=office==='mayor'?1989:1990,county=countyKey(normalize('彰化縣'),y),p=a?.[office],source=a?.yearbook;
 const fail=()=>{throw Error('彰化年报早期选举范围或对账错误')};
 const m=(group,label,complete,total)=>({group,label,complete,total});
 const eq=(ls,rr)=>Array.isArray(ls)&&ls.join('|')===rr.join('|');
 const voters=['registered_voters','ballots_cast'],mCount=['candidate_count','candidate_male_count','candidate_female_count'];
 const expected={mayor:[760886,626613,3,'82.35'],council:[762164,591684,94,80,14,53,44,9,'77.63'],township:[750950,585553,71,67,4,26,25,1,'77.97']};
 if(!p||!Object.hasOwn(expected,office)||a.schema_version!==1||a.county!=='彰化縣'||county!=='彰化县'||
    source?.url!=='https://ctrl.chcg.gov.tw/files/79%E5%B9%B4%E5%BD%B0%E5%8C%96%E7%B8%A3%E7%B5%B1%E8%A8%88%E8%A6%81%E8%A6%BD_16_1081217_2025.Pdf'||
    source.sha256!=='be0c3ce57502dc2a3afa5b72effd0150de1557b26fde2f5da59a10fd7daaed07'||
    p.date!==(y===1989?'1989-12-02':'1990-01-20')||p.table!==({mayor:21,council:23,township:24}[office])||
    !eq(p.pdf_pages,office==='township'?[74,75]:[72,73])||!eq(p.printed_pages,office==='township'?[48,49]:[46,47])||
    Object.hasOwn(p,'valid_votes')||Object.hasOwn(p,'invalid_votes')||
    !eq([...voters,...(office==='mayor'?['candidate_count']:[...mCount,'winner_count','winner_male_count','winner_female_count']),'turnout_as_printed'].map(k=>p[k]),expected[office])||
    (100*p.ballots_cast/p.registered_voters).toFixed(2)!==p.turnout_as_printed)fail();
 const row=office==='mayor'?out.counties.find(x=>x.county===county):{county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,metrics:[],verificationReports:[],coverageNotes:[]};
 if(!row||(office!=='mayor'&&out.counties.some(x=>x.county===county&&x.status!=='unknown')))fail();
 const base=m('statistics',({mayor:'彰化县长',council:'彰化县议员',township:'彰化乡镇市长'})[office]+'县级投票统计（两项）',2,4);
 row.metrics.push(base);out.all.metrics.push(base);
 const note={mayor:'县年报表21：选举人数760,886，实投626,613（82.35%）。县志及既有当选核验一致为周清玉；未采总有效、无效或分乡镇票，不能由旧候选人票合计倒推。',
  council:'县年报表23：选举人数762,164，实投591,684（77.63%）；94人参选。县议会第十二届名册53人（男44、女9），与年报合计一致。议会沿革列八区各自当选人数，未提供逐人选区、候选人票表或正式推荐。',
  township:'县年报表24：26乡镇市选举人数750,950、实投585,553（77.97%），逐区加总一致；71人参选、26人当选。年报原写北斗乡，按历史沿革采用北斗镇；没有有效、无效票及逐人票表。'}[office];
 if(office==='mayor'){
  const d=snapshot?.contests?.find(c=>c.county==='彰化縣');
  if(p.winner!=='周清玉'||!d||d.candidates.length!==3||!d.candidates.some(c=>c.name===p.winner)||
     d.candidates.some(c=>c.elected===true&&c.name!==p.winner)||voters.some(k=>d[k]!=null&&d[k]!==p[k]))fail();
 }else if(office==='council'){
  const list=p.term_roster;
  if(p.term!==12||p.council_history_url!=='https://www.chcc.gov.tw/content/index.aspx?Parser=1,4,28#s12'||
     p.term_roster_url!=='https://www.chcc.gov.tw/form/Details.aspx?Parser=2,4,34,,,,36'||!eq(p.winner_groups,[12,7,5,8,5,5,5,6])||
     !Array.isArray(list)||list.length!==53||new Set(list.map(x=>x.name)).size!==53||
     list.some(x=>!x||!/^[\u3400-\u9fff]{2,6}$/.test(x.name)||!['男','女'].includes(x.printed_sex)||
         Object.keys(x).some(k=>!['name','printed_sex','source_name'].includes(k))||
         (Object.hasOwn(x,'source_name')&&(typeof x.source_name!=='string'||x.source_name===x.name||x.source_name.replace(/\s/g,'')!==x.name)))||
     list.filter(x=>x.printed_sex==='女').length!==9||p.deputy_variant?.roster!=='凃銓重'||p.deputy_variant.history!=='涂銓重'||
     !list.some(x=>x.name===p.deputy_variant.roster)||list.some(x=>x.name===p.deputy_variant.history))fail();
  for(const t of [row,out.all])t.metrics.push(m('identity','彰化县当届议员名册姓名及性别',53,53),m('coverage','彰化县议会沿革列分区当选人数',8,8));
 }else{
  const ts=p.towns,review=p.town_name_review,order='彰化市 鹿港鎮 和美鎮 北斗鄉 員林鎮 溪湖鎮 田中鎮 二林鎮 線西鄉 伸港鄉 福興鄉 秀水鄉 花壇鄉 芬園鄉 大村鄉 埔鹽鄉 埔心鄉 永靖鄉 社頭鄉 二水鄉 田尾鄉 埤頭鄉 芳苑鄉 大城鄉 竹塘鄉 溪州鄉'.split(' ');
  if(p.term!==11||!Array.isArray(ts)||!eq(ts.map(x=>x.source_town),order)||review?.source_town!=='北斗鄉'||review.town!=='北斗鎮'||
     review.url!=='https://nchdb.boch.gov.tw/assets/overview/historicalBuilding/20080421000002'||
     ts.some(x=>![...voters,...mCount].every(k=>valid(x[k]))||x.registered_voters<x.ballots_cast||x.candidate_count!==x.candidate_male_count+x.candidate_female_count||
          x.town!==(x.source_town==='北斗鄉'?'北斗鎮':x.source_town)||Object.keys(x).some(k=>![...voters,...mCount,'town','source_town','one_winner_sex_as_aggregate'].includes(k))||
          !['男','女'].includes(x.one_winner_sex_as_aggregate)||(x.one_winner_sex_as_aggregate==='女'&&x.town!=='二水鄉'))||
     ts.filter(x=>x.one_winner_sex_as_aggregate==='女').length!==1||
     [...voters,...mCount].some(k=>ts.reduce((n,x)=>n+x[k],0)!==p[k]))fail();
  for(const t of [row,out.all])t.metrics.push(m('statistics','彰化乡镇市两项投票统计已对账',26,26));
 }
 row.changhuaEarlyEvidence={archive:p,source,office};
 for(const t of [row,out.all]){t.coverageNotes.push(note);t.verificationReports.push(changhuaEarlyPath);}
 return office==='mayor'?out:{...out,counties:[...out.counties.filter(x=>x.county!==county),row]};
}
const miaoliEarlyPath='sources/history-expansion/miaoli-1989-1990-primary-records.json';
const taoyuanEarlyPath='sources/history-expansion/research/1989-1990-taoyuan/evidence.json';

const centralEarlyPath='sources/history-expansion/research/1989-1990-taichung/evidence.json',hualienXiluoPath='sources/history-expansion/research/1989-1990-hualien-xiluo/evidence.json',hualienElectedPath='sources/history-expansion/research/1990-hualien-council-elected/elected-roster.json';

const eastGazettePath='sources/history-expansion/research/1989-1998-hualien-gazette/evidence.json',eastTownPath='sources/history-expansion/research/1990-taitung-township-statistics/evidence.json';
const eastStatKeys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
function validateEastGazette(h){
 const bad=()=>{throw Error('花莲县志原件对账失败')};
 const ps=h?.profiles,r=h?.['1998_regional_legislative_towns'],values=[[226115,137700,132545,5155],[222364,137883,131894,5989],[176965,110744,104831,5913],[181874,119275,116901,2374],[189412,130659,126809,3850]],dates=['1989-12-02','1990-01-20','1989-12-02','1991-12-21','1996-03-23'];
 if(h?.schema_version!==1||h.source?.sha256!=='b0475148f665214508301b940418d8594486b03bcd980726f415ec87eb4137e2'||ps?.length!==5||ps.some((p,i)=>p.date!==dates[i]||p.office!==['mayor','township','provincial-council','national-assembly','national-assembly'][i]||p.level!=='county'||eastStatKeys.some((k,j)=>p[k]!==values[i][j])||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters||p.pdf_page!==p.printed_page+14||(100*p.ballots_cast/p.registered_voters).toFixed(2)!==p.turnout_pct)||ps[0].winner_name!=='吳國棟'||ps[0].candidate_count!==2||ps[0].male_candidates!==2||ps[1].candidate_count!==31||ps[1].male_candidates!==29||ps[1].female_candidates!==2||ps[1].elected_count!==13||ps[1].male_elected+ps[1].female_elected!==13||h.candidate_status_evidence?.length!==1||h.candidate_status_evidence[0].candidate_name!=='陳清水'||h.candidate_status_evidence[0].incumbent_at_election!==true)bad();
 const bs=[1,2,3,4,5,6].map(n=>'ballot'+n),rows=r?.rows;
 if(rows?.length!==13||new Set(rows.map(x=>x.town)).size!==13||rows.some(x=>[...eastStatKeys,...bs].some(k=>!valid(x[k]))||x.valid_votes+x.invalid_votes!==x.ballots_cast||x.ballots_cast>x.registered_voters||bs.reduce((n,k)=>n+x[k],0)!==x.valid_votes)||[...eastStatKeys,...bs].some((k,i)=>rows.reduce((n,x)=>n+x[k],0)!==[192838,107994,106566,1428,32575,20970,16001,27856,3665,5499][i])||h.discrepancies?.length!==4||h.discrepancies[0].printed_bottom_total!==107995||h.discrepancies[0].sum_of_13_town_rows!==107994)bad();
 return h;
}


const eastDaren1990Path='sources/history-expansion/research/1990-1994-taitung-daren-yearbook/evidence.json';
function appendEastDaren1990(out,proof,norm=defaultNorm){
 const bad=()=>{throw Error('台东达仁1990年报核验失败')},p=proof?.profiles?.[0],q=proof?.partial_1994;
 const td=out.counties.find(x=>x.county===countyKey(norm('臺東縣'),1990)),old=td?.taitung1990Chronicle?.evidence?.township?.towns;
 if(out.office!=='township'||out.year!==1990||proof?.profiles?.length!==1||!td||!old||old.find(x=>x.town==='達仁鄉')?.source_name!==p?.winner||p?.town!=='達仁鄉'||p.date!=='1990-01-20'||p.winner!=='董進輝'||eastStatKeys.map(k=>p[k]).join()!=='2673,1822,1765,57'||p.valid_votes+p.invalid_votes!==p.ballots_cast||(100*p.ballots_cast/p.registered_voters).toFixed(2)!==p.turnout_printed||p.candidate_count!==3||p.male_candidates!==3||p.female_candidates!==0||q?.registered_voters_as_printed!==2937||q.candidate_count!==5||q.male_candidates!==5||q.female_candidates!==0||q.ballots_cast!==null||q.valid_votes!==null||q.invalid_votes!==null||!['112','114'].every(k=>/^[a-f0-9]{64}$/.test(proof.sources?.[k]?.sha256||'')&&proof.sources[k].url.startsWith('https://')&&proof.raw_rows?.[k]?.['18']?.slice(2,11).join()==='2673,3,3,0,1822,1765,57,0,董進輝'&&proof.raw_rows[k]['19'].slice(2,11).join()==='2937,5,5,0,1761,1674,87,0,王光清'&&proof.raw_rows[k]['20'].slice(6,9).join()==='1761,1674,87'))bad();
 const note='达仁乡1990年两版官方年报四项统计闭合，既有县志当选人董进辉一致；三名候选均男，不推逐人票数或正式推荐。1994年报疑似串用1998年票数，不导入该三项或原印投票率。';
 for(const e of [td,out.all])addArchiveReview(e,[{group:'statistics',label:'达仁乡四项投票统计',complete:4,total:4},{group:'identity',label:'达仁乡候选人数及男女小计',complete:3,total:3}],note,[eastDaren1990Path]);
 td.centralEarlySections.push({title:'1990达仁乡长投票统计（公所年报）',headers:['乡镇','选举人数','投票人数','有效票','无效票','参选人数','当选姓名','投票率'],rows:[[norm(p.town),...eastStatKeys.map(k=>p[k]),p.candidate_count,norm(p.winner),p.turnout_printed+'%']],links:Object.entries(proof.sources).map(([k,v])=>[k+'年统计年报',v.url])});
 for(const x of td.earlyAuditGaps||[])if(x.field==='town_turnout'&&x.source===eastCityTownPath){x.note='九个乡镇市四项已补；其余七乡镇统计仍待核。';x.source=eastDaren1990Path;}
 return out;
}

const eastCityTownPath='sources/history-expansion/research/1990-1994-taitung-city-guanshan/municipal-township-statistics.json';
function appendEastCityTown(out,proof,norm=defaultNorm){
 const bad=()=>{throw Error('台东市及关山镇原始统计核验失败')},rs=proof?.records;
 const expected=[[68771,45048,43838,1210],[null,null,null,null],[7676,4818,4709,109],[8044,4978,4889,89]];
 if(out.office!=='township'||out.year!==1990||proof?.schema_version!==1||rs?.length!==4||rs.some((x,i)=>x.county!=='臺東縣'||x.office!=='township'||x.level!=='town'||x.town!==['臺東市','臺東市','關山鎮','關山鎮'][i]||x.date!==['1990-01-20','1994-01-29','1990-01-20','1994-01-29'][i]||x.local_term!==[5,6,11,12][i]||x.winner_name!==['劉宇','李輝芳','王寵懿','許瑞貴'][i]||eastStatKeys.some((k,j)=>x[k]!==expected[i][j])||[x.winner_votes,x.winner_ballot_number,x.winner_party_recommendation,x.winner_incumbent_at_election].some(v=>v!==null)||i!==1&&(x.valid_votes+x.invalid_votes!==x.ballots_cast||x.ballots_cast>x.registered_voters||Number((100*x.ballots_cast/x.registered_voters).toFixed(2))!==x.turnout_percent_from_cast))||rs[0].reported_turnout_percent!==65.51||rs[0].turnout_percent_from_cast!==65.5||rs[2].reported_turnout_percent!==61.35||rs[2].turnout_percent_from_cast!==62.77)bad();
 const td=out.counties.find(x=>x.county===countyKey(norm('臺東縣'),1990)),old=td?.taitung1990Chronicle?.evidence?.township?.towns;
 const xs=[rs[0],rs[2]];
 if(!td||!old||xs.some(x=>old.find(y=>y.town===x.town)?.source_name!==x.winner_name)||!td.centralEarlySections?.some(x=>x.title==='1990台东县六乡原始投票统计'))bad();
 const metric={group:'statistics',label:'台东市、关山镇四项投票统计',complete:8,total:8};
 const note='台东市1990五届、关山镇1990十一届：两地四项统计与当选姓名原表佐证，原县志姓名未重复计入。台东市原印65.51%，实投率65.50%；关山原印61.35%，实投率62.77%。不以原印比率替代实投，不推个人票。';
 for(const e of [td,out.all]){e.metrics.push(metric);e.coverageNotes.push(note);e.verificationReports=[...new Set([...(e.verificationReports||[]),eastCityTownPath])]}
 td.centralEarlySections.push({title:'1990台东市、关山镇投票统计',headers:['乡镇市','届次','选举人数','投票人数','有效票','无效票','当选姓名','原印投票率','实投投票率'],rows:xs.map(x=>[norm(x.town),x.local_term,...eastStatKeys.map(k=>x[k]),norm(x.winner_name),x.reported_turnout_percent.toFixed(2)+'%',x.turnout_percent_from_cast.toFixed(2)+'%']),links:[['台东市统计年报',proof.sources.city_113.url],['关山镇114年统计年报',proof.sources.guanshan_114.url],['关山镇113年统计年报',proof.sources.guanshan_113.url]]});
 for(const x of td.earlyAuditGaps||[])if(x.field==='town_turnout'&&x.source===eastTownPath){x.note='八个乡镇市四项已补；其余八乡镇统计仍待核。';x.source=eastCityTownPath;}
 return out;
}

function appendEastLocal(out,h,t,reference=null,norm=defaultNorm){
 validateEastGazette(h);
 const bad=()=>{throw Error('台东六乡原件核验失败')},m=(group,label,complete,total)=>({group,label,complete,total});
 const xs=t?.rows,expected=[[8914,4372,4266,106],[2809,1304,1253,51],[2063,1286,1276,10],[9269,5436,5333,103],[4685,3238,3145,93],[7204,4483,4156,327]];
 const towns=['東河鄉','海端鄉','金峰鄉','太麻里鄉','大武鄉','鹿野鄉'],names=['葉隆雄','黃字務','郭福連','程聰明','鍾明祥','李仁生'];
 if(t?.schema_version!==1||t.county!=='臺東縣'||t.office!=='township'||t.date!=='1990-01-20'||t.level!=='town'||xs?.length!==6||xs.some((x,i)=>x.town!==towns[i]||x.winner_as_printed!==names[i]||eastStatKeys.some((k,j)=>x[k]!==expected[i][j])||x.valid_votes+x.invalid_votes!==x.ballots_cast||x.ballots_cast>x.registered_voters||(100*x.ballots_cast/x.registered_voters).toFixed(2)!==x.turnout_pct_excluding_received_not_cast||x.votes_attributed_to_name!==(i<3?x.valid_votes:null)||x.winner_name_for_import!==(i<5?names[i]:null)||x.winner_gender!==(i<3?'男':null)||x.ballot_number!==null||x.party_name!==null||x.incumbent_at_election!==null||x.candidate_count!==[1,1,1,2,3,1][i]||x.male_candidates!==x.candidate_count||x.female_candidates!==0||x.seat_count_per_contest!==1||x.electorate!==([1,2].includes(i)?'mountain':'regional')||!t.sources?.[x.source_id]?.url)||xs[5].single_candidate_votes_from_closed_tally!==4156||xs[5].old_county_chronicle_winner!=='龔有恆'||t.conflict?.township_yearbook_name!=='李仁生'||t.conflict?.chronicle_name!=='龔有恆'||xs[0].turnout_as_printed!=='49.06'||xs[0].turnout_pct_excluding_received_not_cast!=='49.05')bad();
 const add=(e,metrics,note,path,section)=>{for(const x of [e,out.all]){x.metrics.push(...metrics);x.coverageNotes.push(note);x.verificationReports=[...new Set([...(x.verificationReports||[]),path])]}e.centralEarlySections=[...(e.centralEarlySections||[]),section]};
 const gap=(e,field,path,note,status='unverified',district='')=>{e.earlyAuditGaps=[...(e.earlyAuditGaps||[]),{field,source:path,note,status,district}]};
 const p=h.profiles.find(x=>x.office===out.office),hc=out.counties.find(x=>x.county===countyKey(norm('花蓮縣'),out.year));
 if(!p||!hc||!['mayor','township'].includes(out.office))bad();
 const fmt=x=>x.toLocaleString('zh-CN');
 add(hc,[m('statistics','花莲县县级四项投票统计',4,4)],'花莲县志政事篇印'+p.printed_page+'页：县级选举人数 '+fmt(p.registered_voters)+'、实投 '+fmt(p.ballots_cast)+'、有效 '+fmt(p.valid_votes)+'、无效 '+fmt(p.invalid_votes)+'；不作为分乡镇票表。',eastGazettePath,{title:'花莲县志县级投票统计',headers:['项目','原表数值'],rows:[['选举人数',p.registered_voters],['投票人数',p.ballots_cast],['有效票',p.valid_votes],['无效票',p.invalid_votes],['候选人数',p.candidate_count],['当选人数',p.elected_count]],links:[['县志原表',h.source.url+'#page='+p.pdf_page]]});
 if(out.office==='mayor'){
  const c=reference?.contests?.find(x=>x.county==='花蓮縣');if(!c||c.candidates?.length!==2||c.candidates.reduce((n,x)=>n+x.votes,0)!==p.valid_votes||!c.candidates.some(x=>x.name==='陳清水'&&x.votes===48570)||!c.candidates.some(x=>x.name==='吳國棟'&&x.votes===83975))bad();
  const update=(label)=>{const a=hc.metrics.find(x=>x.label===label),b=out.all.metrics.find(x=>x.label===label);if(!a||!b)bad();if(a.complete===0){a.complete=1;b.complete++}};
  update('县市完整投票统计');
  // Only the directly described incumbent is assigned; the other candidate's identity is not inferred.
  if(c.candidates.find(x=>x.name==='陳清水').incumbent===null)update('现任身份');
  add(hc,[m('identity','县志明载谋求连任的候选人',1,1)],'县志印47页明确陈清水谋求连任；记录现任=true，不由同党党籍推正式推荐。',eastGazettePath,{title:'1989花莲县长身份佐证',headers:['候选人','当届现任'],rows:[['陈清水','是']],links:[['县志叙述',h.source.url+'#page=61'],['历任县长',h.candidate_status_evidence[0].crosscheck]]});
  gap(hc,'town_returns',eastGazettePath,'县级统计已补，分乡镇候选票仍待查。');gap(hc,'town_turnout',eastGazettePath,'分乡镇四项统计仍待查。');
 }else{
  const td=out.counties.find(x=>x.county===countyKey(norm('臺東縣'),1990)),old=td?.taitung1990Chronicle?.evidence?.township?.towns;
  if(!td||!old||xs.some(x=>old.find(y=>y.town===x.town)?.source_name!==x.old_county_chronicle_winner))bad();
  const label='台东县史所列无异文乡镇市长当选人姓名',a=td.metrics.find(x=>x.label===label),b=out.all.metrics.find(x=>x.label===label);
  if(!a||!b||a.complete!==15)bad();a.complete=14;b.complete=14; // the original implementation shares one metric object
  td.taitung1990NewConflict=t.conflict;
  // Only the three named, independently corroborated single-candidate contests have attributable votes.
  td.taitung1990SingleCandidateReturns=xs.filter(x=>x.votes_attributed_to_name!==null).map(x=>({...x,source:t.sources[x.source_id].url}));
  td.coverageNotes=td.coverageNotes.map(n=>n.replace('15条姓名没有发现异文','14条姓名没有发现异文（另有鹿野异文）'));
  for(const e of [td,out.all]){e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict'}
  add(td,[m('statistics','台东六乡四项投票统计',24,24),m('identity','单一候选人闭合归属票数及性别',3,3),m('identity','六乡当选姓名双来源一致',5,6)],'东河、海端、金峰三乡仅一名候选人，姓名与县志一致、有效票唯一归属，分别4,266、1,253、1,276票；鹿野县志龚有恆／乡年报李仁生，4,156有效票不归属任一姓名。东河实投率49.05%，原印49.06%保留。大武、鹿野原图未取得。',eastTownPath,{title:'1990台东县六乡原始投票统计',headers:['乡镇','选举人数','投票人数','有效票','无效票','参选人数','当选姓名／异文','已归属候选人得票','性别'],rows:xs.map(x=>[norm(x.town),...eastStatKeys.map(k=>x[k]),x.candidate_count,x.winner_name_for_import?norm(x.winner_name_for_import):'待核（县志：龚有恆；乡年报：李仁生）',x.votes_attributed_to_name,x.winner_gender]),links:xs.map(x=>[norm(x.town),t.sources[x.source_id].url])});
  gap(td,'source_conflict',eastTownPath,'鹿野乡当选姓名县志龚有恆／乡年报李仁生，待同届正式公告；4,156票不归属姓名。','conflict','鹿野乡');
  gap(td,'source_conflict',taitung1990ChroniclePath,'兰屿县史谢失明／任内资料谢朱明，待当届当选公告。','conflict','兰屿乡');
  gap(td,'candidate_results',eastTownPath,'其他乡镇完整候选票表、号次及推荐待查。');gap(td,'town_turnout',eastTownPath,'六乡四项已补；其余十乡镇统计仍待核。');
  gap(hc,'town_turnout',eastGazettePath,'全县汇总已补，13乡镇个别统计仍待核。');
 }
 return out;
}
function eastGazetteChecks(h,norm){
 validateEastGazette(h);
 const rows=h['1998_regional_legislative_towns'].rows,sort=(a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:(a[1]||0)-(b[1]||0),town=x=>canonicalTown(norm(x.town));
 const common={year:1998,office:'legislative',county:'花莲县',electorate:'regional',report:eastGazettePath};
 return [{...common,kind:'regional_town_vote_cells',expected:rows.flatMap(x=>[1,2,3,4,5,6].map(n=>[town(x),n,x['ballot'+n]])).sort(sort),source:h.source.url+'#page=69',label:'花莲县志13乡镇78个区域候选票格',note:'按乡镇与号次核对票数；不核姓名、推荐、现任。'},{...common,kind:'ballot_town_profiles',expected:rows.map(x=>[town(x),...eastStatKeys.map(k=>x[k])]).sort(sort),source:h.source.url+'#page=70',label:'花莲县志13乡镇52个投票统计格',note:'原印总投票107995，13乡镇及同书县表闭合107994；保留原异文，不覆盖现值。'}];
}

function appendCentralEarly(out,t,h,w,reference=null,norm=defaultNorm){
 const fail=()=>{throw Error('台中／花莲早期档案核验失败')},m=(group,label,complete,total)=>({group,label,complete,total});
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes','candidate_count','male_candidates','female_candidates'],ex={mayor:[733876,609061,588319,20742,2,2,0],council:[736454,599625,583767,15858,122,99,23],township:[728178,594868,573014,21854,55,54,1]};
 const ps=t?.yearbook_profiles_county,co=t?.county_council_term_roster,ci=t?.city_council_term_roster,ts=t?.county_local_extractions;
 if(t?.schema_version!==1||ps?.length!==3||t.sources?.yearbooks?.status!=='official_pdf_tables_crosschecked_text_not_binary'||Object.keys(ex).some(o=>{const p=ps.find(x=>x.office===o);return !p||fields.some((k,i)=>p[k]!==ex[o][i])||p.registered_voters<p.ballots_cast||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.male_candidates+p.female_candidates!==p.candidate_count||(100*p.ballots_cast/p.registered_voters).toFixed(2)!==p.turnout_pct||p.date_evidence!==(o==='mayor'?'1989-12-02':'1990-01-20')}))fail();
 if(t.date_conflict?.research_adjudication!=='1990-01-20'||t.date_conflict?.yearbook_raw!=='79年2月20日'||co?.archive_membership?.length!==55||new Set(co.archive_membership.map(x=>x.name_as_displayed)).size!==55||co.archive_membership.some(x=>!(x.name_linkage_status==='matched'||x.name_linkage_status==='member_identified_glyph_pending'&&['張献能','藍綉鳳'].includes(x.name_as_displayed))||['candidate_no','votes','sex','party_nomination','elected_from_formal_result'].some(k=>x[k]!==null))||ci?.names_as_displayed?.length!==43||new Set(ci.names_as_displayed).size!==43||ci.official_elected_count!==null||ts?.length!==3||ts.some((x,i)=>x.date!=='1990-01-20'||x.area!==['清水鎮','龍井鄉','大里鄉'][i]||x.winner!==['吳金生','劉瑞龍','周芳村'][i]||x.winner_votes!==[20218,null,null][i])||ts[0].candidates_reported_by_local_history?.length!==5||ts[0].list_order_is_candidate_number!==false)fail();
 const hl=h?.rows?.find(x=>x.id==='hl-1990-council'),leg=h?.rows?.find(x=>x.id==='hl-1989-leg'),xil=h?.rows?.find(x=>x.id==='yl-1990-xiluo'),gua=h?.rows?.find(x=>x.id==='hl-1990-guangfu');
 if(h?.schema_version!==1||h.rows?.length!==4||hl?.verification!=='official_pdf_text_and_image_checked'||leg?.verification!=='official_pdf_text_and_image_checked'||['registered_voters','ballots_cast','valid_votes','invalid_votes','candidate_count','male_candidates','female_candidates','elected_count','male_elected','female_elected','turnout_as_printed','elected_candidate_rate_as_printed'].some((k,i)=>hl.profile[k]!==[226151,139609,135046,4563,71,59,12,33,27,6,'61.73','46.48'][i])||leg.profile.valid_votes!==69988||[hl,leg].some(x=>x.candidate_level!==null)||xil?.name!=='程錦倫'||gua?.name!=='陳文光'||[xil,gua].some(x=>x.date!=='1990-01-20'||['votes','gender','nomination','incumbent'].some(k=>x[k]!==null)))fail();
 const ws=w?.rows;if(w?.county!=='花蓮縣'||w.date!=='1990-01-20'||w.office!=='council'||ws?.length!==33||new Set(ws.map(x=>x.candidate_name)).size!==33||new Set(ws.map(x=>x.district_number)).size!==10||ws.filter(x=>x.gender==='女').length!==6||ws.filter(x=>x.party_name!==null).length!==17||ws.some(x=>x.elected_official!==true||!['男','女'].includes(x.gender)||x.printed_page<49||x.printed_page>53||['ballot_number','votes','vote_share','incumbent_at_election'].some(k=>x[k]!==null))||Object.values(w.district_results_metadata).some(x=>x!==null))fail();
 const row=county=>{let x=out.counties.find(c=>c.county===county);if(!x||x.status==='unknown'){x={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,metrics:[],coverageNotes:[],verificationReports:[]};out.counties=[...out.counties.filter(c=>c.county!==county),x]}return x;};
 const attach=(x,ms,note,path,section)=>{for(const e of [x,out.all]){e.metrics.push(...ms);e.coverageNotes.push(note);e.verificationReports=[...new Set([...(e.verificationReports||[]),path])]}x.centralEarlySections=[...(x.centralEarlySections||[]),section]};
 const gaps=(x,fs,source,note)=>{x.earlyAuditGaps=[...(x.earlyAuditGaps||[]),...fs.map(field=>({field,source,note}))]};
 const p=ps.find(x=>x.office===out.office);if(!p||out.year!==(out.office==='mayor'?1989:1990))fail();
 const c=row(countyKey(norm('臺中縣'),out.year));
 if(out.office==='mayor'){const a=reference?.contests?.find(x=>x.county==='臺中縣');if(!a||a.candidates.length!==2||a.candidates.reduce((n,x)=>n+x.votes,0)!==p.valid_votes||!a.candidates.some(x=>x.name===p.elected_name))fail();const cm=c.metrics.find(x=>x.label==='县市完整投票统计'),am=out.all.metrics.find(x=>x.label==='县市完整投票统计');if(!cm||!am)fail();if(cm.complete===0){cm.complete=1;am.complete++}}
 const section=(title,headers,rows,links)=>({title,headers,rows,links});
 attach(c,[m('statistics','原台中县县级四项投票统计',4,4)],'原台中县统计要览表'+p.source_table+'：选举人数 '+p.registered_voters.toLocaleString('zh-CN')+'、实投 '+p.ballots_cast.toLocaleString('zh-CN')+'、有效 '+p.valid_votes.toLocaleString('zh-CN')+'、无效 '+p.invalid_votes.toLocaleString('zh-CN')+'。两版官方年报文本对账，原图未取得；县级数不替代分区及分乡票。'+(out.office==='township'?'原印2月20日，依中选会及清水、龙井地方志裁定1月20日，保留异文。':''),centralEarlyPath,section('查看原台中县年报统计',['项目','数值'],[['选举人数',p.registered_voters],['投票人数',p.ballots_cast],['有效票',p.valid_votes],['无效票',p.invalid_votes],['候选人数',p.candidate_count],['当选人数',p.elected_count]],Object.entries(t.sources.yearbooks.urls).map(([y,u])=>[y+'年统计要览',u])));
 if(out.office==='council'){
  attach(c,[m('identity','原台中县届期名册姓名',55,55)],'原台中县55名届期议员与两份议会资料相符；张献能、蓝绣凤题签字形待进一步复核，保留议会名录原字，不作为正式当选票表。',centralEarlyPath,section('原台中县届期名册',['姓名'],co.archive_membership.map(x=>[norm(x.name_as_displayed)]),[['议会名录',co.source_council_portal],['议会回顾专辑',t.sources.council_portrait_book]]));
  const city=row(countyKey(norm('臺中市'),1990));attach(city,[m('identity','原台中市届期名册姓名',43,43)],'原台中市43名届期姓名单列，独立当选数及票表待核。',centralEarlyPath,section('原台中市届期名册',['姓名'],ci.names_as_displayed.map(x=>[norm(x)]),[['议会名录',ci.source_council_portal]]));
  for(const x of [c,city])gaps(x,['candidate_results','ballot_number','party','gender','incumbent_at_election','elected','district_scope','reserved_seats','town_returns'],centralEarlyPath,'届期名册不是正式当选结果；逐人及当届选区字段待核。');
  gaps(city,['registered_voters','ballots_cast','valid_votes','invalid_votes'],centralEarlyPath,'原市统计未取得，不借用原县。');
  const hc=out.counties.find(x=>x.county===countyKey(norm('花蓮縣'),1990));if(!hc||!hc.metrics.some(x=>x.label==='花莲县1990年县级投票统计'&&x.complete===4))fail();
  for(const e of [hc,out.all]){e.coverageNotes=e.coverageNotes.map(x=>x.replace('原PDF文本已核对，原图待复核','原PDF文本已核对；112年年报印104–105页原图复核12项一致'));e.verificationReports=[...new Set([...e.verificationReports,hualienXiluoPath])]}
  attach(hc,[m('identity','花莲县正式当选名册姓名、性别',33,33),m('identity','花莲县原印明确正式推荐',17,33)],'花莲1990议事录印49–53页：10区33名正式当选人（男27、女6），其中17人明确推荐。38名未当选候选人仍缺；不将当选人数等同法定席额。',hualienElectedPath,section('花莲县正式当选人名册',['选区','姓名','性别','明确推荐','原印页'],ws.map(x=>[x.district_number,norm(x.candidate_name),x.gender,x.party_name==null?'待核':norm(x.party_name),x.printed_page]),[['议事录当选人名册',w.source.catalog_url],['112年统计年报',h.sources['hl-yearbook-112'].catalog_url]]));
  gaps(hc,['candidate_results','ballot_number','party','gender','incumbent_at_election','district_scope','reserved_seats','town_returns','district_turnout'],hualienElectedPath,'33名正式当选名册已取得；非当选38名及全部逐人票、部分正式推荐与当届范围、席额和分区统计仍待核。');
 }else if(out.office==='township'){
  attach(c,[m('identity','原台中县乡镇长当选线索',3,3),m('identity','清水地方志候选姓名',5,5),m('core','清水当选人原志得票',1,1)],'清水、龙井、大里三处地方志当选线索；清水5人姓名及吴金生20,218票，非完整票表。',centralEarlyPath,section('原台中县乡镇长资料',['乡镇','当选线索','票数','地方志候选姓名'],ts.map(x=>[norm(x.area),norm(x.winner),x.winner_votes,(x.candidates_reported_by_local_history||[]).map(norm).join('、')||null]),ts.map(x=>[norm(x.area),x.source_winner_votes||x.source])));
  for(const v of [xil,gua]){const x=row(countyKey(norm(v.county),1990));attach(x,[m('identity',norm(v.township)+'当选线索',1,1)],norm(v.township)+'：'+norm(v.name)+'；'+(v===xil?'官方年报当选栏文本，原图未取得。':'乡公所明确记载连任，非正式当选公告。')+'其他字段保留缺失。',hualienXiluoPath,section('乡镇长当选线索',['乡镇','姓名','票数'],[[norm(v.township),norm(v.name),null]],[[norm(v.township)+'来源',h.sources[v.source_id].url]]));gaps(x,['candidate_results','town_turnout','party','gender','incumbent_at_election'],hualienXiluoPath,'逐乡完整票表和身份仍待原件。')}
  gaps(c,['candidate_results','town_turnout','party','gender','incumbent_at_election'],centralEarlyPath,'县级统计与三地线索已收录；逐乡完整票表仍待核。');
 }else gaps(c,['town_returns','town_turnout','gender','incumbent_at_election','party'],centralEarlyPath,'县级统计已收录，不推定分乡票或逐人属性。');
 return out;
}

function appendTaoyuanEarly(out,a,reference=null,normalize=defaultNorm){
 const bad=()=>{throw Error('原桃园县早期选举档案核验失败')},sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0),m=(group,label,complete,total)=>({group,label,complete,total});
 const ys=a?.yearbook_profiles,p=a?.provincial_percentages,county=countyKey(normalize('桃園縣'),out.year);
 if(a?.schema_version!==1||a.historical_county!=='桃園縣'||a.sources?.yearbook?.sha256!=='1de801b109f6a0518742470e9c75e6a474bad7ea9f289af42f8ab458709fd6d3'||a.sources?.thesis?.sha256!=='11e39ec392ddca20a9ebbdb1d8352fcc3173a08b815969949441bd7bbe788369'||ys?.length!==13||ys.some(x=>!['registered','ballots_cast','valid_votes','invalid_votes','candidate_total','candidate_male','candidate_female'].every(f=>valid(x[f]))||x.valid_votes+x.invalid_votes!==x.ballots_cast||x.candidate_male+x.candidate_female!==x.candidate_total))bad();
 const leg=ys.filter(x=>x.office==='legislative'),tot=leg.find(x=>x.scope==='all_ballot_types_local_sum'),types=leg.filter(x=>x!==tot);
 if(types.length!==9||new Set(types.map(x=>x.scope)).size!==9||!tot||['registered','ballots_cast','valid_votes','invalid_votes'].some(f=>sum(types,x=>x[f])!==tot[f])||leg.some(x=>x.date!=='1989-12-02'||x.table!=='3-7'))bad();
 const expected={mayor:[1989,788588,595885,574198,21687,4,4,0,17,11,'3-8','county'],council:[1990,791517,594725,577262,17463,128,109,19,22,12,'3-11','county'],township:[1990,779087,588471,569051,19420,37,37,0,20,11,'3-10','county_aggregate']};
 let row=out.counties.find(x=>x.county===county),metric,note;
 if(out.office==='provincial-council'){
  const towns=p?.towns_in_publication_order,vals=p?.candidate_percentages_as_printed,old=reference;
  if(out.year!==1989||!row||p.date!=='1989-12-02'||p.electorate!=='regional'||p.unit!=='percentage_points'||towns?.length!==12||new Set(towns).size!==12||towns.includes('復興鄉')||Object.keys(vals||{}).length!==11||Object.values(vals).some(v=>v.length!==12||v.some(x=>!/^\d+\.\d{2}$/.test(x)||Number(x)<0||Number(x)>100))||towns.some((_,i)=>Math.abs(sum(Object.values(vals),v=>Math.round(Number(v[i])*100))-10000)>1)||p.old_exact_vote_cells_checked!==66||p.exact_rounding_agreements!==66||p.nomination_conflict_to_preserve?.candidate!=='龐靜芬'||p.nomination_conflict_to_preserve?.decision!==null||old?.towns?.length!==6||old?.candidates?.length!==11)bad();
  for(const c of old.candidates)for(const [i,t] of old.towns.entries()){const j=towns.indexOf(t.town);if(j<0||(100*c.townVotes[i]/t.candidateVoteSum).toFixed(2)!==vals[c.name]?.[j])bad();}
  metric=m('geography','桃园县论文印刷得票率（非票数）',132,132);
  note='桃园县1989省议员11人×12乡镇132个印刷比例；66格与已有绝对票一致，同一论文内对账并非独立官方核验。另66格仅新增比例，不反算绝对票。复兴乡未列、不填零；龐靜芬党籍与正式推荐口径不同，原值并存。';
  row.taoyuanEarlyEvidence={office:out.office,record:a};
 }else{
  const ex=expected[out.office],x=ys.find(v=>v.office===out.office);
  if(!ex||!x||!['registered','ballots_cast','valid_votes','invalid_votes','candidate_total','candidate_male','candidate_female','pdf_left','term','table','scope'].every((f,i)=>x[f]===ex[i+1])||out.year!==ex[0]||x.date!==(out.office==='mayor'?'1989-12-02':'1990-01-20')||x.pdf_right!==x.pdf_left+1)bad();
  if(out.office==='mayor'){
   const c=reference?.contests?.find(v=>v.county==='桃園縣');
   if(!row||!c||c.candidates.length!==4||sum(c.candidates,v=>v.votes)!==x.valid_votes||x.elected_name!=='劉邦友'||!c.candidates.some(v=>v.name===x.elected_name))bad();
   const prior=row.metrics.find(v=>v.label==='县市完整投票统计'),all=out.all.metrics.find(v=>v.label==='县市完整投票统计');
   if(!prior||!all)bad();if(prior.complete===0){prior.complete=1;all.complete++;}
  }else{
   if(row&&row.status!=='unknown')bad();
   row={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,metrics:[],coverageNotes:[],verificationReports:[]};
  }
  if(out.office==='council'&&(x.elected_count!==56||x.elected_male!==49||x.elected_female!==7)||out.office==='township'&&x.elected_count!==null)bad();
  metric=m('statistics','原桃园县县级四项投票统计',4,4);
  note='桃园县统计要览表'+x.table+'：选举人数 '+x.registered.toLocaleString('zh-CN')+'、实投 '+x.ballots_cast.toLocaleString('zh-CN')+'、有效 '+x.valid_votes.toLocaleString('zh-CN')+'、无效 '+x.invalid_votes.toLocaleString('zh-CN')+'。候选人数 '+x.candidate_total+'（男'+x.candidate_male+'、女'+x.candidate_female+'）仅为合计；'+(out.office==='council'?'当选56（男49、女7），非应选名额或完整票表。':out.office==='township'?'全县汇总，非单一选区，不推当选人数。':'既有四人票数和有效票相符，当选刘邦友，不重复录票或推个人性别。');
  row.taoyuanEarlyEvidence={office:out.office,record:a,profile:x};
 }
 if(out.office==='township'&&a.guishan_township_profile){
  const g=a.guishan_township_profile,s=g.statistics,p=g.source,fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(g.date!=='1990-01-20'||g.county!==a.historical_county||g.town!=='龜山鄉'||g.office!==out.office||g.nature!=='regular'||g.scope!=='town'||!p?.url?.startsWith('https://ws.tycg.gov.tw/Download.ashx?')||p.pdf_page!==16||p.table!=='3-7'||p.sha256!=='be2c60e501adfa89d44942ecc08a39a29bea41190b6b8338d43d46f6aad6db01'||fields.some(f=>!valid(s?.[f]))||s.valid_votes+s.invalid_votes!==s.ballots_cast||s.ballots_cast>s.registered_voters)bad();
  row.centralEarlySections=[...(row.centralEarlySections||[]),{title:'1990年龟山乡长选举投票统计（区志表3-7）',headers:['乡镇','选举人数','投票人数','有效票','无效票'],rows:[[normalize(g.town),...fields.map(f=>s[f])]],links:[['龟山区志第16页',p.url+'#page='+p.pdf_page]]}];
  for(const e of [row,out.all])e.metrics.push(m('statistics','龟山乡区志四项投票统计',4,4));
 }
 if(out.office==='township'&&a.luzhu_township_electorate){
  const l=a.luzhu_township_electorate,p=l.source,v=l.statistics;
  if(l.date!=='1990-01-20'||l.county!==a.historical_county||l.town!=='蘆竹鄉'||l.office!==out.office||l.nature!=='regular'||l.scope!=='town'||
     p?.pdf_page!==5||p.table!=='4-2'||p.sha256!=='7a05de4b9dd18c4c416c774e93c815dc0c532f58bdbe42c4c3d4b183b2bdc166'||
     typeof p.url!=='string'||!p.url.startsWith('https://ws.tycg.gov.tw/Download.ashx?')||
     Object.keys(v||{}).join(',')!=='registered_voters'||v.registered_voters!==32083)bad();
  row.centralEarlySections=[...(row.centralEarlySections||[]),{title:'1990年芦竹乡长选举：已核选举人数',headers:['乡镇','选举人数','资料口径'],rows:[[normalize(l.town),v.registered_voters,'其余票务三项原印有1票差异，暂不填入']],links:[['芦竹乡统计要览表4-2',p.url+'#page='+p.pdf_page]]}];
  for(const e of [row,out.all])e.metrics.push(m('statistics','芦竹乡投票统计（仅选举人数已核）',1,4));
 }
 for(const e of [row,out.all]){e.metrics.push(metric);e.coverageNotes.push(note);e.verificationReports.push(taoyuanEarlyPath);}
 return {...out,counties:[...out.counties.filter(x=>x.county!==county),row]};
}
const taoyuan1990LongtanDaxiReviewedPath='sources/history-expansion/research/1990-taoyuan-and-1992-2001-hsinchu-evidence/1990-longtan-daxi-reviewed-profile-20261227.json';
function appendTaoyuan1990LongtanDaxiReviewed(out,p,norm=defaultNorm){
 const bad=()=>{throw Error('1990桃园龙潭大溪地方志旁证不符')};
 if(out.year!==1990||out.office!=='township'||JSON.stringify(p)!=="{\"schemaVersion\":1,\"office\":\"township\",\"nature\":\"regular\",\"date\":\"1990-01-20\",\"county\":\"桃園縣\",\"scope\":\"two later local biographical sources, partial winner leads only; one same-office term-supported nonincumbent; no formal original ballot roster\",\"records\":[{\"town\":\"龍潭鄉\",\"name\":\"游日正\",\"winnerLead\":true,\"incumbentAtElection\":false,\"ballotNumber\":null,\"votes\":null,\"formalNomination\":null,\"gender\":null,\"source\":{\"title\":\"新修桃園縣志・人物志\",\"url\":\"https://ws.tycg.gov.tw/Download.ashx?n=5paw5L%2Bu5qGD5ZyS57ij5b%2BX4pSA4pSA5Lq654mp5b%2BXLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvMTExL3JlbGZpbGUvMTQ2MzAvMTA2NDY3OC81NGRhZGQ2MS0xMjI1LTQ3MjctOWQzOS0xMWFiOGQ4Njk1ZGEucGRm\",\"pdfPage\":150,\"printedPage\":150,\"bytes\":5075047,\"sha256\":\"2286c94f212139dd8e96b7dc2d72f883b7c38c8fc1156d71176d0d53be2c7c32\",\"observation\":\"明确记载第十一届龙潭乡长当选；该文年龄及1992民代年份误记不采用。\"},\"termSource\":{\"title\":\"桃園文獻第32期\",\"url\":\"https://ws.tycg.gov.tw/Download.ashx?n=MjEu5qGD5ZyS5paH5427LeesrDIx5pyfLeaXj%2Be%2BpOiIh%2BWkmuWFg%2BaWh%2BWMll9jb21wcmVzc2VkLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvMTExL3JlbGZpbGUvMTQ2MjQvMTYxNDgxNC80NzU4MWY3Ni0zNDBhLTQxZTAtYjU1Yi1iY2E5NzQzY2I2MjAucGRm\",\"pdfPage\":115,\"printedPage\":114,\"bytes\":11614780,\"sha256\":\"5a78b59f51883b586d048bd3d4bcc523f39c46e20cf352605114dc1fad1b890b\",\"priorOfficeHolder\":\"徐春國\",\"term\":10,\"termStart\":\"1986-03-01\",\"termEnd\":\"1990-02-28\",\"candidateTerm\":11,\"candidateStart\":\"1990-03-01\",\"note\":\"投票日属于徐春国第十届实际任内；游日正虽曾任第九届，并非1990-01-20当届现任。\"}},{\"town\":\"大溪鎮\",\"name\":\"林熺達\",\"winnerLead\":true,\"incumbentAtElection\":null,\"ballotNumber\":null,\"votes\":null,\"formalNomination\":null,\"gender\":null,\"source\":{\"title\":\"國立臺北教育大學校友事蹟\",\"url\":\"https://alumnusntue.ntue.edu.tw/p/405-1020-21351%2Cc1881.php?Lang=zh-tw\",\"locator\":\"職務簡介第四點，网页直接实读\",\"observation\":\"民国79年第11届当选并就任，继任第12届；并非当届正式公告。\"},\"corroboration\":{\"title\":\"中央社报道文化部消息\",\"url\":\"https://www.cna.com.tw/news/acul/202406070095.aspx\",\"date\":\"2024-06-07\",\"observation\":\"转述文化部1990至1998当选第11、12届大溪镇长；报道非当届清册。\"},\"officialMuseumPdfStatus\":\"HTTP503; previously archived fingerprint not claimed independently reacquired\"}],\"unresolved\":\"正式候选名单、全部票数、号次、推荐、性别、法定当选原件、龙潭补选及1994实际现任、大溪投票日现任均保留。\",\"researchPR\":162}")bad();
 const e=out.counties.find(x=>x.county===countyKey(norm('桃園縣'),1990));
 if(!e||e.status!=='partial_verified'||e.centralEarlySections?.some(x=>x.title==='1990龙潭、大溪首长当选旁证（非正式票表）')||!(p.records[0].termSource.termStart<=p.date&&p.date<=p.records[0].termSource.termEnd&&p.records[0].termSource.candidateStart>p.date))bad();
 const metrics=[{group:'identity',label:'龙潭大溪地方档案当选线索',complete:2,total:2},{group:'identity',label:'龙潭投票日同职位非现任依据',complete:1,total:1}];
 const note='龙潭游日正第十一届当选见县志，桃园文献印114页明载投票日徐春国第十届任内及游日正第十一届投票后就职；仅部分同职位非现任依据。大溪林熺达第十一届当选见校友纪述及中央社转述文化部履历，原文化资产PDF本轮未取得。两地均非当届正式名录或票表，不推票数、号次、推荐或完整名录。';
 for(const x of [e,out.all])addArchiveReview(x,metrics,note,[taoyuan1990LongtanDaxiReviewedPath]);
 e.centralEarlySections=[...(e.centralEarlySections||[]),{title:'1990龙潭、大溪首长当选旁证（非正式票表）',headers:['乡镇','姓名','当选线索','投票日现任依据','号次','得票','正式推荐'],rows:p.records.map(r=>[norm(r.town),norm(r.name),'地方档案当选线索',r.incumbentAtElection===false?'否':'待核',null,null,null]),links:[['龙潭县志原文',p.records[0].source.url+'#page=150'],['龙潭历届任期文献',p.records[0].termSource.url+'#page=115'],['大溪校友纪述',p.records[1].source.url],['文化部履历报道',p.records[1].corroboration.url]]}];
 return out;
}

const taoyuan1990DaxiMuseumReplayPath='sources/history-expansion/research/1990-taoyuan-and-1992-2001-hsinchu-evidence/1990-daxi-museum-original-replay-20261227.json';
function appendTaoyuan1990DaxiMuseumReplay(out,p,norm=defaultNorm){
 if(out.year!==1990||out.office!=='township'||p?.schemaVersion!==1||p.year!==1990||p.office!=='township'||p.nature!=='regular'||p.county!=='桃園縣'||p.town!=='大溪鎮'||p.pollingDate!=='1990-01-20'||p.name!=='林熺達'||p.winnerLead!==true||p.incumbentAtElection!==null||p.ballotNumber!==null||p.votes!==null||p.formalNomination!==null||p.source?.url!=="https://data.boch.gov.tw/old_upload/_upload/Assets_advanced/case_essay_file/43214/file/f972609a-f89d-4433-8a07-8a12288a43ba.pdf#page=15"||p.source.sha256!=='bf2f59557d66829e65ec2e0f2632c99e2ada2f5ce760daccd13a0961109dbee4'||p.source.bytes!==3526555||p.source.pdfPage!==15||p.source.printedPage!=='2-15'||p.source.httpStatus!==200||p.source.actualTextRead!==true)return out;
 const e=out.counties.find(x=>x.county===countyKey(norm('桃園縣'),1990)), section=e?.centralEarlySections?.find(x=>x.title==='1990龙潭、大溪首长当选旁证（非正式票表）'),row=section?.rows?.find(r=>r[0]===norm('大溪鎮')&&r[1]===norm('林熺達'));
 if(!e||!row||row[2]!=='地方档案当选线索'||row[3]!=='待核'||row.slice(4).some(v=>v!==null)||section.links.some(l=>l[1]===p.source.url))return out;
 const old='大溪林熺达第十一届当选见校友纪述及中央社转述文化部履历，原文化资产PDF本轮未取得。',fresh='大溪林熺达第十一届当选见校友纪述、中央社转述文化部履历及重新直取并实读的文化资产调查报告印2-15页；后出记述不是当届正式公告，投票日现任仍待核。';
 if([e,out.all].some(v=>!v.coverageNotes.some(n=>n.includes(old))))return out;
 for(const v of [e,out.all]){v.coverageNotes=v.coverageNotes.map(n=>n.replace(old,fresh));v.verificationReports=[...new Set([...v.verificationReports,taoyuan1990DaxiMuseumReplayPath])];}
 section.links.push(['大溪文化资产调查原文',p.source.url]);
 return out;
}
function appendMiaoliEarly(out,a,office,normalize,snapshot=null){
 if(!a)return out;
 const county=countyKey(normalize('苗栗縣'),office==='mayor'?1989:1990),p=a.profiles?.[office],s=a.yearbook;
 const fail=()=>{throw Error('苗栗早期选举原表或名册核验失败')};
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 const numbers=['registered_voters','ballots_cast','candidate_count','candidate_male_count','candidate_female_count'];
 const expected={mayor:[347892,260513,3,3,0,'74.88',116,11,'3-8'],council:[348495,260018,92,79,13,'74.61',118,12,'3-9'],township:[343902,257560,35,35,0,'74.89',122,11,'3-11']};
 if(!p||!Object.hasOwn(expected,office)||a.schema_version!==1||a.county!=='苗栗縣'||county!=='苗栗县'||
    !s?.url?.startsWith('https://webws.miaoli.gov.tw/Download.ashx?')||s.sha256!=='ed9d9b32816f98901f8198ea24e21ac5ec6eda49116e4553c779e5b33f0abecb'||
    p.date!==(office==='mayor'?'1989-12-02':'1990-01-20')||String([...numbers.map(k=>p[k]),p.turnout_as_printed,p.pdf_pages?.[0],p.term,p.table])!==String(expected[office])||
    String(p.pdf_pages)!==String([expected[office][6],expected[office][6]+1])||String(p.printed_pages)!==String(p.pdf_pages.map(n=>n-14))||
    (100*p.ballots_cast/p.registered_voters).toFixed(2)!==p.turnout_as_printed||
    (office!=='mayor'&&(Object.hasOwn(p,'valid_votes')||Object.hasOwn(p,'invalid_votes'))))fail();
 const previous=out.counties.find(x=>x.county===county);
 let row=previous;
 const m=metric('statistics',({mayor:'苗栗县长',council:'苗栗县议员',township:'苗栗乡镇市长'})[office]+'县级投票统计',office==='mayor'?4:2,4);
 const decision=a.mayorVoteAdjudication;
 const notes={
  mayor:'县统计年报：选举347,892、实投260,513、有效249,646、无效10,867。现有三位候选人票数合计等于原印有效票；14,253／96,288 异文另查同期逐人报道。',
  council:'县统计年报：选举348,495、实投260,018；92人参选，38人当选。第十二届原议事录列八区38人；34人有原印性别及任内党籍，党籍不是选时推荐。未取得候选人票表或有效／无效票。',
  township:'县统计年报：选举343,902、实投257,560；35名候选人。仅补全县两项，不把当选比例倒推为名单，也没有分区票表或有效／无效票。'
 };
 if(office==='mayor'){
  const contest=snapshot?.contests?.find(x=>x.county==='苗栗縣');
  if(!row||p.valid_votes!==249646||p.invalid_votes!==10867||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.winner_as_printed!=='張秋華'||
     !contest||contest.candidates.length!==p.candidate_count||!contest.candidates.some(c=>c.name===p.winner_as_printed&&c.votes===147760)||
     contest.candidates.reduce((n,c)=>n+c.votes,0)!==p.valid_votes||
     [...numbers.slice(0,2),'valid_votes','invalid_votes'].some(k=>contest[k]!=null&&contest[k]!==p[k]))fail();
  const prior=row.metrics.find(x=>x.label==='县市完整投票统计'),all=out.all.metrics.find(x=>x.label==='县市完整投票统计');
  if(!prior||!all)fail();
  if(prior.complete===0){prior.complete=1;all.complete++;}
 }else{
  if(previous&&previous.status!=='unknown')fail();
  row={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',
   rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,metrics:[],coverageNotes:[],verificationReports:[]};
 }
 row.miaoliEarlyEvidence={profile:p,yearbook:s,office};
 if(office==='township'&&p.winner_share_as_printed!=='51.43')fail();
 if(office==='council'){
  const v=a.council_archive, ds=v?.districts, b=v?.biographies, alias=v?.comparison;
  const groups=[9,3,6,8,7,3,1,1], fmt=/^[\u3400-\u9fff]{2,6}$/;
  const adopt=n=>n===alias?.printed_district_name?alias.adopted_name:n;
  if(p.winner_count!==38||p.winner_male_count!==34||p.winner_female_count!==4||
     v?.volume!=='016z-12-01'||v?.scan_prefix!=='https://digital.th.gov.tw/app.php?act=getimg&file=016z-12-01/016z-12-01-'||
     v?.catalog!=='https://mcc.digital.th.gov.tw/query.php?act=opendata'||v?.modern_roster!=='https://www.mcc.gov.tw/imgtxt_list.php?menu=&typeid=2618'||
     v.districts_scan?.scan!=='0039.jpg'||v.summary_scan?.scan!=='0043.jpg'||v.oath_scan?.scan!=='0031.jpg'||
     alias?.adopted_name!=='洪木貴'||alias.printed_district_name!=='洪木桂'||alias.district!==3||alias.biography_page!==20||
     v.newly_elected!==25||v.reelected!==13||!Array.isArray(ds)||ds.length!==8||
     ds.some((d,i)=>d.number!==i+1||typeof d.place_as_printed!=='string'||!Array.isArray(d.names_as_printed)||d.names_as_printed.length!==groups[i]||
      d.names_as_printed.some(n=>!fmt.test(n))||Object.keys(d).some(k=>!['number','place_as_printed','names_as_printed'].includes(k))))fail();
  const names=ds.flatMap(d=>d.names_as_printed.map(adopt));
  if(new Set(names).size!==p.winner_count||!ds[2].names_as_printed.includes(alias.printed_district_name)||
     !Array.isArray(b)||b.length!==34||new Set(b.map(x=>x.name)).size!==34||b.some((x,i)=>!names.includes(x.name)||
      !['男','女'].includes(x.printed_sex)||!['中國國民黨','民主進步黨','無'].includes(x.printed_affiliation_not_nomination)||
      x.printed_page!==13+Math.floor(i/2)||x.scan!==String(x.printed_page-8).padStart(4,'0')+'.jpg'||
      Object.keys(x).some(k=>!['printed_page','scan','name','printed_sex','printed_affiliation_not_nomination'].includes(k)))||
     b.filter(x=>x.printed_sex==='女').length!==4||!b.some(x=>x.name===alias.adopted_name&&x.printed_page===20))fail();
  row.miaoliEarlyEvidence.roster=v;
  for(const t of [out.all,row])t.metrics.push(metric('identity','苗栗县当届议员名册姓名',38,38),metric('coverage','苗栗县原议事录分组名单',8,8),
   metric('identity','苗栗县当届议员原印性别',34,38),metric('identity','苗栗县当届议员原印党籍（不是推荐）',34,38));
 }
 for(const t of [out.all,row]){t.metrics.push(m);t.coverageNotes.push(notes[office]);t.verificationReports.push(miaoliEarlyPath);}
 if(office==='mayor'&&decision)addArchiveReview(row,[],'《建国日报》第7版中选后报道给出张秋华147,760票、陈秀龙87,633票。三人合计闭合有效票249,646，采用张荣显14,253票；96,288票异文会使三人合计超过实投，原值留档，正式逐人开票清册仍待核。',[decision.source],{title:'1989年苗栗县长选举票数核验',headers:['候选人','得票','依据'],rows:[...decision.otherCandidates.map(c=>[normalize(c.candidate),c.votes,'同期报道']),[normalize(decision.candidate),decision.acceptedVotes,'与县统计年报及同期报道对账']],links:[['同期新闻第7版',decision.report.url],['苗栗县统计年报',s.url]]});
 return office==='mayor'?out:{...out,counties:[...out.counties.filter(x=>x.county!==county),row]};
}
 function earlyLocalCoverage(snapshot,office,normalize=defaultNorm,taipeiBulletin=null,kaohsiungOriginal=null,yilanOriginal=null,taipeiOriginal=null,provincialWinners=null,pingtungOriginal=null,incumbentProof=null,penghuProof=null,localWinners=null,finalWinners=null,keelung=null,tainan=null,changhua=null,miaoli=null){
 const year=1989,metric=(group,label,complete,total)=>({group,label,complete,total});
 if(office==='provincial-council'){
  const p=snapshot.elections?.find(e=>e.office===office&&e.date==='1989-12-02');
  if(!p||!Object.keys(fields).every(f=>valid(p[f]))||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters||p.seats!==77)throw Error('1989省议员汇总资料不符');
  const counties=COUNTY_ORDER.filter(n=>!mergedCities.includes(n)&&!['台北市','原高雄市','金门县','连江县'].includes(n)).map(county=>({county,status:'missing',dataStatus:'missing',verificationStatus:'unverified',reason:'当届省辖县市；选区级原始票表和统计待取得。'}));
  return {office,year,counties,all:{county:'全部地区',status:'partial',dataStatus:'partial',verificationStatus:'unverified',sourceState:'unverified',contests:0,candidates:0,towns:0,townRows:0,metrics:[metric('coverage','当届选区名录',0,null),metric('core','全省应选席次汇总',77,77),metric('identity','当选人名录',0,77),metric('statistics','全省四项投票统计',1,1),metric('geography','乡镇市区得票资料',0,null)],coverageNotes:['全省整体四项统计及77席取自二手历史统计；逐选区及逐人票表均待补，原始来源待核。','仅档案完整度，历史地图尚未开放。'],verificationReports:['sources/history-expansion/early-election-aggregate-staging.json']}};
 }
 if(office!=='mayor'||snapshot.year!==1989||snapshot.contests?.length!==21||new Set(snapshot.contests.map(c=>normalize(c.county))).size!==21)throw Error('1989县市长档案范围不符');
 if(kaohsiungOriginal)snapshot=adjudicateKaohsiungMayor1989(snapshot,kaohsiungOriginal);
 if(yilanOriginal)snapshot=adjudicateYilanMayor1989(snapshot,yilanOriginal);
 if(taipeiOriginal)snapshot=adjudicateTaipeiMayor1989(snapshot,taipeiOriginal,taipeiBulletin);
 if(provincialWinners)snapshot=adjudicateProvincialMayor1989Winners(snapshot,provincialWinners);
 if(pingtungOriginal)snapshot=adjudicatePingtungMayor1989(snapshot,pingtungOriginal);
 if(incumbentProof)snapshot=adjudicateMayor1989Incumbents(snapshot,incumbentProof);
 if(penghuProof)snapshot=adjudicatePenghuMayor1989(snapshot,penghuProof);
 if(localWinners)snapshot=adjudicateMayor1989LocalWinners(snapshot,localWinners);
 if(finalWinners)snapshot=adjudicateMayor1989FinalWinners(snapshot,finalWinners);
 if(keelung)snapshot=adjudicateKeelungMayor1989(snapshot,keelung);
 if(tainan)snapshot=adjudicateTainanMayor1989(snapshot,tainan);
 const decision=miaoli?.mayorVoteAdjudication;
 if(decision){
  const fail=()=>{throw Error('苗栗1989县长得票裁定证据不符')};
  const contest=snapshot.contests.find(c=>c.county==='苗栗縣'),p=miaoli.profiles?.mayor;
  const conflicts=snapshot.conflicts.filter(r=>r.county==='苗栗縣'&&r.candidate===decision.candidate&&r.sourceVotes===decision.acceptedVotes&&r.otherVotes===decision.rejectedVotes);
  const others=contest?.candidates.filter(c=>c.name!==decision.candidate)||[];
  if(decision.status!=='adopted-with-reconciled-secondary-returns'||decision.candidate!=='張榮顯'||decision.report?.page!==7||
     !decision.report?.url.startsWith('https://ens.phlib.nat.gov.tw/')||!/^[a-f0-9]{64}$/.test(decision.report.sha256)||conflicts.length!==1||others.length!==2||decision.otherCandidates?.length!==2||
     decision.otherCandidates.some(c=>!others.some(x=>x.name===c.candidate&&x.votes===c.votes))||new Set(decision.otherCandidates.map(c=>c.candidate)).size!==2||
     contest.candidates.find(c=>c.name===decision.candidate)?.votes!==decision.acceptedVotes)fail();
  const otherVotes=others.reduce((n,c)=>n+c.votes,0);
  if(otherVotes+decision.acceptedVotes!==p?.valid_votes||otherVotes+decision.rejectedVotes<=p?.ballots_cast)fail();
  snapshot={...snapshot,conflicts:snapshot.conflicts.filter(r=>r!==conflicts[0])};
 }
 const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
 function entry(county,cs,all=false){
  const candidates=cs.flatMap(c=>c.candidates),conflicts=(snapshot.conflicts||[]).filter(f=>all||cs.some(c=>normalize(c.county)===normalize(f.county))),conflict=conflicts.length>0;
  return {county,status:conflict?'conflict':'partial',dataStatus:'partial',verificationStatus:conflict?'conflict':'unverified',sourceState:conflict?'conflict':'unverified',contests:cs.length,candidates:candidates.length,towns:0,townRows:0,metrics:[metric('coverage','已取得次级来源票表县市',cs.length,all?21:1),metric('coverage','已存候选人',candidates.length,null),metric('core','已存候选人票数',candidates.filter(c=>valid(c.votes)).length,candidates.length),metric('identity','号次',candidates.filter(c=>c.number!=null).length,candidates.length),metric('identity','推荐政党',candidates.filter(c=>c.party!=null).length,candidates.length),metric('identity','正式当选人',candidates.filter(c=>c.elected===true).length,cs.length),metric('identity','性别',candidates.filter(c=>c.gender!=null).length,candidates.length),metric('identity','现任身份',candidates.filter(c=>c.incumbent!=null).length,candidates.length),metric('statistics','县市完整投票统计',cs.filter(c=>Object.keys(fields).every(f=>valid(c[f]))).length,cs.length),metric('geography','分乡镇票表',0,null)],coverageNotes:['现有票表来自二手资料，票数合计不等同正式有效票；不根据得票高低擅自补当选标记。','完整候选人名录及官方票表待核。',...conflicts.map(f=>normalize(f.county)+' · '+normalize(f.candidate)+'：'+(f.otherVotes!=null?'票数 '+f.sourceVotes+' / '+f.otherVotes:'姓名异文 '+normalize(f.otherName))+'，待原表裁定。')],verificationReports:['sources/history-expansion/mayor-1989-secondary-staging.json'],earlyMayor1989:cs,earlyAuditGaps:all?[]:conflicts.map(f=>({field:f.otherVotes!=null?'votes':'candidate_name',id:'1989-mayor:'+f.candidate,name:normalize(f.candidate),status:'conflict',source:'sources/history-expansion/mayor-1989-secondary-staging.json',note:normalize(f.candidate)+'：'+(f.otherVotes!=null?'原暂存 '+f.sourceVotes+'／另一来源 '+f.otherVotes+'票':'原暂存 '+normalize(f.candidate)+'／另一来源 '+normalize(f.otherName))+'；逐人原表待核，不覆盖已存结果。'}))};
 }
 const counties=snapshot.contests.map(c=>entry(countyKey(normalize(c.county),year),[c]));
 for(const county of ['台北市','原高雄市','金门县','连江县'])counties.push({county,status:'na',dataStatus:'na',verificationStatus:'na',reason:'不在已确认的1989年21县市长定期选举范围内。'});
 const out={office,year,all:entry('全部地区',snapshot.contests,true),counties};
 if(kaohsiungOriginal)applyKaohsiungMayor1989Coverage(out,kaohsiungOriginal,normalize);
 if(yilanOriginal)applyYilanMayor1989Coverage(out,yilanOriginal,normalize);
 if(taipeiBulletin)applyTaipei1989Bulletin(snapshot,out,taipeiBulletin,normalize);
 if(taipeiOriginal)applyTaipeiMayor1989Coverage(out,taipeiOriginal,taipeiBulletin,normalize);
 if(provincialWinners)applyProvincialMayor1989WinnerCoverage(out,provincialWinners,normalize);
 if(pingtungOriginal)applyPingtungMayor1989Coverage(out,pingtungOriginal,normalize);
 if(incumbentProof)applyMayor1989IncumbentCoverage(out,incumbentProof,normalize);
 if(penghuProof)applyPenghuMayor1989Coverage(out,penghuProof,normalize);
 if(localWinners)applyMayor1989LocalWinnerCoverage(out,localWinners,normalize);
 if(finalWinners)applyMayor1989FinalWinnerCoverage(out,finalWinners,normalize);
 if(keelung)applyKeelungMayor1989Profile(out,keelung,normalize);
 if(tainan)applyTainanMayor1989Profile(out,tainan,normalize);
 return appendMiaoliEarly(appendChanghuaEarly(out,changhua,office,normalize,snapshot),miaoli,office,normalize,snapshot);
}
const taipeiTownship1990Path='sources/history-expansion/township-taipei-1990-official.json';
function taipeiTownship1990Coverage(a,normalize=defaultNorm){
 const office='township',year=1990,src=a?.source,cs=a?.towns;
 if(a?.schema_version!==1||a.office!==office||a.date!=='1990-01-20'||a.nature!=='regular'||a.county!=='臺北縣'||a.county_scope_only!==true||src?.url!=='https://web.cec.gov.tw/api/file/64ea6020-88b5-47b7-9b49-a24ebde175f0.pdf'||src.sha256!=='8bc58b1371958c1e6e192f406dc212098761086ad501528eeff55cbba7d104c3'||String(src.printed_pages)!=='395,396,397,398'||!Array.isArray(cs)||cs.length!==29)throw Error('1990台北县乡镇市长原件范围错误');
 const stats=a.county_partial_statistics,guide=src.county_chronicle;
 if(guide?.sha256!=='0ac24ee6f920e503a3f8a9fabc7c5995340b40de2b0e01a0f32e0a715d89209e'||stats?.registered_voters!==1752767||stats.published_turnout_percent!=='65.40'||['ballots_cast','valid_votes','invalid_votes'].some(f=>stats[f]!==null)||stats.evidence!=='county_chronicle')throw Error('1990台北县投票概况只确认选举人数与公布投票率');
 const townNames='板橋市 三重市 中和市 永和市 新莊市 新店市 樹林鎮 鶯歌鎮 三峽鎮 淡水鎮 汐止鎮 瑞芳鎮 土城鄉 蘆洲鄉 五股鄉 泰山鄉 林口鄉 深坑鄉 石碇鄉 坪林鄉 三芝鄉 石門鄉 八里鄉 平溪鄉 雙溪鄉 貢寮鄉 金山鄉 萬里鄉 烏來鄉'.split(' ');
 const byPage=[0,0,0,0];
 const affiliations=['中國國民黨','民主進步黨','中華民國自由黨','無',null];
 const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
 for(const [i,c] of cs.entries()){
  if(c.town!==townNames[i]||c.seats!==1||!Array.isArray(c.candidates)||!c.candidates.length||Object.hasOwn(c,'statistics')||c.candidate_vote_sum!==sum(c.candidates,r=>r.votes)||c.candidates.filter(r=>r.elected===true).length!==1)throw Error('1990台北县乡镇候选人票或席次错误');
  for(const [j,r] of c.candidates.entries()){
   const expectedPage=i<7?1:i<12?2:i===12?(j<2?2:3):i<22?3:i===22?(j===0?3:4):4;
   if(r.number!==j+1||r.pdf_page!==expectedPage||!valid(r.votes)||!['女','男'].includes(r.gender)||typeof r.elected!=='boolean'||!affiliations.includes(r.affiliation_as_printed)||Object.hasOwn(r,'party')||Object.hasOwn(r,'incumbent')||(r.name===null?!r.name_readable_fragment?.includes('□'):typeof r.name!=='string'||!r.name||r.name.includes('□')||Object.hasOwn(r,'name_readable_fragment')))throw Error('1990台北县乡镇市长逐人原件错误');
   byPage[r.pdf_page-1]++;
  }
 }
 if(String(byPage)!=='19,21,22,16')throw Error('1990台北县逐页人数错误');
 const ov=a.official_overview,fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 if(ov!==undefined){
  const fail=()=>{throw Error('1990台北县独立投票概况核验失败')},os=ov?.source,ot=ov?.towns,ct=ov?.county_statistics;
  const check=s=>s&&fields.every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)&&s.registered_voters>=s.ballots_cast&&s.ballots_cast===s.valid_votes+s.invalid_votes;
  if(ov.schema_version!==1||ov.date!==a.date||ov.county!==a.county||os?.url!=='https://web.cec.gov.tw/api/file/dc55f0b4-0509-4111-abed-c753b29f781f.pdf'||os.sha256!=='4b69096daeccafb51333653a5db30f670f03ccb806498a9853f8a3843931f4f8'||String(os.printed_pages)!=='383,384'||os.originalPagesVisuallyReviewed!==true||!Array.isArray(ot)||ot.length!==29||!check(ct)||fields.some((k,i)=>ct[k]!==[1752767,1146382,1100600,45782][i]))fail();
  for(const [i,t] of ot.entries())if(t.town!==cs[i].town||t.printed_page!==(i<11?383:384)||!check(t.statistics)||t.statistics.valid_votes!==cs[i].candidate_vote_sum)fail();
  if(fields.some(k=>ct[k]!==sum(ot,t=>t.statistics[k]))||ot[2].printed_turnout_percent!=='58.26')fail();
 }
 const rows=cs.flatMap(c=>c.candidates),count=rows.length;
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 const county=countyKey(normalize(a.county),year),entry={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'partial_verified',rosterCountVerified:true,contests:cs.length,candidates:count,towns:0,townRows:0,
  metrics:[metric('coverage','原台北县取得候选人结果的乡镇市选区',cs.length,cs.length),metric('core','原表候选人票数',count,count),metric('identity','候选号次',count,count),metric('identity','可读姓名',rows.filter(r=>r.name!==null).length,count),metric('identity','性别',count,count),metric('identity','原表党籍（含明确“无”，不等于推荐）',rows.filter(r=>r.affiliation_as_printed!==null).length,count),metric('identity','正式推荐政党',0,count),metric('identity','原表当选席次',cs.length,cs.length),metric('identity','现任身份',0,count),metric('statistics','原县已有全县选举人数',1,1),metric('statistics','原县已有公布投票率',1,1),metric('statistics','独立原表四项投票统计',ov?cs.length:0,cs.length)],
  verificationReports:[taipeiTownship1990Path],coverageNotes:['1990-01-20 原台北县选委会原件（印刷395–398页）。原印空白不等同“无”；候选人票之和不等同已核的选举概况。','续修台北县志引当届选务实录：全县选举人数 '+stats.registered_voters.toLocaleString('zh-CN')+'，公布投票率 '+stats.published_turnout_percent+'%。不从投票率回填投票人数。','对读县志与公所资料核正蔡火石、刘文秀；双溪林庆麒保留县志写法异文。','只展示已核原县乡镇市长档案，不使用现代行政区或显示地图；本级就是乡镇市选区，不重复算作分乡镇得票。']};
 if(ov){
  entry.coverageNotes.push('独立重取原台北县选委会印383–384页概况表，29乡镇四项及县级四项闭合；县级选举人数已有，新增3个县级统计。中和原印58.26%，按原数计算58.30%。保留旧县志统计及原印异文。');
  entry.centralEarlySections=[{title:'1990年原台北县乡镇市长选举概况（当届原表）',headers:['乡镇市','选举人数','投票人数','有效票','无效票'],rows:[['原台北县合计',...fields.map(k=>ov.county_statistics[k])],...ov.towns.map(t=>[normalize(t.town),...fields.map(k=>t.statistics[k])])],links:[['当届选举概况原表',ov.source.url]]}];
  entry.archiveOverview=ov.county_statistics;
 }
 const archiveTownships=cs.map((c,i)=>({...c,town:normalize(c.town),...(ov?{statistics:ov.towns[i].statistics,statisticsSource:'1990-taipei-official-overview'}:{}),candidates:c.candidates.map(r=>({...r,name:r.name===null?null:normalize(r.name),affiliation_as_printed:r.affiliation_as_printed===null?null:normalize(r.affiliation_as_printed)}))}));
 return {office,year,counties:[{...entry,archiveTownships,archiveSource:src.url,archiveSecondarySource:guide.url}],all:{...entry,county:'全部地区',status:'partial',rosterCountVerified:false,metrics:[metric('coverage','已录县域（其他地区范围待核）',1,null),...entry.metrics],coverageNotes:[...entry.coverageNotes,'本年度仅已取得原台北县资料，不表示全域齐全；其他适用县域目录与原表继续追查。']}};
}
const yilanTownship1990Path='sources/history-expansion/township-yilan-1990-official.json';
function yilanTownship1990Coverage(a,normalize=defaultNorm){
 const office='township',year=1990,src=a?.source,proof=a?.luodong_chronicle,ts=a?.towns;
 if(a?.schema_version!==1||a.office!==office||a.nature!=='regular'||a.date!=='1990-01-20'||a.county!=='宜蘭縣'||src?.url!=='https://web.cec.gov.tw/api/file/a3109aef-d5d1-493b-b60a-38853d8d5808.pdf'||src.sha256!=='5383e22ead398274f416291e95e6f0c6ea9076ecf0dfbb17e7f9cedb932090cd'||String(src.pdf_pages)!=='1,2'||ts?.length!==12)throw Error('宜兰乡镇市长原件日期或选举范围错误');
 const names='宜蘭市 羅東鎮 蘇澳鎮 頭城鎮 礁溪鄉 員山鄉 壯圍鄉 五結鄉 冬山鄉 三星鄉 大同鄉 南澳鄉'.split(' '),counts=[2,3,4,3,2,2,3,2,1,3,2,6];
 const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
 if(proof?.town!=='羅東鎮'||proof.registered_voters!==39499||proof.ballots_cast!==24172||proof.published_turnout_percent!=='61.20'||proof.valid_votes!==null||proof.invalid_votes!==null||proof.candidate_count!==3||proof.elected_name!=='陳國賢'||proof.printed_page!==179||proof.pdf_page!==31||!proof.url?.startsWith('https://www.lotong.gov.tw/TW/')||Number((100*proof.ballots_cast/proof.registered_voters).toFixed(2))!==Number(proof.published_turnout_percent))throw Error('宜兰罗东镇长投票资料与镇志不符');
 for(const [i,t] of ts.entries()){
  if(t.town!==names[i]||t.candidates?.length!==counts[i]||t.candidate_vote_sum!==sum(t.candidates,x=>x.votes)||t.candidates.filter(x=>x.elected).length!==1||Object.hasOwn(t,'statistics'))throw Error('宜兰原表乡镇结果不符');
  for(const [j,c] of t.candidates.entries()){
   if(c.number!==j+1||typeof c.name!=='string'||!c.name||!valid(c.votes)||typeof c.elected!=='boolean'||c.pdf_page!==(i<10?1:2)||![null,'中國國民黨'].includes(c.nomination_as_printed)||Object.hasOwn(c,'affiliation_as_printed')||Object.hasOwn(c,'incumbent')||(i===6&&j===0?(c.gender!==null||c.name!=='陳富蓮'):!['男','女'].includes(c.gender)))throw Error('宜兰原表逐人字段不符');
  }
 }
 const cs=ts.flatMap(t=>t.candidates);
 if(sum(cs,c=>c.votes)!==189642||cs.filter(c=>c.nomination_as_printed==='中國國民黨').length!==12||cs.filter(c=>c.gender!==null).length!==32||ts[1].candidates.find(c=>c.elected)?.name!==proof.elected_name||ts[1].candidate_vote_sum!==23286||proof.ballots_cast<ts[1].candidate_vote_sum)throw Error('宜兰逐人档案合计不符');
 const review=proof.incumbent_review;
 if(review?.source_url!==proof.url||review.printed_page!==179||review.table!=='4.3.13'||review.election_date!==a.date||review.officeholder!=='黃義聯'||review.term!=='1982.3–1990.3'||review.incumbent!==false||review.method!=='published_town_term_roster_crosschecked_with_complete_official_candidate_register'||review.candidate_names?.join('|')!=='林玉惠|陳國賢|黃壁楨'||ts[1].candidates.map(c=>c.name).join('|')!==review.candidate_names.join('|')||ts[1].candidates.some(c=>c.name===review.officeholder))throw Error('宜兰罗东镇长现任证据不符');
 const reviewed=a.incumbent_term_reviews_20261227;
 const custody=[
  ['蘇澳鎮','https://www.suao.gov.tw/cp.aspx?n=6509','薪火相傳，第9,10屆及第11,12屆','林文吉','1982-03-01','林棋山',[[1,'胡世中',4154,false],[2,'林欣賢',6154,false],[3,'陳宏雄',2468,false],[4,'林棋山',10042,false]]],
  ['頭城鎮','https://toucheng.e-land.gov.tw/cp.aspx?n=6835&s=2405','大事記，民國75年3月1日第十屆及79年3月1日第十一屆交接','林樂善','1986-03-01','林樂善',[[1,'陳忠茂',7602,false],[2,'林樂善',7960,true],[3,'吳劍埥',610,false]]]
 ];
 const termByTown=new Map();
 if(!Array.isArray(reviewed)||reviewed.length!==custody.length)throw Error('宜兰乡镇市长现任证据范围错误');
 custody.forEach(([town,url,locator,holder,start,next,exact],i)=>{
  const x=reviewed[i],official=ts.find(t=>t.town===town);
  if(!x||x.town!==town||x.source_url!==url||x.locator!==locator||x.election_date!==a.date||x.officeholder!==holder||x.term_start!==start||x.term_end!=='1990-02-28'||x.next_officeholder!==next||x.next_term_start!=='1990-03-01'||x.method!=='published_exact_term_crosschecked_with_complete_official_candidate_register'||!(x.term_start<=a.date&&a.date<=x.term_end)||x.candidates?.length!==exact.length||official?.candidates.length!==exact.length)throw Error('宜兰乡镇市长现任证据不符');
  for(const [j,[number,name,votes,incumbent]] of exact.entries()){
   const q=x.candidates[j],c=official.candidates[j];
   if(q?.number!==number||q.name!==name||q.votes!==votes||q.incumbent!==incumbent||c.number!==number||c.name!==name||c.votes!==votes||incumbent!==(name===holder))throw Error('宜兰乡镇市长现任逐人身份不符');
  }
  termByTown.set(town,x);
 });
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 const county=countyKey(normalize(a.county).replace('蘭','兰'),year);
 const archiveTownships=ts.map(t=>({...t,town:normalize(t.town),candidates:t.candidates.map(c=>({...c,name:normalize(c.name),nomination_as_printed:c.nomination_as_printed==null?null:normalize(c.nomination_as_printed),...(t.town===proof.town?{incumbent:false,incumbentSource:review}:termByTown.has(t.town)?{incumbent:termByTown.get(t.town).candidates.find(q=>q.number===c.number).incumbent,incumbentSource:termByTown.get(t.town)}: {})}))}));
 return {county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'partial_verified',rosterVerified:true,contests:12,candidates:33,townRows:0,towns:0,
  metrics:[metric('coverage','原宜兰县已录乡镇市选区',12,12),metric('core','原表候选人票数',33,33),metric('identity','候选人姓名与号次',33,33),metric('identity','性别',32,33),metric('identity','明示推荐政党',12,33),metric('identity','原表当选席次',12,12),metric('identity','现任身份',3+reviewed.reduce((n,r)=>n+r.candidates.length,0),33),metric('statistics','已获选举人数、投票人数的乡镇市选区',1,12),metric('statistics','四项独立投票统计',0,12)],
  verificationReports:[yilanTownship1990Path],archiveTownships,archiveSource:src.url,archiveSecondarySource:proof.url+'#page='+proof.pdf_page,archiveDisplay:{title:'查看宜兰县逐选区候选人结果',secondary:'查看罗东镇志（当届镇长投票资料）',party:'推荐政党',partyField:'nomination_as_printed'},
  coverageNotes:['1990-01-20 宜兰县选委会原件第1–2页。名录推荐政党原印空白21处；壮围第1号陈富莲性别未载，不作推断。','《罗东镇志》印179：镇长选举人数 '+proof.registered_voters.toLocaleString('zh-CN')+'、投票人数 '+proof.ballots_cast.toLocaleString('zh-CN')+'、公布投票率 '+proof.published_turnout_percent+'%。不与同日县议员第四区概况混用。','罗东镇志表4.3.13记黄义联任期1982.3–1990.3，三名正式候选人均非在任镇长，现任字段3项另据镇志核验；苏澳镇政府历任表确认林文吉在任，4名候选均非现任；头城镇政府两届交接大事记确认林乐善连任，3名候选中一是二否。合计10人已核，其余23人待核。未取得独立有效票、无效票及其他乡镇投票概况，不以候选人票差倒填。不使用现代地图。']};
}
const penghu1990ChroniclePath='sources/history-expansion/penghu-1990-review.json';
function penghu1990ChronicleEntry(a,office,normalize){
 const t=a?.township,c=a?.council,k=a?.sources;
 const places='馬公市 湖西鄉 白沙鄉 西嶼鄉 望安鄉 七美鄉'.split(' '),seats=[10,3,2,2,1,1];
 const knownTownship='楊國夫 吳明浩 鄭武雄 呂正黨 許有竹 許福存'.split(' ');
 const links=[104,106,108,109,112].map(i=>'https://penghu-info.jp-tyo-1.linodeobjects.com/Book/22/12/0041/0041_'+i+'.jpg');
 const err=msg=>{throw Error('1990澎湖县志：'+msg);};
 if(a?.schema_version!==1||a.county!=='澎湖縣'||c?.date!=='1990-01-20'||t?.date!==c.date||t.year!==1990||
   t.date_source?.source!=='https://web.cec.gov.tw/api/file/7a815b45-72a5-4f5a-a2e3-d1d2f9e3f43e.pdf#page=4'||
   k?.length!==5||k.some((x,i)=>x.printed_page!==[98,100,102,103,106][i]||x.url!==links[i]||!(/^[a-f0-9]{64}$/).test(x.sha256)))err('页码或选举日期不符');
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 const county=countyKey(normalize(a.county),1990),base={county,contests:6,candidates:0,towns:0,townRows:0,dataStatus:'partial',sourceState:'archive_checked',rosterVerified:false,verificationReports:[penghu1990ChroniclePath]};
 if(office==='township'){
  if(t.winners?.length!==6||t.winners.some((r,i)=>r.town!==places[i]||r.name!==knownTownship[i]||Object.keys(r).length!==2))err('乡市长当选名单不符');
  return {...base,status:'partial_verified',verificationStatus:'partial',penghu1990Township:{winners:t.winners,source:k[4],dateSource:t.date_source},metrics:[
   metric('coverage','已确认乡市长选区',6,6),metric('identity','县志明确当选人',6,6),
   metric('core','完整候选人票表',0,6),metric('statistics','四项独立投票统计',0,6)
  ],coverageNotes:['县志印106第11届乡长／马公市长第4届列出六位当选人，投票日由中选会大事纪印4另证。未见完整名录、票数、性别、推荐或统计，未用后届资料补值。']};
 }
 const ds=c.districts,f=['electorate','ballots','valid','invalid','received_not_cast','male_candidates','female_candidates','male_elected','female_elected'];
 const ss=c.county_as_printed,mm=c.mismatch,sm=k=>ds.reduce((n,r)=>n+r.returns[k],0);
 const listed=new Set(ds?.flatMap(r=>r.winners)||[]);
 if(ds?.length!==6||listed.size!==19||ds.some((d,i)=>d.number!==i+1||d.town!==places[i]||d.seats!==seats[i]||d.women_reserved_confirmed!==(i===0?1:null)||d.winners?.length!==d.seats||
   d.winners.some(n=>typeof n!=='string'||!n)||!d.returns||f.some(k=>!Number.isSafeInteger(d.returns[k])||d.returns[k]<0)||
   d.returns.valid+d.returns.invalid!==d.returns.ballots||d.returns.ballots+d.returns.received_not_cast>d.returns.electorate||
   d.returns.male_elected+d.returns.female_elected!==d.seats||d.returns.male_candidates+d.returns.female_candidates<d.seats))err('区名、名单或分区票数无法对账');
 if(!ss||f.some(k=>!Number.isSafeInteger(ss[k])||ss[k]<0)||ss.electorate!==62458||ss.ballots!==44019||ss.invalid!==1234||ss.valid!==24868||ss.male_candidates!==24||
   sm('valid')!==42785||sm('male_candidates')!==23||ss.ballots-ss.invalid!==sm('valid')||
   f.filter(k=>!['valid','male_candidates'].includes(k)).some(k=>ss[k]!==sm(k))||Object.keys(mm??{}).sort().join()!=='male_candidates,valid'||
   ['valid','male_candidates'].some(k=>mm[k]?.county_as_printed!==ss[k]||mm[k]?.district_sum!==sm(k)))err('县小计冲突未完整保留');
 return {...base,status:'conflict',dataStatus:'conflict',verificationStatus:'conflict',sourceState:'conflict',penghu1990Council:{districts:ds,source:k.slice(0,4),countyAsPrinted:ss,mismatch:mm},
  metrics:[metric('coverage','已确认县议员选区',6,6),metric('identity','县志明确当选人',19,19),metric('statistics','分选区四项投票统计',6,6),metric('core','完整候选人票表',0,6),metric('statistics','无冲突的县级四项统计',0,1)],
  coverageNotes:['县志印98列六乡市选区及19席；印100六区四项统计各自闭合，印102列齐19位当选人，未见落选人逐票。马公妇保1席为法定名额，不等同标记个别当选人。','县有效票原印24,868，恰为马公市原值；六区合计及全县实投减无效均为42,785。男性候选人县原印24、六区加总23；保留两种原列数，不把它们写成已核总表或缺失候选人身份。']};
}

const penghu1990PeriodPath='sources/history-expansion/research/1990-penghu-period-election-tables/candidate-return-tables.json';
const penghu1990ReviewedPath='sources/history-expansion/research/1990-penghu-reviewed-fields/evidence.json';
function appendPenghu1990Period(out,p,norm=defaultNorm,review){
 const fail=()=>{throw Error('1990澎湖同期票表核验失败')},ds=p?.districts_and_towns,src=p?.sources,county=countyKey(norm('澎湖縣'),1990);
 const towns='馬公市 湖西鄉 白沙鄉 西嶼鄉 望安鄉 七美鄉'.split(' '),counts=[15,3,3,4,2,2,3,3,2,1,2,2],wins=[10,3,2,2,1,1,1,1,1,1,1,1],sums=[24868,5812,4457,4446,1504,1698,24524,5608,4412,3920,1714,1591];
 const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 if(out.year!==1990||!['council','township'].includes(out.office)||p?.schema_version!==1||p.county!=='澎湖縣'||p.election_date!=='1990-01-20'||p.nature!=='regular'||p.candidate_count!==42||p.council_candidate_count!==29||p.township_candidate_count!==13||p.independently_corroborated_preexisting_winner_count!==25||Object.keys(src||{}).length!==10||Object.values(src).some(x=>!hash(x.sha256)||!x.url.startsWith('https://ens.phlib.nat.gov.tw/rb/ReadImg.asp?'))||ds?.length!==12)fail();
 for(const [i,d] of ds.entries()){
  const c=d.candidates;
  if(d.office!==(i<6?'council':'township')||d.town!==towns[i%6]||d.candidate_count!==counts[i]||c?.length!==counts[i]||d.published_result_mark_count!==wins[i]||c.filter(x=>x.period_result_elected_mark).length!==wins[i]||d.sum_candidate_votes!==sums[i]||c.reduce((n,x)=>n+x.votes,0)!==sums[i]||d.existing_county_chronicle_valid_votes!==(i<6?sums[i]:null)||d.existing_chronicle_total_check!==(i<6?'exact':'not_available')||['registered_voters','ballots_cast','invalid_votes'].some(k=>d[k]!==null)||!src[d.parallel_printed_total_source]||JSON.stringify(d.parallel_printed_total_by_ballot_number)!==JSON.stringify(c.map(x=>x.votes))||new Set(c.map(x=>x.candidate_name)).size!==c.length)fail();
  for(const [j,x] of c.entries()){
   const conflict=x.candidate_name==='呂春茶';
   if(x.office!==d.office||x.town!==d.town||x.ballot_number!==j+1||!valid(x.votes)||typeof x.period_result_elected_mark!=='boolean'||!x.candidate_name||!['男','女'].includes(x.gender_registration_as_printed)||x.gender!==(conflict?null:x.gender_registration_as_printed)||conflict&&(i!==0||j!==11||x.gender_winner_profile_as_printed!=='女'||x.gender_registration_as_printed!=='男')||x.party_name!==null||x.incumbent_at_election!==null||!src[x.vote_source]||!src[x.registration_source]||x.profile_source!==null&&!src[x.profile_source]||Math.abs(x.vote_share_from_summed_candidate_votes-100*x.votes/sums[i])>0.000001)fail();
  }
 }
 const e=out.counties.find(x=>x.county===county),c=out.office==='council',selected=ds.filter(x=>x.office===out.office),rows=selected.flatMap(x=>x.candidates);
 if(!e||e.candidates!==0||e.contests!==6||!(c?e.penghu1990Council:e.penghu1990Township))fail();
 for(const [i,d] of selected.entries()){
  const expected=c?e.penghu1990Council.districts[i].winners:[e.penghu1990Township.winners[i].name],actual=d.candidates.filter(x=>x.period_result_elected_mark).map(x=>x.candidate_name);
  if(JSON.stringify([...expected].sort())!==JSON.stringify([...actual].sort())||c&&e.penghu1990Council.districts[i].returns.valid!==d.sum_candidate_votes)fail();
 }
 if(p.conflicts?.length!==3||p.conflicts[0].candidate_name!=='呂春茶'||p.conflicts[1].chronicle_printed!==24868||p.conflicts[1].periodical_candidate_vote_sum!==42785||p.conflicts[2].chronicle_male_count!==1||p.conflicts[2].periodical_registration_and_returns_count!==2)fail();
 const m=(group,label,complete,total)=>({group,label,complete,total}),all=out.all;
 e.candidates=rows.length;all.candidates+=rows.length;
 const complete=e.metrics.find(x=>x.label==='完整候选人票表');if(!complete||complete.complete!==0)fail();complete.complete=6;complete.label='同期刊物完整候选人票表';
 e.dataStatus='partial';e.status=c?'conflict':'partial_verified';e.verificationStatus=c?'conflict':'partial';
 if(c){const stat=e.metrics.find(x=>x.label==='无冲突的县级四项统计');if(!stat)fail();stat.complete=1;stat.label='县级四项统计（六区闭合裁定）';e.penghu1990Council.adjudicatedCounty={registered_voters:62458,ballots_cast:44019,valid_votes:42785,invalid_votes:1234,candidate_count:29};}
 e.penghu1990Period={districts:selected,sources:src,conflicts:c?p.conflicts:[],scope:'contemporary_periodical_not_certified_return'};
 const note=c?'同期刊物6区29名候选人票表与县志分区有效票、19名当选人全部闭合。县志全县有效票24,868实为第1区原值，裁定县级有效票42,785；七美实际两名候选人，原印男性人数1为漏计。吕春茶登记男、选后简介女，性别保留待核。':'同期刊物六乡市13名候选人票表与县志6名当选人一致；候选人票和仅为同期刊物票和，不据此填写未取得的独立投票统计。';
 const metrics=[m('core','澎湖同期刊物逐人得票',rows.length,rows.length),m('identity','澎湖同期刊物候选号次',rows.length,rows.length),m('identity','澎湖无异文候选人性别',rows.filter(x=>x.gender!==null).length,rows.length),m('identity','澎湖同期当选标记与县志姓名一致',c?19:6,c?19:6),m('identity','澎湖正式推荐政党（未取原清册）',0,rows.length),m('identity','澎湖投票日现任身份',0,rows.length)];
 if(c)metrics.push(m('statistics','澎湖闭合县级四项投票统计',4,4));
 for(const v of [e,all]){v.metrics.push(...metrics);v.coverageNotes=v.coverageNotes.filter(x=>!(x.includes('澎湖')&&(x.includes('不含完整逐人票表')||x.includes('仅有姓名'))));v.coverageNotes.push(note,'同期刊物不是当届选委会认证票表，党籍栏即使印有“推荐”也保留原文，不推正式推荐或现任。');v.verificationReports=[...new Set([...(v.verificationReports||[]),penghu1990PeriodPath])]}
 e.coverageNotes=e.coverageNotes.map(x=>x.replace('未见落选人逐票','同期刊物已补全逐人票').replace('未见完整名录、票数、性别、推荐或统计','现有同期刊物名录、票数与性别另列；正式推荐、独立投票统计待核').replace('不把它们写成已核总表或缺失候选人身份','原值留档；依六区票和及同期票表裁定有效票和候选人数'));
 const gaps=(field,note,status='unverified',district='')=>({field,source:penghu1990PeriodPath,note,status,district});
 e.earlyAuditGaps=[...(e.earlyAuditGaps||[]),gaps('independent_roster','同期刊物已补逐人票表，尚待当届选委会正式清册独立核验。'),gaps('party','正式推荐待查；不转录党籍栏为推荐。'),gaps('incumbent_at_election','投票日现任待查。')];
 if(c)e.earlyAuditGaps.push(gaps('source_conflict','第1区12号吕春茶：登记男／选后简介女，原值保留。','conflict','第1选区'),gaps('reserved_seats','马公市1席已核；其余5区妇保规则待核。'),gaps('town_returns','选区与六乡市对应，仍待核正式分乡镇票及当届法定范围。'),gaps('district_scope','法定选区范围原公告待核。'));
 else e.earlyAuditGaps.push(gaps('town_turnout','六乡市各四项独立投票统计待核。'));
 return appendPenghu1990Reviewed(out,e,review,norm);
}
function appendPenghu1990Reviewed(out,e,proof,norm){
 const fail=()=>{throw Error('1990澎湖补充字段证据不符')},period=e.penghu1990Period,ds=period.districts;
 if(proof?.date!=='1990-01-20'||proof?.county!=='澎湖縣'||proof?.records?.length!==24||new Set(proof.records.map(x=>[x.office,x.town,x.number,x.field].join('|'))).size!==24)fail();
 const selected=proof.records.filter(x=>x.office===out.office),seen=new Set();
 for(const x of selected){
  if(!x.source?.url?.startsWith('https://')||!(/^[a-f0-9]{64}$/).test(x.source.sha256||'')||x.old!==null)fail();
  const d=ds.find(d=>d.town===x.town);
  if(x.field==='registered_voters'){
   if(out.office!=='township'||!Number.isSafeInteger(x.value)||x.value<0||x.number!==null)fail();
   if(x.town===null){if(x.value!==61577||period.countyRegisteredVoters!==undefined)fail();period.countyRegisteredVoters=x.value;}
   else{if(!d||d.registered_voters!==null||x.value<d.sum_candidate_votes)fail();d.registered_voters=x.value;d.registered_voters_evidence=x.source;}
   continue;
  }
  const c=d?.candidates.find(c=>c.ballot_number===x.number&&c.candidate_name===x.name);
  if(!c||c.votes!==x.votes||c[x.field]!==null||!['party_name','incumbent_at_election'].includes(x.field))fail();
  if(x.field==='party_name'&&(x.value!=='中國國民黨'||c.party_affiliation_column_as_printed!=='中國國民黨推薦')||x.field==='incumbent_at_election'&&typeof x.value!=='boolean')fail();
  c[x.field]=x.value;c[x.field+'_evidence']=x.source;
 }
 const rows=ds.flatMap(d=>d.candidates),party=rows.filter(c=>c.party_name!==null).length,inc=rows.filter(c=>typeof c.incumbent_at_election==='boolean').length,registrations=ds.filter(d=>d.registered_voters!==null).length;
 if(out.office==='council'?(party!==8||inc!==0||registrations!==0):(party!==2||inc!==10||registrations!==3||period.countyRegisteredVoters!==61577))fail();
 for(const v of [e,out.all]){
  for(const m of v.metrics){if(seen.has(m))continue;if(m.label==='澎湖正式推荐政党（未取原清册）'){m.complete=party;m.label='澎湖已核正式推荐政党（明确推荐原文）';seen.add(m);}else if(m.label==='澎湖投票日现任身份'){m.complete=inc;seen.add(m);}}
  v.coverageNotes=v.coverageNotes.map(s=>s.replace('党籍栏即使印有“推荐”也保留原文，不推正式推荐或现任。','仅采用两份同期出版物明确写明的推荐及历任名录可证实的现任；其他党籍与未知字段保留。'));
  v.coverageNotes.push(out.office==='council'?'8名议员明确正式推荐已核；其余21名及现任仍待查。':'2名乡长明确正式推荐、10名候选投票日在任及全县与三乡市选举人数已核；其余字段留空。');
  v.verificationReports=[...new Set([...(v.verificationReports||[]),penghu1990ReviewedPath])];
  if(out.office==='township')v.metrics.push({group:'statistics',label:'澎湖乡市长选举人数（县及6乡市）',complete:registrations+1,total:7});
 }
 for(const gap of e.earlyAuditGaps){if(gap.field==='party')gap.note='明确推荐已核 '+party+'/'+rows.length+'；余下仍待原清册。';if(gap.field==='incumbent_at_election')gap.note='现任已核 '+inc+'/'+rows.length+'；剩余未核。';if(gap.field==='town_turnout')gap.note='已核县及3乡市选举人数；其他3乡市选举人数和各乡实投、有效、无效独立统计仍待核。';}
 if(out.office==='township')e.centralEarlySections=[...(e.centralEarlySections||[]),{title:'1990澎湖乡市长选举人数（已核）',headers:['地区','选举人数'],rows:[['全县',period.countyRegisteredVoters],...ds.map(d=>[norm(d.town),d.registered_voters??'待核'])],links:[['同期报刊',proof.records.find(x=>x.field==='registered_voters').source.url]]}];
 period.reviewedFields=selected;
 return out;
}


const penghu1990GenderPath='sources/history-expansion/research/1990-penghu-lu-gender-adjudication/evidence.json';
function appendPenghu1990Gender(out,p,norm=defaultNorm){
 const fail=()=>{throw Error('1990澎湖性别裁定凭据不符')},e=out.counties.find(x=>x.county===countyKey(norm('澎湖縣'),1990)),period=e?.penghu1990Period,d=period?.districts?.find(x=>x.office==='council'&&x.town==='馬公市'),x=d?.candidates?.find(x=>x.ballot_number===12),a=p?.event,src=p?.sources;
 if(out.year!==1990||out.office!=='council'||p?.task_id!=='f43a588a85b4d1cda45f3cd6'||a?.date!=='1990-01-20'||a.office!=='council'||a.county!=='澎湖县'||a.district!==1||a.ballot_number!==12||a.name!=='呂春茶'||p.proposed_value!=='女'||p.original_values?.registration_reprint!=='男'||p.original_values?.contemporary_elected_profile!=='女'||p.original_values?.prior_research_field!==null||!x||x.candidate_name!==a.name||x.votes!==1860||!x.period_result_elected_mark||x.gender!==null||x.gender_registration_as_printed!=='男'||x.gender_winner_profile_as_printed!=='女'||src?.contemporary_elected_profile?.printed_gender!=='女'||src?.later_official_bulletin?.printed_gender!=='女'||src.later_official_bulletin.prior_elected_office!=='澎湖縣議會第十二屆議員'||src.later_official_bulletin.printed_age-src.contemporary_elected_profile.printed_age!==15||!['registration_reprint','contemporary_elected_profile','later_official_bulletin','county_chronicle'].every(k=>/^[a-f0-9]{64}$/.test(src[k]?.sha256||'')&&src[k]?.url?.startsWith('https://')))fail();
 const corrected=d.candidates.map(r=>r===x?{...r,gender:'女',gender_adjudication:penghu1990GenderPath}:r);
 const check=(rows,expect)=>['男','女'].every(k=>rows.filter(r=>r.gender===k).length===expect?.[k]);
 if(corrected.length!==15||corrected.filter(r=>r.period_result_elected_mark).length!==10||!check(corrected,src.county_chronicle.candidates)||!check(corrected.filter(r=>r.period_result_elected_mark),src.county_chronicle.elected))fail();
 e.penghu1990Period={...period,districts:period.districts.map(r=>r===d?{...d,candidates:corrected}:r),genderAdjudication:p};
 const gap=e.earlyAuditGaps?.filter(g=>g.field==='source_conflict'&&g.district==='第1选区'&&g.note.includes('吕春茶'));
 if(gap?.length!==1)fail();
 e.earlyAuditGaps=e.earlyAuditGaps.filter(g=>!gap.includes(g));
 if(!e.earlyAuditGaps.some(g=>g.status==='conflict')){e.status='partial_verified';e.verificationStatus='partial';if(e.sourceState==='conflict')e.sourceState='archive_checked';}
 const note='1990澎湖第1区12号吕春茶：同期选后简介及2005正式公报（明确载第12届任职）支持女，县志候选12男3女、当选8男2女同时闭合；登记转载男原值留档。当届正式清册仍待核，未改得票、推荐、现任或当选。';
 const seen=new Set();
 for(const v of [e,out.all]){
  const m=v.metrics.find(m=>['澎湖无异文候选人性别','澎湖已核候选人性别（含跨源裁定）'].includes(m.label)&&m.total===29);if(!m)fail();
  if(!seen.has(m)){if(m.complete!==28)fail();m.complete=29;m.label='澎湖已核候选人性别（含跨源裁定）';seen.add(m);}
  v.coverageNotes=v.coverageNotes.map(t=>t.replace('吕春茶登记男、选后简介女，性别保留待核。',note));
  v.verificationReports=[...new Set([...(v.verificationReports||[]),penghu1990GenderPath])];
 }
 e.centralEarlySections=[...(e.centralEarlySections||[]),{title:'1990澎湖吕春茶性别异文裁定',headers:['号次','姓名','登记转载','同期选后简介','正式公报复核','裁定'],rows:[[12,'吕春茶','男','女','女','女']],links:[['登记转载',src.registration_reprint.url],['同期选后简介',src.contemporary_elected_profile.url],['2005正式公报',src.later_official_bulletin.url],['县志',src.county_chronicle.url]]}];
 return out;
}

const yunlin1990FourTownPath='sources/history-expansion/research/1990-yunlin-townships-yearbooks/evidence.json';
function appendYunlin1990FourTowns(out,p,norm=defaultNorm){
 const fail=()=>{throw Error('1990云林四乡原表凭据不符')},e=out.counties.find(x=>x.county===countyKey(norm('雲林縣'),1990)),rs=p?.rows,keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'],names=['四湖鄉','褒忠鄉','莿桐鄉','麥寮鄉'],winners=['蘇金煌','柯清雄','陳振恭','林松村'];
 if(out.year!==1990||out.office!=='township'||e?.earlyResearch?.kind!=='kouhu'||p?.date!=='1990-01-20'||p.county!=='云林县'||p.office!=='township'||p.nature!=='regular'||rs?.length!==4||rs.some((r,i)=>r.town!==names[i]||r.winner!==winners[i]||r.source!==['S','B','C','M'][i]||!p.sources?.[r.source]?.url?.startsWith('https://')||i>0&&(keys.some(k=>r[k]!==null)||r.candidate_count!==null))||keys.some((k,i)=>rs[0][k]!==[22221,12550,11713,837][i])||rs[0].valid_votes+rs[0].invalid_votes!==rs[0].ballots_cast||rs[0].ballots_cast>rs[0].registered_voters||(100*rs[0].ballots_cast/rs[0].registered_voters).toFixed(2)!==rs[0].turnout_printed||rs[0].candidate_count!==2||rs[0].candidates_male!==1||rs[0].candidates_female!==1||!(/^[a-f0-9]{64}$/).test(p.sources.M.workbook_sha256||'')||p.officeholder_only?.length!==1||p.officeholder_only[0].town!=='林內鄉')fail();
 if(e.earlyResearch.data.kouhu.town==='四湖鄉'||e.centralEarlySections?.some(s=>s.title==='1990云林四乡当选与投票概况'))fail();
 const note='1990年云林县四湖、褒忠、莿桐、麦寮四乡年报载当选人；仅四湖取得四项统计，另三乡原印缺值仍缺。林内仅任职资料，不列当选；不推个人得票或县级总数。';
 for(const v of [e,out.all])addArchiveReview(v,[{group:'statistics',label:'四湖乡四项独立投票统计',complete:4,total:4},{group:'identity',label:'云林四乡年报当选姓名',complete:4,total:4}],note,[yunlin1990FourTownPath]);
 e.yunlin1990FourTowns=rs;
 e.centralEarlySections=[...(e.centralEarlySections||[]),{title:'1990云林四乡当选与投票概况',headers:['乡镇','当选人','选举人数','投票人数','有效票','无效票','投票率'],rows:rs.map(r=>[norm(r.town),norm(r.winner),...keys.map(k=>r[k]??'待核'),r.turnout_printed?r.turnout_printed+'%':'待核']),links:Object.values(p.sources).map(r=>[r.title,r.url])}];
 return out;
}

const yunlin1990DouliuPath='sources/history-expansion/research/20261211-1990-douliu-mayor-turnout/evidence.json';
function appendYunlin1990Douliu(out,evidence,norm=defaultNorm){
 const c=out.counties.find(x=>x.county===countyKey(norm('雲林縣'),1990)),p=evidence?.proposedProfile,s=evidence?.source,d=evidence?.contest;
 const keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 if(out.year!==1990||out.office!=='township'||!c||d?.date!=='1990-01-20'||d?.town!=='斗六市'||d?.county!=='雲林縣'||d?.office!=='township'||d?.nature!=='regular'||evidence.electedOriginalName!=='李延敬'||keys.some((k,i)=>p?.[k]!==[56384,42805,41850,955][i])||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters||(100*p.ballots_cast/p.registered_voters).toFixed(2)!=='75.92'||p.candidate_count!==3||p.male_candidates!==3||p.female_candidates!==0||s?.sha256!=='5cf7c3d46dc1b8f77ab60d87e0dfc6aee81c5ace4ba509f372dcb22f64650abc'||!s.url.startsWith('https://')||c.centralEarlySections?.some(x=>x.title==='1990斗六市长选举概况'))throw Error('1990斗六市长年报证据不符');
 const note='斗六市公所表3-6（资料注明云林县选委会）第十一届1990-01-20行：四项投票统计与75.92%投票率闭合，年报载李延敬当选，三名候选均男；未取得逐人票数、号次、正式推荐或正式当选公告，不作为完整票表。';
 for(const x of [c,out.all])addArchiveReview(x,[{group:'statistics',label:'斗六市四项投票统计',complete:4,total:4},{group:'identity',label:'斗六市年报当选姓名',complete:1,total:1}],note,[yunlin1990DouliuPath]);
 c.centralEarlySections=[...(c.centralEarlySections||[]),{title:'1990斗六市长选举概况',headers:['乡镇市','年报所载当选人','参选人数','选举人数','投票人数','有效票','无效票','投票率'],rows:[[norm(d.town),norm(evidence.electedOriginalName),p.candidate_count,...keys.map(k=>p[k]),'75.92%']],links:[['斗六市公所统计年报表3-6',s.url]]}];
 return out;
}

const yunlin1990FollowupPath='sources/history-expansion/research/1990-yunlin-gukeng-tuku-kouhu/evidence.json';
function appendYunlin1990Followup(out, evidence, norm) {
 const county=out.counties.find(row=>row.county===countyKey(norm(evidence.county),1990));
 const [gukeng,...winnerOnly]=evidence.profiles;
 const profileSources=evidence.profiles.map(profile=>profile.source);
 const kouhu=county?.earlyResearch?.data?.kouhu, roster=evidence.kouhuRoster;
 const voteFields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 const {turnout}=gukeng;
 const recordedWinner=roster.filter(candidate=>candidate.reportedElected);
 if(evidence.date!=='1990-01-20'||evidence.office!=='township'||evidence.nature!=='regular'||evidence.term!==11||
    !kouhu||gukeng.town!=='古坑鄉'||gukeng.source!=='gukeng'||
    winnerOnly.map(profile=>profile.town).join('|')!=='土庫鎮|東勢鄉|臺西鄉|崙背鄉'||
    winnerOnly.some(profile=>!profile.reportedWinner||profile.reportedWinnerGender!==null||profile.candidateCount!==null||
     voteFields.some(field=>profile.turnout[field]!==null))||
    voteFields.some(field=>!Number.isSafeInteger(turnout[field])||turnout[field]<0)||
    turnout.valid_votes+turnout.invalid_votes!==turnout.ballots_cast||turnout.ballots_cast>turnout.registered_voters||
    (100*turnout.ballots_cast/turnout.registered_voters).toFixed(2)!==gukeng.turnoutAsPrinted||
    gukeng.maleCount!==gukeng.candidateCount||gukeng.reportedWinnerGender!=='男'||
    roster.length!==kouhu.candidate_count||new Set(roster.map(candidate=>candidate.name)).size!==roster.length||
    recordedWinner.length!==1||recordedWinner[0].name!==kouhu.winner||roster.some(candidate=>candidate.gender!=='男')||
    ![...profileSources,'kouhu'].every(key=>evidence.sources[key]?.url?.startsWith('https://')&&/^[a-f0-9]{64}$/.test(evidence.sources[key].sha256))) {
  throw Error('1990云林乡镇长原表记录未通过核对');
 }
 const links=keys=>keys.map(key=>{
  const source=evidence.sources[key];
  return [source.title,source.url+'#page='+source.pdfPages[0]];
 });
 const note='古坑四项投票统计已与年报原图对账。土库、东势、台西、仑背年报载当选人，四项统计原印省略。口湖乡志核实两名新增参选者及三名参选者性别，逐人得票、号次和正式推荐待查。';
 const metrics=[
  {group:'statistics',label:'古坑乡四项投票统计',complete:4,total:4},
  {group:'identity',label:'云林乡镇长年报当选人姓名',complete:evidence.profiles.length,total:evidence.profiles.length},
  {group:'identity',label:'口湖乡志候选姓名及性别',complete:roster.length,total:kouhu.candidate_count},
 ];
 for(const row of [county,out.all])addArchiveReview(row,metrics,note,[yunlin1990FollowupPath]);
 county.centralEarlySections=[
  ...county.centralEarlySections,
  {
   title:'1990云林乡镇长选举概况（年报）',
   headers:['乡镇','年报所载当选人','当选人性别','参选人数','选举人数','投票人数','有效票','无效票'],
   rows:evidence.profiles.map(profile=>[
    norm(profile.town),norm(profile.reportedWinner),profile.reportedWinnerGender??'待核',
    profile.candidateCount??'待核',...voteFields.map(field=>profile.turnout[field]??'待核')
   ]),
   links:links(profileSources),
  },
  {
   title:'1990口湖乡长候选名录（乡志）',
   headers:['姓名','性别','乡志所载当选','号次','正式推荐政党','得票'],
   rows:roster.map(candidate=>[norm(candidate.name),candidate.gender,candidate.reportedElected?'是':'否','待核','待核','待核']),
   links:links(['kouhu']),
  },
 ];
 return out;
}

function appendPenghu1990Chronicle(out,a,office,normalize){
 if(!a)return out;
 const entry=penghu1990ChronicleEntry(a,office,normalize);
 if(out.counties.some(r=>r.county===entry.county&&r.status!=='unknown'))throw Error('1990澎湖已存资料需先去重');
 const all=out.all;
 all.contests+=entry.contests;all.verificationReports.push(penghu1990ChroniclePath);
 all.metrics.push({group:'identity',label:office==='council'?'澎湖县议员当选人（县志）':'澎湖乡市长当选人（县志）',complete:office==='council'?19:6,total:office==='council'?19:6});
 if(office==='council'){
   all.status='conflict';all.verificationStatus='conflict';all.sourceState='conflict';all.dataStatus='conflict';
   all.metrics.push({group:'statistics',label:'澎湖县议员分区四项投票统计',complete:6,total:6});
 }
 all.coverageNotes=all.coverageNotes.filter(n=>!n.startsWith('本表仅收录'));
 all.coverageNotes.push(office==='council'?'澎湖另有6区投票统计和19名当选，县级有效票及男性候选人数有原印差异；不含完整逐人票表。':'另收录澎湖6乡市长当选名录，仅有姓名，未计入候选人票表。');
 return {...out,counties:[...out.counties.filter(r=>r.county!==entry.county),entry]};
}
const taitung1990ChroniclePath='sources/history-expansion/taitung-1990-local-winners-review.json';
function appendTaitung1990Chronicle(out,e,office,normalize){
 if(!e)return out;
 const county=countyKey(normalize('臺東縣'),1990),isCouncil=office==='council';
 const bad=()=>{throw Error('1990台东县史名单范围或对账错误')};
 const expected=[9,2,2,3,1,2,2,1,3,1,1,1,1,1],numerals='一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四'.split(' ');
 const townNames='臺東市 卑南鄉 太麻里鄉 金峰鄉 達仁鄉 大武鄉 鹿野鄉 延平鄉 關山鎮 海端鄉 池上鄉 東河鄉 成功鎮 長濱鄉 綠島鄉 蘭嶼鄉'.split(' ');
 const label=isCouncil?'台东县史所列议员当选人姓名':'台东县史所列无异文乡镇市长当选人姓名';
 const {source:s,corroboration:c,council,township}=e, nameOK=x=>typeof x==='string'&&/^[\u3400-\u9fff]{2,5}$/.test(x);
 if(!['council','township'].includes(office)||county!=='台东县'||e.schema_version!==1||e.county!=='臺東縣'||e.date!=='1990-01-20'||e.nature!=='regular'||e.evidence_type!=='winner_names_only'||
    s?.id!=='017_037_0000408362'||s.url!=='https://tm.ncl.edu.tw/article?u=017_037_0000408362'||
    council?.term!==12||council.reported_count!==30||council.groups?.length!==14||township?.term!==11||township.reported_count!==16||township.towns?.length!==16||
    c?.lanyu?.source_name!=='謝失明'||c.lanyu.officeholder_name!=='謝朱明'||c.lanyu.officeholder_date!=='1992-05-14'||c.lanyu.resolution!=='unresolved_original_election_name'||c.lanyu.url!=='https://www.president.gov.tw/NEWS/22784'||
    c.green_island?.source_town!=='綠島鎮'||c.green_island.town!=='綠島鄉'||c.green_island.url!=='https://nchdb.boch.gov.tw/city/TAITUNG/assets/overview/historicalBuilding/20031231000006/'||
    c.haiduan?.town!=='海端鄉'||c.haiduan.name!=='黃字務'||c.haiduan.url!=='https://www.haiduau.gov.tw/home/attachments/article/1502/%E7%B0%A1%E4%BB%8B.pdf#page=1')bad();
 const inauguration=c.lanyu.inauguration_evidence;
 if(inauguration){
  const z=inauguration.source;
  if(inauguration.event!=='inauguration_and_handover'||inauguration.office!=='township'||inauguration.town!=='蘭嶼鄉'||inauguration.term!==11||inauguration.date!=='1990-03-01'||inauguration.local_time!=='15:00'||inauguration.venue!=='鄉公所會議室'||inauguration.incoming_surname!=='謝'||inauguration.outgoing_surname!=='周'||inauguration.incoming_full_name!==null||inauguration.outgoing_full_name!==null||inauguration.election_winner!==null||inauguration.party!==null||inauguration.votes!==null||z?.publisher!=='蘭恩文教基金會'||z.periodical!=='蘭嶼雙週刊'||z.issue!==77||z.page!==1||z.published!=='1990-03-11'||z.catalog_url!=='https://catalog.digitalarchives.tw/item/00/11/a2/dc.html'||z.image_url!=='https://image.digitalarchives.tw/ImageCache/00/27/7d/66.jpg'||z.image_retrieval!=='search_proxy_visual_scan_origin_direct_http_403'||z.retrieved_image_bytes!==190798||z.retrieved_image_sha256!=='52c66d7fd7f8547e03164be0f00e4160a2812383f841b0ddb213e419f250f056')bad();
 }
 const names=new Set();
 for(const [i,g] of council.groups.entries()){
  if(g?.group_number!==i+1||g.source_group!=='第'+numerals[i]+'選區'||g.winners?.length!==expected[i])bad();
  for(const w of g.winners){
   if(!nameOK(w?.name)||names.has(w.name)||![null,'國'].includes(w.party_token)||Object.keys(w).some(k=>!['name','party_token'].includes(k)))bad();
   names.add(w.name);
  }
 }
 const localNames=new Set();
 for(const [i,t] of township.towns.entries()){
  const town=townNames[i];
  if(t?.town!==town||t.source_town!==(town==='綠島鄉'?'綠島鎮':town)||!nameOK(t.source_name)||localNames.has(t.source_name)||t.party_token!=='國'||
     (town==='蘭嶼鄉'?t.source_name!==c.lanyu.source_name||t.accepted_name!==null:t.source_name!==t.accepted_name)||
     (town==='海端鄉'&&t.accepted_name!==c.haiduan.name)||Object.keys(t).some(k=>!['town','source_town','source_name','accepted_name','party_token'].includes(k)))bad();
  localNames.add(t.source_name);
 }
 if(names.size!==30||localNames.size!==16||out.counties.some(x=>x.county===county&&x.status!=='unknown'))bad();
 const match=isCouncil?names.size:township.towns.filter(t=>t.accepted_name!==null).length;
 const m={group:'identity',label,complete:match,total:isCouncil?30:16};
 const countyRow={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',rosterVerified:false,
    contests:0,candidates:0,towns:0,townRows:0,taitung1990Chronicle:{evidence:e,office},metrics:[m],
    verificationReports:[taitung1990ChroniclePath],
    coverageNotes:[isCouncil?'台东县史按14个选区报告30名当选人，非当届正式候选人票表；不据赢家表推定法定选区边界、应选名额、个人性别或正式推荐政党。':'台东县史列16个乡镇市的当选记载，其中15条姓名没有发现异文；兰屿原写谢失明，1992年任内官方资料作谢朱明，先保留两种写法，不计入确定姓名。绿岛地方名称依正式沿革更正为绿岛乡；未取得票数、号次或正式推荐。']};
 if(!isCouncil&&inauguration){
  addArchiveReview(countyRow,[],'同期报刊原图证实兰屿第11届乡长于1990年3月1日15:00在乡公所会议室宣誓及交接；原图只指新任谢、卸任周，不裁定全名、选举日当选或票数。',[taitung1990ChroniclePath],{title:'1990兰屿乡长就职交接旁证',headers:['事件日期','时间','地点','新任／卸任','姓名裁定'],rows:[[inauguration.date,inauguration.local_time,normalize(inauguration.venue),'谢姓／周姓','仍待当届公告']],links:[['当期报刊影像',inauguration.source.image_url],['典藏目录',inauguration.source.catalog_url]]});
  out.all.coverageNotes.push('兰屿第11届乡长1990年3月1日交接日期有同期报刊旁证，姓名仍待核。');
 }
 out.all.metrics.push(m);out.all.verificationReports.push(taitung1990ChroniclePath);
 out.all.coverageNotes.push(isCouncil?'另收录台东县史30名议员当选人姓名，不计入正式票表。':'另收录台东县史16地乡镇市长开票名单，兰屿姓名待核，不计入正式票表。');
 return {...out,counties:[...out.counties.filter(x=>x.county!==county),countyRow]};
}
const kaohsiungCity1989Path='sources/history-expansion/research/1989-kaohsiung-city-council/candidate-returns.json';
const taipeiCity1989Path='sources/history-expansion/research/1989-taipei-city-council/evidence.json';
const city1989RosterPath='sources/history-expansion/kaohsiung-city-1989-independent-roster.json';
const taipei1989TurnoutPath='sources/history-expansion/research/1989-taipei-city-council-actual-turnout/evidence.json';
function appendTaipei1989Turnout(out,p,t){
 const fail=()=>{throw Error('1989台北市议员实投人数核验失败')},r=p?.printedRecord,c=t?.city_open_data,sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
 if(out.office!=='council'||out.year!==1989||p.electionDate!=='1989-12-02'||p.office!=='council'||p.county!=='臺北市'||p.term!==6||p.sources?.commission?.sha256!=='24db1c925111f2310cd87c3f3ef94333e65caf7c0aab4cbda98b87ad533a61b6'||r?.ballotsCastReported!==1215160||r.ballotsCastReported!==sum(t.districts,d=>d.secondary_comparison_only.actual_ballots_cast)||r.registeredReported!==1753983||r.registeredReported-c.registered!==78||c.city_stat_turnout_numerator-r.ballotsCastReported!==38||r.electedCouncillors!==51||r.validVotes!==null||r.invalidVotes!==null||r.turnoutPctReported!==69.28||r.termRaw!=='第六屆立委')fail();
 const v=p.independentOriginalReview;if(v&&(v.sourcePR!==164||v.researchHead!=='4900e9fb51c922409f597675c7373d51aec31682'||v.sha256!==p.sources.commission.sha256||v.physicalPage!==1||v.dateAsPrinted!==r.dateRaw||v.rowLabel!==r.termRaw||v.registered!==r.registeredReported||v.ballotsCast!==r.ballotsCastReported||v.turnoutRate!==r.turnoutPctReported||v.electedCouncillors!==r.electedCouncillors||v.validVotes!==null||v.invalidVotes!==null||v.formalDataIncrement!==0))fail();
 const e=out.counties.find(x=>x.county==='台北市');if(!e)fail();const evidence={actualBallotsCast:r.ballotsCastReported,reportedRegistered:r.registeredReported,otherRegistered:c.registered,otherTurnoutNumerator:c.city_stat_turnout_numerator,registeredConflict:78,numeratorDifference:38,issuedNotCast:null,validVotes:null,invalidVotes:null,originalImageReopenedByReviewer:!!v,source:taipei1989TurnoutPath};
 // The election commission explicitly reports these city-level quantities; preserve the different municipal series without treating it as the adopted vote denominator.
 e.status='partial';e.verificationStatus='partial';e.sourceState='partial_verified';
 for(const v of [e,out.all]){v.taipei1989TurnoutEvidence={...evidence,adoptedRegistered:r.registeredReported,adoptedBallotsCast:r.ballotsCastReported,adjudicationStatus:'resolved'};addArchiveReview(v,[{group:'statistics',label:'台北市选委会市级统计裁定',complete:2,total:2}],'裁定采用市选委会市级选举人数1,753,983、实际投票1,215,160（后者与五区二手合计一致）。市主计登记人数1,753,905及投票率分子1,215,198原值保留，不推定差额成因，不反推有效票或无效票，也不向选区分摊差额。'+(v?'2026-12-22 已重新取得同指纹原PDF并独立复核第1页原印和数值。':'原图由研究转录，未重新取得原图。'),[taipei1989TurnoutPath],{title:'1989台北市议员市级投票统计裁定',headers:['项目','来源原值'],rows:[['采用：选委会实际投票人数',r.ballotsCastReported],['采用：选委会选举人数',r.registeredReported],['保留异文：市主计选举人数',c.registered],['保留异文：市主计投票率分子',c.city_stat_turnout_numerator]],links:[['市选委会原表',p.sources.commission.url]]});}
 return out;
}
function council1989Coverage(k,t,proof){
 const bad=()=>{throw Error('1989市议员档案核验失败')},sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const m=(group,label,complete,total)=>({group,label,complete,total});
 const kd=k?.districts,kc=k?.candidates,ks=k?.city_official_totals,cf=k?.discrepancies_pending_primary;
 if(k?.schema_version!==1||k.date!=='1989-12-02'||k.office!=='council'||k.historical_jurisdiction!=='原高雄市（合併前直轄市）'||k.council_term!==3||k.sources?.transcription?.sha256!=='5fcdd4f9eed7caa56d94c0cdea1bf3a552b90ddc25eed604161aee80900e7c35'||kd?.length!==6||kc?.length!==94||cf?.length!==4||ks?.registered_voters!==843400||ks.ballots_cast!==669307||ks.valid_votes!==null||ks.invalid_votes!==null||ks.elected_count!==43)bad();
 if(kc.some(c=>!c.name_as_printed||!['男','女'].includes(c.sex_as_printed)||!valid(c.votes_as_printed)||typeof c.elected_in_results_table!=='boolean'||c.formal_party_nomination!==null||c.incumbent_at_election!==null||c.source_printed_page!==582+c.source_pdf_page)||new Set(kc.map(c=>c.district_no+'|'+c.candidate_no)).size!==94||kc.filter(c=>c.sex_as_printed==='女').length!==15||sum(kc,c=>c.votes_as_printed)!==650784)bad();
 for(const [i,d] of kd.entries()){
  const cs=kc.filter(c=>c.district_no===i+1);
  if(d.district_no!==i+1||cs.length!==[15,17,19,10,12,21][i]||cs.filter(c=>c.elected_in_results_table).length!==[6,7,10,3,7,10][i]||sum(cs,c=>c.votes_as_printed)!==[90637,110227,139635,56933,102691,150661][i]||d.candidate_votes_printed_total!==sum(cs,c=>c.votes_as_printed)||d.candidate_votes_printed_total-d.secondary_turnout_for_comparison_only.valid_votes!==[0,-200,0,0,1,0][i]||d.official_seats_to_elect_pending_notice!==null||d.statutory_womens_quota!==null)bad();
 }
 if(!eq(cf.map(x=>[x.district_no,x.candidate_no,x.field,x.official_hosted_historical_transcription,x.secondary_reproduced_original_claim]),[[1,15,'candidate_name','曾錫榮','曹錫榮'],[2,7,'votes',11636,11836],[5,4,'votes',19623,19622],[6,10,'candidate_name','顏順富','顏順福']])||cf.some(x=>x.adjudicated_value!==null||kc.find(c=>c.district_no===x.district_no&&c.candidate_no===x.candidate_no)?.[x.field==='votes'?'votes_as_printed':'name_as_printed']!==x.official_hosted_historical_transcription))bad();
 const winners=kc.filter(c=>c.elected_in_results_table);
 if(proof?.source!=='https://www.kcc.gov.tw/Member_HistoryList.aspx?n=122&s=31&sms=0'||proof.date!=='1989-12-02'||proof.county!=='原高雄市'||proof.members?.length!==43||!eq(proof.members.slice().sort(),winners.map(c=>c.name_as_printed).sort())||proof.women_count!==6||winners.filter(c=>c.sex_as_printed==='女').length!==6)bad();
 const kv=k.initialWinnerVoteReview;
 let verifiedKaohsiungInitialVotes=[],kaohsiungVoteAdjudications=[];
 if(kv){
  const src=kv.source,byDistrict=kv.candidateTotals,expectedRows=[[1,11,"朱星羽","男",7,12,15200,15200],[1,10,"陳漢昇","男",7,12,14657,14657],[1,8,"蔡松雄","男",7,12,12607,12607],[1,5,"張益郎","男",7,12,10590,10590],[1,6,"李致毅","男",7,12,9612,9612],[1,7,"鄭黃素美","女",7,12,5368,5368],[2,2,"周鍾㴴","男",7,12,15561,15561],[2,5,"黃昭順","女",7,12,14927,14927],[2,9,"汪修慎","男",7,12,13951,13951],[2,7,"賈先德","男",7,12,11836,11636],[2,12,"陳萬達","男",7,12,10911,10911],[2,3,"藍振源","男",7,12,8336,8336],[2,8,"吳昱輝","男",7,12,8058,8058],[3,1,"張榮顯","男",7,12,16776,16776],[3,3,"黃啟川","男",7,12,15259,15259],[3,19,"余聲欽","男",7,12,12981,12981],[3,2,"顏火山","男",7,12,11996,11996],[3,16,"曾長發","男",7,12,11911,11911],[3,8,"黃昭星","男",7,12,11679,11679],[3,7,"蔡見興","男",7,12,10414,10414],[3,9,"吳林淑敏","女",7,12,9403,9403],[3,13,"郭國志","男",7,12,8865,8865],[3,12,"陳武勳","男",7,12,8399,8399],[4,1,"陳村雄","男",8,13,10979,10979],[4,7,"吳登樹","男",8,13,9667,9667],[4,5,"郭金生","男",8,13,8723,8723],[5,4,"陳田錨","男",8,13,19622,19623],[5,10,"陳光復","男",8,13,15800,15800],[5,5,"洪茂俊","男",8,13,11845,11845],[5,6,"黃芳仁","男",8,13,11792,11792],[5,8,"郭獎吉","男",8,13,10945,10945],[5,7,"翁萬基","男",8,13,9375,9375],[5,12,"林黎琤","女",8,13,8580,8580],[6,3,"顏寶琴","女",8,13,12959,12959],[6,14,"楊振添","男",8,13,10849,10849],[6,11,"蔡慶源","男",8,13,10768,10768],[6,9,"蘇守成","男",8,13,9970,9970],[6,19,"蔡媽福","男",8,13,9955,9955],[6,8,"郭玟成","男",8,13,9895,9895],[6,12,"王青","女",8,13,9597,9597],[6,18,"李復興","男",8,13,9487,9487],[6,21,"許文忠","男",8,13,8910,8910],[6,5,"林崎","男",8,13,7819,7819]],adopt=[{"district":2,"number":7,"recordName":"賈先德","gender":"男","originalPrintedName":"賈先德","originalPrintedVotes":"一一、八三六","pdfPage":7,"printedPage":12,"localVotes":11636,"secondaryVotes":11836,"adoptedVotes":11836,"localPrintedPage":584},{"district":5,"number":4,"recordName":"陳田錨","gender":"男","originalPrintedName":"陳田錨","originalPrintedVotes":"一九、六二二","pdfPage":8,"printedPage":13,"localVotes":19623,"secondaryVotes":19622,"adoptedVotes":19622,"localPrintedPage":588}];
  if(kv.schemaVersion!==1||kv.researchPR!==51||kv.office!=='council'||kv.pollingDate!==k.date||kv.jurisdiction!==k.historical_jurisdiction||kv.noticeDate!=='1989-12-09'||kv.noticeNumber!=='七十八中選一字第二七八二九號'||src?.catalogId!=='D8904193'||src.issue!==5180||src.url!=="https://twinfo.ncl.edu.tw/tiqry/hypage.cgi?HYPAGE=search/merge_pdf.hpg&type=g&dtd_id=12&sysid=D8904193"||src.pdfPages!==8||!eq(src.reviewedPages,[7,8])||!eq(src.printedPages,[12,13])||!eq(src.downloads,[{"http":200,"bytes":297932,"sha256":"ba8d81252be1e01e2d749752df81399260786a02db308e019ac4858a64846087"},{"http":200,"bytes":297932,"sha256":"26f1b8b336f2dd8327628d5e43c425a5b540f626ec8802082ec5477569d90211"},{"http":200,"bytes":297932,"sha256":"755e5409142283920f328e7d702e78d78a5ee8a8203316424d1e66934958326d"}])||src.dynamicPdfMetadata!==true||src.originalImageReviewed!==true||src.pageRenderDpi!==200||src.pageRenderFormat!=='png'||!eq(src.pageRenderSha256,["6b9f38586cd5b4f6727be65644f71b771d1c7ce9106a5a28d5050453e59028a4","160a3ff645cbdcaa697d8ed0d54f8491ebaa8bef7123c1dd9066cddb32c9eeb6"])||!eq(kv.adoptions,adopt)||!eq(kv.rows?.map(x=>[x.district,x.number,x.recordName,x.gender,x.pdfPage,x.printedPage,x.announcementVotes,x.localVotes]),expectedRows)||!eq(byDistrict,{"beforeByDistrict":[90637,110227,139635,56933,102691,150661],"afterByDistrict":[90637,110427,139635,56933,102690,150661],"beforeCity":650784,"afterCity":650983,"localVsSecondaryBefore":[0,-200,0,0,1,0],"localVsSecondaryAfter":[0,0,0,0,0,0],"cityStatisticsAdopted":false}))bad();
  const seen=new Set();
  for(const x of kv.rows){
   const c=kc.find(c=>c.district_no===x.district&&c.candidate_no===x.number&&c.name_as_printed===x.recordName),id=x.district+'|'+x.number;
   if(!c||seen.has(id)||!c.elected_in_results_table||c.sex_as_printed!==x.gender||c.votes_as_printed!==x.localVotes)bad();
   seen.add(id);
   if(x.announcementVotes===x.localVotes)continue;
   const q=adopt.find(z=>z.district===x.district&&z.number===x.number);
   const d=cf.find(z=>z.district_no===x.district&&z.candidate_no===x.number&&z.field==='votes');
   if(!q||!d||q.recordName!==c.name_as_printed||q.originalPrintedName!==c.name_as_printed||q.gender!==c.sex_as_printed||q.localPrintedPage!==c.source_printed_page||q.adoptedVotes!==x.announcementVotes||d.official_hosted_historical_transcription!==q.localVotes||d.secondary_reproduced_original_claim!==q.adoptedVotes||q.secondaryVotes!==q.adoptedVotes||d.adjudicated_value!==null)bad();
   kaohsiungVoteAdjudications.push({...q,source:src.url+'#page='+q.pdfPage,notice:kv.noticeNumber});
  }
  if(seen.size!==43||kaohsiungVoteAdjudications.length!==2)bad();
  const derived=kd.map(d=>sum(kc.filter(c=>c.district_no===d.district_no),c=>kaohsiungVoteAdjudications.find(x=>x.district===c.district_no&&x.number===c.candidate_no)?.adoptedVotes??c.votes_as_printed));
  if(!eq(derived,byDistrict.afterByDistrict)||sum(derived,v=>v)!==byDistrict.afterCity||!derived.every((v,i)=>v===kd[i].secondary_turnout_for_comparison_only.valid_votes))bad();
  verifiedKaohsiungInitialVotes=kaohsiungVoteAdjudications.map(q=>({district:q.district,number:q.number,name:q.recordName,votes:q.adoptedVotes,source:q.source,notice:q.notice}));
 }
 const incumbency=k.incumbencyReview;
 let verifiedKaohsiungIncumbents=[];
 if(incumbency){
  const r=incumbency,src=r.sources||[],members=r.priorTermMembers,rowKeys=new Set();
  if(r.schemaVersion!==1||r.pollingDate!==k.date||r.priorTerm!==2||r.termStart!=='1985-12-25'||r.termEnd!=='1989-12-24'||r.nextTermStart!=='1989-12-25'||members?.length!==42||new Set(members).size!==42||!eq(src.map(x=>x.url),["https://www.kcc.gov.tw/Member_HistoryList.aspx?n=122&s=30&sms=0","https://sp.kcc.gov.tw/parliament/?pn=4","https://orgws.kcg.gov.tw/001/KcgOrgUploadFiles/412/relfile/74512/221672/1fee07a6-49b3-42c2-ac56-9741da156a96.pdf#page=49"])||r.rows?.length!==31)bad();
  if(!eq(src.map(x=>[x.rawSha256,x.rawBytes,x.httpStatus]),[["fd3853e9071c0d6d6f64b2d2da7d21472cfbab822d362ea94b09647925ecba2d",187466,200],["e4c1e83f052a705d6ffee83bb5ccd32be3ebd952ea1070b07f4306a78da80551",28631,200],["eb65aac3ae8a16e702e4221248f72285420ae176f1e17914541323268e59072d",3436775,200]])||src[0].stableSectionSha256!=="52fc369b2f182d2cde70a69f384f015f6739941e184b9cab442d3b86dfba7464"||src[1].stableSectionSha256!=="4daa895bc830c6cee4dda46fc59cfd6ce2fe6b874d23f1e0610c2fb7642e4a65"||src[2].pdfPage!==49||src[2].printedPage!==35||src[2].pdfPages!==305||src[2].sourceFacts?.secondTermInaugurationDate!==r.termStart||src[2].sourceFacts?.thirdTermInaugurationDate!==r.nextTermStart)bad();
  if(kc.filter(p=>members.includes(p.name_as_printed)).length!==31||new Set(kc.map(p=>p.name_as_printed)).size!==94)bad();
  for(const x of r.rows){
   const p=kc.find(p=>p.district_no===x.district&&p.candidate_no===x.number&&p.name_as_printed===x.name),key=x.district+'|'+x.number;
   if(!p||!members.includes(x.name)||rowKeys.has(key)||x.incumbent!==true||p.votes_as_printed!==x.votesAsPrinted||p.source_printed_page!==x.printedPage||p.incumbent_at_election!==null)bad();
   rowKeys.add(key);verifiedKaohsiungIncumbents.push({...x,source:src[0].url});
  }
 }
 const td=t?.districts,ts=t?.city_open_data,bt=t?.subdistrict_beitou,sc=t?.candidates_secondary_except_matched_fields;
 if(t?.schema_version!==1||t.date!=='1989-12-02'||t.jurisdiction!=='臺北市'||t.office!=='council'||t.term!==6||t.sources?.official_city_history?.sha256!=='10105b641d31b33fd0a7fd3bcbbd22a06eacaf013317f19293c80bb5f12317b8'||td?.length!==5||sc?.length!==100||ts?.registered!==1753905||ts.city_stat_turnout_numerator!==1215198||ts.actual_ballots_cast!==null||ts.valid_votes!==null||ts.invalid_votes!==null||ts.elected!==51||ts.elected_female!==10)bad();
 for(const [i,d] of td.entries()){
  const p=d.city_open_data,w=d.official_history_winner_records,s=sc.filter(c=>c.district_no===i+1),q=d.secondary_comparison_only;
  if(d.district_no!==i+1||d.statutory_seats_from_city_history!==[12,14,7,8,10][i]||d.statutory_women_reserved_seats_from_city_history!==[1,2,1,1,1][i]||w?.length!==d.statutory_seats_from_city_history||w.some(x=>!x.name||!['男','女'].includes(x.sex))||w.filter(x=>x.sex==='女').length!==p.elected_female||p.elected!==w.length||p.candidates!==[19,30,14,19,18][i]||s.length!==p.candidates||p.actual_ballots_cast!==null||p.valid_votes!==null||p.invalid_votes!==null||s.some(x=>!valid(x.votes_as_reported)||x.formal_party_nomination!==null||x.incumbent_at_election!==null||x.candidate_no_votes_party_evidence!=='secondary_only_pending_original')||!eq(s.filter(x=>x.elected_flag_reported).map(x=>x.name_as_reported).sort(),w.map(x=>x.name).sort())||sum(s,x=>x.votes_as_reported)!==q.valid_votes||q.valid_votes+q.invalid_votes!==q.actual_ballots_cast||p.city_stat_turnout_numerator-q.actual_ballots_cast!==[6,20,3,7,2][i])bad();
 }
 const tw=td.flatMap(d=>d.official_history_winner_records);
 if(new Set(tw.map(x=>x.name)).size!==51||tw.filter(x=>x.sex==='女').length!==10||new Set(td.flatMap(d=>d.historical_admin_areas)).size!==16||sum(td,d=>d.city_open_data.registered)!==ts.registered||sum(td,d=>d.city_open_data.city_stat_turnout_numerator)!==ts.city_stat_turnout_numerator||t.pending_comparison?.difference!==38||bt?.admin_area!=='北投區'||bt.registered!==185755||bt.actual_ballots_cast!==137297||bt.valid_votes!==133459||bt.invalid_votes!==3838||bt.valid_votes+bt.invalid_votes!==bt.actual_ballots_cast||sum(Object.values(bt.party_votes_as_published),x=>x)!==bt.valid_votes)bad();
 const notice=t.initialWinnerNotice;
 let verifiedTaipeiInitialVotes=[];
 if(notice){
  if(notice.schemaVersion!==1||notice.office!=='council'||notice.pollingDate!==t.date||notice.noticeDate!=='1989-12-09'||notice.noticeNumber!=='七十八中選一字第二七八二九號'||notice.source?.catalogId!=='D8904193'||notice.source?.sha256!=='5090aa30b65c07e939bb9a3fe1d2defa39f3587de33185f74997c43df24ed6b6'||notice.source.originalImageReviewed!==true||notice.rows?.length!==51)bad();
  const seen=new Set(),seq=[12,14,7,8,10].flatMap((n,i)=>Array(n).fill(i+1));
  const variant=notice.variantIdentityReview,variantNames=['楊烱明','陳烱松'];
  const variantMatches=variant&&variant.dictionary==='https://dict.variants.moe.edu.tw/dictView.jsp?ID=25677'&&variant.dictionaryId==='A02398-001'&&variant.contemporaryCouncilRecord==='https://catalog.digitalarchives.tw/item/00/47/f9/ae.html'&&variant.councilRecordDate==='1989-12-27'&&eq(variant.identities?.map(x=>[x.stageName,x.councilName,x.district,x.number,x.votes,x.pdfPage,x.printedPage]),[['楊烱明','楊炯明',1,7,14628,5,10],['陳烱松','陳炯松',4,18,19837,6,11]]);
  if(variant&&!variantMatches)bad();
  for(const [i,x] of notice.rows.entries()){
   const p=sc.find(p=>p.district_no===x.district&&p.candidate_no_reported===x.number&&p.name_as_reported===x.name),pg=i<5?4:i<29?5:6;
   if(!p||!p.winner_name_matched_to_city_history||!p.elected_flag_reported||x.district!==seq[i]||p.votes_as_reported!==x.stageVotes||x.votes!==x.stageVotes||p.winner_sex_from_city_history!==x.gender||x.pdfPage!==pg||x.printedPage!==pg+5||seen.has(x.district+'|'+x.number))bad();
   seen.add(x.district+'|'+x.number);
   if(x.accepted!==!!(variantMatches||!variantNames.includes(x.name)))bad();
   if(x.accepted)verifiedTaipeiInitialVotes.push({district:x.district,number:x.number,name:x.name,votes:x.votes,source:notice.source.url,notice:notice.noticeNumber});
  }
  if(verifiedTaipeiInitialVotes.length!==(variantMatches?51:49))bad();
 }
 const taipeiIncumbency=t.incumbencyReview;
 let verifiedTaipeiIncumbents=[];
 if(taipeiIncumbency){
  const r=taipeiIncumbency,s=r.sources||[],d=s[1]?.facts?.records,keySet=new Set(),qualified=[[1,11,"郭石吉","男",32,371,"副議長"],[2,15,"陳健治","男",31,370,"議長"],[4,4,"周陳阿春","女",32,371,"議員"],[4,11,"林宏熙","男",32,371,"議員"],[4,16,"蔣乃辛","男",32,371,"議員"],[4,19,"張忠民","男",32,371,"議員"]];
  if(r.schemaVersion!==1||r.pollingDate!==t.date||r.term!==5||r.termStart!=='1985-12-25'||r.termEndOrHandover!=='1989-12-25'||r.rows?.length!==29||!eq(s.map(x=>x.url),["https://www-ws.gov.taipei/001/Upload/430/relfile/41653/7561488/6647d020-c624-4408-819a-b7319d9de1d8.pdf","https://www-ws.gov.taipei/001/Upload/public/Attachment/17414345133.pdf","https://catalog.digitalarchives.tw/item/00/47/f8/da.html","https://catalog.digitalarchives.tw/item/00/47/f8/f9.html"])||s[0].sha256!=="427502a1f3625ebcc889e02063707cbab1f18375a1775195b107b8f344bb4321"||s[1].sha256!=="43adfe5454357d86733a2ed7204aeb94add6a8992abba13b50643ebfd9f93d7c"||s[0].pdfPage!==29||s[0].printedPage!==15||s[0].facts?.chairChange!=='1989-06-01'||!eq(s[1].pdfPagesReviewed,[31,32])||!eq(s[1].printedPages,[370,371])||s[1].table!=='8-2-13'||s[2].archiveId!=='00009398'||s[3].archiveId!=='00009429'||s[2].date!=='1989-10-20'||s[3].date!=='1989-12-22'||!eq(s[2].printedPages,[2596,2606])||!eq(s[3].printedPages,[135,140])||!eq(d,[["陳健治",2,"男","議長",31],["郭石吉",1,"男","副議長",32],["周陳阿春",4,"女","議員",32],["林宏熙",4,"男","議員",32],["張忠民",4,"男","議員",32],["蔣乃辛",4,"男","議員",32]]))bad();
  if(s[2].relatedCouncillors?.length!==45||s[3].relatedCouncillors?.length!==37||new Set(sc.map(p=>p.name_as_reported)).size!==100||sc.filter(p=>s[2].relatedCouncillors.includes(p.name_as_reported)&&s[3].relatedCouncillors.includes(p.name_as_reported)).length!==29)bad();
  for(const x of r.rows){
   const p=sc.find(p=>p.district_no===x.district&&p.candidate_no_reported===x.number&&p.name_as_reported===x.name),key=x.district+'|'+x.number;
   if(!p||p.votes_as_reported!==x.votesAsReported||p.incumbent_at_election!==null||!s[2].relatedCouncillors.includes(x.name)||!s[3].relatedCouncillors.includes(x.name)||keySet.has(key))bad();
   keySet.add(key);
   const q=qualified.find(z=>z[0]===x.district&&z[1]===x.number&&z[2]===x.name);
   if(x.accepted!==!!q)bad();
   if(!q)continue;
   if(!eq([x.district,x.number,x.name,x.gender,x.districtGazetteerPdfPage,x.districtGazetteerPrintedPage,x.role],q)||x.incumbent!==true||(p.winner_sex_from_city_history!=null&&p.winner_sex_from_city_history!==x.gender))bad();
   verifiedTaipeiIncumbents.push({...x,source:s[1].url});
  }
  if(verifiedTaipeiIncumbents.length!==6||verifiedTaipeiIncumbents.filter(x=>sc.find(z=>z.district_no===x.district&&z.candidate_no_reported===x.number).winner_sex_from_city_history==null).length!==1)bad();
  const follow=r.followupOfficeHistories;
  if(follow){
   const expected=[[1,2,"吳碧珠","中國國民黨",19394,"女","cec-2014-wu",null,4,11],[1,18,"陳政忠","中國國民黨",19899,"男","cec-2018",null,5,12],[2,1,"洪濬哲","中國國民黨",25321,"男","ly-859",null,5,6],[3,7,"潘維剛","中國國民黨",27587,"女","ly-815",null,4,6],[5,11,"顏錦福","民主進步黨",24398,"男","ly-1300",null,5,6]], sourcePairs=[["2012-yearbook","https://www-ws.gov.taipei/001/Upload/public/MMO/TCG/2012yb_people.pdf"],["ly-859","https://www.ly.gov.tw/Pages/List.aspx?nodeid=859"],["ly-815","https://www.ly.gov.tw/Pages/List.aspx?nodeid=815"],["ly-1300","https://www.ly.gov.tw/Pages/List.aspx?nodeid=1300"],["cec-2018","https://web.cec.gov.tw/api/file/138a9c83-8440-4ebf-bbf1-90f5038e8488.pdf"],["president-9086","https://www.president.gov.tw/NEWS/9086"],["cec-2014-wu","https://web.cec.gov.tw/api/file/1d76692b-3372-400e-9d87-95b0f8d6c4ae.pdf"]];
   if(follow.schemaVersion!==1||follow.rows?.length!==5||!eq(follow.sources?.map(x=>[x.id,x.url]),sourcePairs))bad();
   const pinned={"cec-2014-wu":[3254216,"5817ad4378490a45e7d2d39e43bbc18c945aaf9e115c4c92a2583ea195d31e29"],"cec-2018":[6322824,"5663f1180138bc7b059b94a6f44a1b304e4ee9d204391ad6c0842eb19fa3cf12"],"ly-859":[160287,"e1aaf20bef43f186f320a29f57aa7e71bd9776331146e9972a85a0595368b276"],"ly-815":[160520,"3fdd90a0d4d34e02b4c2d3b5a36e135c49ae67bcfd312fd35c55424a9b1aac33"],"ly-1300":[161444,"820add75cec0878404588d4ac01a083280049e02c09762b3f1255d75b8bd508a"],"president-9086":[58813,"8b5a7b60a1227822228a5eebd094a25d807e58018b47659f4603022452760162"]};for(const s of follow.sources){if(pinned[s.id]&&!eq([s.bytes,s.sha256],pinned[s.id]))bad();}
   const got=new Set();
   for(const x of follow.rows){
    const row=[x.district,x.number,x.name,x.partyAsReported,x.votesAsReported,x.gender,x.sourceId,x.printedPage,x.termFirst,x.termLast],key=x.district+'|'+x.number;
    const old=r.rows.find(y=>y.district===x.district&&y.number===x.number&&y.name===x.name);
    const p=sc.find(y=>y.district_no===x.district&&y.candidate_no_reported===x.number&&y.name_as_reported===x.name);
    if(!expected.some(y=>eq(row,y))||got.has(key)||!old||old.accepted||!p||p.incumbent_at_election!==null||p.party_as_reported!==x.partyAsReported||p.votes_as_reported!==x.votesAsReported||p.winner_sex_from_city_history!==x.gender||(notice&&!verifiedTaipeiInitialVotes.some(y=>y.district===x.district&&y.number===x.number&&y.name===x.name&&y.votes===x.votesAsReported))||x.incumbent!==true||x.termFirst>5||x.termLast<6)bad();
    got.add(key);
    verifiedTaipeiIncumbents.push({...x,source:follow.sources.find(y=>y.id===x.sourceId).url});
   }
   if(verifiedTaipeiIncumbents.length!==11)bad();
  }
  const further=r.followupOfficeHistories2;
  if(further){
   const expected=[[1,4,"陳勝宏","民主進步黨",14366,"男","ly-1221",[3,4,5,6,7],[]],[5,10,"林榮剛","中國國民黨",15372,"男","wanhua",[1,2,4,5,6],[190,191]],[5,12,"康水木","民主進步黨",16780,"男","wanhua",[3,4,5,6,7],[191]]], sources=[["ly-1221","https://www.ly.gov.tw/Pages/List.aspx?nodeid=1221"],["bank2013","https://www.sunnybank.com.tw/public/pdf/%E9%99%BD%E4%BF%A1%E9%8A%80%E8%A1%8C102%E5%B9%B4%E5%B9%B4%E5%A0%B1.pdf"],["wanhua","https://www-ws.gov.taipei/001/Upload/319/relfile/0/95187/a8ed86e8-11d2-420e-a378-5f8ac2c01e71.pdf"],["kang-query0419","https://catalog.digitalarchives.tw/item/00/47/f7/fb.html"],["kang-meeting0829","https://catalog.digitalarchives.tw/item/00/47/f8/86.html"],["sinica","https://twstudy.iis.sinica.edu.tw/Twht/General/MPeopleTwht.php?People=%E5%91%A8%E4%BC%AF%E5%80%AB"]], pins=[["ly-1221",160849,"2589d9ce54e3711a36498694e947fc931de09f8d48a9ae2b3f7cf790a3976b90"],["bank2013",9114911,"a1322365dd7728bbc89c75a6b48ff24b7f317144f3c56a1b7c2f52b2653c1bfa"],["wanhua",38105220,"aa1cb49be007bdb1c9b21e960a7cbec997d860cb43810de2c1000a98c9756d88"]];
   if(!follow||further.schemaVersion!==1||further.rows?.length!==3||!eq(further.sources?.map(x=>[x.id,x.url]),sources)||!eq(further.sources.filter(x=>x.sha256).map(x=>[x.id,x.bytes,x.sha256]),pins)||further.sources[0].independentResponseSha256!=='843e50d38a912a02fd37348a71930da6f32d33493f453f7962b950efa337a617'||!eq(further.sources[2].pdfPages,[191,192])||!eq(further.sources[3].printedPages,[2301,2336])||further.sources[3].archiveId!=='00009175'||further.sources[3].date!=='1989-04-19'||!eq(further.sources[3].names,["謝長廷","張德銘","徐明德","陳勝宏","王昆和","林文郎","顏錦福","藍美津","周伯倫","康水木"])||further.sources[4].archiveId!=='00009314'||further.sources[4].date!=='1989-08-29')bad();
   const got=new Set(verifiedTaipeiIncumbents.map(x=>x.district+'|'+x.number));
   for(const x of further.rows){
    const row=[x.district,x.number,x.name,x.partyAsReported,x.votesAsReported,x.gender,x.sourceId,x.terms,x.printedPages],key=x.district+'|'+x.number;
    const old=r.rows.find(y=>y.district===x.district&&y.number===x.number&&y.name===x.name),p=sc.find(y=>y.district_no===x.district&&y.candidate_no_reported===x.number&&y.name_as_reported===x.name);
    if(!expected.some(y=>eq(row,y))||got.has(key)||!old||old.accepted||!p||p.incumbent_at_election!==null||p.party_as_reported!==x.partyAsReported||p.votes_as_reported!==x.votesAsReported||p.winner_sex_from_city_history!==x.gender||(notice&&!verifiedTaipeiInitialVotes.some(y=>y.district===x.district&&y.number===x.number&&y.name===x.name&&y.votes===x.votesAsReported))||x.incumbent!==true||!x.terms.includes(5)||!x.terms.includes(6))bad();
    got.add(key);verifiedTaipeiIncumbents.push({...x,source:further.sources.find(y=>y.id===x.sourceId).url});
   }
   if(verifiedTaipeiIncumbents.length!==14)bad();
  }
 }
 const row=(county,metrics,notes,paths,details)=>({county,status:'conflict',dataStatus:'partial',verificationStatus:'conflict',sourceState:'conflict',rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,metrics,coverageNotes:notes,verificationReports:paths,city1989Evidence:details});
 const a=row('原高雄市',[m('coverage','原高雄市历史票表选区',6,6),m('core','原高雄市历史原印候选票表',94,94),m('identity','原高雄市原印性别',94,94),m('identity','原高雄市当选姓名独立核验',43,43),...(kv?[m('core','原高雄市初次当选公告冲突票数裁定',2,2)]:[]),...(incumbency?[m('identity','原高雄市投票日现任身份',verifiedKaohsiungIncumbents.length,94)]:[]),m('statistics','原高雄市市级四项独立统计',2,4)],['原高雄市6区94名原印候选人，43名当选姓名与市议会名册相符（女性6名）。'+(kv?'初次正式当选公告裁定贾先德11,836、陈田锚19,622票；地方历史原印11,636／19,623及两处姓名异文保留。六区候选票加总与二手有效票吻合，但不升为独立市级或分区有效票。':'两处票数异文仍待裁定；两处姓名采用市选委会选举史所载原表，二手异文保留。')+'原印党籍不是正式推荐。法定席额、妇保数、分区统计和边界待核。'],[kaohsiungCity1989Path,city1989RosterPath],{kind:'kaohsiung',record:k,proof,verifiedKaohsiungIncumbents,verifiedKaohsiungInitialVotes});
 const b=row('台北市',[m('coverage','台北市原志选区及法定名额',5,5),m('identity','台北市原志当选姓名及性别',51,51),...(taipeiIncumbency?[m('identity','台北市投票日现任身份',verifiedTaipeiIncumbents.length,100),m('identity','台北市候选人性别（实际任职补证）',52,100)]:[]),m('coverage','台北市原志妇女保障名额',5,5),m('core','台北市逐人票表原件核验（已存二手100行）',0,100),...(notice?[m('core','台北市初次当选公告票数原印核验',verifiedTaipeiInitialVotes.length,51)]:[]),m('statistics','北投区四项独立投票统计',4,4)],['台北市5区51名当选、6个妇女保障名额、16个当时行政区有市志证据。公布投票总量1,215,198与二手实际投票1,215,160相差38，不推定归因。二手100人整表号次票数党派不进入正式票表；初次当选公告匹配票数单独核验；北投仅为该区。'],[taipeiCity1989Path],{kind:'taipei',record:t,verifiedTaipeiInitialVotes,verifiedTaipeiIncumbents});
 a.resolvedNameVariants=cf.filter(x=>x.field==='candidate_name').map(x=>({...x,adopted:x.official_hosted_historical_transcription,decision:'采用市选委会选举史转录原表'}));
 a.resolvedVoteVariants=kaohsiungVoteAdjudications;
 if(kv){a.status='partial_verified';a.verificationStatus='partial';a.sourceState='archive_checked';}
 a.earlyAuditGaps=cf.filter(x=>x.field!=='candidate_name'&&!kaohsiungVoteAdjudications.some(q=>q.district===x.district_no&&q.number===x.candidate_no)).map(x=>({field:x.field,id:'1989-kaohsiung-city-council:'+x.district_no+':'+x.candidate_no,district:'第'+x.district_no+'选区',name:kc.find(c=>c.district_no===x.district_no&&c.candidate_no===x.candidate_no).name_as_printed,status:'conflict',source:kaohsiungCity1989Path,note:'第'+x.district_no+'区'+x.candidate_no+'号，原印 '+x.official_hosted_historical_transcription+'／二手 '+x.secondary_reproduced_original_claim+'；原件待核，未裁定。'}));
 return {office:'council',year:1989,all:row('全部地区',[m('coverage','当批两市档案',2,2),...b.metrics,...a.metrics],['当批仅台北市和原高雄市；与1990年1月20日省辖县市议员分开。资料收录不等于完整核验，不以现代边界替代。',...b.coverageNotes,...a.coverageNotes],[...b.verificationReports,...a.verificationReports],null),counties:[b,a]};
}
const nantou1990ResearchPath='sources/history-expansion/research/1990-nantou-yunlin/nantou-1990-council.json';
const yunlin1990ResearchPath='sources/history-expansion/research/1990-nantou-yunlin/yunlin-1990-council-and-kouhu.json';
function append1990Research(out,n,y,office,normalize){
 const add=(county,metrics,note,path,proof)=>{
  if(out.counties.some(c=>c.county===county&&c.status!=='unknown'))throw Error('1990研究证据与现有档案重叠');
  const row={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,metrics,verificationReports:[path],coverageNotes:[note],earlyResearch:proof};
  out={...out,counties:[...out.counties.filter(c=>c.county!==county),row],all:{...out.all,metrics:[...out.all.metrics,...metrics],coverageNotes:[...out.all.coverageNotes,note],verificationReports:[...out.all.verificationReports,path]}};
 };
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 const bad=()=>{throw Error('1990南投云林研究证据核验失败')};
 const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
 const cleanName=v=>typeof v==='string'&&/^\p{Unified_Ideograph}{2,6}$/u.test(v);
 if(n&&office==='council'){
  const a=n.archive,m=n.members,d=n.districts,t=n.aggregate_as_printed;
  if(n.schema_version!==1||n.county!=='南投縣'||n.date!=='1990-01-20'||n.office!=='council'||n.term!==12||n.evidence_scope!=='term_roster_not_candidate_returns'||a?.volume!=='018c-12-01'||a.catalog_url!=='https://ntcc.digital.th.gov.tw/query.php?act=opendata'||a.scan_prefix!=='https://digital.th.gov.tw/app.php?act=getimg&file=018c-12-01/018c-12-01-'||a.oath?.members_sworn_in_recorded_ceremony!==18||a.oath.print_page!==3||a.classification?.print_page!==7||a.district_roll?.print_page!==8||![a.oath,a.classification,a.district_roll].every(x=>hash(x.sha256))||t?.members!==37||t.male!==29||t.female!==8||t.newly_elected!==20||t.reelected!==17||!Array.isArray(d)||d.length!==7||d.some((x,i)=>x.number!==i+1||x.names_as_printed?.length!==[9,7,5,6,8,1,1][i])||!Array.isArray(m)||m.length!==37||new Set(m.map(x=>x.name)).size!==37||m.filter(x=>x.printed_sex==='女').length!==8||m.some(x=>!cleanName(x.name)||!['男','女'].includes(x.printed_sex)||!Number.isInteger(x.printed_page)||x.printed_page<9||x.printed_page>28||x.scan!==String(x.printed_page+9).padStart(4,'0')+'.jpg'||!hash(x.sha256)||Object.keys(x).some(k=>!['name','printed_sex','printed_page','scan','sha256'].includes(k))))bad();
  const names=d.flatMap(x=>x.names_as_printed);if(new Set(names).size!==37||names.some(x=>!m.some(p=>p.name===x)))bad();
  add(countyKey(normalize(n.county),1990),[metric('identity','南投县当届议员名册姓名',37,37),metric('identity','南投县当届议员原印性别',37,37),metric('coverage','南投县原名册选区分组',7,7)],'南投县1990年当届议事录37人（男29、女8），七区名册与逐人题名录对账；单次宣誓18人、连任17人均非个人当选或现任字段。未取得正式候选票表及边界。',nantou1990ResearchPath,{kind:'nantou',data:n});
 }
 if(y){
  if(y.schema_version!==1||y.county!=='雲林縣'||y.date!=='1990-01-20'||y.date_source!=='https://web.cec.gov.tw/central/article/18789')bad();
  const county=countyKey(normalize(y.county),1990);
  if(office==='council'){
   const c=y.council,ns=c?.seating_names;
   if(c?.term!==12||c.volume!=='019z-12-01'||c.archive!=='https://ylcc.digital.th.gov.tw/query.php?act=opendata'||c.evidence_scope!=='term_roster_not_candidate_returns'||c.members_as_printed!==43||c.reelected_as_printed!==19||c.newly_elected_as_printed!==24||!Array.isArray(ns)||ns.length!==43||new Set(ns).size!==43||ns.some(x=>!cleanName(x))||c.officers?.join('|')!==ns.slice(0,2).join('|')||c.pages?.length!==3||c.pages.some((p,i)=>p.printed_page!==i+6||p.url!=='https://digital.th.gov.tw/app.php?act=getimg&file=019z-12-01/019z-12-01-'+['0012.jpg','0015.jpg','0016.jpg'][i]||!hash(p.sha256)))bad();
   add(county,[metric('identity','云林县当届议员名册姓名',43,43)],'云林县1990年议事录座位表及会议人数43人，含正副议长，不另加席。座位号不是候选人号次；逐人得票、性别、正式推荐和选区待核。',yunlin1990ResearchPath,{kind:'yunlin',data:y});
  }else if(office==='township'){
   const k=y.kouhu;
   if(k?.town!=='口湖鄉'||k.term!==11||k.table!=='3-6'||k.yearbook!=="https://ws.yunlin.gov.tw/Download.ashx?n=MTEz5bm057Wx6KiI5bm05aCxKOS4jeWQq%2BWwgeiDjCkxMTQxMjA1MDEucGRm&u=LzAwMS9VcGxvYWQvNjA5L3JlbGZpbGUvMC8zNDI4Mi9jYWEzZDBjYi0xMmU4LTQ3NmMtYTNmZC1mNWY4ZjA2ZTNjY2MucGRm"||String(k.printed_pages)!=='44,45'||String(k.pdf_pages)!=='67,68'||k.registered_voters!==22761||k.ballots_cast!==14715||k.valid_votes!==14409||k.invalid_votes!==306||k.winner!=='楊保雄'||k.candidate_count!==3||k.candidate_male_count!==3||k.valid_votes+k.invalid_votes!==k.ballots_cast||(100*k.ballots_cast/k.registered_voters).toFixed(2)!==k.turnout_as_printed||k.evidence_scope!=='one_township_profile_not_county_total')bad();
   add(county,[metric('statistics','口湖乡四项独立投票统计',4,4),metric('identity','口湖乡原表当选人姓名',1,1)],'云林县口湖乡1990年乡长：选举人数22,761、实投14,715、有效14,409、无效306、投票率64.65%，当选杨保雄；3名男性候选人为总数，非逐人性别。官方年报文本复核，原图待核。仅口湖乡，不计为全县统计或完整候选票表。',yunlin1990ResearchPath,{kind:'kouhu',data:y});
  }
 }
 return out;
}
function township1990Coverage(taipei,yilan,normalize=defaultNorm,penghu=null,taitung=null,changhua=null,miaoli=null,yunlin=null){
 const r=taipeiTownship1990Coverage(taipei,normalize),y=yilanTownship1990Coverage(yilan,normalize);
 const m=(group,label,complete,total)=>({group,label,complete,total});
 return append1990Research(appendMiaoliEarly(appendChanghuaEarly(appendTaitung1990Chronicle(appendPenghu1990Chronicle({...r,counties:[...r.counties,y],all:{...r.all,contests:41,candidates:111,verificationReports:[...r.all.verificationReports,...y.verificationReports],
  metrics:[m('coverage','已取得历史结果的县域',2,null),m('coverage','原台北县已录选区',29,29),m('coverage','宜兰县已录选区',12,12),m('core','已录候选人票数',111,111),m('identity','原表当选席次',41,41),m('identity','可读姓名',107,111),m('identity','性别',110,111),m('statistics','四项独立投票统计',0,41)],
  coverageNotes:['本表仅收录原台北县和宜兰县，不能据这两个县的完整票表判断全域齐全。','原台北县原表列党籍，宜兰原表列推荐政党，不能合并统计。两县概况证据分别见县级单元格。','仅档案，未开放1990地图；本级为乡镇市选区，不重复计为分乡镇票表。' ]}},penghu,'township',normalize),taitung,'township',normalize),changhua,'township',normalize),miaoli,'township',normalize),null,yunlin,'township',normalize);
}
const yilanCouncil1990Path='sources/history-expansion/council-yilan-1990-official.json';
function yilanCouncil1990Coverage(a,normalize=defaultNorm){
 const office='council',year=1990,ds=a?.districts,src=a?.source,guide=a?.companion_sources?.luodong_chronicle;
 if(a?.schema_version!==1||a.office!==office||a.nature!=='regular'||a.date!=='1990-01-20'||a.county!=='宜蘭縣'||src?.url!=='https://web.cec.gov.tw/api/file/0965a18d-e101-4921-bee3-e56b5e0dd062.pdf'||src.sha256!=='77ee0abe50c01629f732c321a2e7611ed29c15c18918408271cfadd2bb81e3df'||String(src.pdf_pages)!=='1,2,3'||ds?.length!==9)throw Error('1990宜兰县议员原件范围错误');
 const counts=[13,8,7,7,9,4,9,1,2],wins=[6,5,4,4,6,2,4,1,1],sums=[37162,33865,25808,24193,36758,10423,23636,1380,1959];
 const places=['宜蘭市','頭城鎮 礁溪鄉','壯圍鄉 員山鄉','羅東鎮','五結鄉 冬山鄉','三星鄉 大同鄉','蘇澳鎮 南澳鄉','宜蘭市 頭城鎮 礁溪鄉 壯圍鄉 員山鄉 三星鄉 大同鄉','羅東鎮 蘇澳鎮 五結鄉 冬山鄉 南澳鄉'];
 const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
 if(guide?.district!==4||guide.printed_page!==192||!guide.url?.startsWith('https://www.lotong.gov.tw/TW/')||guide.reported_county_candidates!==60||guide.reported_county_seats!==33||guide.reported_district_candidates!==7||guide.reported_district_elected!==4||guide.registered_voters!==40279||guide.ballots_cast!==24498||guide.published_turnout_percent!=='60.82'||guide.valid_votes!==null||guide.invalid_votes!==null||guide.ballots_cast<sums[3]||guide.ballots_cast>guide.registered_voters||Number((100*guide.ballots_cast/guide.registered_voters).toFixed(2))!==Number(guide.published_turnout_percent))throw Error('1990宜兰第四选区概况证据错误');
 const printedDuplicate=a.source_artifacts?.duplicated_rows;
 if(printedDuplicate?.length!==1||printedDuplicate[0].district!==9||printedDuplicate[0].number!==2||printedDuplicate[0].name!=='陳生喜'||printedDuplicate[0].votes!==763||printedDuplicate[0].pdf_page!==3||printedDuplicate[0].count_as_printed!==2)throw Error('宜兰原表完全重复行证据错误');
 const columns=[0,0,0];
 for(const [i,d] of ds.entries()){
  if(d.number!==i+1||d.electorate!==(i>=7?'mountain':'regional')||d.electorate_limit_as_printed!==(i>=7?'山地原住民':i>=5?'非山地原住民':null)||d.towns_as_printed?.join(' ')!==places[i]||d.candidates?.length!==counts[i]||d.elected_count!==wins[i]||d.candidate_vote_sum!==sums[i]||Object.hasOwn(d,'seats')||Object.hasOwn(d,'women_seats')||Object.hasOwn(d,'statistics')||sum(d.candidates,x=>x.votes)!==sums[i]||d.candidates.filter(x=>x.elected).length!==wins[i])throw Error('1990宜兰县议员选区范围、票数或当选数错误');
  for(const [j,r] of d.candidates.entries()){
   const page=i<2||i===2&&j<6?1:i<7?2:3;
   if(r.number!==j+1||!r.name||!['男','女'].includes(r.gender)||!valid(r.votes)||typeof r.elected!=='boolean'||r.pdf_page!==page||r.remark_as_printed!==(i===0&&j===11?'婦女保障':null)||![null,'無','中國國民黨','民主進步黨'].includes(r.nomination_as_printed)||Object.hasOwn(r,'incumbent'))throw Error('1990宜兰县议员逐人原表错误');
   columns[page-1]++;
  }
 }
 const rs=ds.flatMap(d=>d.candidates),published=['中國國民黨','民主進步黨','無',null].map(x=>rs.filter(r=>r.nomination_as_printed===x).length);
 if(String(columns)!=='27,30,3'||String(published)!=='34,12,10,4'||ds[2].candidates[6].name!=='游濸木'||ds[8].candidates[1].name!=='陳生喜'||ds[8].candidates[1].votes!==763)throw Error('宜兰原表页界、姓名或推荐总数不符');
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 const entry={county:'宜兰县',status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'partial_verified',rosterVerified:true,rosterCountVerified:true,contests:9,candidates:60,towns:0,townRows:0,
  metrics:[metric('coverage','已核法定选区名录和文字范围',9,9),metric('core','官方候选人票数',60,60),metric('identity','候选人姓名、号次和性别',60,60),metric('identity','推荐政党（含原表明确“无”）',56,60),metric('identity','实际当选席次',33,33),metric('identity','已录妇女保障当选标记（不等于应选保障名额）',1,null),metric('identity','现任身份',0,60),metric('statistics','已有选举人数和投票人数的选区',1,9),metric('statistics','四项独立投票统计',0,9)],
  verificationReports:[yilanCouncil1990Path],coverageNotes:['1990-01-20 宜兰县委员会原件，共第1–3页。第三选区标题重印一次，第九选区第2号陈生喜完全重复一行，只计一人。','第六、七选区保留非山地限定；第八、九为山地少数民族选区。文字范围不等于历史地图边界。','《罗东镇志》独立核对全县应选33席及第四选区4名当选人；第四选区选举人数 '+guide.registered_voters.toLocaleString('zh-CN')+'、投票人数 '+guide.ballots_cast.toLocaleString('zh-CN')+'、公布投票率 '+guide.published_turnout_percent+'%。候选人票和不等同独立有效票，不以差额倒填无效票。','只新增宜兰县档案；原印推荐的四个空栏仍待核。未覆盖其他县市或当届地图。']};
 const candidateArchive={source:src.url,companion:guide.url+'#page='+guide.pdf_page,groups:ds.map(d=>({...d,
  towns_as_printed:d.towns_as_printed.map(normalize),candidates:d.candidates.map(r=>({...r,name:normalize(r.name),nomination_as_printed:r.nomination_as_printed===null?null:normalize(r.nomination_as_printed)}))}))};
 return {office,year,counties:[{...entry,candidateArchive}],all:{...entry,county:'全部地区',status:'partial',rosterVerified:false,rosterCountVerified:false,metrics:[metric('coverage','已取得候选人原表的县域',1,null),...entry.metrics],coverageNotes:[...entry.coverageNotes,'本年度全域资料尚未收齐，分母不以宜兰县替代。']}};
}
const taipeiCouncil1990Path='sources/history-expansion/council-taipei-1990-turnout.json';
function taipeiCouncil1990Coverage(a,normalize=defaultNorm){
 const src=a?.source,ds=a?.districts,total=a?.county_total;
 if(a?.schema_version!==1||a.office!=='council'||a.date!=='1990-01-20'||a.nature!=='regular'||a.county!=='臺北縣'||src?.url!=='https://web.cec.gov.tw/api/file/7e7619a2-5f58-40f1-aab7-66a7462f3c42.pdf'||src.sha256!=='376dd5d21688e3facb29225f8181baea6925e3c245b26aca7b861b850fa26525'||String(src.printed_pages)!=='377,378,379,380,381,382'||ds?.length!==12||!Array.isArray(a.closure_differences)||a.closure_differences.length)throw Error('1990台北县议员概况原表范围错误');
 const seats=[11,8,5,7,10,9,3,3,2,5,1,1],reserved=[1,1,1,1,1,1,0,0,0,1,0,0],proof=a.companion_source;
 if(proof?.sha256!=='9972c5f7701da5a29b3a485ba745a39051c7b48fc07229973fa4849a0260ad91'||proof.url!=='https://drive.google.com/file/d/1A68nTfWkkYD3vDlJ4TKi4hVFBzwtvXaJ/view'||String(proof.printed_pages)!=='288,296')throw Error('1990台北县议员名额的县志证据错误');
 const regional=[
  '板橋市','中和市','永和市','樹林鎮 鶯歌鎮 三峽鎮 土城鄉','三重市 蘆洲鄉','新莊市 泰山鄉 五股鄉 林口鄉',
  '淡水鎮 八里鄉 三芝鄉 石門鄉','汐止鎮 金山鄉 萬里鄉','瑞芳鎮 雙溪鄉 貢寮鄉 平溪鄉','新店市 深坑鄉 石碇鄉 坪林鄉 烏來鄉'];
 const minority='板橋市 三重市 中和市 永和市 新莊市 新店市 樹林鎮 鶯歌鎮 三峽鎮 淡水鎮 汐止鎮 瑞芳鎮 土城鄉 蘆洲鄉 五股鄉 泰山鄉 林口鄉 深坑鄉 石碇鄉 坪林鄉 三芝鄉 石門鄉 八里鄉 平溪鄉 雙溪鄉 貢寮鄉 金山鄉 萬里鄉 烏來鄉';
 const keys=Object.keys(fields),sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
 const profile=r=>keys.every(k=>valid(r?.statistics?.[k]))&&r.statistics.ballots_cast<=r.statistics.registered_voters&&r.statistics.ballots_cast===r.statistics.valid_votes+r.statistics.invalid_votes;
 const numbers=r=>['candidates','elected'].every(k=>['total','male','female'].every(f=>valid(r?.[k]?.[f]))&&r[k].total===r[k].male+r[k].female)&&r.elected.total<=r.candidates.total;
 function check(parent,rows){return profile(parent)&&keys.every(k=>sum(rows,r=>r.statistics[k])===parent.statistics[k]);}
 if(total?.pdf_page!==1||!numbers(total)||total.candidates.total!==152||total.elected.total!==65||String(keys.map(k=>total.statistics[k]))!=='1777087,1156535,1126306,30229')throw Error('1990台北县议员全县概况错误');
 for(const [i,d] of ds.entries()){
  const towns=d.towns, expectedPage=i<6?1:i<10?2:i===10?3:4;
  if(d.district!==i+1||d.statutory_seats!==seats[i]||d.women_reserved_seats!==reserved[i]||d.pdf_page!==expectedPage||d.electorate!==(i<10?'regional':i===10?'plains':'mountain')||!numbers(d)||!Array.isArray(towns)||towns.map(r=>r.town).join(' ')!==(regional[i]||minority))throw Error('1990台北县议员选区范围错误');
  for(const [j,t] of towns.entries()){
   const page=i===5&&j>=2?2:i===9&&j>=1?3:i===10&&j>=13?4:i===11&&j>=19?6:i===11&&j>=1?5:d.pdf_page;
   if(!profile(t)||t.pdf_page!==page||Object.hasOwn(t,'candidates'))throw Error('1990台北县议员分乡镇投票统计错误');
  }
  if(!check(d,towns))throw Error('1990台北县议员选区与分乡镇汇总不符');
 }
 if(!check(total,ds)||!['candidates','elected'].every(k=>['total','male','female'].every(f=>sum(ds,d=>d[k][f])===total[k][f])))throw Error('1990台北县议员全县与选区汇总不符');
 const townProfiles=sum(ds,d=>d.towns.length),metric=(group,label,complete,total)=>({group,label,complete,total});
 return {county:countyKey(normalize(a.county),1990),status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'partial_verified',rosterCountVerified:true,contests:12,candidates:0,towns:0,townRows:0,
  metrics:[metric('coverage','官方概况选区',12,12),metric('identity','已录应选和妇女保障名额的选区',12,12),metric('statistics','全县四项投票统计',1,1),metric('statistics','选区四项投票统计',12,12),metric('statistics','按选区与乡镇划分的四项投票统计',townProfiles,townProfiles),metric('core','候选人得票与逐人当选标记',0,total.candidates.total),metric('geography','分乡镇候选人得票',0,townProfiles)],
  verificationReports:[taipeiCouncil1990Path],turnoutArchive:{source:src.url,companion:proof.url,countyTotal:total,groups:ds.map(d=>({...d,towns:d.towns.map(t=>({...t,town:normalize(t.town)}))}))},
  coverageNotes:['1990-01-20 原台北县第12届议员官方概况（印377–382）。全县选举人数 1,777,087、投票人数 1,156,535、有效票 1,126,306、无效票 30,229。','全县12区：区域第1–10区、平地少数民族第11区、山地少数民族第12区；29个当时乡镇市，各身份选票分开，共87组分乡镇统计。各行及县、区汇总均对账通过，原表明确零值照录。','全县152名参选、65名实际当选只为原表汇总；不代表已有候选人名单、得票或逐人当选。《续修台北县志》印288另证65个应选名额、7个妇女保障名额；第12区表内误作平地，按该志印296正文作山地。此档不启用地图，也不是同日乡镇市长投票。']};
}
const kaohsiungCouncil1990Path='sources/history-expansion/council-kaohsiung-1990-official.json';
function kaohsiungCouncil1990Coverage(a,normalize=defaultNorm){
 const src=a?.source,ds=a?.districts;
 if(a?.schema_version!==1||a.office!=='council'||a.date!=='1990-01-20'||a.nature!=='regular'||a.county!=='高雄縣'||src?.url!=='https://web.cec.gov.tw/api/file/f069404a-531c-4ab3-9726-5e2f6c1287b1.pdf'||src.sha256!=='93b8d4b17dcc42fb990ff6c90b8ef7a1f0fe30a3f11e3219dbb21c17ac89399f'||String(src.printed_pages)!=='548,549,550,551,552,553,554,555,556,557'||src.alternate_scan?.sha256!=='2b069f621f89a40ea199cd50cd9578e176d768cffc3343cb4c8aa5fac6057f60'||src.seated_members_source!=='https://sp.kcc.gov.tw/parliament/index.asp?p4n=2&pn=4'||ds?.length!==10)throw Error('1990高雄县议员原件范围错误');
 const counts=[45,11,13,4,17,7,8,4,3,4],printed=[19,7,7,2,8,4,3,1,1,1],sums=[182696,68676,71485,19629,89588,42666,32170,927,1730,1098],pages=[11,23,35,47,59,71,83,95,107,116];
 const sum=(rs,f)=>rs.reduce((n,r)=>n+f(r),0),party=['中國國民黨','民主進步黨','無','中國國民黨推薦','民主進步黨推薦','工黨推薦',null];
 let index=0,lastGender=null;
 for(const [i,d] of ds.entries()){
  let anchor=null;
  if(d.number!==i+1||d.candidates?.length!==counts[i]||d.candidate_vote_sum!==sums[i]||sum(d.candidates,c=>c.votes)!==sums[i]||d.elected_count_as_printed!==printed[i]||d.candidates.filter(c=>c.elected_as_printed).length!==printed[i]||Object.hasOwn(d,'statistics')||Object.hasOwn(d,'seats')||Object.hasOwn(d,'towns'))throw Error('1990高雄县议员区号或原表合计错误');
  for(const [j,c] of d.candidates.entries()){
   const page=pages.findIndex(n=>n>index)+1; index++;
   const conflicting=i===2&&(j===6||j===7),marked=i===2&&j===3||i===4&&j===10;
   if(c.party_cell_as_printed!=='〃')anchor=c.party_cell_as_printed;
   const expectedGender=c.gender_as_printed==='〃'?lastGender:c.gender_as_printed;
   const expectedName=i===9&&j===2?'趙樹寰':c.name_as_printed;
   if(c.number!==j+1||c.pdf_page!==page||!c.name_as_printed||c.name!==expectedName||!valid(c.votes)||!['男','女'].includes(c.gender)||c.gender!==expectedGender||
      ![...party,'〃'].includes(c.party_cell_as_printed)||c.party_cell_resolved!==anchor||c.nomination_as_printed!==(anchor?.endsWith('推薦')?anchor.slice(0,-2):null)||
      typeof c.elected_as_printed!=='boolean'||c.elected!==(conflicting?null:c.elected_as_printed)||c.remark_as_printed!==(marked?'保障名額當選':null)||marked&&(!c.elected||c.gender!=='女')||Object.hasOwn(c,'incumbent'))throw Error('1990高雄县议员逐人原表错误');
   lastGender=c.gender;
  }
 }
 const rows=ds.flatMap(d=>d.candidates),desc=a.caveats?.seat_disagreements;
 const [x,y]=ds[2].candidates.slice(6,8);
 if(a.caveats?.seat_record_count!==53||desc?.length!==2||x.name!=='張漢清'||x.votes!==6033||x.elected_as_printed!==false||y.name!=='張志錠'||y.votes!==2184||y.elected_as_printed!==true||desc.some((c,i)=>c.district!==3||c.number!==i+7||c.name!==[x,y][i].name||c.votes!==[x,y][i].votes||c.printed_elected!==[x,y][i].elected_as_printed||c.seated_roster!==(i===0))||ds[9].candidates[2].name_as_printed!=='趙樹寶'||rows.filter(c=>c.nomination_as_printed!==null).length!==31||rows.filter(c=>c.party_cell_resolved===null).length!==14)throw Error('1990高雄县议员冲突／异文例外错误');
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 const candidateArchive={source:src.url,companion:src.seated_members_source,title:'查看原高雄县逐选区候选人结果',companionLabel:'查看高雄市议会同届在席名录（非选举公告）',partyLabel:'原表党籍／推荐',rawParty:true,printedOffset:547,
  groups:ds.map(d=>({...d,towns_as_printed:[],candidates:d.candidates.map(c=>({...c,name:normalize(c.name),
    name_as_printed:normalize(c.name_as_printed),party_cell_as_printed:c.party_cell_as_printed===null?null:normalize(c.party_cell_as_printed),
    party_cell_resolved:c.party_cell_resolved===null?null:normalize(c.party_cell_resolved)}))}))};
 return {county:'原高雄县',status:'conflict',dataStatus:'partial',verificationStatus:'conflict',sourceState:'conflict',rosterCountVerified:true,contests:10,candidates:116,townRows:0,towns:0,candidateArchive,earlyAuditGaps:desc.map(c=>({field:'elected',id:'1990-kaohsiung-county-council:'+c.district+':'+c.number,district:'第'+c.district+'选区',name:normalize(c.name),status:'conflict',source:kaohsiungCouncil1990Path,note:normalize(c.name)+' '+c.votes+'票；原印当选 '+(c.printed_elected?'是':'否')+'／议会同届在席名录 '+(c.seated_roster?'有':'无')+'；正式当选公告待核，不以任内名录替代。'})),
  metrics:[metric('coverage','原清册已录选区号',10,10),metric('core','官方候选人得票',116,116),metric('identity','候选人姓名、号次及性别',116,116),metric('identity','能释读的原印政党栏（不等于推荐）',102,116),metric('identity','明示推荐政党',31,116),metric('identity','已记原表当选标记（未裁定2人）',116,116),metric('identity','无冲突的逐人当选状态',114,116),metric('identity','原表妇女保障当选人（不等于法定名额）',2,null),metric('statistics','选区四项独立统计',0,10)],
  coverageNotes:['1990-01-20 原高雄县选委会清册印548–557，两份扫描为同一原件。10区116人得票合计510,665，不作为独立有效票。原表仅列区号，未用后届边界推本届。','原表有53人标当选，议会在席名录也是53人；第3区第7号张汉清6033票在扫描标否、列于议会名录，第8号张志锭2184票标是、不在议会名单。保留原印和议会差异，两人当选待决，不按排名推翻原件。','原印第10区第3号赵树宝按议会同届名录展示赵树寰，留存异文。第3区蔡李美灵、第5区王丽花原表标保障名额当选，不能由此推法定保障名额。','政党栏按原印区分推荐、党籍、无、空白和同前；同区可释读的同前才继承，跨区或承接空白的同前不猜。尚无分乡镇票或投票概况，不开地图。'],verificationReports:[kaohsiungCouncil1990Path]};
}
const taipeiCouncil1990ResultsPath='sources/history-expansion/council-taipei-1990-official.json';
function attachTaipeiCouncil1990Results(entry,turnout,a,normalize){
 const results=a?.sources?.results,winners=a?.sources?.winners,bs=a?.sources?.bulletins;
 const pdf='https://web.cec.gov.tw/api/file/',recognized=['中國國民黨','民主進步黨','中國青年黨','中國民眾黨','無',null];
 const requireSource=(s,id,sha,first,count)=>s?.url===pdf+id+'.pdf'&&s.sha256===sha&&s.printed_pages?.join()===Array.from({length:count},(_,i)=>first+i).join();
 const bulletinIds=['ef3694d7-5403-485e-b5ba-7d5125187d73','a9a254cc-d51b-49c1-b613-104420b6af03','246ad60d-5267-4f1e-8cd5-af8a2e72a70b','e1b588b0-b887-4fa5-8c2c-3cb93a0a06f5','ad4dbb07-3f6d-41b7-a8a6-437c5202ecfe','79268339-2659-44b5-88fa-4a985535d4d6','eac04004-edf1-4bb1-a2fc-2f7ade333921'];
 const bulletinScopes=['1','4','6','10,11,12','2,3','5','7,8,9'];
 const addedHashes=['fbd048d40fc4268a0edf9d5377e7871dc73a70de76ea7572d1ef3e7f01d90040','e5a80ee8526e81c6e793c0c759c5af1060d2b4fe233266269325912aefabf49b','a66295382d1b2dcd109dc1b0e9426fd7efb3519006c8d84de03d205841b8fea3'];
 if(a?.schema_version!==1||a.county!=='臺北縣'||a.office!=='council'||a.nature!=='regular'||a.date!=='1990-01-20'||a.districts?.length!==12||
 !requireSource(results,'25c06b98-b647-47b3-8bbe-d195f0e30893','21bed6d0571f037b4f2fbdf023c3753839e8eb84a02635b5153b40a38fb1ce74',387,8)||
 !requireSource(winners,'94604380-9cda-4584-b6a8-dc45830bbada','9d25698bcc24ce7ca808633b88e98f04ee6cfcc0e2947ffdeafb4c8dc465efac',399,4)||
 bs?.length!==bulletinIds.length||bs.some((b,i)=>b.url!==pdf+bulletinIds[i]+'.pdf'||!/^[a-f0-9]{64}$/.test(b.sha256)||i>=4&&b.sha256!==addedHashes[i-4]||b.pdf_page!==1||b.districts?.join()!==bulletinScopes[i])||
 a.sources.name_crosscheck!=='https://www.ly.gov.tw/Pages/List.aspx?nodeid=929')throw Error('1990台北县议员结果清册范围错误');
 const pageLimits=[19,40,61,82,103,124,145,152],winnerPages=[[1],[1,2],[2],[2],[2,3],[3],[3],[3],[3],[4],[4],[4]];
 const nameChecks={'2/10':['徐阿淇','徐阿樹'],'2/11':['張漢霖','張溪霖'],'2/12':['梁□銓','梁鎗銓'],'5/5':['王□□','王銓榮'],
  '5/6':['葉幸準','葉幸雄'],'5/10':['黃崇海','黃榮椿'],'5/11':['李後櫻鄉','李張櫻卿'],'5/15':['朱永忠','朱永惠'],'5/17':['江祿雄','江振雄'],
  '8/2':['郭得光','郭博光'],'8/6':['周祥淑','周雅淑'],'8/7':['郭宗□','郭宗麟']},marked=new Set(['2/8','6/12','10/4']);
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 let seen=0;
 const groups=a.districts.map((d,i)=>{
  const ref=turnout.districts[i],rows=d.candidates;
  if(d.number!==ref.district||rows?.length!==ref.candidates.total||d.candidate_vote_sum!==ref.statistics.valid_votes||
     rows.reduce((n,c)=>n+c.votes,0)!==d.candidate_vote_sum)throw Error('1990台北县议员票数未与独立概况闭合');
  let f=0,e=0,ef=0;
  const candidates=rows.map((c,j)=>{
   const index=seen++,page=pageLimits.findIndex(n=>n>index)+1,key=d.number+'/'+c.number,nameCheck=nameChecks[key];
   const bulletin=bs.find(x=>x.districts.includes(d.number));
   if(c.number!==j+1||c.pdf_page!==page||!valid(c.votes)||!c.name_as_printed||
    (nameCheck?c.name_as_printed!==nameCheck[0]||c.name!==nameCheck[1]||c.name_bulletin_source!==bulletin?.url:c.name!==c.name_as_printed||c.name_as_printed.includes('□')||c.name_bulletin_source!==null)||
    !['男','女'].includes(c.gender)||typeof c.elected!=='boolean'||
    (c.elected?!winnerPages[i].includes(c.winner_pdf_page):c.winner_pdf_page!==null)||!recognized.includes(c.affiliation_as_printed)||
    (c.nomination===null?c.nomination_source!==null:!recognized.slice(0,4).includes(c.nomination)||!bulletin||c.nomination_source!==bulletin.url)||
    c.remark_as_printed!==(marked.has(key)?'婦女保障':null)||marked.has(key)&&(!c.elected||c.gender!=='女')||Object.hasOwn(c,'incumbent'))throw Error('1990台北县议员逐人清册错误');
   if(c.gender==='女')f++;
   if(c.elected){e++;if(c.gender==='女')ef++;}
   const text=v=>v===null?null:normalize(v);
   return {...c,name:c.name===null?normalize(c.name_as_printed)+'（字迹待核）':text(c.name),name_as_printed:text(c.name_as_printed),
    party_cell_as_printed:text(c.affiliation_as_printed),nomination:text(c.nomination),nameUnclear:c.name===null};
  });
  if(f!==ref.candidates.female||e!==ref.elected.total||ef!==ref.elected.female)throw Error('1990台北县议员人次和性别与独立概况不符');
  return {...d,electorate:ref.electorate,towns_as_printed:i<10?ref.towns.map(t=>normalize(t.town)):['原台北县全县'],candidates};
 });
 const rows=a.districts.flatMap(d=>d.candidates);
 const counts=rows.reduce((n,c)=>(c.winner_pdf_page&&(n[c.winner_pdf_page-1]++),n),[0,0,0,0]);
 if(counts.join()!=='18,20,20,7'||rows.filter(c=>c.nomination!==null).length!==68||rows.filter(c=>c.affiliation_as_printed!==null).length!==141)throw Error('1990台北县议员当选册或推荐原件数量错误');
 entry.candidates=rows.length;
 entry.candidateArchive={source:results.url,companion:winners.url,groups,title:'查看原台北县逐选区候选人结果',
  companionLabel:'查看原台北县正式当选人名册',partyLabel:'结果原表党籍',rawParty:true,printedOffset:386,showNomination:true,winnerPrintOffset:398};
 entry.metrics.find(m=>m.label==='候选人得票与逐人当选标记').complete=rows.length;
 entry.metrics.push(metric('identity','可释读的候选人完整姓名',152,152),metric('identity','号次及性别',152,152),
  metric('identity','结果册原印党籍（不等于推荐）',141,152),metric('identity','公报明示推荐',68,152),
  metric('identity','逐人与正式当选册对照',65,65),metric('identity','原表妇女保障当选人（非应选名额）',3,null));
 entry.coverageNotes=entry.coverageNotes.map(n=>n.replace('全县152名参选、65名实际当选只为原表汇总；不代表已有候选人名单、得票或逐人当选。',''));
 entry.coverageNotes.push('结果册印387–394补152名候选人县内选区级得票；12区逐区候选人票合与已存概况有效票闭合。独立当选册印399–402逐人核对65人。后补三份当届公报按区及号次核对姓名，补齐原本三处难读字迹、修正八处初读；第8区周祥淑保留原写，按公报显示周雅淑。','结果册党籍不代替推荐：七份选前公报覆盖12区，明确推荐68项（新增35项）；三名妇女保障当选按原备注，不等于全县法定7席妇保。本轮不添加分乡镇候选人票、不开放地图。');
 entry.verificationReports.push(taipeiCouncil1990ResultsPath);
 return entry;
}
const hsinchuCity1990CouncilPath='sources/history-expansion/hsinchu-city-1990-council-review.json';
function appendHsinchuCity1990Council(out,r,normalize){
 if(!r)return out;
 const county=countyKey(normalize('新竹市'),1990), names=r.roster?.names_as_printed;
 if(r.schema_version!==1||r.county!=='新竹市'||county!=='新竹市'||r.office!=='council'||r.date!=='1990-01-20'||r.term!==3||
    r.source?.url!=='https://web.cec.gov.tw/api/file/5405a8b6-a012-4cc9-8d73-6cd3efbad85d.pdf'||r.source.pdf_page!==1||
    r.source.sha256!=='b328251fed289bd46d16bfa311dec0ce0a9e0709dabff86fa268bfbc3f702140'||
    r.registered_voters!==199271||r.ballots_cast!==138803||r.turnout_as_printed!=='69.66'||
    (100*r.ballots_cast/r.registered_voters).toFixed(2)!==r.turnout_as_printed||r.winner_count!==25||
    Object.keys(r).some(k=>!['schema_version','county','office','date','term','source','registered_voters','ballots_cast','turnout_as_printed','winner_count','roster'].includes(k))||
    r.roster?.url!=='https://www.hsinchu-cc.gov.tw/tc/history.aspx?mid=103'||r.roster.chronicle_url!=='https://www.hsinchu-cc.gov.tw/TC/page.aspx?mid=24'||
    r.roster.term_selection!=='第3屆'||Object.keys(r.roster).some(k=>!['url','chronicle_url','term_selection','names_as_printed'].includes(k))||
    !Array.isArray(names)||names.length!==r.winner_count||new Set(names).size!==names.length||
    names.some(n=>typeof n!=='string'||!/^[\u3400-\u9fff]{2,6}$/.test(n))||
    out.counties.some(c=>c.county===county&&c.status!=='unknown'))throw Error('新竹市1990年议员名册或投票概况校验失败');
 const metrics=[{group:'identity',label:'新竹市当届议员名册姓名',complete:names.length,total:r.winner_count},
  {group:'statistics',label:'新竹市1990年市级投票统计（两项）',complete:2,total:4}];
 const note='中选会：1990年1月20日，选举人数199,271，实投138,803（69.66%），当选25人。第3届议会名册25人；不含逐人票、有效票、无效票和选区结果。';
 const row={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',
  rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,metrics,verificationReports:[hsinchuCity1990CouncilPath],
  coverageNotes:[note],hsinchuCity1990Council:r};
 return {...out,counties:[...out.counties.filter(c=>c.county!==county),row],all:{...out.all,metrics:[...out.all.metrics,...metrics],
  verificationReports:[...out.all.verificationReports,hsinchuCity1990CouncilPath],coverageNotes:[...out.all.coverageNotes,note]}};
}

const hsinchu1990ReturnsPath='sources/history-expansion/research/1990-hsinchu-city-council-returns/returns-staging.json',hsinchu1990EvidencePath='sources/history-expansion/research/1990-hsinchu-city-council-returns/source-evidence.json';
function appendHsinchu1990Returns(out,p,s,norm=defaultNorm){
 const fail=()=>{throw Error('1990新竹市议员票表或裁定对账失败')},e=out.counties.find(x=>x.county==='新竹市'),old=e?.hsinchuCity1990Council,ds=p?.districts,cs=p?.candidates,tot=p?.totals,keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sum=(xs,f)=>xs.reduce((a,x)=>a+f(x),0);
 if(out.office!=='council'||out.year!==1990||!old||e.contests!==0||e.candidates!==0||p.year!==1990||p.date!=='1990-01-20'||p.office!=='council'||p.county!=='新竹市'||ds?.length!==5||cs?.length!==49||s?.scans?.length!==5||s.variants?.length!==5||s.scans.some(x=>!x.url.startsWith('https://dcm.s3.hicloud.net.tw/')||!/^[a-f0-9]{64}$/.test(x.sha256))||tot.registered_voters!==old.registered_voters||tot.ballots_cast!==old.ballots_cast||tot.valid_votes!==135786||tot.invalid_votes!==3017||cs.filter(c=>c.recommended_party!==null).length!==23||cs.some(c=>c.incumbent!==null))fail();
 const nameOrder=['東區','南區','西區','北區','香山區'],seats=[8,4,3,6,4],quotas=[1,0,0,1,0],votes=[45838,18215,15794,32591,23348],counts=[18,6,5,14,6],nameSet=cs.filter(c=>c.elected).map(c=>c.name).sort();
 if(JSON.stringify(nameSet)!==JSON.stringify([...old.roster.names_as_printed].sort())||new Set(cs.map(c=>c.district+':'+c.number)).size!==49)fail();
 for(const [i,d] of ds.entries()){
  const rows=cs.filter(c=>c.district===d.district);
  if(d.district!==i+1||d.reporting_scope_as_printed!==nameOrder[i]||d.seats!==seats[i]||d.women_reserved_seats!==quotas[i]||d.valid_votes!==votes[i]||rows.length!==counts[i]||rows.filter(c=>c.elected).length!==d.seats||sum(rows,c=>c.votes)!==d.valid_votes||d.valid_votes+d.invalid_votes!==d.ballots_cast||d.ballots_cast>d.registered_voters_proposed||rows.some((c,j)=>c.number!==j+1||!valid(c.votes)||!['男','女'].includes(c.gender)||typeof c.elected!=='boolean'||c.recommended_party!==null&&c.party_as_printed!==c.recommended_party+'推薦'))fail();
 }
 if(keys.some(k=>sum(ds,d=>d[k==='registered_voters'?'registered_voters_proposed':k])!==tot[k])||cs.filter(c=>c.elected!==c.elected_table_5_4).length!==1||!cs.some(c=>c.district===4&&c.number===11&&c.name==='鄭萬信'&&c.elected===false&&c.elected_table_5_4===true)||ds[2].registered_voters_proposed!==25769)fail();
 const metrics=[{group:'core',label:'新竹市完整候选人票表',complete:5,total:5},{group:'identity',label:'新竹市候选号次及性别',complete:49,total:49},{group:'identity',label:'新竹市明确推荐政党',complete:23,total:49},{group:'identity',label:'新竹市投票日现任',complete:0,total:49},{group:'statistics',label:'新竹市分区四项投票统计',complete:5,total:5},{group:'statistics',label:'新竹市市级四项投票统计',complete:4,total:4},{group:'statistics',label:'新竹市法定妇女保障名额',complete:5,total:5},{group:'geography',label:'新竹市当届选区文字范围',complete:5,total:5}];
 const note='1990新竹市志转录当届实录，五区49人逐票合计135,786，25名当选与既有独立名册相符。郑万信原表多标当选，依专门当选表及法定6席裁定未当选；第3区选民25,769、全市199,271，保留原印257,695及199,217。仅23条明示推荐，其余原党籍、无及空栏分开，现任不推断；不将旧五区套用现代三区边界。';
 e.contests=5;e.candidates=49;out.all.contests+=5;out.all.candidates+=49;e.hsinchu1990Returns={totals:tot,districts:ds,candidates:cs,source:hsinchu1990EvidencePath,scope:'chronicle-transcribed-election-returns'};
 for(const v of [e,out.all]){v.metrics=v.metrics.filter(m=>m.label!=='新竹市1990年市级投票统计（两项）');v.coverageNotes=v.coverageNotes.filter(x=>!x.startsWith('中选会：1990年1月20日，选举人数199,271'));addArchiveReview(v,metrics,note,[hsinchu1990ReturnsPath,hsinchu1990EvidencePath]);}
 const links=s.scans.map(x=>['市志印'+x.printed_page+'页',x.url]);
 e.centralEarlySections=[...(e.centralEarlySections||[]),{title:'1990年新竹市议员五区投票统计及法定名额',headers:['选区','历史范围','应选','妇保','选举人数','投票人数','有效票','无效票'],rows:ds.map(d=>[d.district,norm(d.reporting_scope_as_printed),d.seats,d.women_reserved_seats,d.registered_voters_proposed,d.ballots_cast,d.valid_votes,d.invalid_votes]),links},{title:'1990年新竹市议员逐人票表',headers:['选区','号次','姓名','性别','明确推荐','原印党栏','现任','得票数','得票率','当选'],rows:[...cs].sort((a,b)=>a.district-b.district||b.votes-a.votes||a.number-b.number).map(c=>[c.district,c.number,c.name==='張淇淋彡'?c.name:norm(c.name),c.gender,c.recommended_party===null?'待核':norm(c.recommended_party),c.party_as_printed===null?'原印空白':norm(c.party_as_printed),'待核',c.votes,(100*c.votes/ds[c.district-1].valid_votes).toFixed(2)+'%',c.elected?'是':'']),links}];
 const gap=(field,note)=>({field,source:hsinchu1990EvidencePath,note,status:'unverified',district:''});
 e.earlyAuditGaps=[...(e.earlyAuditGaps||[]),gap('independent_roster','市志转录完整票表已收录；签章实录及姓名异体待核。'),gap('party','26人未见明确推荐，保留原印党籍／无／空栏。'),gap('incumbent_at_election','49人当届现任待核。'),gap('historical_boundary','当届五区文字范围已核；历史测绘边界及适用乡镇拆分待核。')];return out;
}


const hsinchu1990IncumbentsPath='sources/history-expansion/research/1990-hsinchu-city-council-returns/incumbency-official-term2-20261227.json';
function appendHsinchu1990Incumbents(out,r,norm=defaultNorm){
 const fail=()=>{throw Error('1990新竹市第二届实际任职名录对账失败')}, e=out.counties.find(x=>x.county==='新竹市'), h=e?.hsinchu1990Returns;
 const expected=[{"district":1,"number":1,"name":"冀世正","votes":2040,"incumbent":true},{"district":1,"number":4,"name":"張淇淋彡","votes":4383,"incumbent":true},{"district":1,"number":10,"name":"江政弘","votes":3090,"incumbent":true},{"district":1,"number":15,"name":"曾瑞興","votes":3656,"incumbent":true},{"district":2,"number":1,"name":"徐信芳","votes":3752,"incumbent":true},{"district":2,"number":3,"name":"黃鴻銘","votes":3076,"incumbent":true},{"district":2,"number":5,"name":"林茂松","votes":2364,"incumbent":true},{"district":2,"number":6,"name":"許文河","votes":3733,"incumbent":true},{"district":3,"number":1,"name":"郁慶榮","votes":3676,"incumbent":true},{"district":3,"number":5,"name":"陳憲聰","votes":3640,"incumbent":true},{"district":4,"number":1,"name":"方應臣","votes":3956,"incumbent":true},{"district":4,"number":2,"name":"彭昆耀","votes":4907,"incumbent":true},{"district":4,"number":3,"name":"楊金木","votes":4218,"incumbent":true},{"district":4,"number":14,"name":"何清田","votes":3660,"incumbent":true},{"district":5,"number":2,"name":"吳秋穀","votes":5213,"incumbent":true},{"district":5,"number":3,"name":"王明魁","votes":3920,"incumbent":true},{"district":5,"number":5,"name":"鄭成光","votes":4757,"incumbent":true}], roster={"東區":["鄭再傳","江政弘","李增盈","呂仁觀","冀世正","魏秀珍","張淇淋彡","曾瑞興"],"南區":["徐信芳","許文河","林茂松","黃鴻銘"],"西區":["郁慶榮","陳憲聰","蔡仁堅"],"北區":["楊金木","方應臣","張蔡美","謝佳男","彭昆耀","何清田"],"香山區":["陳全桂","王明魁","吳秋穀","鄭成光"]};
 if(out.office!=='council'||out.year!==1990||!h||h.candidates.length!==49||h.candidates.some(c=>c.incumbent!==null)||r?.schema_version!==1||r.year!==1990||r.office!=='council'||r.county!=='新竹市'||r.election_date!=='1990-01-20'||r.previous_term!==2||r.official_roster?.url!=='https://www.hsinchu-cc.gov.tw/tc/history.aspx?mid=103'||r.official_roster?.response_sha256!=='be4cef598c7be6f8c52ef53a5c1498145ba157c75a63dfae194818ba47a73dbd'||r.official_roster?.term2_member_count!==25||JSON.stringify(r.official_roster?.roster_by_district)!==JSON.stringify(roster)||r.term_dates?.previous_term_start!=='1986-03-01'||r.term_dates?.next_term_start!=='1990-03-01'||JSON.stringify(r.matching_candidates)!==JSON.stringify(expected)||r.remaining_unknown!==32)fail();
 const names=['東區','南區','西區','北區','香山區'], keys=new Map(expected.map(x=>[x.district+':'+x.number,x]));
 for(const v of expected){const c=h.candidates.find(x=>x.district===v.district&&x.number===v.number);if(!c||c.name!==v.name||c.votes!==v.votes||!roster[names[v.district-1]].includes(c.name))fail();}
 h.candidates=h.candidates.map(c=>keys.has(c.district+':'+c.number)?{...c,incumbent:true,incumbentSource:hsinchu1990IncumbentsPath}:c);
 for(const v of [e,out.all]){
  const a=v.metrics.filter(m=>m.label==='新竹市投票日现任');if(a.length!==1||a[0].complete!==0||a[0].total!==49)fail();
  v.metrics=v.metrics.map(m=>m.label==='新竹市投票日现任'?{...m,complete:17}:m);
  v.coverageNotes=v.coverageNotes.map(note=>note.replace('现任不推断','由议会官方第二届实际任职名录核17名现任，其余32人待核'));
  v.verificationReports=[...new Set([...(v.verificationReports||[]),hsinchu1990IncumbentsPath])];
 }
 const section=e.centralEarlySections.find(x=>x.title==='1990年新竹市议员逐人票表');
 if(!section||section.rows.length!==49||section.rows.some(row=>row[6]!=='待核'))fail();
 section.rows=section.rows.map(row=>keys.has(row[0]+':'+row[1])?row.map((v,i)=>i===6?'是':v):row);
 section.links=[...section.links,['新竹市议会第二届实际任职名录',r.official_roster.url],['议会届期',r.term_dates.url]];
 e.earlyAuditGaps=e.earlyAuditGaps.map(g=>g.field==='incumbent_at_election'&&g.source===hsinchu1990EvidencePath?{...g,note:'17人有第二届实际任职证据；32人仍待核，含原名异体李盈与李增盈，不反推非现任。',source:hsinchu1990IncumbentsPath}:g);
 return out;
}
const chiayiCity1990CouncilPath='sources/history-expansion/chiayi-city-1990-council-review.json';
function appendChiayiCity1990Council(out,r,normalize){
 if(!r)return out;
 const county=countyKey(normalize('嘉義市').replace('義','义'),1990),a=r.archive,m=r.members,alias=r.absent_from_modern_roster;
 if(r.schema_version!==1||r.county!=='嘉義市'||county!=='嘉义市'||r.office!=='council'||r.date!=='1990-01-20'||r.term!==3||
    a?.volume!=='021z-03-01'||a.scan_prefix!=='https://digital.th.gov.tw/app.php?act=getimg&file=021z-03-01/021z-03-01-'||
    a.catalog_url!=='https://cycc.digital.th.gov.tw/query.php?act=opendata'||
    r.modern_roster_url!=='https://www.cycc.gov.tw/web/UnitStaff/UnitStaff.aspx?c0=3680&p0=1015'||
    r.voting_day_source!=='https://web.cec.gov.tw/central/article/18789'||r.winner_count_reported!==22||r.women_count_reported!==3||
    Object.keys(r).some(k=>!['schema_version','date','office','county','term','archive','modern_roster_url','voting_day_source','winner_count_reported','women_count_reported','absent_from_modern_roster','members'].includes(k))||
    alias?.name!=='呂金山'||alias.printed_page!==9||
    !Array.isArray(m)||m.length!==22||new Set(m.map(x=>x.name)).size!==22||
    new Set(m.map(x=>x.metadata_id)).size!==22||new Set(m.map(x=>x.sha256)).size!==22||
    m.some((x,i)=>!/^\p{Unified_Ideograph}{2,6}$/u.test(x.name)||!['男','女'].includes(x.printed_sex)||
     x.printed_page!==(i===0?3:i+4)||x.scan!==String(x.printed_page+2).padStart(4,'0')+'.jpg'||
     !/^\d{8}$/.test(x.metadata_id)||!/^[a-f0-9]{64}$/.test(x.sha256)||
     Object.keys(x).some(k=>!['name','printed_sex','printed_page','scan','metadata_id','sha256'].includes(k)))||
    !m.some(x=>x.name==='呂金山'&&x.printed_page===9&&x.printed_sex==='男'&&x.metadata_id==='00580425')||
    m.filter(x=>x.printed_sex==='女').length!==3||
    out.counties.some(c=>c.county===county&&c.status!=='unknown'))throw Error('嘉义市1990年议员原始名册验证失败');
 const metrics=[{group:'identity',label:'嘉义市当届议员原始名册姓名',complete:22,total:22},
  {group:'identity',label:'嘉义市当届议员原印性别',complete:22,total:22}];
 const note='1990年1月20日选举；当届议事录22人有逐页名册（男19、女3）。官网正文仅列21名，原件印9页补出吕金山；未将名册当作候选人票表。';
 const row={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',
  rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,metrics,verificationReports:[chiayiCity1990CouncilPath],
  coverageNotes:[note],chiayiCity1990Council:r};
 return {...out,counties:[...out.counties.filter(c=>c.county!==county),row],all:{...out.all,metrics:[...out.all.metrics,...metrics],
  verificationReports:[...out.all.verificationReports,chiayiCity1990CouncilPath],coverageNotes:[...out.all.coverageNotes,note]}};
}
const hualien1990CouncilPath='sources/history-expansion/hualien-1990-council-profile-review.json';
function appendHualien1990Council(out,r,normalize){
 if(!r)return out;
 const county=countyKey(normalize('花蓮縣'),1990),p=r.profile,s=r.source;
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes','candidate_count','male_candidates','female_candidates','elected_count','male_elected','female_elected'];
 if(r.schema_version!==1||r.county!=='花蓮縣'||r.office!=='council'||r.date!=='1990-01-20'||r.term!==12||
 s?.url!=="https://ws.hl.gov.tw/Download.ashx?n=6KGoMy0544CB57ij6K2w5ZOh6YG46IiJ5qaC5rOBLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvNDM3L3JlbGZpbGUvOTU4MS85NzgxLzhlYWI0MTdlLTk4ZmEtNDc3Ny05Zjc4LTk5ZDVhODMyYzJiNC5wZGY%3D"||s.printed_page!==95||s.table!=='3-9'||s.credited!=='花蓮縣選舉委員會'||s.verification!=='published_pdf_text_checked_image_pending'||
 !p||fields.some((k,i)=>p[k]!==[226151,139609,135046,4563,71,59,12,33,27,6][i])||
 p.valid_votes+p.invalid_votes!==p.ballots_cast||p.male_candidates+p.female_candidates!==p.candidate_count||p.male_elected+p.female_elected!==p.elected_count||
 (100*p.ballots_cast/p.registered_voters).toFixed(2)!==p.turnout_as_printed||(100*p.elected_count/p.candidate_count).toFixed(2)!==p.elected_candidate_rate_as_printed||
 out.counties.some(c=>c.county===county&&c.status!=='unknown'))throw Error('花莲县1990年议员县级统计核验失败');
 const metrics=[{group:'statistics',label:'花莲县1990年县级投票统计',complete:4,total:4},{group:'statistics',label:'花莲县候选及当选人数（含男女分项）',complete:6,total:6}];
 const note='花莲县统计年报表3-9印95页：选举人数226,151，实投139,609，有效135,046，无效4,563，投票率61.73%；参选71人（男59、女12），当选33人（男27、女6）。原PDF文本已核对，原图待复核；不等于逐人结果、法定席额或选区统计。';
 const row={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',rosterVerified:false,contests:0,candidates:0,towns:0,townRows:0,metrics,verificationReports:[hualien1990CouncilPath],coverageNotes:[note]};
 return {...out,counties:[...out.counties.filter(c=>c.county!==county),row],all:{...out.all,metrics:[...out.all.metrics,...metrics],verificationReports:[...out.all.verificationReports,hualien1990CouncilPath],coverageNotes:[...out.all.coverageNotes,note]}};
}
function council1990Coverage(yilan,taipei,normalize=defaultNorm,kaohsiung=null,taipeiResults=null,penghu=null,keelung=null,tainan=null,keelungWinners=null,taitung=null,tainanTermRoster=null,changhua=null,miaoli=null,hsinchuCity=null,chiayiCity=null,hualien=null,nantou=null,yunlin=null){
 const r=yilanCouncil1990Coverage(yilan,normalize),t=taipeiCouncil1990Coverage(taipei,normalize);
 if(taipeiResults)attachTaipeiCouncil1990Results(t,taipei,taipeiResults,normalize);
 const k=kaohsiung?kaohsiungCouncil1990Coverage(kaohsiung,normalize):null;
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 return append1990Research(appendHualien1990Council(appendChiayiCity1990Council(appendHsinchuCity1990Council(appendMiaoliEarly(appendChanghuaEarly(appendTaitung1990Chronicle(appendTainanCouncil1990Profile(appendKeelungCouncil1990Profile(appendPenghu1990Chronicle({...r,counties:[...r.counties,t,...(k?[k]:[])],all:{...r.all,contests:r.all.contests+t.contests+(k?.contests??0),candidates:r.all.candidates+t.candidates+(k?.candidates??0),
  metrics:[metric('coverage','已取得当届原始资料的县域',k?3:2,null),metric('coverage','宜兰县已有逐人结果的选区',9,9),metric('core','宜兰县已录候选人得票',60,60),metric('statistics','原台北县有四项统计的选区',12,12),metric('statistics','原台北县有四项统计的分乡镇组',87,87),...(taipeiResults?[metric('core','原台北县已录候选人得票',t.candidates,152)]:[]),...(k?[metric('core','原高雄县已录候选人得票',116,116),metric('identity','原高雄县无冲突的逐人当选状态',114,116)]:[])],
  verificationReports:[...r.all.verificationReports,...t.verificationReports,...(k?.verificationReports??[])],
  coverageNotes:[k?(taipeiResults?'收录宜兰县、原台北县和原高雄县候选人票表，原台北县原有分乡镇概况单列；不视为全域齐全，原高雄县两人当选证据有冲突。':'收录宜兰县、原高雄县候选人票表与原台北县投票概况，不视为全域齐全；原高雄县两人当选证据有冲突。'):'收录宜兰县候选人票表与原台北县投票概况；两类证据分别核验，不视为全域结果齐全。','原台北县分乡镇概况不是分乡镇候选人票；其他县市和地图仍待核。' ]}},penghu,'council',normalize),keelung,normalize,keelungWinners),tainan,normalize,tainanTermRoster),taitung,'council',normalize),changhua,'council',normalize),miaoli,'council',normalize),hsinchuCity,normalize),chiayiCity,normalize),hualien,normalize),nantou,yunlin,'council',normalize);
}
const yilanProvincialPath='sources/history-expansion/provincial-council-yilan-1989-1998-official.json';
function validateYilanProvincialArchive(snapshot){
 if(snapshot.office!=='provincial-council'||snapshot.cutoff!=='1987-07-15'||!Array.isArray(snapshot.records)||snapshot.records.length!==2)throw Error('宜兰省议员档案格式错误');
 const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),dates=new Set(),expected={'1989-12-02':['regular',6,2],'1998-01-24':['by-election',2,1]};
 for(const r of snapshot.records){
  const e=expected[r.date];if(!e||dates.has(r.date)||r.nature!==e[0]||r.county!=='宜蘭縣'||r.candidates.length!==e[1]||r.seats!==e[2]||r.towns.length!==12||new Set(r.towns).size!==12||r.townVotes.length!==12||new Set(r.townVotes.map(t=>t.town)).size!==12||!r.townVotes.every(t=>r.towns.includes(t.town)))throw Error('宜兰省议员范围错误');dates.add(r.date);
  const ids=new Set(r.candidates.map(c=>c.number));if(ids.size!==e[1]||r.candidates.some(c=>!valid(c.number)||!c.name||!c.party||!c.gender||!valid(c.votes)||typeof c.elected!=='boolean')||r.candidates.filter(c=>c.elected).length!==r.seats||sum(r.candidates,c=>c.votes)!==r.statistics.valid_votes)throw Error('宜兰省议员候选人票或席次错误');
  for(const t of r.townVotes)if(t.votes.length!==ids.size||new Set(t.votes.map(v=>v.number)).size!==ids.size||t.votes.some(v=>!ids.has(v.number)||!valid(v.votes))||sum(t.votes,v=>v.votes)!==t.valid_votes)throw Error('宜兰省议员乡镇票错误');
  for(const c of r.candidates)if(sum(r.townVotes,t=>t.votes.find(v=>v.number===c.number).votes)!==c.votes)throw Error('宜兰省议员逐人合计错误');
 }
 return snapshot.records;
}
const kaohsiungProvincial1989Path='sources/history-expansion/provincial-council-kaohsiung-1989-official.json';
function applyKaohsiungProvincial1989(snapshot,out,archive,normalize){
 const county=out.counties.find(x=>x.county===countyKey(normalize('高雄縣'),1989)),regional=snapshot.contests.find(c=>c.electorate==='regional'&&c.county==='高雄縣');
 const {regional:r,minority:m,sources}=archive,orig=sources?.original,id=sources?.genderIdentity,ruling=r?.genderRuling;
 const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),safe=n=>Number.isSafeInteger(n)&&n>=0,gender=g=>g==='男'||g==='女';
 if(!county||!regional||archive.office!=='provincial-council'||archive.date!=='1989-12-02'||archive.county!=='高雄縣'||orig?.url!=='https://web.cec.gov.tw/api/file/6cfa801d-164c-438b-b9ba-48bb68ade9a0.pdf'||!/^[a-f0-9]{64}$/.test(orig.sha256)||r?.pdfPage!==1||r.printedPage!==311||r.verifiedCandidates?.length!==regional.candidates.length||regional.candidates.length!==7||m?.scope!=='kaohsiung-county-only'||m.pdfPage!==2||m.printedPage!==312||m.districts?.length!==2)throw Error('高雄县1989省议员原表范围错误');
 if(id?.laterOfficialRoll!=='https://web.cec.gov.tw/api/file/8c2807f7-f86d-4bcb-8697-453c4bade344.pdf#page=1'||id.laterBallotNumber!==8||id.officialBiography!=='https://www.ly.gov.tw/Pages/List.aspx?nodeid=720'||ruling?.number!==3||ruling.name!=='余玲雅'||ruling.status!=='adjudicated'||!ruling.basis)throw Error('高雄县1989性别裁定证据错误');
 const regionalMatches=(ref,row)=>ref&&normalize(ref.name)===normalize(row.name)&&ref.votes===row.votes&&ref.elected===row.elected&&(ref.gender==null||ref.gender===row.gender);
 for(const [i,row] of r.verifiedCandidates.entries()){
  const ref=regional.candidates.find(c=>c.number===row.number);
  if(row.number!==i+1||!regionalMatches(ref,row)||!gender(row.gender)||!gender(row.genderAsPrinted)||(i===2?(row.name!==ruling.name||row.genderAsPrinted!=='男'||row.gender!=='女'):row.genderAsPrinted!==row.gender))throw Error('高雄县1989区域候选人对账错误');
 }
 const newGender=r.verifiedCandidates.filter(v=>regional.candidates.find(c=>c.number===v.number).gender==null).length;
 let newMinorityGender=0,cells=0;
 for(const [i,g] of m.districts.entries()){
  const ref=snapshot.contests.find(c=>c.electorate!=='regional'&&c.district===g.district);
  if(g.district!==['平地山胞（南區）','山地山胞'][i]||!ref||g.candidates?.length!==ref.candidates.length||g.candidates.length!==[2,5][i]||Object.hasOwn(g,'seats')||Object.hasOwn(g,'statistics')||sum(g.candidates,c=>c.countyVotes)!==g.countyVoteSum)throw Error('高雄县1989少数民族县内票范围错误');
  for(const [j,row] of g.candidates.entries()){
   const c=ref.candidates.find(c=>c.number===row.number);
   if(row.number!==j+1||!c||normalize(c.name)!==normalize(row.name)||!safe(row.countyVotes)||row.countyVotes>c.votes||Object.hasOwn(row,'elected')||row.gender!=='男'||(c.gender!=null&&c.gender!==row.gender))throw Error('高雄县1989少数民族县内票对账错误');
   cells++;
   newMinorityGender+=Number(c.gender==null);
  }
 }
 for(const e of [county,out.all]){
  const m=e.metrics.find(m=>m.label==='候选人性别');
  m.complete+=newGender+(e===county?0:newMinorityGender);
  const official=e.metrics.find(m=>m.label==='官方候选人票及当选已核');
  if(official)official.complete+=r.verifiedCandidates.length;
  else e.metrics.push({group:'core',label:'官方候选人票及当选已核',complete:r.verifiedCandidates.length,total:e.candidates});
  e.metrics.push({group:'core',label:'原高雄县少数民族县内候选人票',complete:cells,total:cells});
  e.coverageNotes.push('原高雄县区域7人得票与当选均与清册一致，补入性别；余玲雅原印男，同县后续原件及立法机构履历核对为女，保留异文。另新增平地南区2人、山地5人的本县局部票，不能替代法定选区票或乡镇数据，不改变统计、席次及当选。');
  e.verificationReports.push(kaohsiungProvincial1989Path);
 }
 return out;
}
function appendProvincial1989InitialNotice(out,raw,k,o,taipei,t,h,normalize=defaultNorm){
 if(!raw?.localResearch?.initialWinnerNotice)return out;
 const E=typeof module!=='undefined'&&module.exports?require('./history-early-seat-map.js'):root.HistoryEarlySeatMap;
 const rows=E.provincialEvidence(raw,k,o,taipei,t,h),seatNorm=v=>String(v??'').trim().replaceAll('臺','台').replaceAll('縣','县').replaceAll('黨','党').replaceAll('無','无').replaceAll('選','选').replaceAll('區','区');
 for(const e of [out.all,...out.counties]){
  const district=raw.contests.find(c=>c.electorate==='regional'&&countyKey(normalize(c.county),1989)===e.county)?.district;
  const rs=e===out.all?rows:rows.filter(r=>r.ballot==='regional'&&r.district===seatNorm(district));
  const gender=e.metrics.find(m=>m.label==='候选人性别'),seats=e.metrics.find(m=>m.label==='表列当选人').total;
  if(!gender||rs.length!==e.candidates)throw Error('1989省议员首次当选公告完整度范围错误');
  gender.complete=rs.filter(r=>r.gender!=null).length;
  e.metrics.push({group:'identity',label:'正式当选标记独立核实',complete:rs.filter(r=>r.elected===true).length,total:seats});
  e.coverageNotes.push('初次当选公告原件逐名与既有得票核对；未列人不推定落选，山地曾華德异文仍待核。');
 }
 return out;
}
function provincialCouncil1989OfficialCoverage(snapshot,aggregate,official,normalize=defaultNorm,kaohsiungOriginal=null,taipeiBulletin=null){
 const out=provincialCouncil1989Coverage(snapshot,aggregate,normalize),r=validateYilanProvincialArchive(official).find(r=>r.nature==='regular'),c=snapshot.contests.find(c=>normalize(c.county)===normalize(r.county)&&c.electorate==='regional');
 if(!c||c.sourceSeats!==r.seats||c.candidates.length!==r.candidates.length||c.statistics.valid_votes!==r.statistics.valid_votes||r.candidates.some(v=>!c.candidates.some(x=>x.number===v.number&&normalize(x.name)===normalize(v.name)&&x.votes===v.votes&&x.elected===v.elected)))throw Error('宜兰1989官方票表与既有选区不符');
 const county=out.counties.find(x=>x.county===countyKey(normalize(r.county),1989));if(!county)throw Error('宜兰县完整度缺项');
 for(const e of [out.all,county]){
  e.towns=r.towns.length;e.townRows=r.townVotes.reduce((n,t)=>n+t.votes.length,0);
  const m=e.metrics.find(m=>m.label==='分乡镇完整得票');m.complete=e.towns;m.total=e===county?e.towns:null;
  e.metrics.find(m=>m.label==='候选人性别').complete+=r.candidates.filter(v=>v.gender!=null&&c.candidates.find(x=>x.number===v.number).gender==null).length;
  e.metrics.push({group:'identity',label:'官方推荐政党及性别已核',complete:r.candidates.length,total:e.candidates},{group:'core',label:'官方候选人票及当选已核',complete:r.candidates.length,total:e.candidates});
  e.coverageNotes.push('宜兰县官方清册确认6人推荐政党、性别、当选及12乡镇72条票；与既有县级票表完全一致。县级既有投票统计仍为二手来源，乡镇投票统计与现任身份待补。12乡在工作台使用2011历史参考地图，不宣称当届法定边界。');
  e.verificationReports.push(yilanProvincialPath);
 }
 if(kaohsiungOriginal)applyKaohsiungProvincial1989(snapshot,out,kaohsiungOriginal,normalize);
 return taipeiBulletin?applyTaipei1989Bulletin(snapshot,out,taipeiBulletin,normalize):out;
}
function provincialCouncilByElectionCoverage(snapshot,normalize=defaultNorm,supplement=null){
 const records=validateYilanProvincialArchive(snapshot).filter(r=>r.nature==='by-election').map(r=>({...r,id:[r.date,r.county,r.district].join('|'),office:'provincial-council',year:Number(r.date.slice(0,4)),tickets:'verified',town:'verified',sourceReview:'pending',archiveOnly:true}));
 if(supplement){
  const r=supplement.records?.[0],src=r?.sources,cs=r?.candidates,fail=()=>{throw Error('1996省议员补选官方会议证据范围不符')};
  if(supplement.office!=='provincial-council'||supplement.cutoff!=='1987-07-15'||supplement.nature!=='by-election'||supplement.records?.length!==1||r.id!=='by:provincial-council:1996-05-12:plains-south'||r.date!=='1996-05-12'||r.term!==10||r.county!==null||r.districtCode!=='plains-south'||r.ballotType!=='plains'||r.seats!==1||r.statistics?.registered_voters!==44337||r.statistics.ballots_cast!==16507||r.statistics.valid_votes!==null||r.statistics.invalid_votes!==null||r.statistics.turnout_printed_percent!==37.23||Math.round(10000*r.statistics.ballots_cast/r.statistics.registered_voters)/100!==37.23||r.towns?.length||r.countyStatistics?.length||r.countiesNotifiedInDecision?.length!==9||cs?.length!==2||cs[0].name!=='林正二'||cs[0].elected!==true||cs[1].name!=='鄭玉昌'||cs[1].elected!==false||cs.some(x=>['number','party','incumbent','votes','vote_share'].some(k=>x[k]!==null)||x.gender!=='男'||!x.genderEvidence?.source?.startsWith('https://bulletin.cec.gov.tw/')||!/^[a-f0-9]{64}$/.test(x.genderEvidence?.sha256)||x.genderEvidence?.page!==1)||Object.keys(src||{}).length!==2||Object.values(src).some(s=>!s.url.startsWith('https://web.cec.gov.tw/api/file/')||!/^[a-f0-9]{64}$/.test(s.sha256)))fail();
  records.push({...r,office:'provincial-council',year:1996,tickets:'pending',town:'pending',partialRoster:true,partialTurnout:true,archiveOnly:true,townVotes:[],sources:[...Object.values(src).map(x=>x.url),...cs.map(x=>x.genderEvidence.source)],sourceEvidence:src,verification:'official-minutes-poll-winner-and-roster',sourceReview:'pending'});
 }
 const metric=(group,label,complete,total)=>({group,label,complete,total}),sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
 function entry(rows,county){const cs=rows.flatMap(r=>r.candidates),towns=rows.flatMap(r=>r.townVotes),partial=rows.some(r=>r.tickets==='pending');
  return {county,byElection:true,assemblyArchive:true,provincialArchive:true,byRecords:rows,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'archive_checked',contests:rows.length,candidates:cs.length,townRows:towns.reduce((n,t)=>n+t.votes.length,0),towns:towns.length,metrics:[metric('coverage','已发现补选场次',rows.length,null),metric('core','官方候选人票表',rows.filter(r=>r.tickets==='verified').length,rows.length),metric('core','法定当选标记',cs.filter(c=>c.elected).length,sum(rows,r=>r.seats)),metric('identity','候选人姓名',cs.filter(c=>c.name).length,cs.length),metric('identity','候选人号次及推荐政党',cs.filter(c=>c.number!=null&&c.party!=null).length,cs.length),metric('identity','候选人性别',cs.filter(c=>c.gender!=null).length,cs.length),metric('identity','当届现任身份',cs.filter(c=>c.incumbent!=null).length,cs.length),metric('statistics','完整投票统计',rows.filter(r=>Object.keys(fields).every(f=>valid(r.statistics[f]))).length,rows.length),metric('statistics','已收录四项统计字段',sum(rows,r=>Object.keys(fields).filter(f=>valid(r.statistics[f])).length),4*rows.length),metric('geography','乡镇候选人得票',towns.length,partial?null:towns.length)],coverageNotes:[partial?'1996-05-12平地少数民族南区补选，中选会会议确认两候选人、一名当选、选举人数44,337及实投16,507。通函九县市不等于正式法定范围；不分配地方席次。两人性别已据其他届正式公报核对；当届正式票表、有效无效票、号次、推荐、现任、妇保规则和分乡统计待核。':'宜兰县1998年1月24日补选官方清册候选人票及12乡镇票逐项闭合；截图尚未取得，现任及投票人数、选举人数、无效票和乡镇投票统计待补。','仅已发现场次，不代表省议员补选目录完整；1998宜兰乡镇得票可绘制档案地图，1996跨县市法定范围待核。'],verificationReports:[partial?provincial1996ByElectionPath:yilanProvincialPath]};
 }
 const years=[...new Set(records.map(r=>r.year))].sort((a,b)=>a-b);
 return {records,years,results:years.map(year=>{const rs=records.filter(r=>r.year===year),local=rs.filter(r=>r.county!==null);return {byElection:true,all:entry(rs,'全部地区'),counties:[...new Set(local.map(r=>countyKey(normalize(r.county),year)))].map(county=>entry(local.filter(r=>countyKey(normalize(r.county),year)===county),county))}})};
}
function provincialByElectionAudit(snapshot,supplement,norm=defaultNorm){
 const a=provincialCouncilByElectionCoverage(snapshot,norm,supplement),tasks=[];
 for(const r of a.records){const source=r.year===1996?provincial1996ByElectionPath:yilanProvincialPath,add=(field,note)=>tasks.push({id:r.id+':'+field,contestId:r.id,year:r.year,office:r.office,field,status:'unverified',source,note});
  if(r.year===1996){for(const [field,note] of [['candidate_results','正式候选票及得票率'],['ballot_number','两人号次'],['party','正式推荐'],['district_scope','南区法定范围公告'],['reserved_seats','当届补选适用妇保制度'],['official_elected_notice','正式当选公告原件'],['county_returns','县市地方票及四项统计'],['town_returns','乡镇地方票及四项统计']])add(field,note);}
  else{add('town_turnout','12乡镇四项统计待核');add('district_scope','当届法定范围及历史边界待核');}
  add('incumbent_at_election','投票日现任身份待核');add('turnout','未收录的投票统计字段待核');add('source_verification','独立原件核验及来源复核');
 }
 return {schemaVersion:1,office:'provincial-council',catalogExpected:null,known:a.records.length,fullCandidateReturns:a.records.filter(r=>r.tickets==='verified').length,records:a.records.map(r=>({id:r.id,date:r.date,county:r.county,district:r.district,candidateNames:r.candidates.length,knownGenders:r.candidates.filter(c=>c.gender!=null).length,knownStatistics:Object.keys(fields).filter(f=>valid(r.statistics[f])),candidateReturns:r.tickets,townReturns:r.town})),tasks};
}

// Both specialized archives can have verified lower-grain returns, but their
// source schemas differ: province uses numbered votes, Assembly has full candidate rows.
function specialByElectionTownRows(r,normalize=defaultNorm){
 if(r.town!=='verified'||!Array.isArray(r.townVotes))return [];
 if(r.office==='provincial-council'){
  const provider=root.HistoryEarlySeatMap||(typeof module!=='undefined'&&module.exports?require('./history-early-seat-map.js'):null);
  if(!provider?.specialByElectionModel)throw Error('省议员分乡镇档案核验器未载入');
  const m=provider.specialByElectionModel(r,normalize);
  if(!m.complete||m.towns.length!==r.townVotes.length||m.towns.length!==12)throw Error('省议员分乡镇档案表范围不符');
  return m.towns.flatMap(t=>t.rows.map(c=>[t.town,c.number,c.name,c.votes]));
 }
 return r.townVotes.flatMap(t=>t.candidates.map(c=>[normalize(t.town),c.number,normalize(c.name),c.votes]));
}
function assemblyByElectionCoverage(snapshot,normalize=defaultNorm){
 if(snapshot.office!=='national-assembly'||snapshot.nature!=='by-election'||!Array.isArray(snapshot.records))throw Error('代表补选档案格式错误');
 const metric=(group,label,complete,total)=>({group,label,complete,total}),sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),ids=new Set();
 const records=snapshot.records.map(r=>{const id=[r.date,r.county,r.district].join('|');if(ids.has(id)||r.date<snapshot.cutoff||!(r.seats===null&&r.rosterComplete===false)&&(!Number.isSafeInteger(r.seats)||r.seats<1))throw Error('代表补选目录重复或日期不符');ids.add(id);
  const partial=r.rosterComplete===false;if(r.candidates.length&&(!partial?(sum(r.candidates,c=>c.votes)!==r.statistics.valid_votes||r.candidates.filter(c=>c.elected===true).length!==r.seats):(r.candidates.some(c=>!Number.isSafeInteger(c.votes)||c.votes<0)|| (r.seats!==null&&r.candidates.filter(c=>c.elected===true).length>r.seats)|| (valid(r.statistics.valid_votes)&&sum(r.candidates,c=>c.votes)>r.statistics.valid_votes))))throw Error('代表补选票数或席次不符');
  const p=r.statistics;if(Object.keys(fields).every(f=>valid(p[f]))&&(p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters))throw Error('代表补选投票统计不符');
  if(r.women_reserved_seats!==undefined||r.womenReservedSeatsEvidence!==undefined){
   const cases={'1999-03-27|金門縣|金門縣選舉區':[174,2,1,5,'33723b4f431bbde65aebfff8997887492c5c2b6f173e8167d62f4d344a25e0a7',3,'5b709184258e9f05e2b380dc5c907eb2da04e9878525a110242ce03a45000f64',14017,[['王水彰',7855,true],['李沃士',6162,false]]],'1998-04-25|新竹市|新竹市選舉區':[172,4,2,6,'6d1abd2f4f422c2419aec892609135b62bd5996d55e168c162c665b1f190f6eb',4,'00ff92dab2811c3cf556e8995a1ffaa18dce053e7e794c31a7381b7db51a9109',34525,[['李榮勝',22363,true],['魏秀珍',12162,true]]]};
   const q=r.womenReservedSeatsEvidence,ref=cases[id];if(!ref||r.women_reserved_seats!==0||q?.value!==0||q.date!==r.date||q.county!==r.county||q.district!==r.district||q.office!=='national-assembly'||q.nature!=='by-election'||q.researchPR!==ref[0]||q.ordinaryCountySeats!==ref[1]||q.vacancySeats!==ref[2]||r.seats!==ref[2]||q.minimumThreshold!==5||q.method!=='derived_from_contemporaneous_constitution_and_official_seat_allocation'||q.sourceRule!=='https://www.president.gov.tw/Page/294/34079'||q.ruleGazette!==6167||q.ruleArticle!=='1(2)'||q.officialSeatPdfPage!==ref[3]||q.officialSeatSha256!==ref[4]||q.officialResultPdfPage!==ref[5]||q.officialResultSha256!==ref[6]||r.statistics.valid_votes!==ref[7]||JSON.stringify(r.candidates.map(c=>[c.name,c.votes,c.elected]))!==JSON.stringify(ref[8]))throw Error('国大代表补选妇保制度凭证不符');
  }
  const tv=r.townVotes,scope=r.towns,proof=r.officialReturnEvidence;
  let town='pending';
  if(Array.isArray(tv)&&tv.length&&proof?.report){
   if(!Array.isArray(scope)||new Set(scope).size!==scope.length||tv.length!==scope.length||new Set(tv.map(t=>t.town)).size!==tv.length||tv.some(t=>!scope.includes(t.town)||t.candidates.length!==r.candidates.length||new Set(t.candidates.map(c=>c.number)).size!==r.candidates.length||t.candidates.some(c=>!Number.isSafeInteger(c.votes)||c.votes<0||!r.candidates.some(v=>v.name===c.name&&v.number===c.number)))||r.candidates.some(c=>sum(tv,t=>t.candidates.find(v=>v.number===c.number).votes)!==c.votes))throw Error('代表补选分乡候选票对账错误');
   town='verified';
  }
  return {...r,id,office:'national-assembly',year:Number(r.date.slice(0,4)),tickets:r.candidates.length&&!partial?'verified':'pending',town,sourceReview:'pending',archiveOnly:true};});
 function entry(rows,county){const candidates=rows.flatMap(r=>r.candidates),withTickets=rows.filter(r=>r.candidates.length&&r.rosterComplete!==false),original=rows.filter(r=>r.verification.startsWith('official-votes-and-winners'));
  const noticeWinners=rows.filter(r=>r.verification==='official-winner-announcement-image-rechecked; partial-candidate-returns')
   .flatMap(r=>r.candidates.filter(c=>c.elected===true&&Number.isSafeInteger(c.votes)));
  const documentedScope=rows.filter(r=>(r.townsEvidence?.report||r.scopeEvidence?.report||r.town==='verified')&&Array.isArray(r.towns));
  const verifiedTowns=rows.filter(r=>r.town==='verified'),townRows=sum(verifiedTowns,r=>sum(r.townVotes,t=>t.candidates.length));
  return {county,byElection:true,assemblyArchive:true,byRecords:rows,status:candidates.length?'partial':'missing',dataStatus:candidates.length?'partial':'missing',verificationStatus:original.length?'partial':'unverified',sourceState:original.length?'partial_verified':'unverified',contests:rows.length,candidates:candidates.length,townRows,metrics:[metric('coverage','已收录补选场次',rows.length,null),metric('core','已存候选人票表',withTickets.length,rows.length),metric('core','官方得票及当选已核场次',original.length,rows.length),...noticeWinners.length?[metric('identity','复阅正式当选公告的当选人',noticeWinners.length,noticeWinners.length)]:[],metric('identity','候选人号次',candidates.filter(c=>c.number!=null).length,candidates.length),metric('identity','推荐政党',candidates.filter(c=>c.party!=null).length,candidates.length),metric('identity','候选人性别',candidates.filter(c=>c.gender!=null).length,candidates.length),metric('identity','选举时现任',candidates.filter(c=>c.incumbent!=null).length,candidates.length),metric('statistics','完整投票统计',rows.filter(r=>Object.keys(fields).every(f=>valid(r.statistics[f]))).length,rows.length),metric('geography','分乡镇候选人票表',verifiedTowns.length,rows.length),...documentedScope.length?[metric('geography','公告核对文字选区范围',documentedScope.length,rows.length)]:[],...rows.some(r=>r.womenReservedSeatsEvidence)?[metric('statistics','已核当届妇保制度（仅已取证场次）',rows.filter(r=>r.womenReservedSeatsEvidence).length,rows.filter(r=>r.womenReservedSeatsEvidence).length)]:[]],coverageNotes:['已发现的场次，不代表解严后全部补选目录。1990年场次由中选会大事记确认，正式结果待查；1993年两名当选人的姓名、性别、推荐政党及得票已复阅中选会正式当选公告，完整票表仍待核；1998年候选票、当选及选举人数、实投已核官方原件，有效与无效票为对账计算；1999年三场票数与当选由官方审定文本核对。','未取得性别、现任、乡镇票及部分投票统计，保留缺值。仅标示补选所属县市位置，不推定法定选区边界或全县胜负。'],verificationReports:['sources/history-expansion/national-assembly-by-elections-staging.json']};
 }
 const years=[...new Set(records.map(r=>r.year))].sort((a,b)=>a-b);
 return {records,years,results:years.map(year=>{const rs=records.filter(r=>r.year===year),groups=new Map();for(const r of rs){const k=countyKey(normalize(r.county),year);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}return {byElection:true,all:entry(rs,'全部地区'),counties:[...groups].map(([county,part])=>entry(part,county))}})};
}
function earlyAssemblyCoverage(snapshot,normalize=defaultNorm){
 const year=Number(snapshot.year),metric=(group,label,complete,total)=>({group,label,complete,total}),sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),key=d=>countyKey(normalize(d.county),year);
 if(![1991,1996].includes(year))throw Error('不支持的代表选举年份');
 const early=year===1991,regional=early?snapshot.districts:snapshot.regional.districts,minor=early?snapshot.nonRegional.filter(x=>['plains','mountain'].includes(x.ballot)):snapshot.minority.ballots,lists=early?snapshot.nonRegional.filter(x=>['national','overseas'].includes(x.ballot)):snapshot.lists.groups;
 if(regional.length!==56||minor.length!==2||lists.length!==(early?2:7))throw Error('代表选举档案范围不符');
 const seat=d=>early?sum(d.partySeats,x=>x):d.seats,minorSeat=b=>early?sum(b.partySeats,x=>x):b.stats.seats,listSeat=g=>early?sum(g.partySeats,x=>x):g.seats,regionalSeats=sum(regional,seat),otherSeats=sum(minor,minorSeat)+sum(lists,listSeat);
 if(regionalSeats!==(early?219:228)||otherSeats!==106)throw Error('代表选举席次不符');
 const reportBase='sources/history-expansion/national-assembly-',reports=early?[reportBase+'1991-seat-distribution-staging.json']:[reportBase+'1996-regional-raw-reconciled.json',reportBase+'1996-minority-raw-reconciled.json',reportBase+'1996-list-roster-staging.json'];
 function entry(county,ds,all=false){
  const seats=sum(ds,seat),direct=early?[]:ds.flatMap(d=>d.candidates),towns=early?[]:ds.flatMap(d=>d.towns),extra=all&&!early?[...minor.flatMap(b=>b.candidates),...lists.flatMap(g=>g.candidates)]:[],conflict=all&&!early&&minor.some(b=>b.audit?.genderProfileConflict),records=direct.length+extra.length;
  const metrics=[metric('coverage','区域选区席次分布',ds.length,all?56:ds.length),metric('core','区域席次汇总',seats,seats),metric('identity','区域当选人姓名',early?0:direct.filter(x=>x.elected).length,seats),metric('core','区域候选人完整票表',early?0:ds.filter(d=>d.candidates.length&&d.candidates.every(c=>valid(c.votes))).length,ds.length),metric('statistics','区域选区投票统计',early?0:ds.filter(d=>Object.keys(fields).every(f=>valid(d[f]))).length,ds.length),metric('geography','区域乡镇投票数据',towns.length,early?null:towns.length),metric('geography','当届原始选区边界',0,ds.length)];
  if(all)metrics.push(metric('core','少数民族及旧制不分区／侨选席次',otherSeats,106),metric('identity','少数民族当选人姓名',early?0:minor.flatMap(b=>b.candidates).filter(c=>c.elected).length,6),metric('identity','不分区／侨选当选人姓名',early?0:lists.flatMap(g=>g.candidates).filter(c=>c.elected).length,100),metric('coverage','不分区／侨选提名记录',early?0:sum(lists,g=>g.candidates.length),early?null:159),metric('geography','少数民族分地区票表',0,null));
  return {county,status:conflict?'conflict':early?'partial':all?'partial':'core',dataStatus:early||all?'partial':'complete',verificationStatus:conflict?'conflict':early?'unverified':'partial',sourceState:conflict?'conflict':early?'partial_verified':'archive_checked',rosterVerified:false,rosterCountVerified:false,contests:ds.length+(all?4:0),candidates:records,countyRows:direct.length,townRows:sum(towns,t=>t.votes.length),towns:towns.length,metrics,verificationReports:[...reports],
  coverageNotes:[early?'1991年席次来自二手选区统计，不能视为候选人名录或票数。逐人结果、投票统计、选区原件与乡镇资料待补。':'1996年区域档案逐级对账通过，仍待政大原表独立复核和历史边界核查。',...(all?[early?'区域219席、少数民族6席、不分区80席、侨选20席。':'区域228席、少数民族6席、不分区80席、侨选20席。1996年不分区及侨选为旧制，个人无独立名单票；159人提名公报文本及100名二手当选记录尚待最终原件核验。',...(conflict?['山地选区候选人性别原镜像与统计汇总存在异文；正式裁定另列，现任冲突仍待核。']:[])]:[]),early?'目前仅显示档案收录／核验完整度，未开放地图。':'1996年区域代表已纳入历史地图工作台；少数民族及旧制名单不开放地图，原始边界仍待核查。']};
 }
 const counties=[...new Set(regional.map(key))].map(county=>entry(county,regional.filter(d=>key(d)===county)));
 return {office:'national-assembly',year,all:entry('全部地区',regional,true),counties};
}
 const yilanAssemblyPath='sources/history-expansion/national-assembly-yilan-1991-1996-official.json';
function adjudicateYilanAssembly1996(regional,source){
 if(regional.year!==1996||source.date!=='1996-03-23'||!Array.isArray(source.differences)||source.differences.length!==1)throw Error('宜兰代表正式裁定范围不符');
 const patch=source.differences[0],review=source.districts.find(d=>d.number===patch.district),official=review?.candidates.find(c=>c.number===patch.number);
 const raw=regional.districts.find(d=>d.code===patch.contestCode&&d.county==='宜蘭縣');
 const row=raw?.candidates.find(c=>c.number===patch.number);
 if(patch.status!=='adjudicated'||patch.field!=='gender'||patch.appliedSource!==source.source+'#page=1'||!official||!row||row.gender!==patch.existing||row.name!==patch.name||row.name!==official.name||row.votes!==official.votes||row.party!==official.party||row.elected!==official.elected||official.gender!==patch.official||official.gender!=='男')throw Error('宜兰代表候选人性别裁定与来源不符');
 return {...regional,districts:regional.districts.map(d=>d===raw?{...d,candidates:d.candidates.map(c=>c===row?{...c,gender:official.gender,genderSource:patch.appliedSource,genderSourceVariant:row.gender}:c)}:d)};
}
function earlyAssemblyOfficialCoverage(snapshot,archive,normalize=defaultNorm){
 const early=Number(snapshot.year)===1991,source=early?archive.archive1991:archive.audit1996;
 const out=earlyAssemblyCoverage(early?snapshot:{...snapshot,regional:adjudicateYilanAssembly1996(snapshot.regional,source)},normalize),county=out.counties.find(c=>c.county===countyKey(normalize('宜蘭縣'),Number(snapshot.year)));
 if(!county||source.office!=='national-assembly'||source.year!==Number(snapshot.year)||source.districts.length!==2)throw Error('宜兰代表原始档案范围不符');
 const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),ds=source.districts,cs=ds.flatMap(d=>d.candidates),towns=ds.flatMap(d=>d.towns),rows=sum(towns,t=>t.votes.length),matched=ds.filter(d=>d.audit.allMatch).length;
 if(cs.length!==(early?11:8)||towns.length!==12||rows!==(early?66:48)||sum(ds,d=>d.seats)!==5)throw Error('宜兰代表原始档案计数错误');
 for(const d of ds){if(d.candidates.filter(c=>c.elected).length!==d.seats||d.towns.length!==6||new Set(d.towns.map(t=>t.town)).size!==6||new Set(d.candidates.map(c=>c.number)).size!==d.candidates.length)throw Error('宜兰代表选区或席次错误');
  for(const c of d.candidates){const found=d.audit.candidateReconciliation.find(v=>v.number===c.number);if(!found||!valid(c.votes)||sum(d.towns,t=>{const v=t.votes.find(v=>v.number===c.number);if(!v||!valid(v.votes))throw Error('宜兰代表乡镇票错误');return v.votes;})-c.votes!==found.difference)throw Error('宜兰代表逐人票对账错误');}
 }
 if(early){for(const d of ds){const old=snapshot.districts.find(x=>normalize(x.county)===normalize('宜蘭縣')&&x.number===d.number);if(!old||sum(old.partySeats,x=>x)!==d.seats)throw Error('宜兰代表既有席次不符');}}
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 for(const e of [out.all,county]){
  e.verificationReports.push(yilanAssemblyPath);
  if(early){e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';e.candidates+=cs.length;e.townRows+=rows;e.towns+=towns.length;
   const counts={'区域当选人姓名':5,'区域候选人完整票表':2,'区域乡镇投票数据':12};
   for(const m of e.metrics)if(Object.hasOwn(counts,m.label)){m.complete=counts[m.label];if(m.label==='区域乡镇投票数据'&&e===county)m.total=12;}
   e.metrics.push(metric('core','宜兰官方乡镇票与选区总票一致',matched,2),metric('identity','宜兰官方候选人性别',cs.length,cs.length));
   e.coverageNotes.push('宜兰县1991年两区11名候选人、5席、12乡镇66条原印票已收录；第二选区36格完全对账，可用2011年历史参考地图呈现六乡。第一选区吴焕辉乡镇合计较选区总票少100票，保留原数，仅表列不着色。2011参考非当届法定边界。原表未填推荐政党的4人保持缺值；无投票统计和现任字段。');
  }else{
   e.metrics.push(metric('core','宜兰官方候选人及乡镇票逐项核对',cs.length+rows,cs.length+rows));
   e.coverageNotes.push('宜兰1996年两区8人、48条乡镇票按姓名与现有档案完全相同；按官方清册采用张庆文性别为男（旧转换档女值保留作校勘）。罗东镇原表号次与姓名对调，按县级正式号次关联，不改变候选人票。');
  }
 }
 return out;
}
const assemblyListEvidencePath='sources/history-expansion/national-assembly-1996-list-election-evidence.json';
function earlyAssemblyListOfficialCoverage(snapshot,archive,evidence,normalize=defaultNorm){
 const out=earlyAssemblyOfficialCoverage(snapshot,archive,normalize);
 if(snapshot.year!==1996||evidence?.schemaVersion!==1||evidence.office!=='national-assembly'||evidence.year!==1996||evidence.date!==snapshot.lists.date||evidence.scope!=='original-election-results-only'||evidence.groups?.length!==1||evidence.sources?.length!==1||evidence.sources[0].meeting!==225)throw Error('1996代表名单核验档案范围不符');
 const p=evidence.groups[0],pg=snapshot.lists.groups.find(g=>g.party==='民主進步黨'&&g.ballot==='overseas');
 if(!pg||p.party!==pg.party||p.ballot!==pg.ballot||p.officialNominees!==pg.candidates.length||p.officialSeats!==pg.seats||p.officialSeats!==6||p.officialWomenQuota!==1||p.checks?.length!==9||new Set(p.checks.map(c=>c.rank)).size!==9)throw Error('1996代表名单组或席次不符');
 for(const c of p.checks){const row=pg.candidates.find(r=>r.rank===c.rank);if(!row||row.name!==c.stagedName||row.elected!==c.originalElected)throw Error('1996代表名单候选人对账不符');if(c.gender!==row.gender||c.nameDirectlyConfirmed!==(c.rank>=6))throw Error('1996侨选性别及当选记录不符');}
 if(p.checks.filter(c=>c.originalElected).length!==6||[6,8,9].some(rank=>p.checks.find(c=>c.rank===rank).originalElected)||!p.checks.find(c=>c.rank===7).originalElected)throw Error('1996侨选性别及当选记录不符');
 const all=out.all,metric=(group,label,complete,total)=>({group,label,complete,total});
 const A=typeof module!=='undefined'&&module.exports?require('./history-assembly-1996.js'):root.HistoryAssembly1996,retro=A.retrospectiveListReview(snapshot.lists);
 all.metrics.push(metric('core','官方会议文本核对名单组席次',1+(retro?.groups||0),7),metric('identity','民进党侨选性别顺序已核',9,9));
 if(retro)addArchiveReview(all,[metric('identity','本批会议回述逐名原始当选证据',retro.named,retro.named)],'第254次会议回述四组83席及16名当选者，第225次另证王智初始当选、一审无效及拟上诉。17人非83人；另有2025年法学论文引1997年同期报道记二审阶段撤诉，法院原件待核；保留初始结果，完整正式公告仍待核。',[retro.path]);
 all.verificationReports.push(assemblyListEvidencePath);
 all.coverageNotes.push('第225次会议印刷16–17页回述当届民进党侨选6席，第7号女性保障当选，第6、8、9号未当选；9名候选人的性别顺序已核，截图与完整正式当选公告仍待取得。仅计原始选举结果，其余名单仍待核。');
 return out;
}
 const taipeiAssembly1991Path='sources/history-expansion/national-assembly-taipei-1991-official.json';
function earlyAssemblyTaipei1991Coverage(snapshot,archive,out,normalize=defaultNorm){
 const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),key=countyKey(normalize('臺北縣'),1991);
 const safe=n=>Number.isSafeInteger(n)&&n>=0,statFields=[...Object.keys(fields),'received_not_cast'];
 const validProfile=p=>p&&statFields.every(f=>safe(p[f]))&&p.valid_votes+p.invalid_votes===p.ballots_cast&&p.ballots_cast+p.received_not_cast<=p.registered_voters;
 const taipei=out.counties.find(c=>c.county===key);
 const counts=(list,sel)=>list.filter(sel).length;
 const shape=(g,expected)=>{
  if(!validProfile(g.statistics)||g.candidates.length!==expected||!g.towns.length)throw Error('台北县1991选区档案或投票统计不符');
  if(g.candidates.some((c,i)=>c.number!==i+1||!c.name||!['男','女'].includes(c.gender)||!c.printedParty||!safe(c.votes)))throw Error('台北县1991候选人不符');
  if(new Set(g.towns.map(t=>t.town)).size!==g.towns.length)throw Error('台北县1991乡镇重复');
  for(const t of g.towns){
   if(!t.town||!validProfile(t.statistics)||t.votes.length!==expected||!t.votes.every(safe)||sum(t.votes,n=>n)!==t.statistics.valid_votes)throw Error('台北县1991乡镇统计或票数不符');
  }
  if(statFields.some(f=>sum(g.towns,t=>t.statistics[f])!==g.statistics[f])||g.candidates.some((c,i)=>sum(g.towns,t=>t.votes[i])!==c.votes))throw Error('台北县1991选区与乡镇逐项对账不符');
 };
 if(Number(snapshot.year)!==1991||out.year!==1991||archive.office!=='national-assembly'||archive.nature!=='regular'||archive.electionDate!=='1991-12-21'||key!==countyKey(normalize(archive.county),1991)||!taipei||taipei.candidates||archive.districts.length!==7||archive.minorityLocalBreakdowns.length!==2)throw Error('台北县1991档案范围或重复不符');
 const bulletins=archive.sources?.candidateBulletin;
 const bulletinGroups=[[1,4],[2,3],[5,6,7]],ballots=['plains','mountain'];
 if(!Array.isArray(bulletins)||bulletins.length!==3||bulletins.some((b,i)=>!/^https:\/\/web\.cec\.gov\.tw\/api\/file\/[0-9a-f-]{36}\.pdf$/.test(b.url)||b.index!=='https://web.cec.gov.tw/tpcec/article/11926'||!/^[0-9a-f]{64}$/.test(b.sha256)||b.pdfPage!==1||JSON.stringify(b.regionalDistricts)!==JSON.stringify(bulletinGroups[i])||JSON.stringify(b.minorityBallots)!==JSON.stringify(i===0?ballots:[]))||new Set(bulletins.map(b=>b.url)).size!==3)throw Error('台北县1991公报来源不符');
 const recommendationOK=c=>c.printedParty==='無'?c.recommendedParty===null&&c.bulletinPartyText==='':typeof c.recommendedParty==='string'&&c.recommendedParty===c.printedParty&&c.bulletinPartyText===c.recommendedParty+'推薦';
 const ds=archive.districts,ms=archive.minorityLocalBreakdowns;
 for(const [i,d] of ds.entries()){
  const ref=snapshot.districts.find(x=>countyKey(normalize(x.county),1991)===key&&x.number===d.number);
  shape(d,[8,11,10,9,13,8,5][i]);
  if(d.number!==i+1||!ref||d.seats!==sum(ref.partySeats,n=>n)||d.seats!==counts(d.candidates,c=>c.elected)||d.candidates.some(c=>typeof c.elected!=='boolean'||!recommendationOK(c)||c.incumbent!==null)||ref.partySeats.some((n,j)=>n!==counts(d.candidates,c=>c.elected&&c.printedParty===snapshot.parties[j])))throw Error('台北县1991选区候选人、席次与已有资料不符');
 }
 const areaTowns=ds.flatMap(d=>d.towns),townSet=new Set(areaTowns.map(t=>t.town));
 if(areaTowns.length!==29||townSet.size!==29||!validProfile(archive.countyRegionalStatistics)||statFields.some(f=>sum(ds,d=>d.statistics[f])!==archive.countyRegionalStatistics[f]))throw Error('台北县1991区域县级对账不符');
 for(const [i,g] of ms.entries()){
  shape(g,4+i);
  if(g.ballot!==['plains','mountain'][i]||g.scope!=='taipei-county-only'||g.towns.length!==29||g.towns.some(t=>!townSet.has(t.town))||Object.hasOwn(g,'seats')||g.candidates.some(c=>Object.hasOwn(c,'elected')||!recommendationOK(c)))throw Error('台北县1991少数民族地方统计范围不符');
 }
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 const candidates=64,townRows=sum(areaTowns,t=>t.votes.length),seats=sum(ds,d=>d.seats),minorTownRows=sum(ms,g=>sum(g.towns,t=>t.votes.length));
 const regionalRecommended=sum(ds,d=>counts(d.candidates,c=>c.recommendedParty!==null)),minorityRecommended=sum(ms,g=>counts(g.candidates,c=>c.recommendedParty!==null));
 const countyNote='1991年台北县已按县选委会原表核实7个区域选区、64位候选人、31席和29个乡镇的225条候选人票。区域有效票1,262,475张，实投1,293,625张。';
 const minorNote='两类少数民族另录台北县内各29个乡镇、合计261条候选人票及投票统计；不计作本县法定席次或全区结果。';
 taipei.status='core';taipei.dataStatus='partial';taipei.verificationStatus='partial';taipei.sourceState='archive_checked';taipei.rosterVerified=true;taipei.rosterCountVerified=true;
 taipei.coverageNotes=taipei.coverageNotes.filter(n=>!n.startsWith('1991年席次来自'));
 for(const e of [taipei,out.all]){
  const county=e===taipei;
  e.candidates+=candidates;e.countyRows+=candidates;e.towns+=29;e.townRows+=townRows;
  e.verificationReports.push(taipeiAssembly1991Path);
  e.coverageNotes.push(countyNote,minorNote,'正式推荐仅采公报明确印有「推薦」的记录：区域 '+regionalRecommended+'/64，两类少数民族 '+minorityRecommended+'/9。公报空栏及清册原党籍独立保留；现任和测绘边界尚待核查。29乡区域原表已接入2011历史参考地图，不宣称当届法定边界。');
  const inc={'区域当选人姓名':seats,'区域候选人完整票表':7,'区域选区投票统计':7,'区域乡镇投票数据':29};
  for(const m of e.metrics)if(Object.hasOwn(inc,m.label)){m.complete+=inc[m.label];if(county&&m.label==='区域乡镇投票数据')m.total=29;}
  if(county)e.metrics.push(metric('identity','原表党籍',64,64),metric('identity','原表性别',64,64),metric('identity','正式推荐政党',regionalRecommended,64),metric('identity','少数民族候选人公报正式推荐',minorityRecommended,9),metric('identity','选举时现任',0,64),metric('statistics','少数民族乡镇投票统计（仅台北县）',58,58),metric('geography','少数民族乡镇候选人票（仅台北县）',minorTownRows,minorTownRows));
  else {const m=e.metrics.find(x=>x.label==='少数民族分地区票表');if(m)m.complete+=58;}
 }
 return out;
}
 const kaohsiungAssembly1991Path='sources/history-expansion/national-assembly-kaohsiung-1991-official.json';
function earlyAssemblyKaohsiung1991Coverage(snapshot,archive,out,normalize=defaultNorm){
 const sum=(xs,f)=>xs.reduce((s,x)=>s+f(x),0),key=countyKey(normalize('高雄縣'),1991);
 const county=out.counties.find(c=>c.county===key),ds=archive.districts;
 if(Number(snapshot.year)!==1991||out.year!==1991||archive.electionDate!=='1991-12-21'||archive.county!=='高雄縣'||archive.office!=='national-assembly'||archive.nature!=='regular'||!county||county.candidates||!Array.isArray(ds)||ds.length!==4)throw Error('高雄县1991区域档案范围或重复错误');
 const sourceURLs=[archive.sources.candidateRoster,archive.sources.townReturns,...archive.sources.candidateBulletins];
 if(sourceURLs.length!==4||sourceURLs.some((s,i)=>!s.url.startsWith(i<2?'https://web.cec.gov.tw/api/file/':'https://bulletin.cec.gov.tw/')||!/^[0-9a-f]{64}$/.test(s.sha256))||new Set(sourceURLs.map(s=>s.url)).size!==4)throw Error('高雄县1991官方来源错误');
 const statFields=[...Object.keys(fields),'received_not_cast'];
 const safe=n=>Number.isSafeInteger(n)&&n>=0;
 const profile=p=>p&&statFields.every(f=>safe(p[f]))&&p.valid_votes+p.invalid_votes===p.ballots_cast&&p.ballots_cast+p.received_not_cast<=p.registered_voters;
 const seen=new Set(),nomination=c=>c.printedParty===null?c.recommendedParty===null&&c.bulletinPartyText==='':typeof c.printedParty==='string'&&c.printedParty===c.recommendedParty&&c.bulletinPartyText===c.recommendedParty+'推薦';
 for(const [i,d] of ds.entries()){
  const ref=snapshot.districts.find(x=>x.county===archive.county&&x.number===d.number),n=[6,7,8,4][i],validCandidate=(c,j)=>c.number===j+1&&c.name&&['男','女'].includes(c.gender)&&safe(c.votes)&&typeof c.elected==='boolean'&&c.incumbent===null&&nomination(c);
  if(d.number!==i+1||!ref||d.seats!==sum(ref.partySeats,n=>n)||d.seats!==d.candidates.filter(c=>c.elected).length||d.candidates.length!==n||!d.candidates.every(validCandidate)||ref.partySeats.some((n,j)=>n!==d.candidates.filter(c=>c.elected&&(c.printedParty??'無黨籍')===snapshot.parties[j]).length))throw Error('高雄县1991候选人或席次错误');
  if(d.towns.length!==[1,6,11,9][i]||!profile(d.statistics))throw Error('高雄县1991乡镇数或选区统计错误');
  for(const t of d.towns){
   if(!t.town||seen.has(t.town)||!profile(t.statistics)||t.votes.length!==n||!t.votes.every(safe)||sum(t.votes,v=>v)!==t.statistics.valid_votes)throw Error('高雄县1991乡镇票或投票统计错误');
   seen.add(t.town);
  }
  if(statFields.some(f=>sum(d.towns,t=>t.statistics[f])!==d.statistics[f])||d.candidates.some((c,j)=>sum(d.towns,t=>t.votes[j])!==c.votes))throw Error('高雄县1991区域与乡镇对账错误');
 }
 if(!profile(archive.countyRegionalStatistics)||statFields.some(f=>sum(ds,d=>d.statistics[f])!==archive.countyRegionalStatistics[f]))throw Error('高雄县1991县级区域对账错误');
 const ms=archive.minorityCountyRosterOnly;
 if(ms.length!==2||ms.some((g,i)=>g.ballot!==['plains','mountain'][i]||g.scope!=='kaohsiung-county-only'||g.sourcePage!==3||g.rows.length!==4+i||g.rows.some((r,j)=>r.length!==3||r[0]!==j+1||!r[1]||!safe(r[2]))||Object.hasOwn(g,'seats')))throw Error('高雄县1991少数民族县内票范围错误');
 if(ms[1].nameVariant?.status!=='source-variant-kept'||ms[1].nameVariant.printedRoster!==ms[1].rows[3][1]||ms[1].nameVariant.printedRoster===ms[1].nameVariant.printedBulletin)throw Error('高雄县1991原件姓名异文遗漏');
 const cs=ds.flatMap(d=>d.candidates),townRows=sum(ds,d=>sum(d.towns,t=>t.votes.length)),nominations=cs.filter(c=>c.recommendedParty!==null).length;
 county.status='core';county.dataStatus='partial';county.verificationStatus='partial';county.sourceState='archive_checked';county.rosterVerified=true;county.rosterCountVerified=true;
 county.coverageNotes=county.coverageNotes.filter(n=>!n.startsWith('1991年席次来自'));
 for(const e of [county,out.all]){
  e.candidates+=cs.length;e.countyRows+=cs.length;e.townRows+=townRows;e.towns+=seen.size;e.verificationReports.push(kaohsiungAssembly1991Path);
  e.coverageNotes.push('1991年原高雄县（不含当时高雄市）4个区域选区、25名候选人、12席、27乡镇172条候选人票已与原件对账；有效512,774，实投521,617。',nominations+'人公报明载正式推荐。两类少数民族另附县内逐人票，不包含分乡、投票统计或全区当选；山地4号在结果清册与选举公报姓名用字不同，保留两原件，不改变区域结果。27乡区域原表接入2011历史参考图；4乡最高票者推荐政党待核，保留票表而不着色。');
  const inc={'区域当选人姓名':12,'区域候选人完整票表':4,'区域选区投票统计':4,'区域乡镇投票数据':seen.size};
  for(const m of e.metrics)if(Object.hasOwn(inc,m.label)){m.complete+=inc[m.label];if(e===county&&m.label==='区域乡镇投票数据')m.total=seen.size;}
  if(e===county)e.metrics.push({group:'identity',label:'正式推荐政党',complete:nominations,total:cs.length},{group:'identity',label:'官方候选人性别',complete:cs.length,total:cs.length},{group:'identity',label:'选举时现任',complete:0,total:cs.length});
 }
 return out;
}
function assembly1991InventoryCoverage(out,inventory,scope,normalize=defaultNorm){
 const key=d=>normalize(d.county)+'|'+(d.number??1),sum=(ds,k)=>ds.reduce((n,d)=>n+d[k],0),ds=inventory?.districts,ss=scope?.districts;
 if(out.office!=='national-assembly'||out.year!==1991||inventory.year!==1991||scope.year!==1991||scope.referenceYear!==1996||ds?.length!==56||ss?.length!==56||new Set(ds.map(key)).size!==56||new Set(ss.map(key)).size!==56)throw Error('1991代表选区档案范围不符');
 const refs=new Map(ss.map(d=>[key(d),d])),official=ds.filter(d=>d.sourceTier==='official-archive'),secondary=ds.filter(d=>d.sourceTier==='secondary');
 if(official.length!==13||secondary.length!==43||sum(ds,'rosterRows')!==459||sum(ds,'reportedCancelledRows')!==1||sum(ds,'elected')!==219||sum(official,'rosterRows')!==100||sum(official,'elected')!==48||ds.some(d=>!refs.has(key(d)))||ss.some(d=>d.exact1991Geometry!==null)||ss.flatMap(d=>d.reference1996TownScope).length!==369)throw Error('1991代表档案清单计数不符');
 const originalScopes=ss.filter(d=>d.official1991OriginalScope!==null);
 if(originalScopes.length){
  const scopePath='sources/history-expansion/research/1991-1996-assembly-official-regional-scope/evidence.json';
  if(originalScopes.length!==56||scope.sources?.official1991?.evidence!==scopePath||scope.totals?.official1991ScopeRecords!==56||originalScopes.some(d=>{const a=d.official1991OriginalScope,b=d.officialScopeComparison1996;return !a||a.county!==d.county||a.number!==d.number||a.source!==scopePath||![22,23,24].includes(a.printedPage)||b?.geometryVerified!==false||!Array.isArray(b.rawDifferences)||(d.number===null?(a.kind!=='whole-county-or-city'||a.townNames!==null):(a.kind!=='enumerated-administrative-units'||!Array.isArray(a.townNames)||a.townNames.length!==d.reference1996TownScope.length||new Set(a.townNames).size!==a.townNames.length||a.townNames.some(n=>typeof n!=='string'||!n)||JSON.stringify(b.rawDifferences)!==JSON.stringify(a.townNames.map((n,i)=>[n,d.reference1996TownScope[i].rawName]).filter(([x,y])=>x!==y))));})||originalScopes.filter(d=>d.number===null).length!==9||originalScopes.reduce((n,d)=>n+(d.official1991OriginalScope.townNames?.length??0),0)!==299)throw Error('1991代表公告文字范围档案核验失败');
 }
 const comparison=['same-after-normalization','name-difference','not-compared'];
 if(comparison.some((k,i)=>ss.filter(d=>d.scopeComparison===k).length!==[30,3,23][i]))throw Error('1991代表地名校勘计数不符');
 for(const e of [out.all,...out.counties]){
  const rows=e===out.all?ds:ds.filter(d=>countyKey(normalize(d.county),1991)===e.county),a=rows.filter(d=>d.sourceTier==='official-archive'),b=rows.filter(d=>d.sourceTier==='secondary'),r=rows.map(d=>refs.get(key(d))),towns=r.flatMap(d=>d.reference1996TownScope).length;
  if(!rows.length)throw Error('1991代表县市档案对应失败');
  e.stagedInventory={regionalDistricts:rows.length,rosterRows:sum(rows,'rosterRows'),cancelledRows:sum(rows,'reportedCancelledRows'),officialDistricts:a.length,officialRows:sum(a,'rosterRows'),secondaryDistricts:b.length,secondaryRows:sum(b,'rosterRows'),referenceTownRows:towns,scopeSame:r.filter(d=>d.scopeComparison===comparison[0]).length,scopeDifferent:r.filter(d=>d.scopeComparison===comparison[1]).length,scopeNotCompared:r.filter(d=>d.scopeComparison===comparison[2]).length};
  const v=e.stagedInventory;
  e.coverageNotes.push('区域候选人档案清单：'+v.regionalDistricts+'区、'+v.rosterRows+'条名录记录（含撤销'+v.cancelledRows+'条）；原件档案'+v.officialDistricts+'区、'+v.officialRows+'条，二手暂存'+v.secondaryDistricts+'区、'+v.secondaryRows+'条。暂存不计入原件核验指标。','1991—1996年区域选区对应：'+towns+'条乡镇参照记录；地名归一后相符'+v.scopeSame+'区、异文'+v.scopeDifferent+'区、缺独立范围资料'+v.scopeNotCompared+'区。参照不等于当届边界，不开放地图。');
  if(originalScopes.length){const names=r.reduce((n,d)=>n+(d.official1991OriginalScope.townNames?.length??0),0);e.officialScopeEvidence={districts:r.length,explicitAdministrativeNames:names,wholeCountyDistricts:r.filter(d=>d.number===null).length,geometryVerified:0};e.coverageNotes.push('1991年公告文字范围已补录'+r.length+'区（研究原件转录，主聊天逐键核对）；不等于独立原图或历史几何核验，1996原名及票表不改。');}
  e.verificationReports.push('reports/history-expansion-national-assembly-1991-roster-inventory.json','sources/history-expansion/national-assembly-1991-1996-regional-scope-crosswalk.json');
 }
 return out;
}
function assembly1991AggregateCoverage(out,report,normalize=defaultNorm){
 const a=report?.aggregate,l=report?.nationalList,y=report?.yilanSupplement,fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 if(out.office!=='national-assembly'||out.year!==1991||report.year!==1991||a?.directContests!==58||a.candidateVoteSum!==8758879||a.officialPublishedCandidates!==627||a.officialPublishedSeats!==325||y?.length!==2||y.some(d=>d.sourceTier!=='secondary'||d.officialStatisticsStatus!=='pending'||d.valid_votes+d.invalid_votes!==d.ballots_cast)||fs.some(f=>a.stagedDistrictStatistics[f]-a.externalStatistics[f]!==a.difference[f])||a.difference.registered_voters!==13||fs.slice(1).some(f=>a.difference[f]!==0)||a.stagedDistrictStatistics.valid_votes!==a.candidateVoteSum||l?.groups?.length!==5||l.groups.reduce((n,g)=>n+g.nominees,0)!==136||l.groups.reduce((n,g)=>n+g.seats,0)!==80||l.partialRankEvidence?.length!==17||l.partialRankEvidence.filter(c=>c.candidateName===null).length!==2||l.partialRankEvidence.some(c=>c.elected!==null||c.votes!==null)||l.officialElectionRoster!==null)throw Error('1991代表全域对账报告不符');
 const county=out.counties.find(c=>c.county===countyKey(normalize('宜蘭縣'),1991));if(!county)throw Error('1991宜兰档案范围不符');
 const lists=[...l.groups,...(l.overseasGroups||[])];if(lists.length!==8||new Set(lists.map(g=>g.ballot+'|'+g.party)).size!==8||lists.some(g=>!['national','overseas'].includes(g.ballot)||!g.party||!valid(g.nominees)||!valid(g.seats)||g.seats>g.nominees)||l.overseasGroups?.length!==3||l.overseasGroups.reduce((n,g)=>n+g.nominees,0)!==24||l.overseasGroups.reduce((n,g)=>n+g.seats,0)!==20)throw Error('1991名单政党汇总不符');
 out.all.assemblyListSummary={groups:lists.map(g=>({...g})),source:'reports/history-expansion-national-assembly-1991-aggregate-reconciliation.json',nominees:160,seats:100,officialRosterVerified:false};
 const path='reports/history-expansion-national-assembly-1991-aggregate-reconciliation.json';
 out.all.coverageNotes.push('58个直接选区候选人票合计8,758,879，与全域有效票完全相同；56个区域选区和两类少数民族的四项统计已有档案或二手参照。实投、有效、无效完全闭合，选举人数来源差13人，保留异文。','不分区五组136名提名、80席有学术资料支持；前17名名单顺序可供核对，2处姓名异文。尚未核对原图，不作为正式当选名录或新增已核候选人。另有侨选3组24名提名、20席的二手汇总；四类参选人数合计627，与公布总人数一致。18组直接候选人得票与二手政党汇总一致，不增加原件核验指标。');
 county.coverageNotes.push('新增两区二手选民、实投、有效、无效统计；有效票分别91,770及96,324，与县级原件逐人票相符。尚未取得独立原件，原第一选区分乡100票差异不变。');
 for(const e of [out.all,county])e.verificationReports.push(path);
 return out;
}
function provincialCouncil1989TaoyuanCoverage(out,archive,normalize=defaultNorm){
 const county=out.counties.find(c=>c.county===countyKey(normalize('桃園縣'),1989)),ts=archive?.towns,cs=archive?.candidates,sum=a=>a.reduce((n,x)=>n+x,0);
 if(out.office!=='provincial-council'||out.year!==1989||!county||archive.year!==1989||archive.county!=='桃園縣'||archive.electorate!=='regional'||ts?.length!==6||cs?.length!==11||new Set(ts.map(t=>t.town)).size!==6||new Set(cs.map(c=>c.number)).size!==11||cs.some(c=>c.townVotes.length!==6||c.townVotes.some(v=>!Number.isSafeInteger(v)||v<0)||sum(c.townVotes)!==c.publishedSubsetTotal||c.publishedSubsetTotal>c.countyVotesReference)||ts.some((t,i)=>t.candidateVoteSum!==sum(cs.map(c=>c.townVotes[i]))||['registered_voters','ballots_cast','valid_votes','invalid_votes'].some(f=>t[f]!==null))||sum(cs.map(c=>c.publishedSubsetTotal))!==305604||archive.totals.voteCells!==66)throw Error('1989桃园县省议员分乡档案不符');
 const reviewed=archive.source?.screenshotVerified===true&&archive.source?.pdfPage===152&&archive.source?.sha256==='11e39ec392ddca20a9ebbdb1d8352fcc3173a08b815969949441bd7bbe788369'&&archive.historicalReference?.exactElectionDayBoundary===false;
 for(const e of [county,out.all]){e.coverageNotes.push('1989年原桃园县11名区域候选人、6乡镇市共66个得票格已按学术论文附录暂存，合计305,604票；不是全县完整明细或独立乡镇统计，不计选委会原件核验。'+(reviewed?'论文原页已复阅，六乡范围可参考2011历史图。':''));e.verificationReports.push('sources/history-expansion/provincial-council-1989-taoyuan-town-secondary.json');}
 return out;
}
const assembly1991SouthWinnerPath='sources/history-expansion/national-assembly-1991-south-winner-review.json',assembly1991SouthWinnerProofPath='sources/history-expansion/research/1991-assembly-south-taichung-gazette-winners/evidence.json';
function appendAssembly1991SouthWinners(out,a,p,stage,norm=defaultNorm){
 const fail=()=>{throw Error('1991代表南部及原台中市当选公告核验失败')},rs=a?.records,ps=p?.records,groups=new Map(),seen=new Set(),key=(c,d,n)=>[c,d,n].join('|');
 if(out.office!=='national-assembly'||out.year!==1991||a.year!==1991||a.date!=='1991-12-21'||a.sourcePath!==assembly1991SouthWinnerProofPath||a.originalImageReopenedByReviewer!==false||a.completeCandidateRoster!==false||rs?.length!==29||ps?.length!==29||a.source.sha256!==p.source.sha256||p.source.noticeDate!=='1991-12-28'||p.source.notice!=='八十中選一字第三八一五七號'||a.exactNameTranscriptionMatches!==26||a.retainedNameVariants!==2||a.partiallyLegibleName!==1)fail();
 for(const r of rs){const k=key(r.county,r.district,r.referenceBallotNumber),pr=ps.filter(x=>key(x.county,x.district,x.ballotNumberInReference)===k),d=stage.districts.filter(x=>x.county===r.county&&x.number===r.district),c=d[0]?.candidates.filter(x=>x.number===r.referenceBallotNumber&&x.name===r.referenceName);
 if(seen.has(k)||pr.length!==1||d.length!==1||c?.length!==1||pr[0].name!==r.announcementName||(pr[0].referenceName??pr[0].name)!==r.referenceName||r.nameVerification!==(pr[0].nameVerification??(pr[0].referenceName?'source-variant-retained':'exact-transcription-match'))||pr[0].votes!==r.votes||pr[0].printedPage!==r.printedPage||pr[0].pdfPage!==r.pdfPage||r.pdfPage+46!==r.printedPage||![52,53,54].includes(r.printedPage)||pr[0].elected!==true||r.elected!==true||r.referenceNumberOnly!==true||c[0].votes!==r.votes||c[0].elected!==true||c[0].officialWinnerNotice)fail();seen.add(k);const gk=key(r.county,r.district,'');if(!groups.has(gk))groups.set(gk,{d:d[0],n:0});groups.get(gk).n++;}
 if(groups.size!==7||rs.filter(r=>r.referenceName!==r.announcementName).length!==2||rs.filter(r=>r.nameVerification.includes('last character')).length!==1||[...groups.values()].some(g=>g.n!==g.d.candidates.filter(c=>c.elected).length||g.n!==g.d.partySeats.reduce((n,x)=>n+x,0)))fail();
 for(const e of [out.all,...out.counties]){const xs=e===out.all?rs:rs.filter(r=>countyKey(norm(r.county),1991)===e.county);if(!xs.length)continue;const m=e.metrics.find(m=>m.label==='区域当选人姓名');if(!m||m.complete+xs.length>m.total)fail();m.complete+=xs.length;e.officialSouthWinnerEvidence={winners:xs.length,completeCandidateRoster:false,source:assembly1991SouthWinnerPath};addArchiveReview(e,[],'首次当选公告印52–54页补证'+xs.length+'人；原姓名与公告异文保留，王百棋末字由当届公报关联，非独立辨明公告字形；不补落选票或统计。',[assembly1991SouthWinnerPath,assembly1991SouthWinnerProofPath],{title:'查看1991年南部及原台中市首次当选公告',headers:['县市','选区','参考号次','原有姓名','公告或公报关联姓名','得票','公告页'],rows:xs.map(r=>[norm(r.county),r.district,r.referenceBallotNumber,norm(r.referenceName),norm(r.announcementName),r.votes,r.printedPage]),links:[['首次当选公告',p.source.url]]});}
 return out;
}
const assembly1991CentralWinnerPath='sources/history-expansion/national-assembly-1991-central-winner-review.json',assembly1991CentralWinnerProofPath='sources/history-expansion/research/1991-assembly-central-gazette-winners/evidence.json';
function appendAssembly1991CentralWinners(out,a,p,stages,norm=defaultNorm){
 const fail=()=>{throw Error('1991代表中部当选公告及旧引页核验失败')},rs=a?.records,ps=p?.records,ds=stages.flatMap(x=>x.districts),groups=new Map(),seen=new Set(),key=(c,d,n)=>[c,d,n].join('|');
 if(out.office!=='national-assembly'||out.year!==1991||a.year!==1991||a.date!=='1991-12-21'||a.sourcePath!==assembly1991CentralWinnerProofPath||a.originalImageReopenedByReviewer!==false||a.completeCandidateRoster!==false||rs?.length!==53||ps?.length!==53||a.source.sha256!==p.source.sha256||p.source.noticeDate!=='1991-12-28'||p.source.notice!=='八十中選一字第三八一五七號'||a.exactNameMatches!==50||a.retainedNameVariants!==3)fail();
 for(const r of rs){const k=key(r.county,r.district,r.referenceBallotNumber),pr=ps.filter(x=>key(x.county,x.district,x.ballotNumberInReference)===k),d=ds.filter(x=>x.county===r.county&&x.number===r.district),c=d[0]?.candidates.filter(x=>x.number===r.referenceBallotNumber&&x.name===r.referenceName);
 if(seen.has(k)||pr.length!==1||d.length!==1||c?.length!==1||pr[0].name!==r.announcementName||(pr[0].referenceName??pr[0].name)!==r.referenceName||r.orthographyOrNameVariant!==(r.announcementName!==r.referenceName)||pr[0].votes!==r.votes||pr[0].printedPage!==r.printedPage||pr[0].pdfPage!==r.pdfPage||r.pdfPage+46!==r.printedPage||pr[0].elected!==true||r.elected!==true||r.referenceNumberOnly!==true||c[0].votes!==r.votes||c[0].elected!==true||c[0].officialWinnerNotice)fail();seen.add(k);const gk=key(r.county,r.district,'');if(!groups.has(gk))groups.set(gk,{d:d[0],n:0});groups.get(gk).n++;}
 if(groups.size!==17||rs.filter(r=>r.orthographyOrNameVariant).length!==3||[...groups.values()].some(g=>g.n!==g.d.candidates.filter(c=>c.elected).length||g.n!==g.d.partySeats.reduce((n,x)=>n+x,0)))fail();
 const cr=a.previousEvidencePageCorrections,pc=p.previousEvidencePageCorrection?.records;if(cr?.length!==26||pc?.length!==26||new Set(cr.map(x=>key(x.county,x.district,x.name))).size!==26)fail();
 for(const r of cr){const x=pc.filter(x=>key(x.county,x.district,x.name)===key(r.county,r.district,r.name)),d=ds.filter(d=>d.county===r.county&&d.number===r.district),c=d[0]?.candidates.filter(c=>c.name===r.name&&c.votes===r.votes&&c.elected===true),n=c?.[0]?.officialWinnerNotice;if(x.length!==1||d.length!==1||c?.length!==1||x[0].votes!==r.votes||x[0].printedPage!==r.printedPage||x[0].pdfPage!==r.pdfPage||r.previousPrintedPage!==49||n?.previousTranscribedPrintedPage!==49||n?.printedPage!==r.printedPage||n?.pdfPage!==r.pdfPage||n?.pageCorrectionSource!==assembly1991CentralWinnerProofPath||!d[0].officialWinnerRoster?.printedPages.includes(r.printedPage))fail();}
 for(const e of [out.all,...out.counties]){const xs=e===out.all?rs:rs.filter(r=>countyKey(norm(r.county),1991)===e.county);if(!xs.length)continue;const m=e.metrics.find(m=>m.label==='区域当选人姓名');if(!m||m.complete+xs.length>m.total)fail();m.complete+=xs.length;const variants=xs.filter(r=>r.orthographyOrNameVariant);e.officialCentralWinnerEvidence={winners:xs.length,exactNameMatches:xs.length-variants.length,retainedNameVariants:variants.length,completeCandidateRoster:false,source:assembly1991CentralWinnerPath};if(variants.length){e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';e.sourceConflictNote=[e.sourceConflictNote,'当选公告姓名异文：'+variants.map(r=>norm(r.referenceName)+'／'+norm(r.announcementName)).join('、')+'；两版保存，不改原姓名。'].filter(Boolean).join('；');}
 addArchiveReview(e,[],'首次当选公告印49–51页补证'+xs.length+'人；票数、参考号次和选区一致，保留姓名异文，不补推荐、性别、落选票或分乡。',[assembly1991CentralWinnerPath,assembly1991CentralWinnerProofPath],{title:'查看1991年六县区域首次当选公告',headers:['县市','选区','参考号次','原有姓名','公告姓名','得票','公告页'],rows:xs.map(r=>[norm(r.county),r.district??'区域',r.referenceBallotNumber,norm(r.referenceName),norm(r.announcementName),r.votes,r.printedPage]),links:[['首次当选公告',p.source.url]]});}
 out.all.coverageNotes.push('先前26人引页经原件研究订正为印51、52、54页（PDF5、6、8页），原始转录的49页保留为历史异文，不重复计人数。');return out;
}
const assembly1991CityWinnerPath='sources/history-expansion/national-assembly-1991-city-winner-review.json',assembly1991CityWinnerProofPath='sources/history-expansion/research/1991-assembly-taipei-kaohsiung-city-official-winners/evidence.json';
function appendAssembly1991CityWinners(out,a,p,stage,norm=defaultNorm){
 const fail=()=>{throw Error('1991代表两市首次当选公告核验失败')},rs=a?.records,ps=p?.records,groups=new Map(),seen=new Set(),key=(c,d,n)=>[c,d,n].join('|');
 if(out.office!=='national-assembly'||out.year!==1991||a.year!==1991||a.date!=='1991-12-21'||a.sourcePath!==assembly1991CityWinnerProofPath||a.originalImageReopenedByReviewer!==false||a.completeCandidateRoster!==false||rs?.length!==42||ps?.length!==42||a.source.sha256!==p.source.sha256||p.source.noticeDate!=='1991-12-28'||p.source.noticeNumber!=='八十中選一字第三八一五七號'||a.source.noticeDate!==p.source.noticeDate||a.source.noticeNumber!==p.source.noticeNumber)fail();
 for(const r of rs){const k=key(r.county,r.district,r.referenceBallotNumber),pr=ps.filter(x=>key(x.county,x.district,x.ballotNumberInReference)===k),d=stage.districts.filter(x=>x.county===r.county&&x.number===r.district),c=d[0]?.candidates.filter(x=>x.number===r.referenceBallotNumber&&x.name===r.candidateName);
 if(seen.has(k)||pr.length!==1||d.length!==1||c?.length!==1||pr[0].name!==r.candidateName||pr[0].gender!==r.gender||pr[0].votes!==r.votes||pr[0].printedParty!==r.partyAffiliationAsPrinted||pr[0].printedPartyLabel!=='黨籍'||pr[0].printedPage!==r.printedPage||pr[0].electedInitially!==true||r.elected!==true||r.referenceNumberOnly!==true||c[0].votes!==r.votes||c[0].reportedParty!==r.partyAffiliationAsPrinted||c[0].elected!==true)fail();seen.add(k);const gk=key(r.county,r.district,'');if(!groups.has(gk))groups.set(gk,{d:d[0],n:0});groups.get(gk).n++;}
 if(groups.size!==5||rs.filter(r=>r.county==='臺北市').length!==28||rs.filter(r=>r.county==='高雄市').length!==14||[...groups.values()].some(g=>g.n!==g.d.candidates.filter(c=>c.elected).length||g.n!==g.d.partySeats.reduce((n,x)=>n+x,0)))fail();
 for(const e of [out.all,...out.counties]){const xs=e===out.all?rs:rs.filter(r=>countyKey(norm(r.county),1991)===e.county);if(!xs.length)continue;const m=e.metrics.find(m=>m.label==='区域当选人姓名');if(!m||m.complete+xs.length>m.total)fail();m.complete+=xs.length;e.officialCityWinnerEvidence={winners:xs.length,completeCandidateRoster:false,source:assembly1991CityWinnerPath};addArchiveReview(e,[],'首次当选公告印47–48页补证'+xs.length+'人；党籍原值保留，号次仅参考，未补完整候选票表。公告首页更正文号及日期：1991-12-28，八十中選一字第三八一五七號。',[assembly1991CityWinnerPath,assembly1991CityWinnerProofPath],{title:'查看1991年台北市及原高雄市首次当选公告',headers:['县市','选区','参考号次','姓名','性别','公告党籍','得票','公告页'],rows:xs.map(r=>[norm(r.county),r.district,r.referenceBallotNumber,norm(r.candidateName),r.gender,norm(r.partyAffiliationAsPrinted),r.votes,r.printedPage]),links:[['首次当选公告',p.source.url]]});}
 return out;
}
const assembly1991EastWinnerPath='sources/history-expansion/national-assembly-1991-east-island-minority-winner-review.json',assembly1991EastWinnerProofPath='sources/history-expansion/research/1991-assembly-east-island-minority-winners/evidence.json';
function appendAssembly1991EastWinners(out,a,p,stages,registrations,norm=defaultNorm){
 const fail=()=>{throw Error('1991代表东部离岛及少数民族当选公告核验失败')},rs=a?.records,ps=p?.records;
 if(out.office!=='national-assembly'||out.year!==1991||a.year!==1991||a.date!=='1991-12-21'||a.sourcePath!==assembly1991EastWinnerProofPath||a.originalImageReopenedByReviewer!==false||a.completeCandidateRoster!==false||a.regionalWinners!==19||a.minorityWinners!==6||a.completeWinnerGroups!==8||rs?.length!==25||ps?.length!==25||a.source.sha256!==p.source.sha256||JSON.stringify(a.source.printedPages)!=='[53,54,55]'||p.source.noticeDate!=='1991-12-27'||a.source.noticeDate!=='1991-12-28'||a.source.noticeNumber!=='八十中選一字第三八一五七號')fail();
 const ds=stages.flatMap(x=>x.districts),key=(c,b,n)=>[c,b,n].join('|'),groups=new Map(),seen=new Set();
 const br=[...registrations[0].records.map(x=>({county:x.reporting_county,ballot:x.electorate,number:x.ballot_number,name:x.candidate_name,gender:x.gender,recommendation:x.recommended_party})),...registrations[1].records.map(x=>({county:x.county,ballot:x.electorate,number:x.ballot_number,name:x.candidate_name,gender:x.gender,recommendation:x.formal_recommendation_as_printed}))];
 for(const r of rs){const k=key(r.county,r.ballot,r.referenceBallotNumber);if(seen.has(k))fail();seen.add(k);
 const p=ps.filter(x=>key(x.county,x.ballot,x.ballotNumberInReference)===k),d=ds.filter(x=>(x.county??null)===r.county&&(x.ballot||'regional')===r.ballot&&x.number===null),c=d[0]?.candidates.filter(c=>c.number===r.referenceBallotNumber&&c.name===r.candidateName),rr=br.filter(x=>x.ballot===r.ballot&&x.number===r.referenceBallotNumber&&x.name===r.candidateName&&(r.ballot!=='regional'||x.county===r.county));
 if(p.length!==1||d.length!==1||c?.length!==1||rr.length!==1||p[0].printedName!==r.candidateName||p[0].votes!==r.votes||p[0].gender!==r.gender||p[0].printedParty!==r.partyAffiliationAsPrinted||p[0].partyLabelPrinted!=='黨籍'||p[0].printedPage!==r.printedPage||p[0].electedInitially!==true||r.referenceNumberOnly!==true||r.elected!==true||c[0].votes!==r.votes||c[0].reportedParty!==r.partyAffiliationAsPrinted||c[0].elected!==true||c[0].officialWinnerNotice||rr[0].gender!==r.gender||rr[0].recommendation!==r.recommendedPartyFromRegistration)fail();
 const gk=key(r.county,r.ballot,'');if(!groups.has(gk))groups.set(gk,{d:d[0],rows:[]});groups.get(gk).rows.push(r);}
 if(groups.size!==8||rs.filter(r=>r.ballot==='regional').length!==19||rs.filter(r=>r.ballot==='plains').length!==3||rs.filter(r=>r.ballot==='mountain').length!==3||[...groups.values()].some(g=>g.rows.length!==g.d.candidates.filter(c=>c.elected).length||g.rows.length!==g.d.partySeats.reduce((n,x)=>n+x,0)))fail();
 const inc=(e,label,n)=>{const m=e.metrics.find(m=>m.label===label);if(!m||m.complete+n>m.total)fail();m.complete+=n;};
 for(const e of [out.all,...out.counties]){const xs=e===out.all?rs:rs.filter(r=>r.ballot==='regional'&&countyKey(norm(r.county),1991)===e.county);if(!xs.length)continue;
 const n=xs.filter(r=>r.ballot==='regional').length,minor=xs.length-n;if(n)inc(e,'区域当选人姓名',n);if(minor)inc(e,'少数民族当选人姓名',minor);
 e.officialEastWinnerNoticeEvidence={regionalWinners:n,minorityWinners:minor,completeCandidateRoster:false,source:assembly1991EastWinnerPath};
 addArchiveReview(e,[],'首次当选公告印53–55页补证：'+xs.length+'名当选人姓名、得票、性别与已有票表及登记公报一致；公告党籍与登记推荐分别保存，不新增票数或完整票表，不推断乡镇得票。研究转录，主聊天未重阅原图。',[assembly1991EastWinnerPath,assembly1991EastWinnerProofPath],{title:'查看1991年正式当选公告补证（东部、离岛及少数民族）',headers:['票种／县市','参考号次','姓名','性别','公告党籍','登记推荐','得票','公告页'],rows:xs.map(r=>[r.ballot==='regional'?norm(r.county):r.ballot==='plains'?'平地少数民族':'山地少数民族',r.referenceBallotNumber,norm(r.candidateName),r.gender,norm(r.partyAffiliationAsPrinted),r.recommendedPartyFromRegistration===null?null:norm(r.recommendedPartyFromRegistration),r.votes,r.printedPage]),links:[['首次当选公告',p.source.url]]});}
 return out;
}
const assembly1991LienchiangWinnerPath='reports/research-handoffs/20261223-lienchiang1991-original-winners.json';
function appendAssembly1991LienchiangWinners(out,p,stage,registration,norm=defaultNorm){
 const expected=[[1,'劉秋貴',309,'男','無',false],[2,'楊綏生',1276,'男','中國國民黨推薦',true],[3,'王慈官',830,'男','中國國民黨推薦',true]];
 if(!p||p.schemaVersion!==1||p.office!=='national-assembly'||p.date!=='1991-12-21'||p.county!=='連江縣'||p.ballot!=='regional'||p.seats!==2||p.noticeDate!=='1991-12-28'||p.noticeNumber!=='八十中選一字第三八一五七號'||p.source?.sha256!=='a6bc1c0073cdd08521f45735bf06dcc9c2c631078917ea01ff880bd37d7f18bb'||p.source.pdfPage!==8||p.source.printedPage!==54||p.source.originalImageReopenedByReviewer!==true||p.registration?.sha256!=='4e71671099c305f0673842c8ae213c293f8047a29eff7f0661e6b23e7c962d16'||p.registration.registered!==3||p.records?.length!==3||!expected.every((t,i)=>JSON.stringify(t)===JSON.stringify([p.records[i].number,p.records[i].name,p.records[i].votes,p.records[i].gender,p.records[i].registrationRawParty,p.records[i].elected])))throw Error('1991连江首次当选原件范围不符');

 const d=stage.districts.filter(r=>r.county==='連江縣'&&r.ballot==='regional'&&r.number===null),reg=registration.records.filter(r=>r.reporting_county==='連江縣'&&r.electorate==='regional');
 if(d.length!==1||d[0].candidates.length!==3||reg.length!==3||d[0].partySeats.reduce((n,v)=>n+v,0)!==2)throw Error('1991连江名单范围不符');
 for(const x of p.records){const r=d[0].candidates.find(c=>c.number===x.number&&c.name===x.name&&c.votes===x.votes&&c.elected===x.elected),b=reg.find(b=>b.ballot_number===x.number&&b.candidate_name===x.name&&b.gender===x.gender&&b.party_raw===x.registrationRawParty);if(!r||!b)throw Error('1991连江原件与候选档案不符：'+x.name)}
 const row=out.counties.find(e=>e.county===countyKey(norm('連江縣'),1991));
 if(!row||out.office!=='national-assembly'||out.year!==1991)throw Error('1991连江覆盖范围不符');
 for(const e of [out.all,row]){const m=e.metrics.find(m=>m.label==='区域当选人姓名');if(!m||m.complete+2>m.total||(e===row&&m.complete!==0))throw Error('1991连江当选重复计数');m.complete+=2;
 e.officialLienchiangInitialWinnerEvidence={regionalWinners:2,completeCandidateRoster:true,source:assembly1991LienchiangWinnerPath,originalImageReopenedByReviewer:true};addArchiveReview(e,[],'连江两名首次当选者已逐人复阅当届公告印54页；登记三人全册与报载票数闭合，初次当选与落选标记核实。只计两名当选人姓名，不将二手县级票表或历史边界整体升级。',[assembly1991LienchiangWinnerPath],{title:'1991连江国大代表首次当选核验',headers:['参考号次','姓名','得票','首次当选'],rows:p.records.map(x=>[x.number,norm(x.name),x.votes,x.elected?'是':'否']),links:[['首次当选公告',p.source.url]]});}
 return out;
}
const assembly1991WinnerNoticePath='sources/history-expansion/research/1991-assembly-gazette-winners-page49/evidence.json';
const assembly1991WinnerStagePaths=['central-four-counties','south-and-taichung-city','five-counties'].map(s=>'sources/history-expansion/national-assembly-1991-'+s+'-secondary-staging.json');
function appendAssembly1991WinnerNotice(out,proof,stages,inventory,normalize=defaultNorm){
 const fail=()=>{throw Error('1991代表首次当选公告补证核验失败')},key=(c,n)=>normalize(c)+'|'+(n??1);
 if(out.office!=='national-assembly'||out.year!==1991||proof.electionDate!=='1991-12-21'||proof.source?.notice!=='八十中選一字第四四八二一號'||proof.source?.printedPage!==49||proof.records?.length!==26||stages.length!==3)fail();
 const ds=stages.flatMap(s=>s.districts),inv=new Map(inventory.districts.map(d=>[key(d.county,d.number),d])),groups=new Map(),seen=new Set();
 for(const row of proof.records){
  const k=key(row.county,row.district),id=k+'|'+row.ballotNumberInReference,contests=ds.filter(d=>key(d.county,d.number)===k),d=contests[0],matches=d?.candidates.filter(c=>c.number===row.ballotNumberInReference&&c.name===row.name);
  if(seen.has(id)||contests.length!==1||inv.get(k)?.sourceTier!=='secondary'||matches?.length!==1||row.printedPage!==49||row.elected!==true||!['男','女'].includes(row.gender)||!row.recommendedParty||!valid(row.votes))fail();
  seen.add(id);const c=matches[0];
  if(c.elected!==true||c.electedVerification!=='official-winner-notice-transcription'||c.votes!==row.votes||(c.officialWinnerNotice?.genderConflict===true?(c.gender!==null||c.officialWinnerNotice.genderFromRegistration===row.gender):c.gender!==row.gender)||c.recommendedParty!==row.recommendedParty||c.reportedParty!==row.recommendedParty||c.officialWinnerNotice?.source!==assembly1991WinnerNoticePath||c.officialWinnerNotice?.referenceNumberOnly!==true||c.officialWinnerNotice.noticeDate!=='1991-12-28'||c.officialWinnerNotice.notice!=='八十中選一字第三八一五七號'||c.officialWinnerNotice.partyAffiliationAsPrinted!==row.recommendedParty||!c.officialWinnerNotice.recommendationSource||d.officialRosterStatus!=='pending')fail();
  if(!groups.has(k))groups.set(k,{county:countyKey(normalize(row.county),1991),d,rows:[]});
  groups.get(k).rows.push(row);
 }
 if(groups.size!==7||ds.flatMap(d=>d.candidates).filter(c=>c.officialWinnerNotice?.source===assembly1991WinnerNoticePath).length!==26)fail();
 for(const g of groups.values()){const n=g.rows.length;if(g.d.partySeats.reduce((a,b)=>a+b,0)!==n||g.d.candidates.filter(c=>c.elected).length!==n||g.d.officialWinnerRoster?.count!==n||g.d.officialWinnerRoster?.source!==assembly1991WinnerNoticePath)fail();}
 const selected=[...groups.values()];
 for(const e of [out.all,...out.counties]){
  const gs=e===out.all?selected:selected.filter(g=>g.county===e.county);if(!gs.length)continue;
  const n=gs.reduce((s,g)=>s+g.rows.length,0),m=e.metrics.find(m=>m.label==='区域当选人姓名');
  if(!m||!Number.isInteger(m.complete)||m.complete+n>m.total||(e!==out.all&&m.complete!==0))fail();
  const disputed=gs.flatMap(g=>g.d.candidates.filter(c=>c.officialWinnerNotice?.genderConflict===true));m.complete+=n;e.officialWinnerNoticeEvidence={districts:gs.length,winners:n,genderFields:n-disputed.length,genderConflicts:disputed.length,recommendationFields:n,source:assembly1991WinnerNoticePath,completeCandidateRoster:false,originalImageReopenedByReviewer:false};if(disputed.length){e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';e.sourceConflictNote=[e.sourceConflictNote,'云林当选公告与登记公报性别异文：'+disputed.map(c=>normalize(c.name)).join('、')+'；保留两版，正式性别空值。'].filter(Boolean).join('；');}
  e.coverageNotes.push('首次当选公告印51、52、54页补录'+gs.length+'个区域选区'+n+'名当选者姓名、性别及党籍（正式推荐另由登记公报核对，号次仅来自参考表）；只计当选人姓名，不计完整候选票表、独立全区名录或历史边界。');
  if(gs.some(g=>g.county===countyKey(normalize("雲林縣"),1991)))e.coverageNotes.push("重读首次当选公告印51、52页：许恒慈与苏治洋的原印性别均为女，与登记公报一致；早期男值为转录误差。");
  e.verificationReports.push(assembly1991WinnerNoticePath);
 }
 return out;
}
async function assembly2005OfficialReturns(out,snapshot,read){
 const path='sources/history-expansion/national-assembly-2005-direct-returns.json';
 if(out.all.status==='conflict'||snapshot.electionDate!=='2005-05-14'||snapshot.electorate!=='party-list')return out;
 let proof;
 try{
  proof=await read(path);
  const bytes=new TextEncoder().encode(JSON.stringify(proof));
  const hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!=='377f80c9b32dceaa42da44739619411e3dbe36cb8d04a35e087d1d252657de29')throw Error('原件对账表版本不符');
 }catch{
  out.all.coverageNotes.push('2005 年中选会逐地区票表核验材料无法校验，保留待核。');
  return out;
 }
 const key=r=>r.county+'|'+r.town,rows=new Map(proof.rows.map(r=>[r[0]+'|'+r[1],r]));
 const labels=snapshot.lists.every(l=>proof.labels[l.number-1]===l.name);
 function same(r){
  const ref=rows.get(key(r));
  return labels&&ref&&proof.columns.slice(2,6).every((k,i)=>r[k]===ref[i+2])&&r.votes.length===12&&
   new Set(r.votes.map(v=>v.number)).size===12&&r.votes.every(v=>Number.isInteger(v.number)&&v.number>=1&&v.number<=12&&v.votes===ref[v.number+5]);
 }
 function mark(e,ok,n){
  e.verificationReports=[path,...e.verificationReports];
  if(!ok){
   e.status=e.verificationStatus=e.sourceState='conflict';
   e.sourceConflictReference=path;e.sourceConflictNote='2005 年名单票或地区投票统计与中选会原表不符。';
   return;
  }
  e.coverageNotes=e.coverageNotes.filter(x=>!x.startsWith('逐级票数与投票统计'));
  e.coverageNotes.push('已逐号核对中选会原表的 12 组名单票和四项投票统计，覆盖'+n+'个乡镇市区。历史界线另行核实。');
  if(e===out.all)e.coverageNotes.push('全国、县市及乡镇统计核实完成。正式当选人原图逐字核验另计。');
  else {
   e.verificationStatus='verified';e.sourceState='verified';
   e.evidenceDimensions={...(e.evidenceDimensions||{}),source:true,geography:true};
   e.verifiedFieldCount=16*(1+n);
   e.verificationSummary={passed:e.verifiedFieldCount,conflicts:0,unread:0,total:e.verifiedFieldCount};
  }
 }
 let ok=same(snapshot.national);
 snapshot.counties.forEach((p,i)=>{
  const towns=snapshot.towns.filter(t=>t.county===p.county);
  const match=same(p)&&towns.length===proof.rows.filter(r=>r[0]===p.county&&r[1]).length&&
   new Set(towns.map(key)).size===towns.length&&towns.every(same);
  mark(out.counties[i],match,towns.length);ok=ok&&match;
 });
 mark(out.all,ok,snapshot.towns.length);
 return out;
}
function assembly2005NominationCoverage(out,report,snapshot){
 const gs=report?.groups,t=report?.totals,sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),counts=[50,22,4,30,83,26,1,150,3,147,150,20];
 if(out.office!=='national-assembly'||out.year!==2005||report.year!==2005||gs?.length!==12||new Set(gs.map(g=>g.number)).size!==12||t?.finalCountReference!==686||t.finalRankVerified!==0||sum(gs,g=>g.nominees.length)!==686||sum(gs,g=>g.officialSeats)!==300)throw Error('2005代表提名档案范围不符');
 for(const g of gs){const ref=snapshot.lists.find(l=>l.number===g.number);if(!ref||g.name!==ref.name||g.finalCount!==counts[g.number-1]||g.nominees.length!==g.finalCount||g.officialSeats!==ref.seats||new Set(g.nominees.map(n=>n.correctedTextName)).size!==g.finalCount||g.nominees.some((n,i)=>!n.correctedTextName||n.provisionalOrder!==i+1||n.nominationRank!==null||n.personalVotes!==null||![true,null].includes(n.elected)||n.elected===true&&!ref.members.some(m=>m.name===n.correctedTextName&&m.announcementOrder===n.officialAnnouncementOrder)||n.elected===null&&n.officialAnnouncementOrder!==null)||g.nominees.filter(n=>n.elected===true).length!==g.exactAnnouncementMatches||g.unmatchedOfficialMembers.length+g.exactAnnouncementMatches!==g.officialSeats)throw Error('2005代表提名档案逐组对账不符：'+g.number);}
 const all=gs.flatMap(g=>g.nominees);if(t.exactAnnouncementMatches!==297||all.filter(n=>n.elected===true).length!==297||t.explicitFemaleMarkers!==178||all.filter(n=>n.femaleMarker==='女').length!==178||gs.find(g=>g.number===4).nominees.some(n=>n.correctedTextName==='王志豐')||gs.find(g=>g.number===11).nominees[70].correctedTextName!=='陳福誠'||!gs.find(g=>g.number===5).nominees.some(n=>n.nameAsExtracted==='葉是民'&&n.correctedTextName==='蔡是民'))throw Error('2005代表提名修正不符');
 const metric=out.all.metrics.find(m=>m.label==='完整提名名录及提名顺序');if(metric)metric.total=686;
 out.all.stagedNomination={nominees:686,groups:12,exactAnnouncementMatches:297,unmatchedOfficialMembers:3,explicitFemaleMarkers:178,finalRankVerified:0};
 if(out.all.rosterVerified){out.all.coverageNotes.push('此前公告前提名档案保留为历史证据；最终提名以正式公报686条和正式当选公告300人为准。');out.all.verificationReports.push('reports/assembly2005-final-nominations-integration.md');return out;}
 out.all.coverageNotes.push('已暂存12组686条公告前提名资料，人数与公报馆藏一致；297位与正式当选名录姓名完全相同，3处异文待原图核验，178条明确女性标记。公告前顺序不是最终提名顺序；不改变300名正式当选者，也不推定其他人落选。');
 out.all.verificationReports.push('sources/history-expansion/national-assembly-2005-nomination-text-staging.json');return out;
}
function provincialMiaoliTownReview(out,archive,snapshot,normalize=defaultNorm){
 const county=out.counties.find(c=>c.county===countyKey(normalize('苗栗縣'),out.year)),r=archive?.elections?.find(e=>e.year===out.year),sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
 if(!county||out.office!=='provincial-council'||archive.county!=='苗栗縣'||r?.towns?.length!==18||new Set(r.towns.map(t=>t.town)).size!==18||r.towns.some(t=>!Number.isSafeInteger(t.candidateVotes)||!Number.isSafeInteger(t.validVotes)||t.candidateVotes<0||t.candidateVotes>t.validVotes)||sum(r.towns,t=>t.candidateVotes)!==r.sums.candidateVotes||sum(r.towns,t=>t.validVotes)!==r.sums.validVotes)throw Error('苗栗省议员分乡核查范围错误');
 let note;
 if(out.year===1989){const d=snapshot.contests.find(c=>c.county==='苗栗縣'),c=d?.candidates.find(c=>c.number===3);if(!c||c.name!==r.candidate.name||c.votes!==r.candidate.countyVotesReference||r.sums.candidateVotes-c.votes!==50||r.sums.validVotes!==d.statistics.valid_votes||r.winnersCorroborated.length!==3||r.winnersCorroborated.some(n=>!d.candidates.some(c=>c.name===n&&c.elected)))throw Error('1989苗栗省议员候选人或总票对账错误');
  county.status='conflict';county.verificationStatus='conflict';county.sourceState='conflict';
  note='原苗栗县1989年新增18乡镇的有效票及林佾廷逐乡票二手资料（36格）：有效票合计248,185相符；逐乡候选人票67,694，既有县级67,644，差50票保留。《大湖乡志》另核3名当选者，论文姓名作林俞廷，保留异文；连续任职为二手线索。不补推其他候选人票或乡镇实投。';
 }else if(out.year===1994){const d=snapshot.contests.find(c=>c.electorate==='regional'&&normalize(c.county_name)===normalize('苗栗縣')),c=snapshot.candidacies.find(c=>c.contest_id===d?.contest_id&&Number(c.ballot_number)===6);
  if(!c||normalize(c.candidate_name)!==normalize(r.candidate.name)||c.votes!==r.sums.candidateVotes||r.towns.some(t=>{const p=snapshot.townProfiles.find(p=>p.contest_id===d.contest_id&&normalize(p.town)===normalize(t.town)),v=snapshot.rows.find(v=>v.level==='town'&&v.contest_id===d.contest_id&&Number(v.number)===6&&normalize(v.town)===normalize(t.town));return p?.valid_votes!==t.validVotes||v?.votes!==t.candidateVotes;}))throw Error('1994苗栗省议员36格核验错误');
  note='原苗栗县1994年林久翔18乡镇候选人票与有效票共36格另与学术资料相符，不计重复补填。';
 }else throw Error('苗栗省议员年份错误');
 for(const e of [county,out.all]){e.coverageNotes.push(note);e.verificationReports.push('sources/history-expansion/provincial-council-miaoli-1989-1994-town-review.json');}return out;
}
function assembly1996ProfileCoverage(out,review,snapshot,normalize=defaultNorm){
 const cs=review?.counties,ms=review?.minority,t=review?.totals;
 if(out.office!=='national-assembly'||out.year!==1996||review.year!==1996||cs?.length!==25||new Set(cs.map(c=>c.county)).size!==25||ms?.length!==2||t?.regionalCandidatesInConflict!==323||t.regionalIncumbentConflictCounties!==17)throw Error('1996代表资历核验范围错误');
 const roll=xs=>{const a=xs.filter(c=>c.elected);return {seats:a.length,male:a.filter(c=>c.gender==='男').length,female:a.filter(c=>c.gender==='女').length,incumbent:a.filter(c=>c.incumbent).length,nonIncumbent:a.filter(c=>c.incumbent===false).length};};
 const compare=(r,a)=>Object.keys(a).every(k=>r.mirror[k]===a[k]);
 for(const r of cs){const a=snapshot.regional.districts.filter(d=>d.county===r.county).flatMap(d=>d.candidates),e=out.counties.find(c=>c.county===countyKey(normalize(r.county),1996));
  if(!e||a.length!==r.candidates||!compare(r,roll(a))||['seats','male','female'].some(k=>r.nccu[k]!==r.mirror[k])||r.incumbentConflict!==(r.nccu.incumbent!==r.mirror.incumbent))throw Error('1996代表县级资历核验错误：'+r.county);
  e.verificationReports.push('sources/history-expansion/national-assembly-1996-nccu-elected-profile-review.json');e.coverageNotes.push('政大当选人资历汇总：席次及男女总数相符；现任数镜像 '+r.mirror.incumbent+'、政大 '+r.nccu.incumbent+'。'+(r.incumbentConflict?'两来源冲突，本县候选人现任标待核，不反推个人。':'汇总一致，不代表逐人原件核实。'));
  if(r.incumbentConflict){e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';}
 }
 for(const r of ms){const a=snapshot.minority.ballots.find(b=>b.ballot===r.ballot)?.candidates;if(!a||!compare(r,roll(a))||r.incumbentConflict!==(r.nccu.incumbent!==r.mirror.incumbent))throw Error('1996代表少数民族资历核验错误');}
 if(cs.filter(r=>r.incumbentConflict).length!==17||cs.filter(r=>r.incumbentConflict).reduce((n,r)=>n+r.candidates,0)!==323)throw Error('1996代表现任冲突数量错误');
 const ruling=snapshot.minority.genderAdjudication,person=snapshot.minority.ballots.find(b=>b.ballot==='mountain')?.candidates.find(c=>c.number===5);
 if(ruling){if(ruling.name!=='馮寶成'||ruling.before!=='女'||ruling.after!=='男'||ruling.number!==5||person?.name!==ruling.name||person.gender!==ruling.before||person.votes!==ruling.votes||ruling.verifiedCandidates!==12||ruling.verifiedElected!==6||ruling.nccuDownlinksWithoutData!==14)throw Error('1996代表山地性别裁定与原档不符');addArchiveReview(out.all,[{group:'identity',label:'少数民族当届公报性别核验',complete:12,total:12},{group:'core',label:'少数民族政大逐人得票核验',complete:12,total:12},{group:'identity',label:'少数民族政大当选标记核验',complete:6,total:6}],'冯宝成原镜像女，公报与政大均为男，正式采用男；山地候选人5男、当选3男。原值、出处及哈希保留。政大14个地方链接返回无资料，不能推定为零。山地现任冲突仍待核。',[ruling.evidence,ruling.candidateComparison]);}
 out.all.verificationReports.push('sources/history-expansion/national-assembly-1996-nccu-elected-profile-review.json');out.all.coverageNotes.push('政大25县市当选席次及男女合计全部相符；县级现任当选人数合计镜像4、政大45，17县市323名候选人涉及来源冲突。山地少数民族5名候选人另有现任冲突，原始值保留、展示待核。政大福建省、侨选现任汇总另有内部不闭合，不能由合计反推个人。');
 return out;
}
const assembly1996RegistrationPath='reports/research-handoffs/20261207-assembly96-registration-285-290.json';
function appendAssembly1996RegistrationReview(out,regional,winners,proof,norm=defaultNorm){
 const fail=m=>{throw Error('1996代表登记名录核验：'+m)}, seen=new Set(), by=new Map();
 if(out.office!=='national-assembly'||out.year!==1996||proof?.office!==out.office||proof.date!=='1996-03-23'||proof.rows?.length!==196||proof.counties?.length!==16||proof.winnerKeys?.length!==33)fail('范围');
 for(const a of proof.rows){const d=regional.districts.find(d=>d.code===a.code),c=d?.candidates.find(c=>c.number===a.number),k=a.code+':'+a.number;
  if(!c||seen.has(k)||c.name!==a.name||c.gender!==a.gender||c.party!==a.mirror_party||c.votes!==a.mirror_votes||c.elected!==a.mirror_elected||!a.source.startsWith('https://')||!(/^[a-f0-9]{64}$/).test(a.sha256)||a.page!==1||(a.pr===290&&c.elected))fail(k);
  seen.add(k);const z=by.get(d.county)||[];z.push(a);by.set(d.county,z);
 }
 if(winners?.regionalWinners?.length!==33)fail('既有当选名录');
 for(const a of proof.winnerKeys){const d=regional.districts.find(d=>d.code===a.code),c=d?.candidates.find(c=>c.number===a.number),k=a.code+':'+a.number,w=winners.regionalWinners.find(w=>Number(w.district)===Number(a.code.slice(-2))&&w.name===a.name);
  if(!c||d.county!=='臺北縣'||seen.has(k)||!c.elected||c.name!==a.name||c.votes!==a.votes||c.gender!==a.gender||!w||w.votes!==a.votes||w.gender!==a.gender)fail(k);
  seen.add(k);
 }
 if(seen.size!==229||by.size!==16||new Set(proof.rows.map(a=>a.code)).size!==35||new Set(proof.counties.map(a=>a.county)).size!==16)fail('逐键覆盖');
 const metric=(label,complete,total)=>({group:'identity',label,complete,total});
 for(const a of proof.counties){const ds=regional.districts.filter(d=>d.county===a.county),cs=ds.flatMap(d=>d.candidates),e=out.counties.find(e=>e.county===countyKey(norm(a.county),1996)),part=by.get(a.county);
  if(!e||!part||cs.length!==a.count||part.length!==a.registrationRows||a.previousWinners!==(a.county==='臺北縣'?33:0)||a.registrationRows+a.previousWinners!==a.count||ds.map(d=>d.code).join()!==a.districts.join()||ds.some(d=>d.candidates.some(c=>!seen.has(d.code+':'+c.number))))fail(a.county);
  e.rosterVerified=true;e.rosterCountVerified=true;e.evidenceDimensions={...(e.evidenceDimensions||{}),roster:true};
  addArchiveReview(e,[metric('独立登记及既有当选名录成员核验',a.count,a.count)],'当届登记原件转录与当前姓名、号次逐键相符；原台北县另复用既有33名当选人。仅名录成员核验，不认证完整票表、现任、推荐或历史边界；宜兰张庆文性别异文继续保留。',[assembly1996RegistrationPath],{title:'1996年当届登记名录核验',headers:['选区代码','号次','姓名','原印性别','原印党栏'],rows:part.map(a=>[a.code,a.number,norm(a.name),a.gender,a.printed_party==null?'原印空白':norm(a.printed_party)]),links:[...new Set(part.map(a=>a.source))].map((s,i)=>['登记公报 '+(i+1),s])});
 }
 addArchiveReview(out.all,[metric('本批16县市独立名录成员核验',229,229)],'六批登记196人及原台北县既有33名当选人逐键对账；仅16县市，未认证全域、少数民族或旧制名单。',[assembly1996RegistrationPath]);return out;
}
const assembly96AdditionalRosterPath='reports/research-handoffs/20261207-assembly96-four-additional-rosters.json';
function appendAssembly96AdditionalRosters(out,regional,proof,norm=defaultNorm){
 const fail=()=>{throw Error('1996代表追加独立名录核验错误')},expected={'臺東縣':5,'花蓮縣':7,'彰化縣':25,'臺南縣':18,'臺北市':50,'高雄市':29,'屏東縣':16,'臺南市':15};
 if(out.office!=='national-assembly'||out.year!==1996||proof?.schemaVersion!==1||proof.office!==out.office||proof.date!=='1996-03-23'||proof.rows?.length!==165||proof.counties?.length!==8||new Set(proof.counties.map(x=>x.county)).size!==8)fail();
 const seen=new Set(),accepted=[];
 for(const x of proof.counties){const ds=regional.districts.filter(d=>d.county===x.county),actual=ds.flatMap(d=>d.candidates.map(c=>({...c,code:d.code}))),part=proof.rows.filter(r=>ds.some(d=>d.code===r.code)),e=out.counties.find(e=>e.county===countyKey(norm(x.county),1996));
  if(!e||expected[x.county]!==x.count||actual.length!==x.count||part.length!==x.count)fail();
  for(const r of part){const k=r.code+':'+r.number,c=actual.find(x=>x.code===r.code&&x.number===r.number);const v=r.nameReview,variant=r.code==='03|021|02'&&r.number===5&&r.name==='李金憶'&&r.canonicalName==='李金億'&&v?.status==='same-person-variant-retain-original'&&v.checked==='2026-12-07'&&v.votes===18248&&v.elected===true&&c?.votes===v.votes&&c.elected===true&&v.sources?.nccu==="https://vote.nccu.edu.tw/cec/vote3.asp?pass1=K9AA%3EI8888888888iii%28%28"&&v.sources?.archive==="https://aa.archives.gov.tw/ELK/AllOwnFileResult?DisplayNumber=20&PageNow=1&fullpath=A100000000A%2F0088%2F525%2F1%2F1-21%2F187"&&v.sources?.advocacy==="https://taiwan.yam.org.tw/womenweb/w_union/wp_support.htm"&&v.sources?.news==="https://groups.google.com/g/alt.chinese.text.big5/c/lSK5zTIJ91g"&&v.sources?.culture==="https://tcmb.culture.tw/zh-tw/detail?id=614516&indexCode=Culture_Media";if(!c||seen.has(k)||c.name!==(variant?r.canonicalName:r.name)||r.nameReview&&!variant||c.gender!==r.gender||r.printedParty!==null&&r.printedParty!==c.party||!/^https:\/\/bulletin\.cec\.gov\.tw\//.test(r.source)||!/^[a-f0-9]{64}$/.test(r.sha256)||r.page!==1)fail();seen.add(k);}
  accepted.push({e,part});
 }
 if(seen.size!==165||proof.rows.filter(r=>r.nameReview).length!==1||proof.rows.filter(r=>r.nonPartyText!==undefined).length!==1||!proof.rows.some(r=>r.code==='01|000|02'&&r.number===5&&r.name==='楊厚任'&&r.nonPartyText==='電視節目主持人'&&r.printedParty===null))fail();
 for(const {e,part} of accepted){e.rosterVerified=true;e.rosterCountVerified=true;e.evidenceDimensions={...(e.evidenceDimensions||{}),roster:true};addArchiveReview(e,[{group:'identity',label:'当届独立登记名录逐号核验',complete:part.length,total:part.length}],'姓名、号次、性别与原始名录相符；原印推荐空白和非政党文字保留，不认证当届现任、全量来源或历史边界。',[assembly96AdditionalRosterPath],{title:'1996年追加独立登记名录',headers:['选区代码','号次','姓名','原印性别','原印推荐'],rows:part.map(r=>[r.code,r.number,r.nameReview?norm(r.canonicalName)+'（公报原印 '+norm(r.name)+'）':norm(r.name),r.gender,r.nonPartyText?'非政党原文：'+norm(r.nonPartyText):r.printedParty===null?'原印空白':norm(r.printedParty)]),links:[...new Set(part.map(r=>r.source))].map((u,i)=>['公报 '+(i+1),u])});}
 addArchiveReview(out.all,[{group:'identity',label:'追加八县市独立登记名录',complete:165,total:165}],'仅核验八县市区域候选成员；原台南市一处异文经政大、当届报道及档案索引交叉核对后认定同人，不提升全国独立名录。',[assembly96AdditionalRosterPath]);return out;
}
function assembly1996IncumbentEvidence(out,regional,proofs,norm=defaultNorm){
 const A=typeof module!=='undefined'&&module.exports?require('./history-assembly-1996.js'):root.HistoryAssembly1996;
 const bs=A.bulletinIdentityReview(regional,proofs),rs=A.incumbentAdjudications(regional,proofs),rows=[...rs].map(([k,v])=>{const [code,num]=k.split(':'),d=regional.districts.find(d=>d.code===code),c=d.candidates.find(c=>c.number===Number(num));return {county:countyKey(norm(d.county),1996),name:norm(c.name),district:norm(d.district),number:c.number,elected:c.elected,...v}});
 const checked=[...bs].map(([k,v])=>{const [code,num]=k.split(':'),d=regional.districts.find(d=>d.code===code),c=d.candidates.find(c=>c.number===Number(num));return {county:countyKey(norm(d.county),1996),district:norm(d.district),number:c.number,name:norm(c.name),party:norm(c.party),...v}});
 for(const e of [out.all,...out.counties.filter(e=>checked.some(r=>r.county===e.county))]){const part=checked.filter(r=>e===out.all||e.county===r.county),exact=part.filter(r=>!r.bulletin_name_variant),party=part.filter(r=>r.bulletin_recommendation_verified);addArchiveReview(e,[{group:'identity',label:'本批当届公报名录姓名号次相符',complete:exact.length,total:part.length},{group:'identity',label:'本批公报登记性别原值相符',complete:exact.length,total:part.length},{group:'identity',label:'本批公报推荐与结果及政大一致',complete:party.length,total:part.length}],'公报原印空白不当作明确无党籍；徐志仁公报及结果表为新党、政大为民进党，保留现用新党与异文；李金亿公报为李金忆，保留现用姓名。并非正式结果公告。',A.incumbentEvidencePaths.slice(0,9),{title:'1996年彰化及原台南县市公报名录核验',headers:['选区','号次','结果姓名','公报姓名','公报性别','结果政党','公报推荐','政大推荐异文'],rows:part.map(r=>[r.district,r.number,r.name,norm(r.bulletin_name),r.bulletin_gender,r.party,r.bulletin_party==null?'原印空白':norm(r.bulletin_party),r.nccu_party_variant?norm(r.nccu_party_variant):'—']),links:[...new Set(part.map(r=>r.bulletin_source))].map((s,i)=>['公报 '+(i+1),s])});}
 const groups=[out.all,...out.counties.filter(e=>rows.some(r=>r.county===e.county))];
 for(const e of groups){const part=rows.filter(r=>e===out.all||r.county===e.county);
  addArchiveReview(e,[{group:'identity',label:'现任冲突逐人裁定',complete:part.length,total:part.length}],'本批逐人证据确认 '+part.length+' 名当届现任，原镜像否值留档。其他候选人仍按原冲突处理，不由汇总差额反推。',[...new Set([...A.incumbentEvidencePaths.slice(0,9),...part.map(r=>r.incumbent_evidence_path).filter(Boolean)])],{title:'1996年现任身份逐人裁定',headers:['选区','号次','姓名','原值','裁定','证据'],rows:part.map(r=>[r.district,r.number,r.name,'否','是',norm(r.incumbent_evidence)]),links:[...new Map(part.flatMap(r=>[[r.incumbent_source,['当届公报',r.incumbent_source]],...(r.incumbent_additional_source?[[r.incumbent_additional_source,['任期交叉证据',r.incumbent_additional_source]]]:[])])).values()]});
 }
 const neg=A.nonIncumbentAdjudications(regional,proofs);if(neg.size){const e=out.counties.find(v=>v.county===countyKey(norm('臺南市'),1996));if(!e||![1,2,3,4,5].includes(neg.size))throw Error('1996台南非现任覆盖范围错误');const meta=neg.get('03|021|01:4');for(const target of [e,out.all])addArchiveReview(target,[{group:'identity',label:'首次参选逐人证据裁定',complete:1,total:1}],'当届公报、总统府履历及本人和同届国代首次参选回述确认赖清德非现任；原台南市其余现任冲突不受影响。',[A.incumbentEvidencePaths[5]],{title:'1996年原台南市非现任逐人裁定',headers:['选区','号次','姓名','原镜像','裁定','证据'],rows:[[norm('臺南市第一選區'),4,norm('賴清德'),'否','否',meta.incumbent_evidence]],links:[['总统府简介',meta.incumbent_source],['首次参选回述',meta.incumbent_additional_source]]});}
 if(neg.has('03|011|01:1')){const e=out.counties.find(v=>v.county===countyKey(norm('臺南縣'),1996));if(!e||![2,3,4,5].includes(neg.size))throw Error('1996台南县非现任覆盖范围错误');const meta=neg.get('03|011|01:1');for(const target of [e,out.all])addArchiveReview(target,[{group:'identity',label:'首次参选逐人证据裁定（原台南县）',complete:1,total:1}],'当届公报及本人两次独立公开回述，确认翁章梁非现任；其余现任冲突保留。',[A.incumbentEvidencePaths[6]],{title:'1996年原台南县非现任逐人裁定',headers:['选区','号次','姓名','原镜像','裁定','证据'],rows:[[norm('臺南縣第一選區'),1,norm('翁章梁'),'否','否',meta.incumbent_evidence]],links:[['首次参选回述一',meta.incumbent_source],['首次参选回述二',meta.incumbent_additional_source]]});}
 if(neg.has('03|006|03:2')){const e=out.counties.find(v=>v.county===countyKey(norm('臺中縣'),1996));if(!e||![3,4,5].includes(neg.size))throw Error('1996台中县非现任覆盖范围错误');const meta=neg.get('03|006|03:2');for(const target of [e,out.all])addArchiveReview(target,[{group:'identity',label:'首次参选逐人证据裁定（原台中县）',complete:1,total:1}],'当届公报、本人与当年招募者独立回述、官方履历及政大逐人N确认邱太三非现任；其余现任冲突保留。',[A.incumbentEvidencePaths[7]],{title:'1996年原台中县非现任逐人裁定',headers:['选区','号次','姓名','原镜像','裁定','证据'],rows:[[norm('臺中縣第三選區'),2,norm('邱太三'),'否','否',meta.incumbent_evidence]],links:[['首次参选回述',meta.incumbent_source],['当年招募者回述',meta.incumbent_additional_source]]});}
 if(neg.has('03|013|01:4')){const e=out.counties.find(v=>v.county===countyKey(norm('屏東縣'),1996));if(!e||![4,5].includes(neg.size))throw Error('1996屏东县非现任覆盖范围错误');const meta=neg.get('03|013|01:4');for(const target of [e,out.all])addArchiveReview(target,[{group:'identity',label:'首次参选逐人证据裁定（屏东县）',complete:1,total:1}],'当届公报、本人首次参选最高票回述、2002年专访及政大逐人N确认邱议莹非现任；1991年法定年龄只作旁证。其余现任冲突保留。',[A.incumbentEvidencePaths[8]],{title:'1996年屏东县非现任逐人裁定',headers:['选区','号次','姓名','原镜像','裁定','证据'],rows:[[norm('屏東縣第一選區'),4,norm('邱議瑩'),'否','否',meta.incumbent_evidence]],links:[['首次参选回述',meta.incumbent_source],['2002年专访',meta.incumbent_additional_source]]});}
 if(neg.has('02|000|01:3')){
  const e=out.counties.find(v=>v.county===countyKey(norm('高雄市'),1996)),meta=neg.get('02|000|01:3');
  if(!e||neg.size!==5)throw Error('1996原高雄市任期覆盖范围错误');
  for(const target of [e,out.all])addArchiveReview(target,[{group:'identity',label:'任期逐人核对（原高雄市）',complete:1,total:1}],
   '李昆泽当届为非现任，其他待核身份保留。',[A.incumbentEvidencePaths[9]],{title:'1996 年原高雄市任期核对',headers:['选区','号次','姓名','裁定','证据'],
   rows:[['北区',3,norm('李昆澤'),'非现任',meta.incumbent_evidence]],links:[['公开履历',meta.incumbent_source],['任期报道',meta.incumbent_additional_source]]});
 }
 const city=A.taipeiIncumbencyReview(regional);if(city.size){const e=out.counties.find(e=>e.county===countyKey(norm('臺北市'),1996)),count=[...city.values()].filter(x=>x.value===null).length;if(!e||count!==5)throw Error('台北市现任核验覆盖范围错误');e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';for(const target of [e,out.all]){addArchiveReview(target,[{group:'identity',label:'台北市现任身份差异逐人核验',complete:4,total:9}],'台北市两源当选现任汇总相同不代表逐人相符；三项原否裁定为是，庄胜荣原是裁定为否（公开任期履历与政大逐人项交叉核验），五项反向冲突仍待核，刘正文原是获得补证。不推定全县候选现任已核。',['sources/history-expansion/research/1996-assembly-taipei-city-incumbency/evidence.json','sources/history-expansion/research/1996-assembly-taipei-city-incumbency/followup-20261208.json']);}}
 return out;
}
function provincialTermReview(out,review,snapshot,normalize=defaultNorm){
 const y=out.year,r=review?.elections?.find(e=>e.year===y),p=review?.priorTerms?.find(t=>t.targetDate.startsWith(String(y))),t=review?.totals;
 if(out.office!=='provincial-council'||![1989,1994].includes(y)||review.office!=='provincial-council'||!p||p.originalElected.length!==77||new Set(p.originalElected).size!==77||!r||t.activeMatches1989!==47||t.conflicts1994!==12)throw Error('省议员任期核查范围错误');
 const active=new Set(p.originalElected.filter(n=>!p.departures.some(d=>d.name===n)).concat(p.entries.map(d=>d.name)));
 if(active.size!==p.activeReferenceCount||active.size!==(y===1989?74:66)||r.rosterMatches.length!==(y===1989?48:46))throw Error('省议员任期名录对账错误');
 const nm=x=>normalize(String(x??'')),key=x=>countyKey(nm(x),y);
 for(const row of r.rosterMatches){
  let c;
  if(y===1989)c=snapshot.contests.find(d=>d.district===row.district&&d.county===row.county)?.candidates.find(c=>c.number===row.number&&c.name===row.name);
  else{const d=snapshot.contests.find(d=>d.source_code===row.code);c=snapshot.candidacies.find(c=>c.contest_id===d?.contest_id&&Number(c.ballot_number)===row.number&&nm(c.candidate_name)===nm(row.name));}
  if(!c||(y===1989?c.incumbent:['original-bulletin-adjudicated','continuous-service-adjudicated'].includes(c.incumbent_verification)?c.incumbent_source_variant:c.incumbent_at_election)!==row.rawIncumbent||active.has(row.name)!==row.incumbencyReference||row.officialPollingDateVerified!==false)throw Error('省议员现任线索未与候选人原档匹配：'+row.name);
 }
 const pending=r.rosterMatches.filter(c=>y===1994&&c.conflict);
 if(y===1994&&(pending.length!==12||pending.some(c=>c.rawIncumbent!==false||c.incumbencyReference!==true)||pending.filter(c=>c.priorServiceCorroboration.length).length!==10))throw Error('1994现任冲突数不符');
 for(const e of [out.all,...out.counties]){
  const rows=e===out.all?r.rosterMatches:r.rosterMatches.filter(c=>c.county&&key(c.county)===e.county),resolved=x=>y===1994&&snapshot.candidacies.some(c=>c.contest_id==='provincial-council:1994:regional:'+x.code&&Number(c.ballot_number)===x.number&&nm(c.candidate_name)===nm(x.name)&&['original-bulletin-adjudicated','continuous-service-adjudicated'].includes(c.incumbent_verification)&&c.incumbent_at_election===true),c=rows.filter(r=>r.conflict&&!resolved(r)),present=rows.filter(r=>r.incumbencyReference).length,former=rows.filter(r=>!r.incumbencyReference).length;
  if(y===1989){const women=(e===out.all?r.priorGenderEvidence:r.priorGenderEvidence.filter(c=>c.county&&key(c.county)===e.county)).length;e.coverageNotes.push('上届任期名录及已知异动：现任线索 '+present+' 人、曾任但投票前离任线索 '+former+' 人；上届女性学术身份线索 '+women+' 人。未核当届原件，不将未匹配者标为非现任。');}
  else {e.coverageNotes.push('1989当选名录与任内异动对照：可能现任 '+present+' 人，其中未裁定的原始非现任标记冲突 '+c.length+' 人；已据当届公报'+(snapshot.continuityAdjudications?.some(a=>rows.some(r=>a.id==='provincial-council:1994:regional:'+r.code+':'+r.number))?'或连续任职史料':'')+'裁定 '+rows.filter(resolved).length+' 人；其余冲突项显示待核，不反推最终身份。');if(c.length){e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';const m=e.metrics.find(m=>m.label==='候选人现任');if(m)m.complete=Math.max(0,m.complete-c.length);}}
  if(y===1994&&snapshot.continuityAdjudications){const fixes=snapshot.continuityAdjudications.filter(a=>e===out.all||rows.some(r=>a.id==='provincial-council:1994:regional:'+r.code+':'+r.number));if(fixes.length)addArchiveReview(e,[{group:'identity',label:'连续任职史料裁定现任',complete:fixes.length,total:fixes.length}],'连续任职史料和同人当届公报、既有当选名录互证；保留原现任异文，不改票数或其他候选人。',["reports/research-handoffs/20261227-provincial1994-two-continuity-adjudications.json"],e===out.all?null:{title:'连续任职史料裁定',headers:['候选人','投票日现任'],rows:fixes.map(a=>[nm(a.name),'是']),links:fixes.map(a=>[nm(a.name)+'任职证据',a.source])});}
  e.verificationReports.push('sources/history-expansion/provincial-council-1989-1994-incumbency-review.json');
 }
 return out;
}

const penghuLaterReviewPath='sources/history-expansion/research/1993-1994-penghu-period-crosschecks/evidence.json',assemblyEastBulletinPath='sources/history-expansion/research/1991-assembly-east-islands-bulletins/evidence.json',assemblyCentralBulletinPath='sources/history-expansion/research/1991-assembly-keelung-hsinchu-chiayi-bulletins/evidence.json';
const assembly1991BulletinStagePaths=["sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json","sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json","sources/history-expansion/national-assembly-1991-central-four-counties-secondary-staging.json"];
function addArchiveReview(e,metrics,note,paths,section=null){
 e.metrics.push(...metrics);e.coverageNotes.push(note);e.verificationReports=[...new Set([...(e.verificationReports||[]),...paths])];
 if(section)e.centralEarlySections=[...(e.centralEarlySections||[]),section];
}


const assembly1996NccuTownPath='reports/history-expansion-1996-assembly-nccu-town-verification.json',provincial1989HsinchuPath='sources/history-expansion/provincial-council-1989-hsinchu-city-reporting.json';
function appendAssembly1996NccuTownReview(out,proof,raw,norm=defaultNorm){
 const fail=()=>{throw Error('1996代表政大分乡票核验档案不符')};
 const groups=proof?.districts,missing=proof?.unprinted,ds=raw?.districts,tot=proof?.totals,seen=new Set(),absent=new Set(),key=(code,town,n)=>[code,town,n].join('/');
 if(out.office!=='national-assembly'||out.year!==1996||proof?.schemaVersion!==1||proof.year!==1996||proof.office!==out.office||groups?.length!==56||ds?.length!==56||new Set(groups.map(g=>g.code)).size!==56||missing?.length!==3||tot?.districts!==56||tot?.towns!==369||tot?.printedCells!==2726||tot?.unprintedCells!==3)fail();
 for(const x of missing){
  const d=ds.find(d=>d.code===x.districtCode),t=d?.towns.find(t=>t.code===x.townCode),c=d?.candidates.find(c=>c.number===x.number),k=key(x.districtCode,x.townCode,x.number);
  if(!t||!c||c.name!==x.name||d.county!=='屏東縣'||x.value!==null||x.status!=='not_printed_in_either_source'||t.votes.some(v=>v.number===x.number)||absent.has(k))fail();absent.add(k);
 }
 const counters=new Map();let n=0,nt=0;
 for(const g of groups){
  const d=ds.find(d=>d.code===g.code);if(!d||!g.url.startsWith('https://vote.nccu.edu.tw/')||!(/^[a-f0-9]{64}$/).test(g.sha256)||![89,90,91].includes(g.sourcePR)||g.cells?.length!==g.expectedCells)fail();
  for(const [tc,num,v] of g.cells){
   const k=key(g.code,tc,num),t=d.towns.find(t=>t.code===tc);
   if(!t||!Number.isSafeInteger(v)||v<0||!d.candidates.some(c=>c.number===num)||t.votes.find(x=>x.number===num)?.votes!==v||seen.has(k)||absent.has(k))fail();seen.add(k);
  }
  for(const t of d.towns)for(const c of d.candidates){const k=key(g.code,t.code,c.number);if(!seen.has(k)&&!absent.has(k))fail();}
  const missingCount=missing.filter(x=>x.districtCode===g.code).length;
  if(g.cells.length+missingCount!==d.towns.length*d.candidates.length||g.cells.length!==d.towns.reduce((s,t)=>s+t.votes.length,0))fail();
  const k=countyKey(norm(d.county),1996),v=counters.get(k)||{groups:[],towns:0,printed:0,missing:0};
  v.groups.push({g,d,missingCount});v.towns+=d.towns.length;v.printed+=g.cells.length;v.missing+=missingCount;counters.set(k,v);n+=g.cells.length;nt+=d.towns.length;
 }
 if(n!==2726||nt!==369||absent.size!==3||seen.size!==2726||counters.size!==25||proof.verifiedTownNameJoins?.length!==3)fail();
 const metric=(complete,total)=>({group:'geography',label:'政大逐乡候选票刊载值独立核验',complete,total,auditField:'regional_town_printed_vote_verification',auditState:'unverified'});
 for(const e of out.counties){
  const v=counters.get(e.county);if(!v)fail();
  e.nccuTownVoteVerification={districts:v.groups.length,towns:v.towns,printedCells:v.printed,unprintedCells:v.missing};
  const rows=v.groups.map(({g,d,missingCount})=>[norm(d.district),d.towns.length,g.cells.length,missingCount]);
  addArchiveReview(e,[metric(v.printed,v.printed+v.missing)],'政大逐乡票与中选会资料镜像按选区、乡镇编码及候选号次对账：'+v.groups.length+'区、'+v.towns+'个报告地区、'+v.printed+'个已刊票格一致。'+(v.missing?'另有'+v.missing+'格双方未刊，独立核验仍待补；不当作原印0。':'')+'不重复增加现有得票；不代表法定范围、投票统计或历史边界已核。',[assembly1996NccuTownPath],{title:'1996年政大逐乡候选票独立核验',headers:['选区','报告地区','一致票格','双方未刊'],rows,links:v.groups.map(({g,d})=>[norm(d.district)+'政大逐乡票',g.url])});
 }
 out.all.nccuTownVoteVerification={districts:56,towns:369,printedCells:n,unprintedCells:absent.size};
 addArchiveReview(out.all,[metric(n,n+absent.size)],'区域56区369个报告地区，政大已刊2726格与中选会资料镜像逐项一致；屏东3格两来源未刊，独立核验保留空值，不按原印零票处理。头份镇、阿里山乡、三地门乡采用投票日名称；既有地名映射另有出处佐证，不能代替历史测绘边界。',[assembly1996NccuTownPath]);
 return out;
}

const mayorTainan1989NamePath='sources/history-expansion/research/20261209-mayor-1989-name-variants/evidence.json';
function adjudicateTainanMayor1989Name(raw,proof){
 const fail=()=>{throw Error('1989原台南县长姓名裁定证据不符')},r=proof?.records?.find(x=>x.taskId==='aa0dde83bccce5722e07e6f7'),d=raw?.contests?.find(x=>x.county==='臺南縣');
 const hits=d?.candidates?.filter(x=>x.name==='李宗潘'&&x.votes===234237),variants=raw?.conflicts?.filter(x=>x.county==='臺南縣'&&x.candidate==='李宗潘'&&x.otherName==='李宗藩'&&x.votes===234237&&x.decision===null);
 if(raw?.year!==1989||raw.office!=='mayor'||proof?.electionDate!=='1989-12-02'||proof.office!=='mayor'||r?.existingName!=='李宗潘'||r.proposedName!=='李宗藩'||r.candidateVotesAnchor!==234237||r.status!=='recommend_adoption_name_only'||hits?.length!==1||variants?.length!==1||!r.readings.some(x=>x.source==='cec'&&x.name==='李宗藩')||!r.readings.some(x=>x.source==='nccu'&&x.name==='李宗藩'&&x.votes===234237)||!proof.sources?.cec?.url?.startsWith('https://web.cec.gov.tw/')||!proof.sources?.nccu?.url?.startsWith('https://jestw.nccu.edu.tw/'))fail();
 const candidate=hits[0];
 return {...raw,contests:raw.contests.map(c=>c===d?{...d,candidates:d.candidates.map(x=>x===candidate?{...x,name:r.proposedName,prior_name:candidate.name,source_review:mayorTainan1989NamePath}:x)}:c),conflicts:raw.conflicts.filter(x=>!variants.includes(x))};
}
const mayorHsinchuAdjudicationsPath='sources/history-expansion/mayor-hsinchu-1989-1993-adjudications.json';
function adjudicateHsinchuMayor1989(raw,proof){
 const fail=()=>{throw Error('1989新竹市长原表裁定档案不符')},rs=proof?.candidates?.filter(x=>x.year===1989),stats=proof?.profiles?.find(x=>x.year===1989),d=raw?.contests?.find(x=>x.county==='新竹市');
 if(raw?.year!==1989||raw.office!=='mayor'||proof?.schemaVersion!==1||proof.office!=='mayor'||proof.county!=='新竹市'||rs?.length!==4||d?.candidates?.length!==4||stats?.registered_voters!==198937||stats.ballots_cast!==139340||stats.valid_votes!==135070||stats.invalid_votes!==4270||stats.valid_votes+stats.invalid_votes!==stats.ballots_cast||stats.ballots_cast>stats.registered_voters||rs.reduce((n,x)=>n+x.votes,0)!==stats.valid_votes||rs.filter(x=>x.elected===true).length!==1||rs.filter(x=>x.recommendation!==null).length!==2||proof.scans?.length!==7||proof.scans.some(x=>!(/^[a-f0-9]{64}$/).test(x.sha256)||!x.url.startsWith('https://dcm.s3.hicloud.net.tw/')))fail();
 const expected=[['施性融',42897,'男','民主進步黨',false],['施姬美',12744,'女',null,false],['林聖崇',2973,'男',null,false],['童勝男',76456,'男','中國國民黨',true]],patched=[];
 for(const [i,x] of rs.entries()){
  const old=d.candidates.find(c=>c.name===x.name&&c.votes===x.votes);
  if(!old||x.number!==i+1||JSON.stringify([x.name,x.votes,x.gender,x.recommendation,x.elected])!==JSON.stringify(expected[i])||x.incumbentEvidence!==null||x.rosterPage!==877||x.resultPage!==879||old.number!=null&&old.number!==x.number||old.gender!=null&&old.gender!==x.gender||old.party!=null&&old.party!==x.recommendation||old.elected!=null&&old.elected!==x.elected||old.incumbent!==null)fail();
  patched.push({...old,number:x.number,gender:x.gender,party:x.recommendation,elected:x.elected,source_party_as_printed:x.printedRecommendation,source_review:mayorHsinchuAdjudicationsPath});
 }
 const {year,...profile}=stats;
 if(Object.keys(profile).some(k=>d[k]!=null&&d[k]!==profile[k]))fail();
 const variants=(raw.conflicts||[]).filter(x=>x.county==='新竹市'&&x.candidate==='施姬美'&&x.otherName==='莊姬美'&&x.votes===12744);if(variants.length!==1)fail();
 return {...raw,contests:raw.contests.map(x=>x===d?{...d,...profile,candidates:patched}:x),conflicts:raw.conflicts.filter(x=>!variants.includes(x))};
}
function appendHsinchuMayor1989Review(out,proof,norm=defaultNorm){
 const e=out.counties.find(x=>x.county==='新竹市'),xs=proof.candidates.filter(x=>x.year===1989),st=proof.profiles.find(x=>x.year===1989);
 if(!e||e.candidates!==4)throw Error('1989新竹市长覆盖范围错误');
 const m=(group,label,complete,total)=>({group,label,complete,total}),links=[877,878,879].map(n=>['市志第'+n+'页',proof.scans.find(x=>x.printed_page===n).url]);
 for(const v of [out.all,e])addArchiveReview(v,[m('identity','新竹市志登记号次及性别',4,4),m('identity','新竹市志明确推荐',2,4),m('core','新竹市志明确候选人当选或落选',4,4),m('statistics','新竹市志完整市级投票统计',1,1)],'1989新竹市志转录选务实录：4人号次及性别、2明确推荐、3明确落选；另补有效135,070、无效4,270。选举人数及实投与既有选委会统计相符。施姬美由市志转录的当届登记及结果两表同向支持，裁定采用该姓名；原二手异文莊姬美保留于原始档，不再计作未裁定冲突。两空白推荐栏及现任身份不推断；投票率按139,340／198,937复算，市志正文误引选举人数占人口比例。',[mayorHsinchuAdjudicationsPath],v===e?{title:'1989年新竹市长候选人及市级投票统计',headers:['号次','姓名','性别','原印推荐栏','得票','当选'],rows:xs.map(x=>[x.number,norm(x.name),x.gender,x.printedRecommendation?norm(x.printedRecommendation):'原印空白（待核）',x.votes,x.elected?'是':'否']),links}:null);
 e.centralEarlySections.push({title:'1989年新竹市长四项投票统计',headers:['选举人数','投票人数','有效票','无效票'],rows:[[st.registered_voters,st.ballots_cast,st.valid_votes,st.invalid_votes]],links});
 return out;
}

function appendProvincial1989HsinchuReview(out,proof,raw,norm=defaultNorm){
 const fail=()=>{throw Error('1989新竹市省议员地方票核验档案不符')};
 const e=out.counties.find(x=>x.county==='新竹市'),gs=proof?.groups,src=proof?.sources,fs=Object.keys(fields),sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
 if(!e||out.year!==1989||out.office!=='provincial-council'||proof?.schemaVersion!==1||proof.year!==1989||proof.office!==out.office||proof.county!=='新竹市'||proof.pollingDate!=='1989-12-02'||gs?.length!==3||proof.scopeEvidence?.mountain_legal_scope!=='province_wide')fail();
 const expected=[[85391,3364,45941],[46,8],[26,20,19,13,7]],stats=[[198671,139193,134696,4497],[120,57,54,3],[165,93,85,8]],keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 for(const [i,g] of gs.entries()){
  const d=raw.contests.find(d=>d.district===g.legal_district),rs=g.votes,rsrc=src?.[g.stats_source_key];
  if(g.ballot!==['regional','plains-north','mountain'][i]||g.reporting_city!=='新竹市'||g.geographic_role!==(i===0?'legal_regional_contest':'county_reporting_only')||!d||rs?.length!==expected[i].length||g.roster?.length!==rs.length||new Set(rs.map(x=>x.number)).size!==rs.length||!rsrc||!(/^[a-f0-9]{64}$/).test(rsrc.sha256)||!rsrc.url.startsWith('https://dcm.s3.hicloud.net.tw/')||keys.some((k,j)=>g.stats[k]!==stats[i][j]||g.stats[k]>d.statistics[k])||g.stats.valid_votes+g.stats.invalid_votes!==g.stats.ballots_cast||g.stats.ballots_cast>g.stats.registered_voters||sum(rs,x=>x.votes)!==g.stats.valid_votes)fail();
  for(const x of rs){const c=d.candidates.find(c=>c.number===x.number),ro=g.roster.find(c=>c.number===x.number),s=src[x.sourceKey];if(!c||!ro||c.name!==x.name||ro.name!==x.name||ro.gender!==x.gender||!['男','女'].includes(x.gender)||ro.official_polling_day_incumbent_verified!==false||x.votes!==expected[i][x.number-1]||x.votes>c.votes||!s||!(/^[a-f0-9]{64}$/).test(s.sha256)||s.printed_page!==x.printedPage||i===0&&(x.votes!==c.votes||x.printedElected!==c.elected||x.disposition!=='existing_votes_verified')||i!==0&&(x.printedElected!==null||x.disposition!=='new_reporting_vote'))fail();}
 }
 const m=(group,label,complete,total)=>({group,label,complete,total}),labels=['区域','平地少数民族北区','山地少数民族'],rows=gs.flatMap((g,i)=>g.votes.map(x=>[labels[i],x.number,norm(x.name),x.gender,x.votes,i===0?'已有票独立核验':'新收录地方票',norm(g.roster.find(c=>c.number===x.number).results_recommendation_as_printed??'原印空白（待核）')]));
 const note='新竹市志转录当届选务实录：新增两类少数民族市级7个候选票格及8项四项统计；平地北区有效54、山地有效85，候选票与实投、无效闭合。区域3人票数及统计另行核验，10条性别与推荐栏保存原文，未推定正式推荐或现任。山地为全省法定选区，不新增地方席次；同届三行政区票表尚未取得。';
 const links=['chronicle_868','chronicle_869','chronicle_870','chronicle_871'].map(k=>['市志第'+src[k].printed_page+'页',src[k].url]);
 for(const v of [out.all,e]){
  v.hsinchu1989MinorityReporting={voteCells:7,statisticsFields:8,regionalCrosschecks:3,genderEvidence:10};
  addArchiveReview(v,[m('geography','新竹市少数民族市级地方候选票格',7,7),m('statistics','新竹市少数民族市级投票统计字段',8,8),m('identity','新竹市志原印候选人性别',10,10)],note,[provincial1989HsinchuPath],v===e?{title:'1989年新竹市省议员候选人票（少数民族为地方报告）',headers:['票种','号次','候选人','性别','得票','核验说明','原印推荐栏'],rows,links}:null);
 }
 e.centralEarlySections.push({title:'1989年新竹市省议员投票统计',headers:['票种','选举人数','投票人数','有效票','无效票'],rows:gs.map((g,i)=>[labels[i],...keys.map(k=>g.stats[k])]),links});
 return out;
}

function appendProvincial1994Adjudications(out,snapshot,norm=defaultNorm){
 const ds=snapshot.identityAdjudications,local=snapshot.localMinorityReporting;
 if(!ds||!local)throw Error('1994省议员正式纠错档案未载入');
 const path='assets/history-provincial-council-1994-adjudications.json',m=(group,label,complete,total)=>({group,label,complete,total});
 for(const e of [out.all,...out.counties]){
  const xs=ds.filter(x=>e===out.all||snapshot.contests.some(c=>x.id.startsWith(c.contest_id+':')&&countyKey(norm(c.county_name),1994)===e.county));if(!xs.length)continue;
  addArchiveReview(e,[m('identity','当届公报裁定性别',xs.filter(x=>x.field==='gender').length,xs.filter(x=>x.field==='gender').length),m('identity','当届公报裁定现任',xs.filter(x=>x.field==='incumbent_at_election').length,xs.filter(x=>x.field==='incumbent_at_election').length)].filter(x=>x.total>0),'原镜像保留；正式运行数据采用当届公报裁定 '+xs.length+' 个身份字段，候选人和各层得票记录同步。',[path,...new Set(xs.map(x=>x.evidence))],{title:'1994年省议员当届公报身份纠错',headers:['候选人','字段','原值','裁定值','原件说明'],rows:xs.map(x=>[norm(x.name),x.field==='gender'?'性别':'现任',x.field==='gender'?x.oldValue:'否',x.field==='gender'?x.newValue:'是',norm(x.observation)]),links:[...new Map(xs.map(x=>[x.source,['当届公报第'+x.page+'页',x.source]])).values()]});
 }
 const e=out.counties.find(x=>x.county==='新竹市');if(!e)throw Error('1994新竹市档案范围错误');
 const note='新竹市志当届表3-10及市级汇总：三行政区平地北区6、山地15，共21个候选票格（含1个原印0）；票和分别173、131。表下注引上一届，依据章标题、候选号次及区域票核对当届，保留误引。选举人数、实投、无效票未取得；票和不替代正式有效票或分区席次。';
 const rows=local.cells.map(x=>[x.ballot==='plains-north'?'平地少数民族北区':'山地少数民族',norm(x.town),x.number,norm(x.name),x.votes,x.zeroStatus==='printed_zero'?'原印0':'原表']);
 for(const v of [e,out.all])addArchiveReview(v,[m('geography','新竹市少数民族原表分区候选票',21,21)],note,[path,local.sourceEvidence],v===e?{title:'1994年新竹市少数民族候选票（地方报告）',headers:['票种','行政区','号次','候选人','得票','说明'],rows,links:[['市志第874页',local.sources.city_chronicle_874.url],['市志第875页',local.sources.city_chronicle_875.url]]}:null);
 return out;
}

function appendAssembly1991Bulletins(out,a,b,stages,norm=defaultNorm){
 const fail=()=>{throw Error('1991代表十县市公报原件核验失败')},hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const ar=a?.records,br=b?.records,as=a?.sources,bs=b?.official_bulletins;
 if(out.office!=='national-assembly'||out.year!==1991||a?.schema_version!==1||b?.schema_version!==1||ar?.length!==37||br?.length!==40||Object.keys(as||{}).length!==7||Object.keys(bs||{}).length!==5||[...Object.values(as),...Object.values(bs)].some(x=>!hash(x.sha256)||!x.url.startsWith('https://'))||stages?.length!==3||stages.some(x=>x.year!==1991))fail();
 const rs=[...ar.map(x=>({county:x.reporting_county,scope:x.electorate,district:null,number:x.ballot_number,name:x.candidate_name,gender:x.gender,rawParty:x.party_raw,recommendation:x.recommended_party,partyEvidence:x.party_status,source:as[x.bulletin_source],path:assemblyEastBulletinPath,reportedParty:x.existing_secondary_party,reportedVotes:x.existing_secondary_votes,independentVotes:x.periodical_candidate_votes,independentWinner:x.periodical_winner_acknowledgment===true,eligibilityPending:x.needs_post_bulletin_eligibility_review,partyConflict:x.explicit_endorsement_conflicts_with_secondary_value,original:x})),...br.map(x=>({county:x.county,scope:x.electorate,district:x.district_number,number:x.ballot_number,name:x.candidate_name,gender:x.gender,rawParty:x.party_as_printed,recommendation:x.formal_recommendation_as_printed,partyEvidence:x.party_evidence,source:bs[x.bulletin_source],path:assemblyCentralBulletinPath,reportedParty:x.existing_reported_party,reportedVotes:null,independentVotes:null,independentWinner:false,eligibilityPending:false,partyConflict:false,original:x}))];
 const stage=stages.flatMap(x=>x.districts),key=x=>[x.county,x.scope,x.district,x.number].join('|'),groups=new Set(rs.filter(x=>x.scope==='regional').map(x=>[x.county,x.district].join('|')));
 if(rs.length!==77||new Set(rs.map(key)).size!==77||rs.filter(x=>x.scope==='regional').length!==68||groups.size!==11||rs.filter(x=>x.gender==='女').length!==10||rs.filter(x=>x.recommendation!==null).length!==65||rs.filter(x=>x.partyEvidence==='printed_blank').length!==5||rs.filter(x=>['printed_none','printed_no_party_no_faction'].includes(x.partyEvidence)).length!==7||rs.filter(x=>x.eligibilityPending).map(x=>x.name).join()!=='楊荊生'||rs.filter(x=>x.partyConflict).map(x=>x.name).join()!=='許家琛'||rs.some(x=>x.original.election_date!=='1991-12-21'||x.original.office!=='national-assembly'||x.original.nature!=='regular'||x.original.incumbent_at_election!==null||!x.source||x.source.type!=='official_pre_election_bulletin'||!['男','女'].includes(x.gender)||x.recommendation!==null&&x.rawParty!==x.recommendation+'推薦'||x.partyEvidence==='printed_blank'&&x.rawParty!==null))fail();
 for(const x of rs){
  const ds=stage.filter(d=>(d.ballot||'regional')===x.scope&&(d.county??null)===x.county&&(d.number??null)===x.district);
  const cs=ds.flatMap(d=>d.candidates).filter(c=>c.number===x.number&&c.name===x.name);
  if(ds.length!==1||cs.length!==1||cs[0].reportedParty!==x.reportedParty||x.reportedVotes!==null&&cs[0].votes!==x.reportedVotes||x.independentVotes!==null&&cs[0].votes!==x.independentVotes||x.independentWinner&&cs[0].elected!==true||x.eligibilityPending&&cs[0].eligibilityStatus!=='reported-cancelled-before-voting-unverified'||x.partyConflict&&x.recommendation===cs[0].reportedParty)fail();
 }
 const pv=rs.filter(x=>x.independentVotes!==null),related=b.related_cross_county_evidence;
 if(pv.length!==5||pv.some(x=>x.county!=='澎湖縣')||pv.reduce((n,x)=>n+x.independentVotes,0)!==40202||pv.filter(x=>x.independentWinner).length!==2||related?.length!==1||related[0].candidate_name!=='張有德'||related[0].new_official_hsinchu_city_bulletin_value!=='無'||related[0].prior_penghu_bulletin_value!==null||a.unresolved?.length!==2)fail();
 const m=(group,label,complete,total,extra={})=>({group,label,complete,total,...extra});
 const section=(title,xs)=>({title,headers:['票种／选区','登记号次','姓名','性别','公报原印党籍栏','登记时明确推荐','说明'],rows:xs.map(x=>[x.scope==='regional'?(x.district==null?'区域':'第'+x.district+'选区'):x.scope==='plains'?'平地少数民族':'山地少数民族',x.number,norm(x.name),x.gender,x.rawParty===null?'原印空白（待核）':norm(x.rawParty),x.recommendation===null?null:norm(x.recommendation),x.eligibilityPending?'刊后资格待核':x.partyConflict?'推荐异文待裁定':x.name==='張有德'?'另有新竹市公报原印“无”':'登记资料']),links:[...new Map(xs.map(x=>[x.source.url,['当届公报（第'+x.source.page+'页）',x.source.url]])).values(),...(xs.some(x=>x.name==='張有德')?[['新竹市公报另一原值',bs['新竹市'].url]]:[])]});
 for(const e of out.counties){
  const xs=rs.filter(x=>x.scope==='regional'&&countyKey(norm(x.county),1991)===e.county);if(!xs.length)continue;
  const ds=new Set(xs.map(x=>x.district)),reports=[...new Set(xs.map(x=>x.path))],official=xs.filter(x=>x.recommendation!==null),unresolved=xs.filter(x=>x.partyConflict||x.eligibilityPending);
  if(ds.size!==e.stagedInventory?.regionalDistricts||xs.length!==e.stagedInventory?.rosterRows)fail();
  e.bulletinRegistrationRecords=xs.length;
  addArchiveReview(e,[m('identity','公报登记姓名及号次',xs.length,xs.length),m('identity','公报登记性别',xs.length,xs.length),m('identity','公报登记时明确推荐',official.length,xs.length),m('identity','公报明确原印无／无党无派',xs.filter(x=>['printed_none','printed_no_party_no_faction'].includes(x.partyEvidence)).length,xs.length)],'当届官方公报登记记录'+xs.length+'人，逐名、号次与二手暂存吻合；'+official.length+'人明确印推荐，空白与明确无分别保留。公报登记不等于实际投票资格、正式结果或现任。',reports,section('查看1991年当届选举公报登记字段',xs));
  if(e.verificationStatus==='unverified')e.verificationStatus='partial';
  if(unresolved.length){e.status='conflict';e.verificationStatus='conflict';e.sourceConflictReference=reports[0];e.sourceConflictNote=unresolved.map(x=>x.partyConflict?'许家琛公报登记时国民党推荐，二手结果无党籍，刊后异动待裁定。':'杨荆生公报1号，存在投票前撤销登记线索；二手0票不得当作已核正式零票。').join('；');e.coverageNotes.push(e.sourceConflictNote);}
 }
 const all=out.all,minor=rs.filter(x=>x.scope!=='regional'),regional=rs.filter(x=>x.scope==='regional');
 all.bulletinRegistrationRecords=77;all.bulletinRegionalRecords=68;all.bulletinMinorityRecords=9;
 addArchiveReview(all,[m('identity','区域公报登记姓名、号次与性别',68,68),m('identity','少数民族公报登记姓名、号次与性别',9,9),m('identity','公报明确印推荐（含待裁定登记记录）',65,77),m('identity','公报明确原印无／无党无派',7,77),m('identity','公报原印空白',5,77)],'10县市11区域选区68条公报登记记录、两类跨县市少数民族9条，共77条原件性别（10女67男）、65条明确登记推荐、7条原印明确无／无党无派、5条原印空白。保留许家琛推荐和杨荆生刊后资格异文；不重复增加既有暂存名录、当选人数或地方席次。',[assemblyEastBulletinPath,assemblyCentralBulletinPath],section('查看1991年两类少数民族公报登记字段（跨县市）',minor));
 all.sourceConflictReference=assemblyEastBulletinPath;
 all.sourceConflictNote=[all.sourceConflictNote,'许家琛公报推荐／二手无党籍异文；杨荆生公报登记／投票前撤销线索待正式公告。'].filter(Boolean).join('；');
 const pe=out.counties.find(x=>x.county==='澎湖县');if(!pe)fail();
 for(const e of [pe,all])addArchiveReview(e,[m('core','澎湖同期刊物县级候选人票数核验',5,5),m('identity','澎湖同期刊物佐证当选姓名',2,2)],'澎湖区域候选人五个县级得票与独立同期刊物一致，票和40,202；两位当选姓名另有报道。不计跨县市少数民族或推算六乡票。',[assemblyEastBulletinPath],e===pe?{title:'澎湖1991年县级票数独立核验',headers:['号次','姓名','同期刊物得票','当选报道佐证'],rows:pv.map(x=>[x.number,norm(x.name),x.independentVotes,x.independentWinner?'是':null]),links:[['第114期印8页票表',as['114-8'].url],['第114期印7页报道',as['114-7'].url]]}:null);
 return out;
}

const assembly1991CentralThreePath='sources/history-expansion/research/1991-assembly-miaoli-nantou-yunlin-bulletins/evidence.json';
function appendAssembly1991CentralThree(out,proof,stage,norm=defaultNorm){
 const fail=()=>{throw Error('1991代表苗栗南投云林公报档案核验失败')};
 const rs=proof?.records,src=proof?.official_bulletins,expected={'苗栗縣':14,'南投縣':15,'雲林縣':14};
 const key=x=>[x.county,x.district_number,x.ballot_number].join('|');
 if(out.office!=='national-assembly'||out.year!==1991||proof?.schema_version!==1||stage?.year!==1991||rs?.length!==43||new Set(rs.map(key)).size!==43||new Set(rs.map(x=>x.county+'|'+x.district_number)).size!==6||Object.keys(src||{}).length!==4||Object.values(src).some(x=>!(/^[a-f0-9]{64}$/).test(x.sha256)||!x.url.startsWith('https://bulletin.cec.gov.tw/')||x.type!=='official_pre_election_bulletin')||rs.filter(x=>x.gender_as_printed==='女').length!==12||rs.filter(x=>x.formal_recommendation_as_printed!==null).length!==39||rs.filter(x=>x.party_status==='printed_blank').length!==4)fail();
 const variants=rs.filter(x=>x.name_as_printed!==x.existing_name);
 if(variants.length!==1||key(variants[0])!=='南投縣|1|6'||variants[0].name_as_printed!=='朱柯銚'||variants[0].existing_name!=='朱阿銚')fail();
 for(const x of rs){
  const d=stage.districts.filter(d=>d.county===x.county&&d.number===x.district_number),cs=d.flatMap(d=>d.candidates).filter(c=>c.number===x.ballot_number);
  if(d.length!==1||cs.length!==1||cs[0].name!==x.existing_name||cs[0].reportedParty!==x.existing_reported_party||!src[x.bulletin_source]||x.office!=='national-assembly'||x.election_date!=='1991-12-21'||x.nature!=='regular'||x.electorate!=='regional'||x.incumbent_at_election!==null||!['男','女'].includes(x.gender_as_printed)|| (x.name_status==='exact')!==(x.name_as_printed===x.existing_name)|| (x.formal_recommendation_as_printed===null?x.party_as_printed!==null||x.party_status!=='printed_blank':x.party_as_printed!==x.formal_recommendation_as_printed+'推薦'||x.formal_recommendation_as_printed!==cs[0].reportedParty||x.party_status!=='explicit_recommendation'))fail();
 }
 const m=(group,label,complete,total)=>({group,label,complete,total});
 const conflict='南投第1选区6号：公报原印朱柯銚／二手票表朱阿銚；号次相同，待当届最终清册裁定，不覆盖姓名或推定两人。';
 for(const [county,n] of Object.entries(expected)){
  const e=out.counties.find(x=>x.county===countyKey(norm(county),1991)),xs=rs.filter(x=>x.county===county),exact=xs.filter(x=>x.name_status==='exact'),rec=xs.filter(x=>x.formal_recommendation_as_printed!==null);
  if(!e||xs.length!==n||e.bulletinRegistrationRecords||e.stagedInventory?.rosterRows!==n||e.stagedInventory?.regionalDistricts!==2)fail();
  e.centralThreeBulletinRecords=n;
  addArchiveReview(e,[m('identity','新增公报登记姓名及号次一致',exact.length,n),m('identity','新增公报原印性别',n,n),m('identity','新增公报明确登记推荐',rec.length,n)],'当届公报登记'+n+'人；'+exact.length+'人姓名与二手暂存一致，'+rec.length+'人明确推荐。原印性别及登记推荐单独存证，不等于最终投票资格、正式票表或现任。',[assembly1991CentralThreePath],{title:'1991年当届公报登记资料（苗栗、南投、云林）',headers:['选区','号次','公报原印姓名','二手票表姓名','性别','公报原印党籍栏','明确登记推荐','核验说明'],rows:xs.map(x=>['第'+x.district_number+'选区',x.ballot_number,norm(x.name_as_printed),norm(x.existing_name),x.gender_as_printed,x.party_as_printed===null?'原印空白（待核）':norm(x.party_as_printed),x.formal_recommendation_as_printed===null?null:norm(x.formal_recommendation_as_printed),x.name_status==='exact'?'姓名号次一致':'姓名异文待裁定']),links:[...new Map(xs.map(x=>[src[x.bulletin_source].url,['当届公报第'+src[x.bulletin_source].page+'页',src[x.bulletin_source].url]])).values()]});
  if(e.verificationStatus==='unverified')e.verificationStatus='partial';
  if(exact.length!==n){e.status='conflict';e.verificationStatus='conflict';e.sourceConflictReference=assembly1991CentralThreePath;e.sourceConflictNote=[e.sourceConflictNote,conflict].filter(Boolean).join('；');e.coverageNotes.push(conflict);}
 }
 const all=out.all;
 all.centralThreeBulletinRecords=43;
 addArchiveReview(all,[m('identity','新增三县公报登记姓名及号次一致',42,43),m('identity','新增三县公报原印性别',43,43),m('identity','新增三县公报明确登记推荐',39,43)],'新增苗栗、南投、云林6区43条公报登记证据（12女31男），42条姓名一致，39条明确推荐，4条原印空白；不重复计算原有77条公报或暂存候选人数。'+conflict,[assembly1991CentralThreePath]);
 all.status='conflict';all.verificationStatus='conflict';all.sourceConflictNote=[all.sourceConflictNote,conflict].filter(Boolean).join('；');
 return out;
}


const assembly1991TaichungPath='sources/history-expansion/research/1991-assembly-taichung-bulletins/evidence.json',assembly1991TaoyuanChanghuaPath='sources/history-expansion/research/1991-assembly-taoyuan-changhua-bulletins/evidence.json';
const assembly1991WestStagePaths=['sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json','sources/history-expansion/national-assembly-1991-taoyuan-taichung-changhua-secondary-staging.json'];
function appendAssembly1991West(out,a,b,stages,scope,norm=defaultNorm){
 const fail=()=>{throw Error('1991代表中部四县市公报档案核验失败')},expected={'臺中市':[17,2],'臺中縣':[28,4],'桃園縣':[26,5],'彰化縣':[28,4]},key=x=>[x.county,x.district_number,x.ballot_number].join('|'),rs=[...(a?.records||[]).map(x=>({...x,source:a.official_bulletins?.[x.bulletin_source],path:assembly1991TaichungPath})),...(b?.records||[]).map(x=>({...x,source:b.official_bulletins?.[x.bulletin_source],path:assembly1991TaoyuanChanghuaPath}))],ds=stages?.flatMap(x=>x.districts)||[];
 if(out.office!=='national-assembly'||out.year!==1991||a?.schema_version!==1||b?.schema_version!==1||a.records?.length!==45||b.records?.length!==54||rs.length!==99||new Set(rs.map(key)).size!==99||new Set(rs.map(x=>x.county+'|'+x.district_number)).size!==15||Object.keys(a.official_bulletins||{}).length!==6||Object.keys(b.official_bulletins||{}).length!==9||rs.filter(x=>x.gender_as_printed==='女').length!==10||rs.filter(x=>x.formal_recommendation_as_printed!==null).length!==92||rs.filter(x=>x.party_status==='printed_blank').length!==5||rs.filter(x=>x.party_status==='printed_no_party_entry').length!==2||stages?.length!==2||stages.some(x=>x.year!==1991))fail();
 for(const x of rs){
  const d=ds.filter(d=>d.county===x.county&&d.number===x.district_number),cs=d.flatMap(d=>d.candidates).filter(c=>c.number===x.ballot_number);
  if(d.length!==1||cs.length!==1||cs[0].name!==x.existing_name||x.name_as_printed!==x.existing_name||x.name_status!=='exact'||cs[0].reportedParty!==x.existing_reported_party||x.office!=='national-assembly'||x.election_date!=='1991-12-21'||x.nature!=='regular'||x.electorate!=='regional'||x.incumbent_at_election!==null||!['男','女'].includes(x.gender_as_printed)||!x.source||!(/^[a-f0-9]{64}$/).test(x.source.sha256)||!x.source.url.startsWith('https://bulletin.cec.gov.tw/')||x.source.type!=='official_pre_election_bulletin'||(x.formal_recommendation_as_printed!==null?(x.party_status!=='explicit_recommendation'||x.party_as_printed!==x.formal_recommendation_as_printed+'推薦'||x.formal_recommendation_as_printed!==cs[0].reportedParty):x.party_status==='printed_blank'?x.party_as_printed!==null:x.party_status!=='printed_no_party_entry'||x.party_as_printed!=='無'))fail();
 }
 const ss=a.district_scopes,ks=x=>x.county+'|'+x.district_number;
 if(ss?.length!==6||new Set(ss.map(ks)).size!==6||ss.flatMap(x=>x.town_scope_as_printed).length!==29||ss.filter(x=>x.county==='臺中縣').map(x=>x.seats_to_elect_as_printed).join()!=='4,2,4,3'||ss.filter(x=>x.county==='臺中市').some(x=>x.seats_to_elect_as_printed!==null))fail();
 for(const x of ss){
  const ref=scope?.districts?.filter(d=>d.county===x.county&&d.number===x.district_number),d=ds.find(d=>d.county===x.county&&d.number===x.district_number);
  if(ref?.length!==1||!d||JSON.stringify(ref[0].reported1991TownScope)!==JSON.stringify(x.town_scope_as_printed)||!a.official_bulletins[x.bulletin_source]||x.reported_1991_crosswalk_status!=='exact_order_and_names'||x.seats_to_elect_as_printed!==null&&d.candidates.filter(c=>c.elected===true).length!==x.seats_to_elect_as_printed)fail();
 }
 const m=(group,label,complete,total)=>({group,label,complete,total}),links=xs=>[...new Map(xs.map(x=>[x.source.url,['当届公报第'+x.source.page+'页',x.source.url]])).values()];
 for(const [county,[n,districts]] of Object.entries(expected)){
  const e=out.counties.find(x=>x.county===countyKey(norm(county),1991)),xs=rs.filter(x=>x.county===county),rec=xs.filter(x=>x.formal_recommendation_as_printed!==null),no=xs.filter(x=>x.party_status==='printed_no_party_entry');
  if(!e||xs.length!==n||new Set(xs.map(x=>x.district_number)).size!==districts||e.bulletinRegistrationRecords||e.centralThreeBulletinRecords||e.stagedInventory?.rosterRows!==n||e.stagedInventory?.regionalDistricts!==districts)fail();
  e.westBulletinRecords=n;
  addArchiveReview(e,[m('identity','公报登记姓名号次及原印性别',n,n),m('identity','公报明确登记推荐',rec.length,n),m('identity','公报原印明确无',no.length,n)],'当届公报登记'+n+'人，姓名号次均与二手暂存一致；明确推荐'+rec.length+'人、原印无'+no.length+'人，余为原印空白。登记证据不等于最终票表。',[xs[0].path],{title:'1991年当届区域代表公报登记字段',headers:['选区','号次','姓名','性别','公报原印党籍栏','明确登记推荐'],rows:xs.map(x=>['第'+x.district_number+'选区',x.ballot_number,norm(x.name_as_printed),x.gender_as_printed,x.party_as_printed===null?'原印空白（待核）':norm(x.party_as_printed),x.formal_recommendation_as_printed===null?null:norm(x.formal_recommendation_as_printed)]),links:links(xs)});
  if(e.verificationStatus==='unverified')e.verificationStatus='partial';
  const sc=ss.filter(x=>x.county===county);if(sc.length){
   const named=sc.flatMap(x=>x.town_scope_as_printed).length,seat=sc.filter(x=>x.seats_to_elect_as_printed!==null);
   e.bulletinLegalScopeDistricts=sc.length;
   addArchiveReview(e,[m('geography','当届公报文字选区范围',sc.length,sc.length),...(seat.length?[m('core','公报原印应选名额',seat.length,sc.length)]:[])],'新增'+sc.length+'区、'+named+'个乡镇市区的当届文字范围独立证据；'+(seat.length?'原县四区应选4、2、4、3名，合13席。':'市两区公报未印名额，保持待核。')+'文字范围不等于历史测绘边界。',[assembly1991TaichungPath],{title:'1991年当届公报文字选区范围',headers:['选区','原印范围','原印应选名额'],rows:sc.map(x=>['第'+x.district_number+'选区',x.town_scope_as_printed.map(norm).join('、'),x.seats_to_elect_as_printed]),links:links(xs)});
  }
 }
 out.all.westBulletinRecords=99;out.all.bulletinLegalScopeDistricts=6;
 addArchiveReview(out.all,[m('identity','中部四县市公报登记姓名号次及性别',99,99),m('identity','中部四县市公报明确登记推荐',92,99),m('geography','当届公报文字选区范围（新增6区）',6,6)],'新增原台中市、原台中县、桃园县、彰化县15区99条公报登记证据，10女89男、92条明确推荐、2条原印无、5条空白；原台中市县6区29个乡镇文字范围及原县4区13席应选名额，均单独存证，不新增候选人数、席次或地图。',[assembly1991TaichungPath,assembly1991TaoyuanChanghuaPath]);
 return out;
}


const assembly1991TainanPath='sources/history-expansion/research/1991-assembly-tainan-bulletins/evidence.json';
function appendAssembly1991Tainan(out,proof,stage,scope,norm=defaultNorm){
 const fail=()=>{throw Error('1991代表原台南市县公报档案核验失败')},rs=proof?.records,src=proof?.official_bulletins,ss=proof?.district_scopes,expected={'臺南市':17,'臺南縣':20},key=x=>[x.county,x.district_number,x.ballot_number].join('|');
 if(out.office!=='national-assembly'||out.year!==1991||proof?.schema_version!==1||stage?.year!==1991||rs?.length!==37||new Set(rs.map(key)).size!==37||new Set(rs.map(x=>x.county+'|'+x.district_number)).size!==4||Object.keys(src||{}).length!==4||rs.filter(x=>x.gender_as_printed==='女').length!==5||rs.filter(x=>x.formal_recommendation_as_printed!==null).length!==34||rs.filter(x=>x.party_status==='printed_blank').length!==1||rs.filter(x=>x.party_status==='printed_no_party_entry').length!==2)fail();
 const variants=rs.filter(x=>x.name_as_printed!==x.existing_name),vkeys=variants.map(x=>[key(x),x.name_as_printed,x.existing_name].join('|')).sort();
 if(JSON.stringify(vkeys)!==JSON.stringify(['臺南市|1|10|涂韶芳|凃韶芳','臺南縣|1|10|涂昇佐|凃昇佐','臺南縣|2|2|宋照光|宋煦光'].sort()))fail();
 for(const x of rs){
  const ds=stage.districts.filter(d=>d.county===x.county&&d.number===x.district_number),cs=ds.flatMap(d=>d.candidates).filter(c=>c.number===x.ballot_number),s=src[x.bulletin_source];
  if(ds.length!==1||cs.length!==1||cs[0].name!==x.existing_name||cs[0].reportedParty!==x.existing_reported_party||!s||!(/^[a-f0-9]{64}$/).test(s.sha256)||!s.url.startsWith('https://bulletin.cec.gov.tw/')||s.type!=='official_pre_election_bulletin'||x.office!=='national-assembly'||x.election_date!=='1991-12-21'||x.nature!=='regular'||x.electorate!=='regional'||x.incumbent_at_election!==null||!['男','女'].includes(x.gender_as_printed)||(x.name_status==='exact')!==(x.name_as_printed===x.existing_name)||(x.formal_recommendation_as_printed!==null?x.party_status!=='explicit_recommendation'||x.party_as_printed!==x.formal_recommendation_as_printed+'推薦'||x.formal_recommendation_as_printed!==cs[0].reportedParty:x.party_status==='printed_blank'?x.party_as_printed!==null:x.party_status!=='printed_no_party_entry'||x.party_as_printed!=='無'))fail();
 }
 if(ss?.length!==2||ss.flatMap(x=>x.town_scope).length!==7||new Set(ss.map(x=>x.district_number)).size!==2)fail();
 for(const x of ss){
  const d=scope?.districts?.filter(d=>d.county===x.county&&d.number===x.district_number);
  if(x.county!=='臺南市'||d?.length!==1||!src[x.bulletin_source]||JSON.stringify(d[0].reported1991TownScope)!==JSON.stringify(x.current_crosswalk)||JSON.stringify([...x.town_scope].sort())!==JSON.stringify([...x.current_crosswalk].sort()))fail();
 }
 const m=(group,label,complete,total)=>({group,label,complete,total}),links=xs=>[...new Map(xs.map(x=>[src[x.bulletin_source].url,['当届公报第'+src[x.bulletin_source].page+'页',src[x.bulletin_source].url]])).values()];
 for(const [county,n] of Object.entries(expected)){
  const e=out.counties.find(x=>x.county===countyKey(norm(county),1991)),xs=rs.filter(x=>x.county===county),vs=xs.filter(x=>x.name_status!=='exact'),rec=xs.filter(x=>x.formal_recommendation_as_printed!==null),no=xs.filter(x=>x.party_status==='printed_no_party_entry');
  if(!e||xs.length!==n||e.bulletinRegistrationRecords||e.centralThreeBulletinRecords||e.westBulletinRecords||e.stagedInventory?.rosterRows!==n||e.stagedInventory?.regionalDistricts!==2)fail();
  e.tainanBulletinRecords=n;
  const conflict=vs.map(x=>'第'+x.district_number+'区'+x.ballot_number+'号：公报'+x.name_as_printed+'／二手票表'+x.existing_name).join('；')+'；原值并存，待当届最终清册裁定。';
  addArchiveReview(e,[m('identity','公报登记姓名号次一致',n-vs.length,n),m('identity','公报原印性别',n,n),m('identity','公报明确登记推荐',rec.length,n)],'当届公报登记'+n+'人，原印无'+no.length+'人；其余空白不推断。'+conflict,[assembly1991TainanPath],{title:'1991年当届原台南市县区域代表公报',headers:['选区','号次','公报原印姓名','暂存票表姓名','性别','原印党籍栏','明确登记推荐','姓名核验'],rows:xs.map(x=>['第'+x.district_number+'选区',x.ballot_number,x.name_as_printed,x.existing_name,x.gender_as_printed,x.party_as_printed===null?'原印空白（待核）':norm(x.party_as_printed),x.formal_recommendation_as_printed===null?null:norm(x.formal_recommendation_as_printed),x.name_status==='exact'?'一致':'异文待核']),links:links(xs)});
  e.status='conflict';e.verificationStatus='conflict';e.sourceConflictReference=assembly1991TainanPath;e.sourceConflictNote=[e.sourceConflictNote,conflict].filter(Boolean).join('；');
  if(county==='臺南市'){e.bulletinLegalScopeDistricts=2;addArchiveReview(e,[m('geography','当届公报文字选区范围',2,2)],'原台南市两区七个行政区与既有范围成员吻合；第二区次序不同，不是边界冲突。文字不等于历史测绘几何。',[assembly1991TainanPath],{title:'1991年原台南市当届文字选区范围',headers:['选区','原印范围','现有范围'],rows:ss.map(x=>['第'+x.district_number+'区',x.town_scope.map(norm).join('、'),x.current_crosswalk.map(norm).join('、')]),links:links(ss)});}
 }
 out.all.tainanBulletinRecords=37;out.all.bulletinLegalScopeDistricts=(out.all.bulletinLegalScopeDistricts||0)+2;
 addArchiveReview(out.all,[m('identity','原台南市县公报姓名号次一致',34,37),m('identity','原台南市县公报原印性别',37,37),m('identity','原台南市县公报明确登记推荐',34,37),m('geography','原台南市公报文字范围',2,2)],'新增原台南市县四区37条公报登记证据（5女32男），34条姓名相同、34条明确推荐、2条原印无、1条空白。三处姓名异文原值并存；宋煦光另有后期履历支持，尚非当届最终清册。',[assembly1991TainanPath]);
 out.all.status='conflict';out.all.verificationStatus='conflict';out.all.sourceConflictNote=[out.all.sourceConflictNote,'原台南市第1区10号涂韶芳／凃韶芳，原台南县第1区10号涂昇佐／凃昇佐、第2区2号宋照光／宋煦光'].filter(Boolean).join('；');
 return out;
}


const assembly1991PingtungKaohsiungPath='sources/history-expansion/research/1991-assembly-pingtung-kaohsiung-city-bulletins/evidence.json',assembly1991KaohsiungCityStage='sources/history-expansion/national-assembly-1991-taipei-kaohsiung-cities-secondary-staging.json';
function appendAssembly1991PingtungKaohsiung(out,proof,stages,norm=defaultNorm){
 const fail=()=>{throw Error('1991代表屏东及原高雄市公报档案核验失败')},rs=proof?.records,src=proof?.official_bulletins,expected={'屏東縣':20,'高雄市':30},key=x=>[x.county,x.district_number,x.ballot_number].join('|'),ds=stages?.flatMap(x=>x.districts)||[];
 if(out.office!=='national-assembly'||out.year!==1991||proof?.schema_version!==1||stages?.length!==2||stages.some(x=>x.year!==1991)||rs?.length!==50||new Set(rs.map(key)).size!==50||new Set(rs.map(x=>x.county+'|'+x.district_number)).size!==4||Object.keys(src||{}).length!==3||rs.filter(x=>x.gender_as_printed==='女').length!==5||rs.filter(x=>x.formal_recommendation_as_printed!==null).length!==42||rs.filter(x=>x.party_status==='printed_blank').length!==5||rs.filter(x=>x.party_status==='printed_no_party_entry').length!==3)fail();
 const variants=rs.filter(x=>x.name_as_printed!==x.existing_name);
 if(variants.length!==1||key(variants[0])!=='屏東縣|2|8'||variants[0].name_as_printed!=='曹啓鴻'||variants[0].existing_name!=='曹啟鴻')fail();
 for(const x of rs){
  const d=ds.filter(d=>d.county===x.county&&d.number===x.district_number),cs=d.flatMap(d=>d.candidates).filter(c=>c.number===x.ballot_number),s=src[x.bulletin_source];
  if(d.length!==1||cs.length!==1||cs[0].name!==x.existing_name||cs[0].reportedParty!==x.existing_reported_party||!s||!(/^[a-f0-9]{64}$/).test(s.sha256)||!s.url.startsWith('https://bulletin.cec.gov.tw/')||s.type!=='official_pre_election_bulletin'||x.office!=='national-assembly'||x.election_date!=='1991-12-21'||x.nature!=='regular'||x.electorate!=='regional'||x.incumbent_at_election!==null||!['男','女'].includes(x.gender_as_printed)||(x.name_status==='exact')!==(x.name_as_printed===x.existing_name)||(x.formal_recommendation_as_printed!==null?x.party_status!=='explicit_recommendation'||x.party_as_printed!==x.formal_recommendation_as_printed+'推薦'||x.formal_recommendation_as_printed!==cs[0].reportedParty:x.party_status==='printed_blank'?x.party_as_printed!==null:x.party_status!=='printed_no_party_entry'||x.party_as_printed!=='無'))fail();
 }
 const dd=proof.district_designations;
 if(dd?.length!==2||dd.some(x=>x.county!=='高雄市'||!src[x.bulletin_source])||dd[0].district_number!==1||dd[0].designation_as_printed!=='第一選舉區（北區）'||dd[1].district_number!==2||dd[1].designation_as_printed!=='第二選舉區（南區）')fail();
 const m=(group,label,complete,total)=>({group,label,complete,total}),links=xs=>[...new Map(xs.map(x=>[src[x.bulletin_source].url,['当届公报第'+src[x.bulletin_source].page+'页',src[x.bulletin_source].url]])).values()];
 for(const [county,n] of Object.entries(expected)){
  const e=out.counties.find(x=>x.county===countyKey(norm(county),1991)),xs=rs.filter(x=>x.county===county),vs=xs.filter(x=>x.name_status!=='exact'),rec=xs.filter(x=>x.formal_recommendation_as_printed!==null),no=xs.filter(x=>x.party_status==='printed_no_party_entry');
  if(!e||xs.length!==n||e.bulletinRegistrationRecords||e.centralThreeBulletinRecords||e.westBulletinRecords||e.tainanBulletinRecords||e.stagedInventory?.rosterRows!==n||e.stagedInventory?.regionalDistricts!==2)fail();
  e.southBulletinRecords=n;
  addArchiveReview(e,[m('identity','公报登记姓名号次一致（含已裁定字形）',n,n),m('identity','公报原印性别',n,n),m('identity','公报明确登记推荐',rec.length,n)],'当届公报登记'+n+'人，明确推荐'+rec.length+'人，原印无'+no.length+'人；空白不推断。登记证据不是最终票表。',[assembly1991PingtungKaohsiungPath],{title:'1991年当届屏东及原高雄市区域代表公报',headers:['选区','号次','公报原印姓名','暂存票表姓名','性别','原印党籍栏','明确登记推荐','姓名核验'],rows:xs.map(x=>['第'+x.district_number+'选区',x.ballot_number,x.name_as_printed,x.existing_name,x.gender_as_printed,x.party_as_printed===null?'原印空白（待核）':norm(x.party_as_printed),x.formal_recommendation_as_printed===null?null:norm(x.formal_recommendation_as_printed),x.name_status==='exact'?'一致':'同人字形异文已裁定']),links:links(xs)});
  if(e.verificationStatus==='unverified')e.verificationStatus='partial';
  if(vs.length){e.coverageNotes.push('屏东第2区8号曹啓鴻／曹啟鴻为同号同人字形异文，后者有后期官方履历佐证；保留公报原字及现用值，不再作为未裁定冲突。');}
  if(county==='高雄市')addArchiveReview(e,[m('geography','当届公报选区原称',2,2)],'第一区原称北区、第二区原称南区；名称证据不是选区组成或几何边界。',[assembly1991PingtungKaohsiungPath],{title:'1991年原高雄市选区原称',headers:['选区','原印名称'],rows:dd.map(x=>[x.district_number,norm(x.designation_as_printed)]),links:links(dd)});
 }
 out.all.southBulletinRecords=50;
 addArchiveReview(out.all,[m('identity','屏东及原高雄市公报姓名号次一致（含已裁定字形）',50,50),m('identity','屏东及原高雄市公报原印性别',50,50),m('identity','屏东及原高雄市公报明确登记推荐',42,50)],'新增屏东及原高雄市四区50条公报登记证据（5女45男）；42条明确推荐、3条原印无、5条空白。屏东一处字形异文保留；原高雄市两区原称不当作边界。',[assembly1991PingtungKaohsiungPath]);
 out.all.coverageNotes.push('屏东第2区8号曹啓鴻／曹啟鴻同人字形异文已裁定，原文保留；全域其他冲突不受影响。');
 return out;
}

const assembly1991TaipeiCityD2BulletinPath='sources/history-expansion/research/1991-assembly-taipei-city-d2-bulletin/evidence.json';
function appendAssembly1991TaipeiCityD2Bulletin(out,p,stage,norm=defaultNorm){
 const fail=()=>{throw Error('1991台北市第二区公报核验失败')},ds=stage?.districts?.filter(d=>d.county==='臺北市'&&d.ballot==='regional'),d=ds?.find(d=>d.number===2),e=out.counties.find(x=>x.county===countyKey(norm('臺北市'),1991)),rs=p?.records;
 if(out.office!=='national-assembly'||out.year!==1991||stage?.year!==1991||!e||ds?.length!==3||ds.reduce((n,d)=>n+d.candidates.length,0)!==62||d?.candidates.length!==12||e.taipeiCityD2BulletinRecords||p?.schemaVersion!==1||p.office!==out.office||p.year!==1991||p.electionDate!=='1991-12-21'||p.county!=='臺北市'||p.district!==2||p.ballot!=='regional'||p.source?.type!=='official_pre_election_bulletin'||p.source.url!=='https://bulletin.cec.gov.tw/01選舉公報/09國大代表/080年/01區域/01臺北市/02台北市第2選區選舉國大代表.pdf'||p.source.page!==1||!(/^[0-9a-f]{64}$/).test(p.source.sha256)||rs?.length!==12||new Set(rs.map(r=>r.number)).size!==12||rs.filter(r=>r.gender==='女').length!==3||JSON.stringify(p.townScope)!==JSON.stringify(d.reportedTownScope))fail();
 for(const r of rs){const c=d.candidates.find(c=>c.number===r.number);if(!c||c.name!==r.name||c.reportedParty!==r.recommendedParty||c.gender!==null||c.recommendedParty!==null||r.partyAsPrinted!==r.recommendedParty+'推薦'||!['男','女'].includes(r.gender))fail();}
 const parties={'中國國民黨':7,'民主進步黨':3,'中華社會民主黨':2};if(Object.entries(parties).some(([k,v])=>rs.filter(r=>r.recommendedParty===k).length!==v))fail();
 const note='1991台北市第二区当届公报原页直接目视核验：12名区域候选人姓名号次、性别、明示政党推荐全部相符（3女9男），覆盖全市62名暂存候选人的12名；公报确认松山、信义、南港、内湖四区组成。非最终票表，不核实得票、当选、现任、投票统计或几何边界；已下载原PDF并记录指纹。';
 const metrics=[{group:'identity',label:'台北市第二区公报姓名号次',complete:12,total:12},{group:'identity',label:'台北市第二区公报原印性别',complete:12,total:12},{group:'identity',label:'台北市第二区公报明确推荐',complete:12,total:12},{group:'geography',label:'台北市第二区公报选区组成',complete:4,total:4}];
 e.taipeiCityD2BulletinRecords=out.all.taipeiCityD2BulletinRecords=12;
 addArchiveReview(e,[...metrics,{group:'identity',label:'台北市区域公报登记覆盖',complete:12,total:62}],note,[assembly1991TaipeiCityD2BulletinPath],{title:'1991台北市第二区区域代表原始公报',headers:['选区','号次','原印姓名','性别','原印推荐','核验'],rows:rs.map(r=>['第2选区',r.number,r.name,r.gender,norm(r.partyAsPrinted),'姓名号次与暂存表一致']),links:[['原始选举公报第1页',p.source.url]]});
 addArchiveReview(out.all,metrics,note,[assembly1991TaipeiCityD2BulletinPath]);
 if(e.verificationStatus==='unverified')e.verificationStatus='partial';
 return out;
}

const assembly1991TaipeiCityAdditionalBulletinsPath='sources/history-expansion/research/1991-assembly-taipei-city-d1-d3-bulletins/evidence.json';
function appendAssembly1991TaipeiCityAdditionalBulletins(out,proof,stage,norm=defaultNorm){
 const county=out.counties.find(row=>row.county===countyKey(norm('臺北市'),1991));
 const fail=()=>{throw Error('1991台北市第一、三区公报核验失败')};
 const districts=proof?.districts;
 if(!county||county.taipeiCityD2BulletinRecords!==12||proof?.schemaVersion!==1||
    proof.office!==out.office||proof.year!==out.year||proof.electionDate!=='1991-12-21'||
    proof.county!=='臺北市'||proof.ballot!=='regional'||districts?.length!==2)fail();
 const records=[];
 for(const [index,proofDistrict] of districts.entries()){
  const district=index===0?1:3;
  const observed=stage.districts.find(row=>row.county===proof.county&&row.number===district&&row.ballot==='regional');
  const {source,townScope}=proofDistrict;
  const url='https://bulletin.cec.gov.tw/01選舉公報/09國大代表/080年/01區域/01臺北市/0'+district+'台北市第'+district+'選區選舉國大代表.pdf';
  if(proofDistrict.district!==district||source?.url!==url||source.type!=='official_pre_election_bulletin'||
     !/^[a-f0-9]{64}$/.test(source.sha256)||JSON.stringify(source.pdfPages)!==JSON.stringify(district===1?[1]:[1,2])||
     !observed||JSON.stringify(townScope)!==JSON.stringify(observed.reportedTownScope)||
     proofDistrict.records?.length!==observed.candidates.length||proofDistrict.records.length!==(district===1?21:29))fail();
  for(const [i,row] of proofDistrict.records.entries()){
   const candidate=observed.candidates.find(item=>item.number===row.number);
   const variant=district===3&&row.number===23;
   const page=district===3&&row.number>20?2:1;
   if(row.number!==i+1||!candidate||row.pdfPage!==page||!['男','女'].includes(row.gender)||
      (variant?(row.name!=='楊裕瀨'||row.resultNameVariant!=='楊裕灝'||candidate.name!==row.resultNameVariant):
       (row.name!==candidate.name||row.resultNameVariant!=null)))fail();
   if(row.recommendedParty===null){
    if(![null,'無'].includes(row.partyAsPrinted)||candidate.reportedParty!=='無黨籍')fail();
   }else if(row.partyAsPrinted!==row.recommendedParty+'推薦'||row.recommendedParty!==candidate.reportedParty)fail();
   records.push({...row,district});
  }
 }
 const named=records.filter(row=>!row.resultNameVariant).length;
 const recommended=records.filter(row=>row.recommendedParty!==null).length;
 const explicitNone=records.filter(row=>row.partyAsPrinted==='無').length;
 const blank=records.filter(row=>row.partyAsPrinted===null).length;
 if(named!==49||recommended!==41||explicitNone!==4||blank!==5||records.filter(row=>row.gender==='女').length!==3)fail();
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 const metrics=[
  metric('identity','台北市第1、3区公报名录逐人复核',50,50),
  metric('identity','台北市第1、3区公报姓名号次一致',named,50),
  metric('identity','台北市第1、3区公报原印性别',50,50),
  metric('identity','台北市第1、3区公报明确推荐',recommended,50),
  metric('geography','台北市第1、3区公报选区组成',8,8)
 ];
 const note='复阅台北市第1、3区选前公报：50人原印性别，41人明示政党推荐，4栏原印无、5栏空白；第3区23号公报原印楊裕瀨、二手结果表楊裕灝，两值保留。三区公报合计62人，正式计票清册仍待核。';
 county.metrics.find(row=>row.label==='台北市区域公报登记覆盖').complete+=records.length;
 addArchiveReview(county,metrics,note,[assembly1991TaipeiCityAdditionalBulletinsPath],{
  title:'1991台北市第1、3区区域代表原始公报',
  headers:['选区','号次','公报原印姓名','性别','原印推荐','核验'],
  rows:records.map(row=>['第'+row.district+'选区',row.number,norm(row.name),row.gender,
   row.partyAsPrinted===null?'原印空白（待核）':norm(row.partyAsPrinted),
   row.resultNameVariant?'二手票表原记'+row.resultNameVariant:'姓名号次一致']),
  links:districts.flatMap(({district,source})=>source.pdfPages.map(page=>['第'+district+'选区公报第'+page+'页',source.url+'#page='+page]))
 });
 addArchiveReview(out.all,metrics,note,[assembly1991TaipeiCityAdditionalBulletinsPath]);
 return out;
}

function appendPenghuLaterReview(out,snapshot,proof,norm=defaultNorm,adjudication=null){
 const fail=()=>{throw Error('澎湖1993—1994同期刊物核验失败')},office=out.office,rs=proof?.town_candidate_vote_comparisons,reg=proof?.town_registration_comparisons,county=proof?.county_vote_totals,inc=proof?.first_day_township_officeholders,src=proof?.sources;
 if(proof?.schema_version!==1||proof.county!=='澎湖縣'||rs?.length!==54||reg?.length!==12||county?.length!==3||inc?.length!==6||Object.keys(src||{}).length!==6||Object.values(src).some(x=>!(/^[a-f0-9]{64}$/).test(x.sha256)||!x.url.startsWith('https://ens.phlib.nat.gov.tw/rb/ReadImg.asp?'))||rs.filter(x=>x.status==='exact').length!==43||rs.filter(x=>x.status==='subtotal_conflict').length!==11||reg.filter(x=>x.periodical_printed_eligible===x.repo_eligible).length!==7||inc.filter(x=>x.periodical_evidence_for_incumbency===true).length!==4)fail();
 const e=out.counties.find(x=>x.county==='澎湖县'),all=out.all;if(!e)fail();
 const m=(group,label,complete,total)=>({group,label,complete,total}),fmt=x=>x==null?'待核':x,links=keys=>[...new Set(keys)].map(k=>['同期刊物第'+src[k].issue+'期印'+src[k].img_page+'页',src[k].url]),town=x=>canonicalTown(norm(x)),isCounty=x=>countyKey(norm(x.county),out.year)==='澎湖县';
 if(office==='township'){
  if(out.year!==1994)fail();
  const ws=(snapshot.partialTownshipReturns||[]).filter(isCounty).flatMap(x=>x.winners||[]),matched=inc.map(x=>{const w=ws.filter(y=>town(y.town)===town(x.town)&&norm(y.name)===norm(x.source_name));if(w.length!==1||w[0].incumbent_at_election!==x.existing_incumbency||x.votes!==null||x.ballot_number!==null||x.formal_endorsement!==null||x.explicit_re_election_label!==(x.periodical_evidence_for_incumbency===true?'連任':null))fail();return x;});
  const note='1994-03-01同期就任报道与六乡市既有当选姓名相符，明确写杨国夫、吴明浩、吕正党、许福存连任，增加四条现任独立来源；其余两人未写连任，不据此推断现任，不是票表。';
  for(const v of [e,all])addArchiveReview(v,[m('identity','澎湖同期就任报道明确连任身份',4,4),m('identity','澎湖同期就任报道姓名',6,6)],note,[penghuLaterReviewPath],v===e?{title:'1994年澎湖六乡市就任报道',headers:['乡市','姓名','原印连任'],rows:matched.map(x=>[norm(x.town),norm(x.source_name),x.explicit_re_election_label===null?'未标记（不推断）':norm(x.explicit_re_election_label)]),links:links(matched.map(x=>x.source_locator))}:null);
  return out;
 }
 if(!['mayor','governor','provincial-council'].includes(office)||!([1993,1994].includes(out.year)))fail();
 const xs=rs.filter(x=>x.office===office),ps=reg.filter(x=>x.office===office),ct=county.find(x=>x.office===office),actual=(snapshot.rows||[]).filter(x=>x.type===office&&x.electorate==='regional'&&isCounty(x)),expected=office==='mayor'?12:office==='governor'?30:12;
 if(xs.length!==expected||!ct||new Set(xs.map(x=>town(x.town)+'|'+x.ballot_number)).size!==expected)fail();
 for(const x of xs){const q=actual.filter(y=>y.level==='town'&&town(y.town)===town(x.town)&&Number(y.number)===x.ballot_number&&norm(y.name)===norm(x.published_candidate_name));if(q.length!==1||q[0].votes!==x.repo_value||norm(x.source_candidate_name)!==norm(x.published_candidate_name)||!src[x.source_locator]||(x.periodical_printed_subtotal===x.repo_value)!==(x.status==='exact'))fail();}
 const sums=actual.filter(x=>x.level===(office==='provincial-council'?'district':'county')).sort((a,b)=>Number(a.number)-Number(b.number)).map(x=>x.votes);
 if(JSON.stringify(sums)!==JSON.stringify(ct.repository_county_total_by_ballot_number)||JSON.stringify(sums)!==JSON.stringify(ct.reported_county_total_by_ballot_number))fail();
 for(const x of ps){const p=(snapshot.townProfiles||[]).filter(y=>y.office===office&&isCounty(y)&&town(y.town)===town(x.town)&&(office!=='provincial-council'||y.electorate==='regional'));if(p.length!==1||p[0].registered_voters!==x.repo_eligible)fail();}
 const reviewedTowns=new Map(office==='provincial-council'&&adjudication?.status==='adopted'?adjudication.towns.map(r=>[town(r.town),r]):[]);
 const baishaResolved=x=>office==='governor'&&adjudication?.status==='adopted'&&town(x.town)==='白沙乡'&&x.ballot_number===2&&x.repo_value===adjudication.preferredVotes&&x.periodical_printed_subtotal===adjudication.periodicalVotesRetained;
 const independentVote=x=>baishaResolved(x)||reviewedTowns.get(town(x.town))?.candidateVotes[x.ballot_number-1]===x.repo_value;
 const independentRegistration=x=>reviewedTowns.get(town(x.town))?.statistics.registered_voters===x.repo_eligible;
 const supported=x=>x.selected_precinct_arithmetic===x.repo_value||independentVote(x);
 const exact=xs.filter(x=>x.status==='exact'),adjudicated=xs.filter(x=>x.status==='subtotal_conflict'&&supported(x)),pending=xs.filter(x=>x.status==='subtotal_conflict'&&!supported(x));
 const regDifferences=ps.filter(x=>x.periodical_printed_eligible!==x.repo_eligible),regPending=regDifferences.filter(x=>!independentRegistration(x));
 if(exact.length!==({mayor:12,governor:27,'provincial-council':4})[office]||adjudicated.length!==({mayor:0,governor:3,'provincial-council':8})[office]||pending.length||regPending.length)fail();
 if(office==='provincial-council'&&(regDifferences.length!==5||ct.reported_county_eligible!==adjudication.periodicalElectorate.countyPrinted||ct.printed_town_eligible_sum!==adjudication.periodicalElectorate.sumPrintedTowns||ct.repository_town_eligible_sum!==adjudication.countyStatistics.registered_voters))fail();
 const note='澎湖同期刊物：县级'+sums.length+'个候选人总票一致，分乡'+exact.length+'格相同；'+adjudicated.length+'格据逐级对账支持现行值，'+pending.length+'格票数异文待核。'+(ps.length?'分乡选举人数'+(ps.length-regDifferences.length)+'格原值相同、'+(regDifferences.length-regPending.length)+'格经对账裁定。':'')+'保留现行已收录票数，不把同期刊物小计直接覆盖正式档。';
 for(const v of [e,all]){
  addArchiveReview(v,[m('core','澎湖同期刊物县级候选人得票核验',sums.length,sums.length),m('geography','澎湖同期刊物分乡票数核验（含逐所复算）',exact.length+adjudicated.length,xs.length),...(ps.length?[m('statistics','澎湖同期刊物分乡选举人数核验',ps.length-regPending.length,ps.length)]:[])],note,[penghuLaterReviewPath],v===e?{title:'澎湖同期刊物分乡票表核验',headers:['乡镇市','号次','候选人','刊物小计','现行值','逐所复算','核验结果'],rows:xs.map(x=>[norm(x.town),x.ballot_number,norm(x.source_candidate_name),x.periodical_printed_subtotal,x.repo_value,x.selected_precinct_arithmetic,x.status==='exact'?'相同':independentVote(x)?'依政大及中选会资料裁定':x.selected_precinct_arithmetic===x.repo_value?'复算支持现值':'待裁定']),links:links(xs.map(x=>x.source_locator))}:null);
 }
 if(ps.length)e.centralEarlySections.push({title:'澎湖分乡选举人数对账',headers:['乡镇市','原印人数','现行人数','结果'],rows:ps.map(x=>[norm(x.town),x.periodical_printed_eligible,x.repo_eligible,x.periodical_printed_eligible===x.repo_eligible?'相同':independentRegistration(x)?'依政大及中选会资料裁定':'待核']),links:links(ps.map(x=>x.source_locator))});

 return out;
}

function assembly1991ListTextCoverage(out,report){
 const t=report?.totals,gs=report?.groups;
 if(out.office!=='national-assembly'||out.year!==1991||report.year!==1991||gs?.length!==6||t?.expected!==160||t.groupedTextPositions!==146||t.newGroupedTextPositions!==129||t.officialNamesVerified!==0||report.source.screenshotVerified!==false||gs.reduce((n,g)=>n+g.rows.length,0)!==146||gs.some(g=>g.rows.length!==g.expected||g.rows.some((r,i)=>r.rankText!==i+1||!r.nameText||r.candidateName!==null||r.nominationRank!==null||r.gender!==null||r.elected!==null||r.votes!==null))||report.ambiguousUnassignedRows.length!==13)throw Error('1991代表名单文字核查档案错误');
 out.all.coverageNotes.push('早期文字转录（仅供追溯）：6组146条可定位提名位置（新增129条），其中侨选24条；另13条文字含重复，未分配政党。早期未能读取扫描件。后续已取得四页公报，按登记公报和首次当选公告分别核对。早期文字不计作原件核验。');out.all.verificationReports.push('sources/history-expansion/national-assembly-1991-list-text-review.json');
 const proof=report.officialOverseasWinnerEvidence,rs=proof?.records,overseas=gs.filter(g=>g.ballot==='overseas'),path='sources/history-expansion/research/1991-assembly-overseas-official-winners/evidence.json';
 if(proof?.sourcePath!==path||proof.source?.printedPage!==55||proof.source?.noticeDate!=='1991-12-28'||proof.source?.noticeNumber!=='八十中選一字第三八一五七號'||proof.completeWinnerRoster!==true||proof.completeCandidateRoster!==false||proof.originalImageReopenedByReviewer!==false||proof.verifiedWinnerCount!==20||proof.verifiedNominationRanks!==0||rs?.length!==20||new Set(rs.map(r=>r.recommendedParty+'|'+r.candidateName)).size!==20||rs.filter(r=>r.gender==='女').length!==3||overseas.length!==3||overseas.some(g=>rs.filter(r=>r.recommendedParty===g.partyReference).length!==g.seatsReference)||rs.some(r=>r.elected!==true||r.nominationRank!==null||r.votes!==null||!['男','女'].includes(r.gender)||overseas.filter(g=>g.partyReference===r.recommendedParty&&g.rows.some(x=>x.nameText===r.candidateName&&x.genderText===r.gender&&x.rankText===r.referenceNominationRankUnverified)).length!==1))throw Error('1991代表侨选当选公告补证不符');
 const m=out.all.metrics.find(m=>m.label==='不分区／侨选当选人姓名');if(!m||m.complete!==0||m.total!==100)throw Error('1991代表名单当选覆盖基准不符');
 m.complete=20;out.all.officialOverseasWinnerEvidence=proof;
 out.all.coverageNotes.push('侨选20名正式当选者公告研究转录与原有提名文本姓名、性别及政党逐键对照一致：国民党15、民进党5，女性3；仅计20名当选人姓名，不计正式提名排序、未当选者或不分区80席。旧制个人票不适用，保留空值。原图本轮未独立重阅。');
 out.all.verificationReports.push(path);
 const nat=report.officialNationalWinnerEvidence,nr=nat?.records,ng=gs.filter(g=>g.ballot==='national'),np='sources/history-expansion/research/1991-assembly-national-official-winners/evidence.json';
 const bad=()=>{throw Error('1991代表不分区当选公告补证不符')};
 if(nat?.sourcePath!==np||nat.source?.noticeDate!=='1991-12-28'||nat.source?.noticeNumber!=='八十中選一字第三八一五七號'||JSON.stringify(nat.source?.printedPages)!=='[55,56,57,58]'||nat.source.sha256!==proof.source.sha256||nat.completeWinnerRoster!==true||nat.completeCandidateRoster!==false||nat.originalImageReopenedByReviewer!==false||nat.verifiedWinnerCount!==80||nat.verifiedNominationRanks!==0||nr?.length!==80||new Set(nr.map(r=>r.recommendedParty+'|'+r.candidateName)).size!==80||nr.filter(r=>r.gender==='女').length!==8||ng.some(g=>nr.filter(r=>r.recommendedParty===g.partyReference).length!==g.seatsReference)||nat.nameTextDifferences?.length!==8)bad();
 let exact=0,gender=0,missing=0,unmatched=0,positionDiff=0;
 for(const r of nr){const g=ng.find(g=>g.partyReference===r.recommendedParty);if(!g||r.elected!==true||r.nominationRank!==null||r.votes!==null||!['男','女'].includes(r.gender)||![55,56,57,58].includes(r.printedPage)||!r.candidateName)bad();const t=g.rows.filter(t=>t.nameText===r.candidateName);if(t.length>1)bad();
 if(t.length===1){const x=t[0];exact++;if(x.rankText!==r.referenceNominationRankUnverified)bad();if(x.rankText!==r.announcementPositionInParty)positionDiff++;if(x.genderText===null)missing++;else if(x.genderText===r.gender)gender++;else bad();}
 else{unmatched++;if(r.referenceNominationRankUnverified!==null||nat.nameTextDifferences.filter(v=>v.announcement===r.candidateName&&g.rows.some(x=>x.nameText===v.priorUnverifiedText&&x.rankText===v.priorTextPosition)).length!==1)bad();}}
 if(exact!==72||gender!==52||missing!==20||unmatched!==8||positionDiff!==3||nat.exactNameMatches!==exact||nat.explicitTextGenderMatches!==gender||nat.previousGenderTextMissing!==missing||ng.some(g=>nr.filter(r=>r.recommendedParty===g.partyReference).some((r,i)=>r.announcementPositionInParty!==i+1)))bad();
 m.complete+=80;out.all.officialNationalWinnerEvidence=nat;
 out.all.officialListWinnerEvidence={winners:100,genderFields:100,exactNomineeNameMatches:92,unresolvedNameVariants:8,completeWinnerRoster:true,completeCandidateRoster:false,verifiedNominationRanks:0};
 out.all.coverageNotes.push('不分区80名首次公告当选者补证：国民党60、民进党20，女性8；72名与旧未核文字同名，其中52名性别文字相符、20名原性别文字缺失；8处姓名异文、3处公告位置与提名参考位置差异分别保留。不将当选顺序当提名排序。连同侨选20名，旧制名单当选名录100/100，完整提名情况见下方登记公报核对结果。');
 out.all.verificationReports.push(np);
 const on=report.officialOverseasNominationEvidence,or=on?.records,op='sources/history-expansion/research/1991-assembly-overseas-nomination-order/evidence.json';
 const onFail=()=>{throw Error('1991代表侨选提名公报补证不符')};
 if(on?.sourcePath!==op||on.source?.url.split('#')[0]!==report.source.url||JSON.stringify(on.source?.pdfPages)!=='[3,4]'||on.originalImageReopenedByReviewer!==false||on.completeCandidateRoster!==true||on.initialElectionRosterComplete!==true||on.subsequentChangesVerified!==false||on.candidateCount!==24||on.verifiedNominationRanks!==24||on.initiallyElectedCount!==20||on.notInitiallyElectedCount!==4||or?.length!==24||new Set(or.map(r=>r.recommendedParty+'|'+r.candidateName)).size!==24||or.filter(r=>r.elected===true).length!==20)onFail();
 for(const g of overseas){const rows=or.filter(r=>r.recommendedParty===g.partyReference);if(rows.length!==g.expected||rows.filter(r=>r.elected).length!==g.seatsReference)onFail();for(const [i,r] of rows.entries()){const t=g.rows[i],hits=rs.filter(w=>w.candidateName===r.candidateName&&w.recommendedParty===r.recommendedParty&&w.gender===r.gender);if(r.nominationRank!==i+1||r.nominationRank!==t.rankText||r.candidateName!==t.nameText||r.gender!==t.genderText||r.votes!==null||typeof r.elected!=='boolean'||![3,4].includes(r.nominationPdfPage)||hits.length!==Number(r.elected))onFail();}}
 const nm=out.all.metrics.find(m=>m.label==='不分区／侨选提名记录');if(!nm||nm.complete!==0)onFail();nm.complete=24;
 out.all.officialOverseasNominationEvidence=on;out.all.officialListWinnerEvidence.verifiedNominationRanks=24;out.all.officialListWinnerEvidence.matchedNomineeGenderFields=98;
 out.all.coverageNotes.push('侨选24人登记公报第3–4页研究转录逐键对账：15+8+1人，正式提名排序24项；20人首次当选、4人未列首次公告。登记与公告分别存档，不推定后续递补。');
 out.all.verificationReports.push(op);
 const nn=report.officialNationalNominationEvidence,nnr=nn?.records,nnp='sources/history-expansion/research/1991-assembly-national-nomination-order/evidence.json',nf=()=>{throw Error('1991代表不分区提名公报补证不符')};
 if(nn?.sourcePath!==nnp||nn.source?.sha256!==on.source.sha256||nn.source?.url.split('#')[0]!==report.source.url||JSON.stringify(nn.source?.pdfPages)!=='[1,2]'||nn.originalImageReopenedByReviewer!==false||nn.completeCandidateRoster!==true||nn.initialElectionRosterComplete!==true||nn.subsequentChangesVerified!==false||nn.candidateCount!==136||nn.verifiedNominationRanks!==136||nn.initiallyElectedCount!==80||nn.notInitiallyElectedCount!==56||nnr?.length!==136||new Set(nnr.map(r=>r.recommendedParty+'|'+r.candidateName)).size!==136)nf();
 const ngs=out.all.assemblyListSummary.groups.filter(g=>g.ballot==='national'),seen=new Set();let ex=0,orth=0,changed=0,added=0;
 for(const g of ngs){const rows=nnr.filter(r=>r.recommendedParty===g.party),prior=gs.find(x=>x.ballot==='national'&&x.partyReference===g.party);if(rows.length!==g.nominees||rows.filter(r=>r.elected===true).length!==g.seats)nf();
 for(const [i,r] of rows.entries()){if(r.nominationRank!==i+1||!r.candidateName||!['男','女'].includes(r.gender)||r.votes!==null||![1,2].includes(r.nominationPdfPage)||typeof r.elected!=='boolean')nf();
 const t=prior?.rows[i];if(!t)added++;else{if(t.nameText!==r.candidateName){if(r.previousUnverifiedNameText!==t.nameText)nf();changed++;}if(t.genderText!==null&&t.genderText!==r.gender)nf();}
 if(r.elected){const hit=nr.filter(w=>w.candidateName===r.initialAnnouncementName&&w.recommendedParty===r.recommendedParty&&w.gender===r.gender&&w.printedPage===r.initialAnnouncementPdfPage+46),k=r.recommendedParty+'|'+r.initialAnnouncementName;if(hit.length!==1||seen.has(k))nf();seen.add(k);if(r.candidateName===r.initialAnnouncementName)ex++;else{if(![['黃鏡峯','黃鏡峰']].some(([a,b])=>a===r.candidateName&&b===r.initialAnnouncementName))nf();orth++;}}
 else if(r.initialAnnouncementName!==null||r.initialAnnouncementPdfPage!==null||nr.some(w=>w.candidateName===r.candidateName&&w.recommendedParty===r.recommendedParty))nf();}}
 if(ngs.length!==5||ex!==79||orth!==1||changed!==8||added!==14||seen.size!==80||nn.exactWinnerNameMatches!==ex||nn.orthographicWinnerMatches!==orth||nn.previousTextDifferences!==changed||nn.previouslyMissingRows!==added)nf();
 nm.complete=160;nm.total=160;out.all.officialNationalNominationEvidence=nn;Object.assign(out.all.officialListWinnerEvidence,{completeCandidateRoster:true,verifiedNominationRanks:160,matchedNomineeGenderFields:160,registrationAndFirstElectionRosterComplete:true,unresolvedNameVariants:0,retainedOrthographicVariants:1});
 out.all.coverageNotes.push('不分区五组136名登记公报研究转录与首次当选公告逐键对账：79名当选姓名完全一致、1处字形保留两版；14条原文本缺失位置补齐，8处旧文字异文保留。连同侨选24名，160名正式提名排序、性别及首次当选结果均有来源；郎裕憲、劉裕獻、林恒生的双原件已独立复阅，另复阅登记公报第1页国民党第33位胡僑榮、第2页中华社会民主党第3位尚潔梅（男），均保留公报写法。其余未逐项复阅的原图仍待核，不等于整届核心完整。');
 out.all.verificationReports.push(nnp,'reports/pr-backlog/20261215-lifecycle-167-name-adjudication-candidate.json','reports/research-handoffs/20261221-167-lin-initial-name-replay.json');return out;
}
function assembly1996PartyCountCoverage(out,report,snapshot){
 if(out.office!=='national-assembly'||out.year!==1996||report.year!==1996||report.checks?.length!==30||report.partyColumns?.length!==9||new Set(report.partyColumns).size!==9||report.totals?.comparedCells!==540||report.source.screenshotChineseLabelsReadable!==false)throw Error('1996代表政党席次数值核查范围错误');
 const direct=snapshot.regional.districts.flatMap(d=>d.candidates).concat(snapshot.minority.ballots.flatMap(b=>b.candidates)),lists=snapshot.lists.groups.flatMap(g=>g.candidates.map(c=>({...c,party:g.party,ballot:g.ballot})));
 for(const v of report.checks){const cs=v.kind==='regional-county'?snapshot.regional.districts.filter(d=>d.county===v.label).flatMap(d=>d.candidates):v.kind==='direct-total'?direct:['plains','mountain'].includes(v.kind)?snapshot.minority.ballots.find(b=>b.ballot===v.kind)?.candidates:lists.filter(c=>c.ballot===v.kind);if(!cs?.length||v.publishedColumns?.length!==18)throw Error('1996政党表核查组错误');const actual=report.partyColumns.flatMap(p=>{const a=cs.filter(c=>c.party===p);return [a.length,a.filter(c=>c.elected).length]});if(actual.some((n,i)=>n!==v.publishedColumns[i]||n!==v.computedColumns[i]))throw Error('1996政党表数值冲突：'+v.label);}
 out.all.coverageNotes.push('政大C1996006政党席次表数字图像：25县市、2少数民族、2名单和直接选举总计共540格与档案数值一致。中文表头缺字，列名与地区行按数值对应，未据此认定正式逐人名单已核。直接432人234席，名单159人100席。');out.all.verificationReports.push('sources/history-expansion/national-assembly-1996-nccu-party-count-review.json');return out;
}
function assembly1996KaohsiungOriginalCoverage(out,archive,regional,normalize=defaultNorm){
 const county=out.counties.find(c=>c.county===countyKey(normalize('高雄縣'),1996)),ds=archive?.districts,sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
 if(out.office!=='national-assembly'||out.year!==1996||!county||archive.year!==1996||archive.county!=='高雄縣'||archive.date!=='1996-03-23'||archive.source?.imageVerified!==true||ds?.length!==4||new Set(ds.map(d=>d.code)).size!==4||sum(ds,d=>d.candidates.length)!==26||sum(ds,d=>d.winners.length)!==12||sum(ds,d=>d.scope.length)!==27)throw Error('1996高雄县代表原件范围错误');
 for(const d of ds){const ref=regional.districts.find(r=>r.code===d.code&&r.county===archive.county);
  if(!ref||ref.candidates.length!==d.candidates.length||ref.seats!==d.seats||d.winners.length!==d.seats||new Set(d.candidates.map(c=>c.number)).size!==d.candidates.length||d.candidates.filter(c=>c.elected).length!==d.seats||new Set(d.winners.map(w=>w.name)).size!==d.seats||sum(d.candidates,c=>c.votes)!==ref.valid_votes||d.validVoteSum!==ref.valid_votes||JSON.stringify([...d.scope].sort())!==JSON.stringify(ref.towns.map(t=>t.town).sort()))throw Error('1996高雄县代表选区对账错误');
  for(const c of d.candidates){const x=ref.candidates.find(r=>r.number===c.number);if(!x||x.name!==c.name||x.gender!==c.gender||(x.party==='無'?null:x.party)!==c.recommendedParty||x.votes!==c.votes||x.elected!==c.elected||c.incumbent!==null||![382,383,384].includes(c.printedPage))throw Error('1996高雄县代表逐人原件对账错误');}
  if(d.winners.some(w=>![380,381].includes(w.printedPage)||!d.candidates.some(c=>c.elected&&c.name===w.name&&c.gender===w.gender&&c.recommendedParty===w.recommendedParty&&c.votes===w.votes)))throw Error('1996高雄县代表当选名册对账错误');
 }
 if(sum(ds,d=>d.validVoteSum)!==archive.totals.votes||archive.totals.fieldConflicts!==0)throw Error('1996高雄县代表原件票数汇总错误');
 county.rosterVerified=true;county.rosterCountVerified=true;county.evidenceDimensions={...(county.evidenceDimensions||{}),roster:true};
 const metric=(group,label,complete,total)=>({group,label,complete,total});
 for(const e of [out.all,county]){const all=e===out.all;
  e.metrics.push(metric('core','高雄县区域候选人正式清册逐人已核',26,26),metric('identity','高雄县区域独立当选名册已核',12,12),metric('geography','高雄县区域原表乡镇归属已核',27,27));
  e.coverageNotes.push('原高雄县选委会清册印380–384页原图核验：4区26名候选人、12名当选者及27乡镇归属均与既有数据一致；推荐政党空白保留，原件不含现任及分乡得票统计，不解决现任冲突。');
  e.verificationReports.push('sources/history-expansion/national-assembly-1996-kaohsiung-county-original-review.json');
 }
 return out;
}
const taipeiProvincial1989OriginalPath='sources/history-expansion/provincial-council-taipei-1989-official.json';
const taipeiAssembly1996OriginalPath='sources/history-expansion/national-assembly-taipei-1996-original-review.json';
function checkedOriginalTowns(g,names,totals,expectedStats,normalize){
 const fail=()=>{throw Error('原台北县乡镇原表范围或逐级对账错误')},sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),fs=Object.keys(fields);
 const cs=g.candidates||g.candidateReferences,ts=g.towns,s=g.statistics;
 if(!cs||cs.length!==names.length||cs.some((c,i)=>c.number!==i+1||normalize(c.name)!==normalize(names[i])||Object.hasOwn(c,'elected'))||!ts||ts.length!==29||new Set(ts.map(t=>t.town)).size!==29||!s||Object.hasOwn(g,'seats'))fail();
 for(const t of ts){const p=t.statistics;if(!t.town||t.votes?.length!==cs.length||t.votes.some(n=>!valid(n))||!p||fs.some(f=>!valid(p[f]))||sum(t.votes,n=>n)!==p.valid_votes||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters)fail();}
 if(fs.some((f,i)=>s[f]!==expectedStats[i]||sum(ts,t=>t.statistics[f])!==s[f])||totals.some((v,i)=>sum(ts,t=>t.votes[i])!==v))fail();
 return {candidates:cs,towns:ts,statistics:s};
}
function provincialTaipei1989OriginalCoverage(out,a,snapshot,normalize=defaultNorm){
 const county=out.counties.find(c=>c.county===countyKey(normalize('臺北縣'),1989)),ref=snapshot.contests.find(c=>c.county==='臺北縣'&&c.electorate==='regional'),r=a?.regional,src=a?.source;
 if(out.office!=='provincial-council'||out.year!==1989||!county||!ref||a.schemaVersion!==1||a.office!==out.office||a.year!==1989||a.date!=='1989-12-02'||a.county!=='臺北縣'||src?.url!=='https://web.cec.gov.tw/api/file/25c28440-7266-4165-a67e-05837adfa65f.pdf'||src.sha256!=='36482787e73f63b02b29757b0efa7139a33c4608936681a9c7792632c6221d49'||src.imageVerified!==true||a.minority?.length!==2||county.verificationReports.includes(taipeiProvincial1989OriginalPath))throw Error('原台北县1989省议员原件范围或重复错误');
 const region=checkedOriginalTowns(r,ref.candidates.map(c=>c.name),ref.candidates.map(c=>c.votes),[1762958,1315131,1265561,49570],normalize);
 if(r.candidates.some((c,i)=>c.votes!==ref.candidates[i].votes)||a.registeredVotersReview?.secondary!==ref.statistics.registered_voters||a.registeredVotersReview.official!==r.statistics.registered_voters||a.registeredVotersReview.difference!==-10)throw Error('1989省议员原始选举人数差异不符');
 const totals=[[2792,597],[319,197,476,100,134]],stats=[[6478,3649,3389,260],[2117,1299,1226,73]],ds=['平地山胞（北區）','山地山胞'];
 const groups=a.minority.map((g,i)=>{const d=snapshot.contests.find(c=>c.district===ds[i]);if(!d||g.ballot!==['plains-north','mountain'][i]||g.scope!=='taipei-county-only'||g.pdfPage!==i+3||g.countyCandidateTotals?.join()!==totals[i].join())throw Error('1989少数民族地方范围错误');return checkedOriginalTowns(g,d.candidates.map(c=>c.name),totals[i],stats[i],normalize);});
 if(groups.some(g=>g.towns.some(t=>!region.towns.some(r=>r.town===t.town))))throw Error('1989少数民族乡镇范围错误');
 county.originalTownArchives=[{title:'1989区域省议员：29乡镇得票及投票统计',source:src.url,pdfPages:[1,2],...region},...groups.map((g,i)=>({title:'1989'+['平地少数民族北区','山地少数民族'][i]+'：仅原台北县地方票',source:src.url,pdfPages:[i+3],...g}))];
 for(const e of [out.all,county]){
  e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';
  e.towns+=29;e.townRows+=551;
  if(e===county){const m=e.metrics.find(m=>m.label==='分乡镇完整得票');m.complete=29;m.total=29;}
  else{const m=e.metrics.find(m=>m.label==='分乡镇完整得票');m.complete+=29;}
  e.metrics.push({group:'core',label:'原台北县区域官方候选人得票已核',complete:19,total:19},{group:'statistics',label:'原台北县区域官方乡镇四项统计',complete:29,total:29},{group:'geography',label:'原台北县少数民族地方候选人票格',complete:203,total:203},{group:'statistics',label:'原台北县少数民族地方四项统计',complete:58,total:58});
  e.verificationReports.push(taipeiProvincial1989OriginalPath);
  e.coverageNotes.push('原台北县1989省议员原表4页已核：新增29乡镇551格区域票及两类少数民族203格地方票，87组四项统计；区域19人县级票数完全一致。官方选举人数1,762,958与现有二手1,762,968差10人，本原表档采用前者，二手原档及全省旧汇总保留，不分摊。少数民族地方票不增加法定席次或全区票数；本表不含现任及正式推荐。29乡区域原表接入2011历史参考图，非当届法定边界。');
 }
 return out;
}
function assemblyTaipei1996OriginalCoverage(out,a,snapshot,normalize=defaultNorm){
 const county=out.counties.find(c=>c.county===countyKey(normalize('臺北縣'),1996)),ws=a?.regionalWinners,src=a?.sources;
 if(out.office!=='national-assembly'||out.year!==1996||!county||a?.schemaVersion!==1||a.office!==out.office||a.year!==1996||a.date!=='1996-03-23'||a.county!=='臺北縣'||src?.winners?.url!=='https://web.cec.gov.tw/api/file/48b2c390-733f-404e-be6b-e5365c9b866b.pdf'||src.winners.sha256!=='80d1e2c7a8de3df1ed03e289b5983f9874f495c67c51acd37dfee48f0b71fdd6'||src.winners.imageVerified!==true||src?.townReturns?.url!=='https://web.cec.gov.tw/api/file/98b14b7c-1f22-4ec3-992f-bcf3e80d9f89.pdf'||src.townReturns.sha256!=='d052de5c500a779a08f4b2d7b4a25ef6c57511049eb48f26054821223e01f7bd'||src.townReturns.imageVerified!==true||ws?.length!==33||new Set(ws.map(w=>w.name)).size!==33||a.minority?.length!==2||county.verificationReports.includes(taipeiAssembly1996OriginalPath))throw Error('原台北县1996代表原件范围或重复错误');
 const ds=snapshot.regional.districts.filter(d=>d.county==='臺北縣');
 for(const w of ws){const d=ds.find(d=>d.code==='03|001|'+String(w.district).padStart(2,'0')),c=d?.candidates.find(c=>c.name===w.name);
  if(!c||!c.elected||c.votes!==w.votes||c.gender!==w.gender||![1,2,3].includes(w.pdf_page)||w.recommended_party!==null&&w.recommended_party!==c.party||Object.hasOwn(w,'incumbent'))throw Error('1996代表当选原册逐人对账错误');}
 if(ds.length!==7||ds.some(d=>ws.filter(w=>d.code==='03|001|'+String(w.district).padStart(2,'0')).length!==d.seats)||ws.filter(w=>w.recommended_party!==null).length!==31)throw Error('1996代表原册当选名额或推荐范围错误');
 const totals=[[1650,343,907,726,444,137,1755],[480,709,251,379,159]],stats=[[9469,6225,5962,263],[3117,2064,1978,86]];
 const groups=a.minority.map((g,i)=>{const d=snapshot.minority.ballots.find(b=>b.ballot===['plains','mountain'][i]);if(!d||g.ballot!==d.ballot||g.scope!=='taipei-county-only'||g.pdfPage!==i+4||g.countyCandidateTotals?.join()!==totals[i].join())throw Error('1996代表少数民族地方范围错误');return checkedOriginalTowns(g,d.candidates.map(c=>c.name),totals[i],stats[i],normalize);});
 const sourceTownAlias={'汐止市':'汐止鎮','蘆洲市':'蘆洲鄉','樹林市':'樹林鎮'};
 const oldTowns=new Set(ds.flatMap(d=>d.towns.map(t=>sourceTownAlias[t.town]||t.town)));
 if(groups.some(g=>g.towns.some(t=>!oldTowns.has(t.town))))throw Error('1996代表少数民族乡镇范围错误');
 const variant=a.sourceVariants?.[0];if(a.sourceVariants?.length!==1||variant.ballot!=='mountain'||variant.number!==5||variant.printed!==150||variant.townSum!==159||variant.status!=='retained-source-internal-difference')throw Error('1996代表原印合计异文未保留');
 county.originalTownArchives=groups.map((g,i)=>({title:'1996'+['平地少数民族','山地少数民族'][i]+'代表：仅原台北县地方票',source:src.townReturns.url,pdfPages:[i+4],...g}));
 county.originalWinnerArchive={source:src.winners.url,winners:ws.map(w=>({...w,name:normalize(w.name),recommended_party:w.recommended_party===null?null:normalize(w.recommended_party)}))};
 for(const e of [out.all,county]){
  e.metrics.push({group:'identity',label:'原台北县区域正式当选名册已核',complete:33,total:33},{group:'identity',label:'原台北县当选人明确正式推荐',complete:31,total:33},{group:'geography',label:'原台北县少数民族地方候选人票格',complete:348,total:348},{group:'statistics',label:'原台北县少数民族地方四项统计',complete:58,total:58});
  e.verificationReports.push(taipeiAssembly1996OriginalPath);
  e.coverageNotes.push('原台北县1996代表原图：7区33名正式当选者的姓名、性别和票数一致，31项明确推荐、2项原空栏保留。新增两类少数民族县内348格地方票及58组四项统计，不分配地方席次、不加到法定选区票数。山地第5号原印县合计150、29乡镇相加159，县有效1978与逐乡相符；原印和明细并存，不补减9票，不改变全区候选人票或性别／现任冲突。');
 }
 const local=out.all.metrics.find(m=>m.label==='少数民族分地区票表');if(local)local.complete+=58;
 return out;
}
function nationalAssemblyCoverage(snapshot,normalize=defaultNorm,options={}){
 const provider=options.nationalAssemblyProvider||root.HistoryNationalAssembly||(typeof module!=='undefined'&&module.exports?require('./history-national-assembly.js'):null);
 if(!provider)throw Error('代表名单票校验组件未载入');
 const errors=provider.validate(snapshot),verified=!errors.length&&snapshot.nominationRosterStatus==='final-gazette-transcribed-and-certified-winners-reconciled',metric=(group,label,complete,total)=>({group,label,complete,total});
 function entry(county,profiles,all=false){
  const towns=all?snapshot.towns:snapshot.towns.filter(t=>normalize(t.county)===normalize(profiles[0].county)),n=towns.length;
  return {county,status:errors.length?'conflict':all&&!verified?'partial':'core',dataStatus:errors.length?'conflict':all&&!verified?'partial':'complete',verificationStatus:errors.length?'conflict':'partial',sourceState:errors.length?'conflict':'archive_checked',rosterVerified:all&&verified,rosterCountVerified:all&&!errors.length,
   contests:all?1:0,candidates:all?12:0,countyRows:profiles.length*12,townRows:n*12,towns:n,
   metrics:[...(all?[metric('coverage','法定名单席次分配范围',1,1),metric('coverage','政党及联盟名单',12,12),metric('core','名单分配席次',300,300),metric('identity','正式公告当选人名录',snapshot.lists.reduce((n,l)=>n+l.members.length,0),300),metric('identity','完整提名名录及提名顺序',verified?686:0,verified?686:null)]:[]),metric('geography','县市名单票',profiles.length,all?25:1),metric('geography','乡镇市区名单票',n,all?368:n),metric('statistics','县市投票统计',profiles.length,all?25:1),metric('statistics','乡镇市区投票统计',n,all?368:n)],
   coverageNotes:[all?(verified?'2005年全域12组正式提名686人，与300名当选人逐组核对；县市、乡镇不另分配席次。':'2005年为全域唯一名单席次分配范围，12组名单、300席。完整提名名录及提名顺序尚未取得，部分姓名尚待原件逐字复核。'):'本县市为名单票的报告范围，不分配县市或乡镇当选席次。','逐级票数与投票统计及名单席次算术核对通过；当届原始测绘边界及部分原始资料仍待核。',...errors.slice(0,5)],
   verificationReports:['reports/history-expansion-national-assembly-2005-audit.json']};
 }
 return {office:'national-assembly',year:2005,all:entry('全部地区',snapshot.counties,true),counties:snapshot.counties.map(p=>entry(countyKey(normalize(p.county),2005),[p]))};
}
 // Council township records may be stored outside snapshot.rows. Count the
 // exact candidate-town cells of a reconciled archive, not its number of
 // contests, statistics or verification checks. Snapshot rows take precedence
 // for a matching cell (notably 2022 and 2026), including recorded zero votes.
 function addCouncilArchiveTownCounts(snapshot,norm,year,archive,contestById,members,get,all,townSets){
  const alias=e=>({plainsIndigenous:'plains',mountainIndigenous:'mountain'}[e]||e||'regional'),text=v=>norm(v),key=(...v)=>JSON.stringify(v),rawIds=new Set(),rawNames=new Set();
  const scope=(county,el,town)=>[countyKey(norm(county),year),alias(el),canonicalTown(norm(town))];
  for(const r of snapshot.rows||[]){if(r.type!=='council'||r.level!=='town'||!r.county||!r.town)continue;const k=scope(r.county,r.electorate,r.town);for(const id of [r.candidateId,r.candidacy_id].filter(Boolean))rawIds.add(key(...k,id));const name=r.name||r.candidate,number=r.number??r.ballot_number;if(r.district&&name&&number!=null)rawNames.add(key(...k,text(r.district),String(number).trim(),text(name)));}
  for(const [id,d] of contestById){const a=archive?.[id],cs=members.get(id)||[];if(!Array.isArray(a?.rows)||!a.rows.length||!cs.length||a.contest_id!=null&&a.contest_id!==id||a.county!=null&&countyKey(norm(a.county),year)!==countyKey(norm(d.county_name),year)||a.electorate!=null&&alias(a.electorate)!==alias(d.electorate))continue;const byId=new Map(cs.map(c=>[c.candidacy_id,c])),cells=new Map(),sums=new Map(),townsById=new Map();let ok=byId.size===cs.length;
   for(const r of a.rows){const c=byId.get(r.candidacy_id),town=canonicalTown(norm(r.town));if(!c||!town||String(c.ballot_number)!==String(r.ballot_number)||!valid(r.votes)){ok=false;break}const k=key(c.candidacy_id,town);if(cells.has(k)){ok=false;break}cells.set(k,{c,town});sums.set(c.candidacy_id,(sums.get(c.candidacy_id)||0)+r.votes);const ts=townsById.get(c.candidacy_id)||new Set();ts.add(town);townsById.set(c.candidacy_id,ts);}
   if(!ok||new Set([...townsById.values()].map(ts=>key(...[...ts].sort()))).size!==1||cs.some(c=>!sums.has(c.candidacy_id)||sums.get(c.candidacy_id)!==c.votes)||!valid(d.valid_votes)||[...sums.values()].reduce((n,v)=>n+v,0)!==d.valid_votes)continue;
   const b=get(d.county_name);if(!b)continue;for(const {c,town} of cells.values()){const k=scope(d.county_name,d.electorate,town),existing=rawIds.has(key(...k,c.candidacy_id))||[d.district_name,d.district_name_official].filter(Boolean).some(dn=>[c.candidate_name,c.candidate_name_official].filter(Boolean).some(name=>rawNames.has(key(...k,text(dn),String(c.ballot_number).trim(),text(name)))));for(const x of [all,b]){if(!existing)x.townRows++;if(!townSets.has(x))townSets.set(x,new Set());townSets.get(x).add(b.county+'|'+town);}}
  }
 }
 function analyze(snapshot,office,normalize=defaultNorm,options={}){
  if(office==='township'&&snapshot?.judicialJianshi?.proofPath==='sources/history-1998-jianshi-township-final-partial-20261226.json'&&Array.isArray(options.evidence?.entries)){
   const note='1998年新竹县尖石乡：主表采用司法终审确定的1号曾效忠1422票、3号江瑞乾1423票，曾原当选无效。2号谢应隆931属旧一审及推导版本，终审未独立取得，不混计；新当选公告、完整终审第三人票与全乡有效／无效票待核。初次开票与选举人、实投、投票率另保留。';
   options={...options,evidence:{...options.evidence,entries:options.evidence.entries.map(e=>e.year===1998&&e.office==='township'&&['新竹县','新竹縣'].includes(e.county)&&e.recountEvidence==='sources/history-1998-jianshi-township-recount-20261204.json'?{...e,sourceConflict:true,conflictNote:note,note:[e.note,'司法终审两人票数已采用，其余候选票和新当选公告未获，不作为完整正式终审。'].filter(Boolean).join('；'),currentRecountEvidence:snapshot.judicialJianshi.proofPath}:e)}};
  }
  if(Number(snapshot.year)===1989&&['mayor','provincial-council'].includes(office))return earlyLocalCoverage(snapshot,office,normalize);
  if(office==='national-assembly')return Number(snapshot.year)===2005?nationalAssemblyCoverage(snapshot,normalize,options):earlyAssemblyCoverage(snapshot,normalize);
  if(office==='provincial-council')return provincialCouncilCoverage(snapshot,normalize,options);
  if(office==='governor')return governorCoverage(snapshot,normalize,options);
  const norm=v=>normalize(defaultNorm(v)),buckets=new Map(),ids=new Set((snapshot.elections||[]).filter(e=>e.office===office).map(e=>e.election_id));
  const create=county=>({county,contests:0,candidates:0,countyRows:0,townRows:0,towns:0,missingVotes:0,missingWinners:0,missingNumber:0,missingGender:0,missingParty:0,missingIncumbent:0,unreconciled:0,missingFields:Object.fromEntries(Object.keys(fields).map(f=>[f,0])),partialArchives:0,townProfileGaps:0,coverageNotes:[],declared:false,notApplicable:false});
  const all=create('全部地区'),get=county=>{county=countyKey(norm(county),Number(snapshot.year));if(!county||aggregateName(county))return null;if(!buckets.has(county))buckets.set(county,create(county));return buckets.get(county)};
  const contestById=new Map(),members=new Map(),townSets=new Map(),electionById=new Map((snapshot.elections||[]).map(e=>[e.election_id,e]));
  for(const c of snapshot.contests||[]){if(!ids.has(c.election_id)){if(office==='township')get(c.county_name);continue}contestById.set(c.contest_id,c);get(c.county_name)}
  for(const e of snapshot.elections||[])if(ids.has(e.election_id)){
   for(const county of Array.isArray(e.counties)?e.counties:[]){const b=get(county);if(b)b.declared=true}
   for(const county of Array.isArray(e.noElectionCounties)?e.noElectionCounties:[]){const b=get(county);if(b)b.notApplicable=true}
  }
  for(const c of snapshot.candidacies||[]){if(!contestById.has(c.contest_id))continue;const rows=members.get(c.contest_id)||[];rows.push(c);members.set(c.contest_id,rows)}
  // Legislative turnout is published as a separate, independently reconciled
  // ballot-level asset. Do not mistake a missing field in the candidate-results
  // snapshot for an absent ballot statistic. Never allocate a county total to
  // one district when the county has multiple constituencies.
  const legislative=office==='legislative',turnout=options.turnout||null;
  const regionalCount=new Map();
  if(legislative)for(const c of contestById.values())if(c.electorate==='regional')
   regionalCount.set(c.county_name,(regionalCount.get(c.county_name)||0)+1);
  const districtNumber=s=>{
   const a=String(s||'').match(/第\s*(\d+)\s*选/);if(a)return String(Number(a[1]));
   const b=String(s||'').match(/第([一二三四五六七八九十]+)选/);if(!b)return'';
   const m={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10},v=b[1];
   return String(v==='十'?10:v.startsWith('十')?10+(m[v[1]]||0):v.endsWith('十')?(m[v[0]]||0)*10:m[v]||'');
  };
  const completeProfile=(p,v)=>Array.isArray(p)&&p.length===4&&p.every(valid)&&
   p[0]>=p[1]&&p[1]===p[2]+p[3]&&valid(v)&&p[2]===v;
  const legislativeProfile=c=>{
   if(!legislative)return null;
   const electorate=c.electorate||electionById.get(c.election_id)?.electorate;
   if(electorate==='party'&&Number(snapshot.year)<2008)return null;
   const original=Object.keys(fields).map(k=>c[k]);
   if(completeProfile(original,c.valid_votes))return original;
   const candidates=turnout?.ballots?.[electorate];
   let profile=null;
   if(electorate==='regional'){
    const count=regionalCount.get(c.county_name)||0,number=districtNumber(c.district_name);
    profile=count>1?candidates?.district?.[c.county_name]?.[number]:
     candidates?.county?.[c.county_name];
   }else profile=candidates?.national;
   if(completeProfile(profile,c.valid_votes))return profile;
   if(electorate==='plains'&&Number(snapshot.year)===1992){
    const county=snapshot.geographicProfiles?.plains?.county||{};
    const rows=Object.values(county);
    if(rows.length){
     const totals=[0,1,2,3].map(i=>rows.reduce((sum,row)=>sum+row[i],0));
     if(completeProfile(totals,c.valid_votes))return totals;
    }
   }
   return null;
  };
  for(const [id,c] of contestById){
   const rows=members.get(id)||[],b=get(c.county_name),partyBallot=office==='legislative'&&(c.electorate||electionById.get(c.election_id)?.electorate)==='party';
   const profile=legislativeProfile(c);
   for(const x of [all,b].filter(Boolean)){
    x.contests++;x.candidates+=rows.length;
    for(const [f] of Object.entries(fields))if(!valid(c[f])&&!profile&&
     !(partyBallot&&Number(snapshot.year)<2008))x.missingFields[f]++;
    if(!rows.length||rows.some(r=>!valid(r.votes)))x.missingVotes++;
    if((['mayor','council','township','president'].includes(office)||legislative&&!partyBallot)&&
     (!rows.length||rows.some(r=>typeof r.elected_official!=='boolean')||
     valid(c.seats)&&rows.filter(r=>r.elected_official===true).length!==c.seats))x.missingWinners++;
    if(valid(c.valid_votes)&&rows.length&&rows.every(r=>valid(r.votes))&&rows.reduce((n,r)=>n+r.votes,0)!==c.valid_votes)x.unreconciled++;
    for(const r of rows){if(!partyBallot&&!String(r.ballot_number??'').trim())x.missingNumber++;if(!partyBallot&&!['男','女','男性','女性'].includes(r.gender))x.missingGender++;if(!String(r.party_name??'').trim()||/缺失|未知|待核/.test(r.party_name))x.missingParty++;if(!partyBallot&&typeof r.incumbent_at_election!=='boolean')x.missingIncumbent++}
   }
  }
  for(const r of snapshot.rows||[]){if((r.type!==office&&!(legislative&&r.electorate))||!['county','town'].includes(r.level))continue;const b=get(r.county);if(!b)continue;
   for(const x of [all,b]){if(r.level==='county')x.countyRows++;else{x.townRows++;if(r.town){if(!townSets.has(x))townSets.set(x,new Set());townSets.get(x).add(office==='council'?b.county+'|'+canonicalTown(norm(r.town)):norm(r.county)+'|'+norm(r.town))}}}
  }
  if(office==='council'&&options.councilTown)addCouncilArchiveTownCounts(snapshot,norm,Number(snapshot.year),options.councilTown,contestById,members,get,all,townSets);
  const fragments=office==='township'?snapshot.partialTownshipReturns:office==='council'?snapshot.partialCouncilReturns:[];
  for(const p of Array.isArray(fragments)?fragments:[]){const b=get(p.county||p.county_name);if(!b)continue;b.partialArchives++;all.partialArchives++}
  if(office==='township'&&Number(snapshot.year)===1994)for(const f of fragments||[]){const p=f.reported_partial_profile;if(!p)continue;const b=get(f.county);if(!b||p.town!=='達仁鄉'||p.status!=='yearbook-row-conflict-registered-voters-provisional'||p.registered_voters_as_printed!==2937||p.candidate_count!==5||p.male_candidates!==5||p.female_candidates!==0||p.ballots_cast!==null||p.valid_votes!==null||p.invalid_votes!==null||p.source_report!==eastDaren1990Path||!f.winners?.some(w=>w.town===p.town&&w.name===p.winner_name))throw Error('1994达仁乡部分年报证据不符');const note='达仁乡年报原印选举人数2,937（待核）、5名男性候选人；票数及投票率疑似串用1998年，未采纳。完整逐人票表仍缺。';b.coverageNotes.push(note);all.coverageNotes.push('台东县：'+note);}
  // Partial turnout archives contribute separately, never as full candidate returns.
  if(office==='township'){
   const completeKeys=new Set([...contestById.values()].map(c=>countyKey(norm(c.county_name),Number(snapshot.year))+'|'+canonicalTown(norm(c.district_name))));
   const profiles=new Map(),conflicting=new Set();
   for(const f of Array.isArray(fragments)?fragments:[]){
    const b=get(f.county||f.county_name);if(!b||!f.source_url)continue;
    for(const p of f.profiles||[]){
     const town=canonicalTown(norm(p.town)),key=b.county+'|'+town,v=Object.keys(fields).map(k=>p[k]);
     if(!town||completeKeys.has(key)||!completeProfile(v,p.valid_votes))continue;
     const prev=profiles.get(key);if(prev&&JSON.stringify(prev.values)!==JSON.stringify(v))conflicting.add(key);
     else if(!prev)profiles.set(key,{county:b.county,town,values:v});
    }
   }
   for(const key of conflicting)profiles.delete(key);
   for(const x of [all,...buckets.values()]){
    const rows=[...profiles.values()].filter(p=>x===all||p.county===x.county);
    if(rows.length){x.partialTurnoutProfileCount=rows.length;x.coverageNotes.push('另有 '+rows.length+' 个乡镇已收录并通过票数加总校验的四项投票统计（选举人数、投票人数、有效票、无效票），不重复计入完整票表。'+(x===all?'':'已补统计：'+rows.map(p=>p.town).join('、')+'。'))}
   }
  }
  if(legislative&&Number(snapshot.year)===1992){
   for(const [ballot,g] of Object.entries(snapshot.geographicProfiles||{}))for(const [county,areas] of Object.entries(g.town||{}))for(const [town,p] of Object.entries(areas))if(!Array.isArray(p)||p.some(v=>!valid(v))){const b=get(county);if(b)b.townProfileGaps++;all.townProfileGaps++}
   for(const county of snapshot.regionalTownCoverage?.withoutTownReturns||[]){const b=get(county),note='区域民代乡镇市区得票尚缺原始票表；县级结果完整。';if(b){b.partialArchives++;b.coverageNotes.push(note)}all.partialArchives++;all.coverageNotes.push(county+'：'+note)}
   const hs=get('高雄市');if(hs)hs.coverageNotes.push('11区已收录选举人数及候选人得票；投票人数、无效票待原档。');
   const ms=get('连江县');if(ms)ms.coverageNotes.push('四乡已收录区域与山地得票；分票种选举人数尚缺，区域一处票数对调待独立原表复核。');
   all.coverageNotes.push('区域27个选区、25个县市投票概况已对账。平地与山地候选人有效票均已闭合；地方投票统计尚有未定位差额。');
  }
  const declaredPartial=(snapshot.elections||[]).some(e=>ids.has(e.election_id)&&e.coverage==='partial');
  for(const x of [all,...buckets.values()]){
   x.towns=townSets.get(x)?.size||0;
   const has=x.contests>0||x.countyRows>0||x.townRows>0;
   // All person-level fields are mandatory for full coverage; evaluateV2 also checks roster and provenance.
   const gaps=x.missingVotes||x.missingWinners||x.unreconciled||x.missingNumber||
    x.missingGender||x.missingIncumbent||
    x.missingParty||Object.values(x.missingFields).some(Boolean);
   const na=x===all?null:applicability(x.county,snapshot.year,office);
   x.status=x.partialArchives||has&&(gaps||x.townProfileGaps||x===all&&declaredPartial)?'partial':has?'recorded':x.notApplicable||na?'na':x.declared?'missing':'unknown';
   if(!has&&na)x.reason=na.reason;
  }
  // An explicitly missing county must also be reflected in the whole archive.
  if([...buckets.values()].some(b=>['partial','missing'].includes(b.status))||(legislative&&(snapshot.voteReconciliation?.some(x=>x.unassignedVotes>0)||snapshot.regionalTownCoverage?.withoutTownReturns?.length>0)))all.status='partial';
  const result=evaluateV2(snapshot,office,norm,options,{year:snapshot.year,office,all,counties:[...buckets.values()]},contestById,members,legislativeProfile);
  return options.penghuLaterReview?appendPenghuLaterReview(result,snapshot,options.penghuLaterReview,norm):result;
 }

 // The August order establishes textual scope and quotas, not map polygons or vote results.
 const districtNoticeFile='reports/2026-council-district-notice.json';
 const districtNoticeGazette='https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032154/ch02/type3/gov15/num2/Eg.htm';
 const districtNoticeText=(value,norm)=>norm(String(value??'').normalize('NFKC')).replace(/\s+/g,'').replace(/臺/g,'台').replace(/巿/g,'市').replace(/坵/g,'丘');
 const byDistrictId=(a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0;
 function districtNoticeChecks(report,norm){
  if(report?.schemaVersion!==1||report.year!==2026||report.office!=='council'||report.documentNumber!=='中選務字第1153150253號'||report.documentDate!=='2026-08-20'||report.gazette!==districtNoticeGazette||!(/^[a-f0-9]{64}$/).test(report.htmlSha256||'')||!Array.isArray(report.counties)||report.counties.length!==22)return [];
  const inScope=new Set(),counties=new Set(),checks=[];
  for(const bucket of report.counties){
   const name=districtNoticeText(bucket?.county,norm),rows=bucket?.districts;
   if(!name||counties.has(name)||!Array.isArray(rows)||!rows.length)return [];
   counties.add(name);
   for(const row of rows){
    if(!Array.isArray(row)||row.length!==6)return [];
    const [id,el,scope,seats,quota,shared]=row;
    if(!/^council:[0-9]{5}:[0-9]{2}$/.test(id||'')||inScope.has(id)||!['regional','plains','mountain'].includes(el)||typeof scope!=='string'||!scope.trim()||!valid(seats)||!seats||!valid(quota)||!Array.isArray(shared)||shared.length===1)return [];
    if(shared.length&&(el==='regional'||!shared.includes(id)||new Set(shared).size!==shared.length||shared.some(x=>!rows.some(r=>r?.[0]===x&&r[1]===el&&r[4]===quota&&Array.isArray(r[5])&&r[5].join('|')===shared.join('|')))))return [];
    if(quota>(shared.length?rows.filter(r=>shared.includes(r[0])).reduce((n,r)=>n+r[3],0):seats))return [];
    inScope.add(id);
   }
   checks.push({year:2026,office:'council',county:name,kind:'council_district_notice',label:'选区范围文字、应选席次与妇女保障名额',report:districtNoticeFile,source:districtNoticeGazette,
    note:'2026年8月20日当届公告，仅验证选区范围文字及法定名额，不验证边界图形或投开票结果；共享保障席次按组核验。',
    expected:rows.map(([id,el,scope,seats,quota,shared])=>[id,el,districtNoticeText(scope,norm),seats,quota,quota>0?[...shared].sort():[]]).sort(byDistrictId)});
  }
  return inScope.size===221?checks:[];
 }
 // Coverage v2: independent expected roster, observed fields, geography and source evidence.
 // Counts from the snapshot itself are never treated as an independent expected roster.
 // Only unambiguous whole-town scopes are used as expected geography. A village-level
 // description, a countywide minority electorate, or an unspecified scope is not a roster.
 function explicitTownScope(d,norm=defaultNorm){
  if(d?.electorate&&d.electorate!=='regional')return null;
  const a=(d?.scope_names||[]).flatMap(t=>String(t).split(/[、，,；;]+/)).map(t=>canonicalTown(norm(t))).filter(Boolean);
  return a.length&&a.every(t=>/^[^\s（）()]+[乡鄉镇鎮市区區]$/.test(t)&&!/(原住民|少数民族|全县|全市|全縣|全區|全区|部分|所辖|所轄|及|与|與)/.test(t))?new Set(a):null;
 }
 function cycleEvidence(snapshot,office,norm,countyKey,contestById,evidence){
 const year=Number(snapshot.year),key=e=>e.county==='全部地区'?e.county:countyKey(norm(e.county),year);
 const entries=(evidence?.entries||[]).filter(e=>Number(e.year)===year&&e.office===office);
 const checks=(evidence?.verifiedChecks||[]).filter(e=>Number(e.year)===year&&e.office===office);
 if(!['mayor','council'].includes(office)||!Array.isArray(snapshot.cycleYears)||snapshot.cycleYears.length<2)return {entries,checks};
 const earlier=new Set(snapshot.cycleYears.map(Number).filter(y=>y!==year));
 const yearsByCounty=new Map();
 const electionYears=new Map((snapshot.elections||[]).map(e=>[e.election_id,Number(e.year)]));
 for(const d of contestById.values()){
  const k=countyKey(norm(d.county_name),year),y=electionYears.get(d.election_id)||Number(String(d.election_date||d.election_id).slice(0,4));
  if(!yearsByCounty.has(k))yearsByCounty.set(k,new Set());
  yearsByCounty.get(k).add(y);
 }
 const applies=e=>e.office===office&&earlier.has(Number(e.year))&&key(e)!=='全部地区'&&yearsByCounty.get(key(e))?.size===1&&yearsByCounty.get(key(e)).has(Number(e.year));
 const byCounty=new Map(entries.map(e=>[key(e),e]));
 for(const e of (evidence?.entries||[]).filter(applies)){
  const k=key(e),current=byCounty.get(k);
  const useEarlier=!current||current.rosterVerified!==true&&e.rosterVerified===true&&!e.referenceOnly;
  const selected=useEarlier?{...e,actualElectionYear:Number(e.year)}:{...current};
  if(current?.sourceConflict||e.sourceConflict){
   selected.sourceConflict=true;
   selected.conflictNote=[...new Set([current?.conflictNote,e.conflictNote].filter(Boolean))].join('；');
  }
  byCounty.set(k,selected);
 }
 // Do not apply a previous calendar year's all-area aggregate to a combined cycle.
 // Keep a declared historical aggregate conflict visible without borrowing its totals.
 const earlierConflicts=(evidence?.entries||[]).filter(e=>e.office===office&&earlier.has(Number(e.year))&&key(e)==='全部地区'&&e.sourceConflict);
 if(earlierConflicts.length){
  const current=byCounty.get('全部地区')||{year,office,county:'全部地区'};
  byCounty.set('全部地区',{...current,sourceConflict:true,conflictNote:[...new Set([current.conflictNote,...earlierConflicts.map(e=>e.conflictNote||e.note)].filter(Boolean))].join('；')});
 }
 const fingerprint=e=>JSON.stringify([key(e),e.kind,e.electorate??null,e.contest_id??null,e.expected]);
 const seen=new Set(checks.map(fingerprint));
 for(const e of (evidence?.verifiedChecks||[]).filter(applies)){
  const k=fingerprint(e);
  if(!seen.has(k)){checks.push({...e,actualElectionYear:Number(e.year)});seen.add(k)}
 }
 return {entries:[...byCounty.values()],checks};
}
 const exactIds=(ids,set)=>Array.isArray(ids)&&ids.length===set.size&&ids.every(id=>set.has(id))&&new Set(ids).size===ids.length;
 // Compose independently verified county rosters, not the observed candidate list.
 // A missing county, conflicting source, repeated ID, or incompatible aggregate
 // denominator blocks the union. National ballot/nominee scopes are not county unions.
 function composeLocalRoster(office,year,result,byEvidence,contestIds,candidateIds){
  if(!['mayor','council','township'].includes(office))return null;
  const all=result.all,prior=byEvidence.get('全部地区')||{};
  if(prior.sourceConflict||prior.rosterVerified===true||all.partialArchives)return null;
  const buckets=new Map(result.counties.map(b=>[b.county,b]));
  const expected=countyRows([result]).filter(name=>{
   const b=buckets.get(name);
   return !!b?.contests||(!applicability(name,year,office)&&b?.status!=='na');
  });
  if(!expected.length)return null;
  const ds=[],cs=[],sources=[];
  for(const name of expected){
   const b=buckets.get(name),e=byEvidence.get(name);
   if(!b||!b.contests||b.partialArchives||!e?.rosterVerified||e.referenceOnly||e.sourceConflict||!e.source||
     !valid(e.expectedContests)||!valid(e.expectedCandidates)||e.expectedContests!==b.contests||e.expectedCandidates!==b.candidates||
     !exactIds(e.contestIds,contestIds.get(b))||!exactIds(e.candidateIds,candidateIds.get(b)))return null;
   ds.push(...e.contestIds);cs.push(...e.candidateIds);sources.push({county:name,year:e.actualElectionYear??e.year,source:e.source,report:e.rosterVerificationReport||null});
  }
  if(!exactIds(ds,contestIds.get(all))||!exactIds(cs,candidateIds.get(all))||ds.length!==all.contests||cs.length!==all.candidates)return null;
  if((valid(prior.expectedContests)&&prior.expectedContests!==ds.length)||(valid(prior.expectedCandidates)&&prior.expectedCandidates!==cs.length)||
     (Array.isArray(prior.contestIds)&&!exactIds(prior.contestIds,new Set(ds)))||(Array.isArray(prior.candidateIds)&&!exactIds(prior.candidateIds,new Set(cs))))return null;
  return {...prior,year,office,county:'全部地区',expectedContests:ds.length,expectedCandidates:cs.length,contestIds:ds,candidateIds:cs,rosterVerified:true,referenceOnly:false,composedCountyRoster:true,composedCountySources:sources,source:prior.source||'各当届县市独立名录核验凭据的无重复并集（详见县市行）',note:[prior.note,'所有适用县市的独立候选人及选区名录均按实际投票年份精确核验，合并后逐项匹配全区名录；不代替投票统计、历史边界或全国票种的独立核验。'].filter(Boolean).join('；')};
 }
 function evaluateV2(snapshot,office,norm,options,result,contestById,members,legislativeProfile){
  const year=Number(snapshot.year),all=result.all,bs=new Map(result.counties.map(b=>[b.county,b]));
  const get=name=>bs.get(countyKey(norm(name),year));
  const observed=[all,...result.counties], metrics=new Map(observed.map(b=>[b,new Map()]));
  const add=(b,key,label,group,ok,n=1)=>{if(!b||!n)return;let m=metrics.get(b).get(key);if(!m){m={key,label,group,complete:0,total:0};metrics.get(b).set(key,m)}m.total+=n;if(ok)m.complete+=n};
  const count=(b,key,label,group,a,n)=>{if(!n||!b)return;add(b,key,label,group,true,a);add(b,key,label,group,false,n-a)};
  const nonblank=v=>typeof v==='string'&&!!v.trim()&&!/缺失|未知|待核/.test(v);
  const gender=v=>['男','女','男性','女性'].includes(v);
  const ident=(n,name)=>String(n??'').trim()+'|'+norm(name);
  const person=(c,b,office,contest)=>{
   const cancelled=year===2002&&c.candidacy_id==='2002-council:云林县:regional:第6选举区:1'&&c.votes===0&&c.elected_official===false;
   for(const x of [all,b].filter(Boolean)){
    add(x,'name','候选人姓名','core',nonblank(c.candidate_name)||cancelled);
    add(x,'number','候选人号次','core',nonblank(String(c.ballot_number??'')));
    add(x,'party','推荐政党','core',nonblank(c.party_name));
    add(x,'votes','候选人得票','core',valid(c.votes));
    add(x,'elected','当选标记','core',typeof c.elected_official==='boolean');
    add(x,'gender','候选人性别','identity',gender(c.gender));
    add(x,'incumbent','当届现任身份','identity',typeof c.incumbent_at_election==='boolean');
    if(office==='president'){add(x,'deputy_name','副职候选人姓名','identity',nonblank(c.deputy_name));add(x,'deputy_gender','副职候选人性别','identity',gender(c.deputy_gender))}
   }
  };
  const group=(arr,key)=>{const m=new Map();for(const r of arr){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
  const rows=(snapshot.rows||[]).filter(r=>r.type===office||office==='legislative'&&r.electorate);
  for(const r of rows){
   if(r.level!=='county'||!r.county||office==='legislative'&&r.electorate==='party'&&year<2008)continue;
   for(const x of [all,get(r.county)].filter(Boolean)){
    const v=x.countyVoteView??={complete:0,total:0};v.total++;if(valid(r.votes))v.complete++;
   }
  }
  const townRows=rows.filter(r=>r.level==='town'&&r.town);
  const rowKey=(el,county,id)=>el+'|'+county+'|'+id;
  const rowIndex=group(townRows,r=>rowKey(r.electorate||'regional',norm(r.county),r.electorate==='party'?norm(r.party):ident(r.number,r.name||r.candidate)));
  const nationalIndex=group(townRows,r=>rowKey(r.electorate||'regional','*',r.electorate==='party'?norm(r.party):ident(r.number,r.name||r.candidate)));
  const townProfileIndex=new Map((snapshot.townProfiles||[]).filter(p=>!p.office||p.office===office).map(p=>[norm(p.county)+'|'+canonicalTown(norm(p.town)),p]));
  const profileOK=(p,v)=>p&&Object.keys(fields).every(k=>valid(p[k]))&&p.registered_voters>=p.ballots_cast&&p.ballots_cast===p.valid_votes+p.invalid_votes&&p.valid_votes===v;
  const groupByCounty=group([...contestById.values()],d=>countyKey(norm(d.county_name),year));
  const candidateIds=new Map(observed.map(b=>[b,new Set()]));
  const contestIds=new Map(observed.map(b=>[b,new Set()]));
  const localConflicts=new Set(),geographyGaps=new Map(observed.map(b=>[b,[]]));
  const duplicate=(b)=>{localConflicts.add(all);if(b)localConflicts.add(b)};
  for(const [id,d] of contestById){
   const b=get(d.county_name),targets=[all,b].filter(Boolean),cs=members.get(id)||[],party=office==='legislative'&&d.electorate==='party',legacyParty=party&&year<2008;
   for(const x of targets){
    contestIds.get(x).add(id);for(const c of cs)candidateIds.get(x).add(c.candidacy_id||ident(c.ballot_number,c.candidate_name));
    add(x,'candidate_list','有候选人结果的选区','core',cs.length>0);
    if(!party)add(x,'seats','应选席次','core',valid(d.seats)&&d.seats>0);
    if(!party)add(x,'winner_count','当选人数与席次','core',valid(d.seats)&&d.seats>0&&cs.length>0&&cs.every(c=>typeof c.elected_official==='boolean')&&cs.filter(c=>c.elected_official).length===d.seats);
    add(x,'valid_reconcile','候选人票数与有效票对账','core',valid(d.valid_votes)&&cs.length>0&&cs.every(c=>valid(c.votes))&&cs.reduce((a,c)=>a+c.votes,0)===d.valid_votes);
    if(!legacyParty){const p=legislativeProfile(d);const v=Object.fromEntries(Object.keys(fields).map((f,i)=>[f,p?p[i]:d[f]]));for(const [f,label] of Object.entries(fields))add(x,f,label,'statistics',valid(v[f]));add(x,'profile','完整投票概况','statistics',profileOK(v,d.valid_votes));if(Object.keys(fields).every(f=>valid(v[f]))&&!profileOK(v,d.valid_votes))duplicate(b)}
    if(office==='council'){const g=d.reserved_seats_group;add(x,'reserved','妇女保障名额','statistics',valid(d.reserved_seats)||!!(g&&valid(g.reserved)&&g.source&&g.verification_status!=='pending_original_notice'));add(x,'scope','选区划分范围','geography',!!(d.scope_names?.length||snapshot.councilDistrictGeometry?.[id]||(d.scope_evidence?.kind==='verified-historical-legal-text'&&d.scope_evidence?.source&&d.scope_evidence?.reference)))}
    if(office==='legislative'&&d.electorate==='regional'){
     x.regionView??={votes:0,stats:0,total:0};
     const view=x.regionView;
     view.total++;if(cs.length&&cs.every(c=>valid(c.votes)))view.votes++;
     const p=legislativeProfile(d);
     if(Object.keys(fields).every((k,i)=>valid(p?p[i]:d[k])))view.stats++;
    }
    if(office==='legislative'&&d.electorate==='regional')add(x,'scope','选区划分范围','geography',!!(d.scope_names?.length||snapshot.legislativeDistrictGeometry?.[id]));
   }
   if(valid(d.valid_votes)&&cs.length&&cs.every(c=>valid(c.votes))&&cs.reduce((a,c)=>a+c.votes,0)!==d.valid_votes)duplicate(b);
   if(!party&&valid(d.seats)&&cs.length&&cs.every(c=>typeof c.elected_official==='boolean')&&cs.filter(c=>c.elected_official).length!==d.seats)duplicate(b);
   const numbers=cs.map(c=>String(c.ballot_number??'').trim()).filter(Boolean);if(!party&&new Set(numbers).size!==numbers.length)duplicate(b);
   for(const c of cs){if(party){for(const x of targets){add(x,'party_ballot_name','政党票名单','core',nonblank(c.party_name));add(x,'party_ballot_votes','政党得票','core',valid(c.votes));}}else person(c,b,office,d)}
   if(office==='township'||legacyParty)continue;
   // Archive loader validates each candidate and town against district totals; no inferred split.
   const archive=office==='council'?options.councilTown?.[id]:null;
   let split=!!archive?.rows?.length,splitProfiles=false;
   const expectedScope=office==='council'?explicitTownScope(d,norm):null;
   if(split){
    const towns=group(archive.rows,r=>canonicalTown(norm(r.town)));
    const missing=expectedScope?[...expectedScope].filter(t=>!towns.has(t)):[];
    if(missing.length){split=false;for(const x of targets)geographyGaps.get(x).push({contestId:id,district:d.district_name,towns:missing});}
    const pp=group(archive.town_profiles||[],p=>canonicalTown(norm(p.town)));
    const fs=Object.keys(fields);
    splitProfiles=split&&pp.size===towns.size&&[...towns].every(([t,rr])=>pp.get(t)?.length===1&&profileOK(pp.get(t)[0],rr.reduce((n,r)=>n+r.votes,0)))&&fs.every(f=>valid(d[f])&&[...pp.values()].reduce((n,p)=>n+p[0][f],0)===d[f]);
   }
   if(!archive?.rows?.length){
    const picked=[];let ok=cs.length>0;
    for(const c of cs){
     const key=party?norm(c.party_name):ident(c.ballot_number,c.candidate_name);
     let rr=(aggregateName(norm(d.county_name))?nationalIndex:rowIndex).get(rowKey(d.electorate||'regional',aggregateName(norm(d.county_name))?'*':norm(d.county_name),key))||[];
     if(office==='council'||office==='legislative'&&d.electorate==='regional')rr=rr.filter(r=>(r.candidateId!=null&&(r.candidateId===c.candidacy_id||r.candidateId===c.candidate_id))||norm(r.district)===norm(d.district_name)||((groupByCounty.get(countyKey(norm(d.county_name),year))||[]).filter(k=>k.electorate===d.electorate).length===1));
     if(!rr.length||rr.some(r=>!valid(r.votes))||rr.reduce((a,r)=>a+r.votes,0)!==c.votes)ok=false;
     picked.push(...rr);
    }
    const towns=group(picked,r=>norm(r.county)+'|'+canonicalTown(norm(r.town)));
    // Every observed town must have one row per candidate, including recorded zeros.
    const missing=expectedScope?[...expectedScope].filter(t=>![...towns.keys()].some(k=>k.endsWith('|'+t))):[];
    if(missing.length)for(const x of targets)geographyGaps.get(x).push({contestId:id,district:d.district_name,towns:missing});
    split=ok&&towns.size>0&&[...towns.values()].every(a=>a.length===cs.length&&new Set(a.map(r=>r.candidateId|| (party?norm(r.party):ident(r.number,r.name||r.candidate)))).size===cs.length)&&(!expectedScope||[...expectedScope].every(t=>[...towns.keys()].some(k=>k.endsWith('|'+t))));
    if(split&&(office==='mayor'||office==='president'))splitProfiles=[...towns].every(([k,a])=>profileOK(townProfileIndex.get(k),a.reduce((n,r)=>n+r.votes,0)));
    if(split&&office==='legislative')splitProfiles=null; // checked independently in the ballot-level audit, not inferred from candidate returns
   }
   for(const x of targets){add(x,'town_split','分乡镇市区候选人得票明细','geography',split);if(splitProfiles!==null)add(x,'town_statistics','分乡镇市区投票统计','geography',splitProfiles)}
  }
  if(office==='legislative'){
   const groups=group(rows.filter(r=>['county','town'].includes(r.level)&&r.county&&!(year<2008&&r.electorate==='party')),r=>[r.electorate||'regional',r.level,r.county,r.level==='town'?r.town:''].join('|'));
   for(const [key,rr] of groups){
    const [el,level,county,town]=key.split('|'),b=get(county),n=rr.reduce((v,r)=>v+(valid(r.votes)?r.votes:NaN),0);
    const a=snapshot.geographicProfiles?.[el]?.[level]?.[county],t=options.turnout?.ballots?.[el]?.[level]?.[county];
    const v=level==='town'?(a?.[town]??t?.[town]):(a??t);
    const p=Array.isArray(v)?Object.fromEntries(Object.keys(fields).map((f,i)=>[f,v[i]])):null;
    if(p&&Object.keys(fields).every(f=>valid(p[f]))&&!profileOK(p,n))duplicate(b);
    for(const x of [all,b].filter(Boolean))add(x,level==='town'?'legislative_town_profile':'legislative_county_profile',level==='town'?'乡镇分票种投票统计':'县市分票种投票统计','geography',profileOK(p,n));
   }
  }
  // National list seats: party ballots are not people; require person-level list data separately.
  if(office==='legislative'){
   const model=options.partyModel;
   if(model){
    const nominations=[];let withdrawn=0;
    for(const p of model.parties||[]){
     for(const n of p.winners||[]){if(n.disqualified){withdrawn++;continue}nominations.push({name:n.name,gender:n.gender,incumbent:n.incumbent,rank:n.rank,elected:n.elected,party:p.party})}
     for(const name of new Set([...(p.overseasNominees||[]),...(p.overseasWinners||[])]))nominations.push({name,gender:p.overseasGender?.[name],incumbent:p.overseasIncumbent?.[name],rank:p.overseasNominees?.indexOf(name)>=0?p.overseasNominees.indexOf(name)+1:null,elected:p.overseasWinners?.includes(name),party:p.party});
    }
    for(const n of nominations){add(all,'nominee_name','不分区／侨选提名姓名','core',nonblank(n.name));add(all,'nominee_rank','不分区／侨选名单排序','core',valid(n.rank)&&n.rank>0);add(all,'nominee_party','不分区／侨选推荐政党','core',nonblank(n.party));add(all,'nominee_gender','不分区／侨选候选人性别','identity',gender(n.gender));add(all,'nominee_incumbent','不分区／侨选当届现任身份','identity',typeof n.incumbent==='boolean');add(all,'nominee_elected','不分区／侨选当选标记','core',typeof n.elected==='boolean')}
    add(all,'nominee_seats','不分区席次对账','core',model.matchesOfficial===true);
    if(valid(options.nominationCount)){const n=options.nominationCount===nominations.length+withdrawn?nominations.length:options.nominationCount;count(all,'nominee_coverage','不分区／侨选提名覆盖','core',Math.min(n,nominations.length),n);if(nominations.length>n)duplicate(null)}
    if(model.matchesOfficial===false)duplicate(null);
   }else add(all,'nominee_roster','不分区名单核查','core',false);
  }
  const {entries,checks}=cycleEvidence(snapshot,office,norm,countyKey,contestById,options.evidence);
  if(year===2026&&office==='council')checks.push(...districtNoticeChecks(options.councilDistrictNotice,norm));
  const byEvidence=new Map(entries.map(e=>[e.county==='全部地区'?e.county:countyKey(norm(e.county),year),e]));
  // Evidence rows may identify a wholly missing county, not only records already present.
  for(const [key,e] of byEvidence)if(key!=='全部地区'&&!bs.has(key)&&valid(e.expectedContests)&&e.expectedContests>0){
   const b={county:key,contests:0,candidates:0,countyRows:0,townRows:0,towns:0,status:e.referenceOnly?'unknown':'missing',missingFields:{},coverageNotes:[]};result.counties.push(b);observed.push(b);bs.set(key,b);metrics.set(b,new Map());candidateIds.set(b,new Set());contestIds.set(b,new Set());geographyGaps.set(b,[])
  }

  // Compare field-level evidence against the effective snapshot, not the raw archive.
  // An aggregate match never substitutes for exact roster or boundary verification.
  const same=(a,b)=>Array.isArray(b)?Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>same(v,b[i])):a===b;
  function checkValue(e){
   const [kind,arg]=e.kind.split(':');
   const county=e.county==='全部地区'?null:countyKey(norm(e.county),year);
   if(kind==='council_district_notice'){
    if(office!=='council'||year!==2026||county===null)return null;
    return [...contestById.values()].filter(d=>countyKey(norm(d.county_name),year)===county).map(d=>{
     const group=d.reserved_seats_group,q=group?.reserved??d.reserved_seats;
     const ids=group&&q>0?(group.county===d.county_name&&group.electorate===d.electorate&&d.reserved_seats===null&&Array.isArray(group.contestIds)?[...group.contestIds].sort():null):[];
     return [d.contest_id,d.electorate,districtNoticeText((d.scope_names||[]).join('、'),norm),d.seats,q??null,ids];
    }).sort(byDistrictId);
   }
   if(kind==='council_town_profiles'||kind==='council_town_candidate_votes'){
    const d=contestById.get(e.contest_id),a=options.councilTown?.[e.contest_id];
    if(office!=='council'||!d||!a||county!==null&&countyKey(norm(d.county_name),year)!==county)return null;
    if(kind==='council_town_profiles')return a.town_profiles?.length?a.town_profiles.map(p=>[canonicalTown(norm(p.town)),...Object.keys(fields).map(f=>p[f])]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0):null;
    return a.rows?.length?a.rows.map(r=>[canonicalTown(norm(r.town)),Number(r.ballot_number),norm(r.name),r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]):null;
   }
   if(kind==='council_town_ballot_votes'){
    const d=contestById.get(e.contest_id),a=options.councilTown?.[e.contest_id];
    if(office!=='council'||!d||!a?.rows?.length||countyKey(norm(d.county_name),year)!==county)return null;
    return a.rows.map(r=>[canonicalTown(norm(r.town)),Number(r.ballot_number),r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]);
   }
   if(kind==='ballot_town_profiles'){
    if(office!=='legislative'||county===null)return null;
    const profiles=Object.entries(options.turnout?.ballots?.[e.electorate]?.town||{}).find(([name])=>countyKey(norm(name),year)===county)?.[1];
    return profiles?Object.entries(profiles).map(([town,p])=>[canonicalTown(norm(town)),...p]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0):null;
   }
   if(kind==='council_district_profiles'){
    if(office!=='council'||county===null)return null;
    return [...contestById.values()].filter(d=>countyKey(norm(d.county_name),year)===county).map(d=>[d.contest_id,...['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(f=>d[f])]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
   }
   if(kind==='candidate_incumbency_records'){
    const ds=[...contestById.values()].filter(d=>county===null||countyKey(norm(d.county_name),year)===county),cs=ds.flatMap(d=>members.get(d.contest_id)||[]),ids=new Set(e.candidateIds||[]);
    const selected=cs.filter(c=>ids.has(c.candidacy_id));return ids.size===selected.length&&selected.length?selected.map(c=>[c.candidacy_id,c.incumbent_at_election]).sort((a,b)=>a[0].localeCompare(b[0])):null;
   }
   if(kind==='candidate_records'||kind==='candidate_public_result_records'){
    const ds=[...contestById.values()].filter(d=>county===null||countyKey(norm(d.county_name),year)===county);
    // Match the source parser's typographic normalization, preserving all name
    // letters and punctuation. Formatting differences are not data conflicts.
    const sourceText=v=>norm(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·');
    const party=p=>{const s=sourceText(p);return s.startsWith('无党籍')||s==='无'||s===''?'无党籍':s};
    const cs=ds.flatMap(d=>members.get(d.contest_id)||[]);
    return cs.length?cs.map(c=>[c.candidacy_id,year===2026&&office==='mayor'&&e.report===countyMayor2026ProofPath&&c.candidacy_id==='mayor:63000:004'?(c.candidate_name_official==='蕭文乾'&&c.candidate_name==='萧文乾'?'萧文乾':null):sourceText(c.candidate_name),String(Number(c.ballot_number)),party(c.party_name),c.gender,...(kind==='candidate_records'?[c.incumbent_at_election]:[]),c.elected_official,c.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0):null;
   }
   if(kind==='council_town_vote_cells'){
    const rr=(snapshot.rows||[]).filter(r=>r.type==='council'&&r.level==='town'&&r.electorate==='regional'&&countyKey(norm(r.county),year)===county);
    return office==='council'&&rr.length?rr.map(r=>[canonicalTown(norm(r.town)),Number(r.number),r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]):null;
   }
   if(kind==='regional_town_vote_cells'){
    const rr=(snapshot.rows||[]).filter(r=>r.level==='town'&&r.electorate==='regional'&&countyKey(norm(r.county),year)===county);
    return rr.length?rr.map(r=>[canonicalTown(norm(r.town)),Number(r.number),r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]):null;
   }
   if(kind==='town_candidate_votes'){
    const rr=(snapshot.rows||[]).filter(r=>r.level==='town'&&(office==='legislative'?!!r.electorate:r.type===office)&&(!e.electorate||r.electorate===e.electorate)&&(county===null||countyKey(norm(r.county),year)===county));
    return rr.length?rr.map(r=>[canonicalTown(norm(r.town)),Number(r.number),norm(r.name||r.candidate),r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]):null;
   }
   if(kind==='formal_winner_roster'){
    if(year!==2026||!['mayor','council','township'].includes(office)||county===null)return null;
    const canonical=v=>String(v??'').normalize('NFKC').replace(/\s+/g,'').replace(/[‧．.]/g,'·').replace(/’/g,"'").replace(/啓/g,'啟').replace(/吴/g,'吳');
    const ds=[...contestById.values()].filter(d=>countyKey(norm(d.county_name),year)===county);
    const core=root.HistoryCore||(typeof module!=='undefined'&&module.exports?require('./history-core.js'):null);
    return ds.flatMap(d=>(members.get(d.contest_id)||[]).filter(c=>c.elected_official===true).map(c=>[d.contest_id,c.candidacy_id,canonical(c.candidate_name_official),norm(c.party_name),c.gender,core?.winnerNoticeVotes2026?.(d,c,e.notice,snapshot.provenance)??c.votes,c.elected_official])).sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:0);
   }
   if(kind==='council_winner_identity'){
    const d=contestById.get(e.contest_id);if(office!=='council'||!d||countyKey(norm(d.county_name),year)!==county)return null;
    const cs=(members.get(d.contest_id)||[]).filter(c=>c.candidate_name_official===arg);
    if(cs.length!==1)return null;
    const c=cs[0];return [Number(d.district_number),c.candidate_name_official,c.gender,c.elected_official];
   }
   if(kind==='candidate_party'||kind==='candidate_record'||kind==='candidate_votes'||kind==='candidate_elected'){
    const ds=[...contestById.values()].filter(d=>(!e.electorate||d.electorate===e.electorate)&&(county===null||countyKey(norm(d.county_name),year)===county));
    const cs=ds.flatMap(d=>members.get(d.contest_id)||[]).filter(r=>norm(r.candidate_name)===norm(arg));
    if(cs.length!==1)return null;
    const r=cs[0];return kind==='candidate_party'?norm(r.party_name):kind==='candidate_votes'?r.votes:kind==='candidate_elected'?(typeof r.elected_official==='boolean'?r.elected_official:null):[norm(r.party_name),r.gender,r.votes,r.elected_official];
   }
   if(kind==='nominees'){
    const p=options.partyModel?.parties?.find(x=>norm(x.party)===norm(arg));
    return p?(p.winners||[]).filter(n=>!n.disqualified).length:null;
   }
   if(kind==='party_national'){
    const ds=[...contestById.values()].filter(d=>d.electorate==='party');
    const cs=ds.flatMap(d=>members.get(d.contest_id)||[]).filter(c=>norm(c.party_name)===norm(arg));
    return cs.length===1&&valid(cs[0].votes)?cs[0].votes:null;
   }
   if(kind==='party_profile'||kind==='party_profile_valid'||kind==='regional_profile'&&office==='legislative'){
    const el=kind==='regional_profile'?'regional':'party',p=options.turnout?.ballots?.[el];
    const v=county===null?p?.national:Object.entries(p?.county||{}).find(([name])=>countyKey(norm(name),year)===county)?.[1];
    return kind==='party_profile_valid'?v?.[2]??null:v??null;
   }
   const j=kind.lastIndexOf('_'),el=kind.slice(0,j),field=kind.slice(j+1);
   const ds=[...contestById.values()].filter(d=>(el==='council'?office==='council':d.electorate===el)&&(county===null||countyKey(norm(d.county_name),year)===county));
   if(!ds.length)return null;
   const cs=ds.flatMap(d=>members.get(d.contest_id)||[]);
   if(field==='candidates')return cs.length;
   if(field==='elected')return cs.length&&cs.every(c=>typeof c.elected_official==='boolean')?cs.filter(c=>c.elected_official).length:null;
   if(field==='votes')return ds.every(d=>valid(d.valid_votes))&&cs.length>0&&cs.every(c=>valid(c.votes))&&cs.reduce((n,c)=>n+c.votes,0)===ds.reduce((n,d)=>n+d.valid_votes,0)?cs.reduce((n,c)=>n+c.votes,0):null;
   if(field==='profile'){const f=Object.keys(fields);return ds.every(d=>f.every(k=>valid(d[k])))?f.map(k=>ds.reduce((n,d)=>n+d[k],0)):null}
   return null;
  }
  const union=options.disableCountyRosterUnion?null:composeLocalRoster(office,year,result,byEvidence,contestIds,candidateIds);
  if(union)byEvidence.set('全部地区',union);
  // Keep the NCCU original roster immutable. Only exact, independently reviewed tenure
  // corrections may change the expected incumbent cell; every other cell is still compared.
  const checked=checks.map(e=>{
   const actual=checkValue(e);
   if(office==='township'&&e.kind==='candidate_records'&&e.county==='连江县'&&Array.isArray(e.expected)&&e.expected.length===(year===1998?7:year===2002?8:-1)){
    const rules=[
     {year:1998,row:['1998-township:连江县:regional:东引乡:1','林日福','1','中国国民党','男',false,true,328],url:'https://www.dongyin.gov.tw/chhtml/Detail/2537?mcid=97270',date:'1998-01-24',method:'contemporary_officeholder_and_term_crosscheck',note:'1994-03-01至2001-06-20连续任期覆盖1998-01-24；保留政大原值。'},
     {year:1998,row:['1998-township:连江县:regional:莒光乡:2','王大捷','2','中国国民党','男',false,false,380],url:'https://www.chukuang.gov.tw/Chhtml/Detail/2579?mcid=52317',date:'1998-01-24',method:'official_continuous_term_contains_polling_date',start:'1994-03-01',end:'1998-02-28'},
     {year:2002,row:['2002-township:连江县:regional:北竿乡:1','王朝生','1','中国国民党','男',false,true,450],url:'https://www.beigan.gov.tw/Chhtml/content/2199',date:'2002-01-26',method:'official_continuous_term_contains_polling_date',start:'1998-03-01',end:'2006-03-01'}
    ].filter(r=>r.year===year);
    const adjudications=[];
    for(const r of rules){
     const id=r.row[0],originals=e.expected.filter(row=>row[0]===id),cs=(snapshot.candidacies||[]).filter(x=>x.candidacy_id===id),x=cs[0],src=x?.incumbent_source;
     if(originals.length!==1||!same(originals[0],r.row)||cs.length!==1||x.incumbent_at_election_original!==false||x.incumbent_at_election!==true||src?.source_url!==r.url||src.election_date!==r.date||src.method!==r.method)continue;
     if(r.start&&(src.term_start!==r.start||src.term_end!==r.end||src.source_head!=='7bcbe71a47acbb288f581e7828d2082a1934fc2b'||src.source_report!=='sources/history-expansion/research/lienchiang-township-1990-2005-tenure/incumbency-sources.json'||!(r.start<=r.date&&r.date<r.end)))continue;
     adjudications.push({candidateId:id,field:'incumbent_at_election',original:false,accepted:true,source:src.source_url,report:src.source_report,note:r.note||r.start+'至'+r.end+'任期覆盖'+r.date+'；保留政大原值，仅裁定此一字段。'});
    }
    if(adjudications.length){
     const ids=new Set(adjudications.map(x=>x.candidateId)),expected=e.expected.map(row=>ids.has(row[0])?row.map((v,i)=>i===5?true:v):row);
     return {...e,originalExpected:e.expected,expected,actual,adjudication:adjudications[0],adjudications,passed:same(actual,expected)};
    }
   }
   return {...e,actual,passed:same(actual,e.expected)};
  });
  for(const b of observed){
   const ev=byEvidence.get(b.county)||{},m=[...metrics.get(b).values()],actualContests=b.contests||0,actualCandidates=b.candidates||0;
   const coverage=[{key:'contest_coverage',label:'选区覆盖',group:'coverage',complete:actualContests,total:valid(ev.expectedContests)?ev.expectedContests:null,reference:!!ev.referenceOnly},{key:'candidate_coverage',label:'候选人／政党记录覆盖',group:'coverage',complete:actualCandidates,total:valid(ev.expectedCandidates)?ev.expectedCandidates:null,reference:!!ev.referenceOnly}];
   // All matching IDs, not simply equal counts, are necessary for verified roster coverage.
   const exact=(ids,set)=>Array.isArray(ids)&&ids.length===set.size&&ids.every(id=>set.has(id))&&new Set(ids).size===ids.length;
   const verified=ev.rosterVerified===true&&!ev.referenceOnly&&exact(ev.contestIds,contestIds.get(b))&&exact(ev.candidateIds,candidateIds.get(b))&&(!valid(ev.expectedContests)||ev.expectedContests===actualContests)&&(!valid(ev.expectedCandidates)||ev.expectedCandidates===actualCandidates);
   const missingIds=(ids,set)=>Array.isArray(ids)?[...new Set(ids)].filter(id=>!set.has(id)):null;
   const extraIds=(ids,set)=>Array.isArray(ids)?[...set].filter(id=>!ids.includes(id)):null;
   b.rosterDifferences={missingContests:missingIds(ev.contestIds,contestIds.get(b)),extraContests:extraIds(ev.contestIds,contestIds.get(b)),missingCandidates:missingIds(ev.candidateIds,candidateIds.get(b)),extraCandidates:extraIds(ev.candidateIds,candidateIds.get(b))};
   b.geographyGaps=geographyGaps.get(b)||[];
   b.rosterVerified=verified;if(ev.composedCountyRoster){b.composedCountyRoster=true;b.composedCountySources=ev.composedCountySources;}b.metrics=[...coverage,...m];b.sourceState=ev.sourceConflict||localConflicts.has(b)?'conflict':ev.sourceVerified===true&&snapshot.publicationStatus!=='provisional'?'verified':snapshot.publicationStatus==='provisional'?'provisional':'unverified';
   b.sourceReference=ev.sourceConflictReference||ev.source||null;b.coverageNotes=b.coverageNotes||[];
   b.verificationReports=[ev.rosterVerificationReport,ev.voteVerificationReport,ev.townVerificationReport,ev.postElectionEventReport].filter(Boolean);if(ev.postElectionEvents)b.postElectionEvents=ev.postElectionEvents;
   const fieldChecks=checked.filter(e=>b===all||countyKey(norm(e.county),year)===b.county);
   b.verificationReports=[...new Set([...b.verificationReports,...fieldChecks.map(c=>c.report).filter(Boolean)])];
   b.verificationChecks=fieldChecks;
   const passed=fieldChecks.filter(e=>e.passed);
   const mismatched=fieldChecks.filter(e=>!e.passed&&e.actual!=null);
   if(mismatched.length)b.sourceState='conflict';
   b.verificationSummary={passed:passed.length,conflicts:mismatched.length,unread:fieldChecks.filter(e=>e.actual==null).length,total:fieldChecks.length};
   b.evidenceDimensions={roster:verified,source:ev.sourceVerified===true,geography:ev.geographyVerified===true,boundary:ev.boundaryVerified===true};
   b.sourceConflictDeclared=!!ev.sourceConflict;
   b.sourceConflictNote=ev.conflictNote||ev.note||'';
   b.verifiedFieldCount=passed.length;
   const archiveCount=office==='council'&&options.councilTown?([...contestById.values()].filter(d=>(b===all||countyKey(norm(d.county_name),year)===b.county)&&options.councilTown[d.contest_id]?.rows?.length).length):0;
   if(archiveCount>0){b.archiveVerifiedCount=archiveCount;b.coverageNotes.push('已加载并通过逐候选人乡镇票数对账的议员档案：'+archiveCount+'区；此项不等于历史边界、选举名录或全部投票统计均已核实。')}
   if(passed.length&&b.sourceState==='unverified')b.sourceState='partial_verified';
   const countCheck=passed.find(e=>e.kind==='regional_candidates'||e.kind==='council_candidates');
   if(b!==all&&countCheck&&countCheck.expected===actualCandidates&&coverage[1].total===null){coverage[1].total=countCheck.expected;coverage[1].reference=false;}
   if(b!==all&&countCheck&&countCheck.expected===actualCandidates)b.rosterCountVerified=true;
   if(archiveCount&&b.sourceState==='unverified')b.sourceState='archive_checked';
   for(const note of [ev.note,ev.knownGap,ev.conflictNote,options.archiveError&&office==='council'?'乡镇拆分档案无法读取或尚未提供：'+options.archiveError:null])if(note)b.coverageNotes.push(note);
   const has=actualContests>0||b.countyRows>0||b.townRows>0,rosterEvidence=ev.rosterVerified===true&&!ev.referenceOnly,rosterMissing=rosterEvidence&&['missingContests','missingCandidates'].some(k=>b.rosterDifferences[k]?.length),rosterExtra=rosterEvidence&&['extraContests','extraCandidates'].some(k=>b.rosterDifferences[k]?.length),knownMissing=coverage.some(x=>x.total!==null&&!x.reference&&x.complete<x.total)||!!rosterMissing;
   const excess=coverage.some(x=>x.total!==null&&!x.reference&&x.complete>x.total);
   // A strict subset of an authoritative roster is missing data, not a source contradiction.
   const rosterConflict=!!rosterExtra;
   if(rosterConflict||excess)b.sourceState='conflict';
   const knownDenominators=coverage.every(x=>x.total!==null&&!x.reference);
   const fieldGaps=m.some(x=>x.complete<x.total);
   const absent=b.status==='missing'||knownMissing&&!has;
   // Two independent axes: missing data is not the same as missing verification.
   b.dataStatus=b.status==='na'?'na':b.status==='error'?'error':localConflicts.has(b)||excess||rosterConflict?'conflict':!has?(b.partialArchives?'partial':absent?'missing':'unknown'):knownMissing||fieldGaps||b.partialArchives||b.townProfileGaps||b.geographyGaps.length||ev.knownGap?'partial':knownDenominators&&verified?'complete':'unknown';
   b.verificationStatus=b.status==='na'?'na':b.status==='error'?'error':ev.sourceConflict||localConflicts.has(b)||mismatched.length||rosterConflict||excess?'conflict':snapshot.publicationStatus==='provisional'?'provisional':verified&&ev.sourceVerified===true&&ev.geographyVerified===true&&ev.boundaryVerified===true&&!b.verificationSummary.unread&&b.dataStatus==='complete'?'verified':verified||rosterMissing||passed.length||archiveCount||ev.sourceVerified===true?'partial':'unverified';
   const coreGap=m.some(x=>x.group==='core'&&x.complete<x.total);
   const otherGap=m.some(x=>x.group!=='core'&&x.complete<x.total)||!!ev.knownGap||!!b.townProfileGaps;
   const coreOK=verified&&!knownMissing&&!coreGap&&!b.partialArchives;
   const fullOK=coreOK&&!otherGap&&b.dataStatus==='complete'&&b.verificationStatus==='verified';
   if(b.status==='na'||b.status==='error')continue;
   b.status=ev.sourceConflict||localConflicts.has(b)||excess||mismatched.length||rosterConflict?'conflict':!has?(b.partialArchives?'partial':b.status==='missing'||knownMissing?'missing':'unknown'):coreGap||knownMissing||b.partialArchives?'partial':fullOK?'recorded':coreOK?'core':otherGap?'partial':'unknown';
   if(b.status==='unknown'&&has&&(passed.length||archiveCount||b.sourceState==='verified'||b.rosterCountVerified))b.status='partial_verified';
   if(b.status==='unknown'&&has)b.coverageNotes.push('已有记录；当届完整名录或来源核验不足，不能据现存字段认定100%收录。');
   if(!verified&&has)b.coverageNotes.push('选区／候选人总数及身份匹配尚未独立确认；字段比例仅针对已存记录。');
   if(ev.referenceOnly)b.coverageNotes.push('参考名录人数仅用于查找线索，不作为确定缺档或完整收录的依据。');
   if(b.sourceState==='provisional')b.coverageNotes.push('本站仍需逐项核对正式公告及原始票表；数据收录和来源核验分别统计。');
   if(ev.boundaryVerified!==true&&has)b.coverageNotes.push('历史边界尚无完整核验凭据。');
  }
  const applicable=result.counties.filter(b=>b.status!=='na');
  if(applicable.some(b=>b.dataStatus==='conflict'))all.dataStatus='conflict';
  else if(all.dataStatus!=='conflict'&&applicable.some(b=>['missing','partial'].includes(b.dataStatus)))all.dataStatus='partial';
  else if(all.dataStatus==='complete'&&applicable.some(b=>b.dataStatus==='unknown'||b.dataStatus==='error'))all.dataStatus='unknown';
  if(applicable.some(b=>b.verificationStatus==='conflict'))all.verificationStatus='conflict';
  else if(all.verificationStatus==='verified'&&applicable.some(b=>b.verificationStatus!=='verified'))all.verificationStatus='partial';
  if(result.counties.some(b=>b.status==='conflict')){all.status='conflict';all.sourceState='conflict'}
  else if(!['conflict','missing','na','error'].includes(all.status)&&result.counties.some(b=>['partial','missing'].includes(b.status)))all.status='partial';
  else if(all.status==='recorded'&&result.counties.some(b=>['unknown','partial_verified','core'].includes(b.status)))all.status='core';
  return result;
 }
 const hualien1994WinnerProofPath='sources/history-expansion/research/1994-hualien-council-roster-check/reconciliation.json';
 function appendHualien1994WinnerEvidence(snapshot,evidence,proof){
  const rows=proof?.rows,source=proof?.source,unresolved=proof?.unresolved;
  const invalid=()=>{throw Error('1994花莲县当选原件核验失败')};
  if(proof?.schema_version!==1||proof.office!=='council'||proof.county!=='花蓮縣'||proof.date!=='1994-01-29'||proof.term!==13||rows?.length!==33||new Set(rows.map(x=>x.candidate_name)).size!==33||new Set(rows.map(x=>x.district)).size!==10||rows.filter(x=>x.gender==='女').length!==6||rows.some(x=>x.elected_official!==true||!['男','女'].includes(x.gender)||x.printed_page<17||x.printed_page>20||['ballot_number','party_name','votes','vote_share','incumbent_at_election'].some(k=>x[k]!==null))||source?.archive_id!=='024c-13-01-030100-0017'||Object.keys(source.printed_pages||{}).length!==4||Object.values(source.printed_pages).some(x=>!/^[a-f0-9]{64}$/.test(x.sha256))||unresolved?.length!==1||unresolved[0].district!==5||unresolved[0].printed_roster_value!=='曾玉蘭'||unresolved[0].existing_staged_value!=='曾玉霞'||unresolved[0].existing_staged_candidate_number!==2)invalid();
  const ds=(snapshot.contests||[]).filter(x=>x.election_id==='1994-council-counties'&&x.county_name==='花莲县');
  if(ds.length!==10||ds.some(x=>!Number.isInteger(x.district_number)))invalid();
  const by=new Map(ds.map(x=>[x.district_number,x])),members=snapshot.candidacies||[];
  const exact=rows.filter(x=>x.baseline_match==='exact_name_same_district_gender_and_elected');
  if(exact.length!==32||rows.filter(x=>x.baseline_match==='unresolved_name_variant'&&x.candidate_name==='曾玉蘭'&&x.district===5).length!==1)invalid();
  const checks=exact.map(x=>({year:1994,office:'council',county:'花莲县',kind:'council_winner_identity:'+x.candidate_name,expected:[x.district,x.candidate_name,x.gender,true],contest_id:by.get(x.district).contest_id,electorate:by.get(x.district).electorate,source:source.printed_pages[x.printed_page].url,report:hualien1994WinnerProofPath,label:x.candidate_name+'：当选名册选区／性别／身份',note:'当届正式当选名册印'+x.printed_page+'页；不是完整候选票表，不核推荐、号次、得票或现任。'}));
  const known=members.find(x=>x.contest_id===by.get(5).contest_id&&Number(x.ballot_number)===2);
  if(!known||known.candidate_name_official!=='曾玉霞'||known.elected_official!==true)invalid();
  const previous=evidence?.verifiedChecks||[],seen=new Set(previous.map(e=>JSON.stringify([e.year,e.office,e.county,e.kind]))),entries=[...(evidence?.entries||[])];
  const i=entries.findIndex(x=>Number(x.year)===1994&&x.office==='council'&&['花莲县','花蓮縣'].includes(x.county));
  const old=i>=0?entries[i]:{year:1994,office:'council',county:'花莲县'};
  const note='1994花莲县正式当选名册33人，32人姓名、选区、性别及当选身份与现档相符；第5区印19页曾玉蘭／现档2号曾玉霞异文待当届选委会原票表裁定。不替换姓名、不增席，不据党籍推正式推荐。';
  const updated={...old,sourceConflict:true,sourceConflictReference:source.printed_pages['19'].url,conflictNote:[old.conflictNote,note].filter(Boolean).join('；'),rosterVerificationReport:hualien1994WinnerProofPath};
  if(i>=0)entries[i]=updated;else entries.push(updated);
  return {...evidence,entries,verifiedChecks:[...previous,...checks.filter(c=>!seen.has(JSON.stringify([c.year,c.office,c.county,c.kind])))]};
 }
 

 const local2010DimensionPath='reports/research-handoffs/20261206-2010-verification-dimensions.json';
 function appendLocal2010Dimensions(snapshot,office,evidence,proof){
  if(Number(snapshot.year)!==2010||!['mayor','council'].includes(office))return evidence;
  if(proof?.schemaVersion!==1||proof.year!==2010||proof.electionDate!=='2010-11-27'||proof.records?.length!==8)throw Error('2010核验凭据格式错误');
  const expected={'council|台北市':[8,103,'geography,source'],'council|新北市／台北县':[12,142,'geography,source'],'council|台中市':[16,137,'geography'],'council|台南市':[18,130,'source'],'council|高雄市':[15,134,'geography,source'],'mayor|新北市':[1,2,'geography'],'mayor|台南市':[1,2,'geography'],'mayor|高雄市':[1,3,'geography']};
  const unique=new Set(),ids=new Set();
  for(const r of proof.records){
   const k=r.office+'|'+r.county,dims=Object.keys(r.dimensions||{}).sort().join(',');
   if(unique.has(k)||!expected[k]||expected[k].join('|')!==[r.contests,r.candidates,dims].join('|')||!r.reports?.length||!r.note)throw Error('2010核验范围不一致');
   unique.add(k);for(const id of Object.values(r.dimensions)){if(!/^[a-f0-9]{24}$/.test(id)||ids.has(id))throw Error('2010核验任务键错误');ids.add(id);}
  }
  if(ids.size!==11)throw Error('2010核验维度数错误');
  const canon=c=>countyKey(defaultNorm(c),2010);
  const records=proof.records.filter(r=>r.office===office);
  const entries=(evidence?.entries||[]).map(e=>{
   if(Number(e.year)!==2010||e.office!==office||e.sourceConflict||e.rosterVerified!==true||e.referenceOnly)return e;
   const r=records.find(r=>canon(r.county)===canon(e.county));
   if(!r||e.expectedContests!==r.contests||e.expectedCandidates!==r.candidates)return e;
   const ds=(snapshot.contests||[]).filter(d=>canon(d.county_name)===canon(r.county)&&d.election_id==='2010-'+office);
   const cids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>cids.has(c.contest_id));
   if(ds.length!==r.contests||cs.length!==r.candidates||!exactIds(e.contestIds,cids)||!exactIds(e.candidateIds,new Set(cs.map(c=>c.candidacy_id))))return e;
   const a={...e,note:[e.note,r.note,'独立来源或分行政区票表核验，不代替个人现任或边界几何。'].filter(Boolean).join('；')};
   if(r.dimensions.source){a.sourceVerified=true;a.voteVerificationReport=local2010DimensionPath;}
   if(r.dimensions.geography){a.geographyVerified=true;a.townVerificationReport=local2010DimensionPath;}
   return a;
  });
  return {...evidence,entries};
 }


 const local2009SourcePath='reports/research-handoffs/20261206-2009-original-source-acceptance.json';
 function appendLocal2009Sources(snapshot,office,evidence,proof){
  if(![2009,2010].includes(Number(snapshot.year))||!['mayor','council','township'].includes(office))return evidence;
  const rs=proof?.records;
  if(proof?.schemaVersion!==1||proof.actualElectionDate!=='2009-12-05'||rs?.length!==48||rs.filter(r=>r.accepted===true).length!==44)throw Error('2009原始来源凭据范围错误');
  const groups=new Set(),ids=new Set(),contests=new Set(),candidates=new Set(),officeCounts={};
  const holds=new Set(['council|南投县','council|苗栗县','township|云林县','township|嘉义县']);
  const canon=c=>countyKey(defaultNorm(c),2009);
  for(const r of rs){
   const k=r.office+'|'+canon(r.county),prefix='2009-'+r.office+':';
   if(!['mayor','council','township'].includes(r.office)||groups.has(k)||ids.has(r.taskId)||!(/^[a-f0-9]{24}$/).test(r.taskId)||!r.contestIds?.length||!r.candidateIds?.length||r.accepted!==!holds.has(k)||(!r.accepted&&!r.holdReason)||r.researchPR!==(r.office==='council'?219:220))throw Error('2009原始来源凭据记录错误');
   groups.add(k);ids.add(r.taskId);officeCounts[r.office]=(officeCounts[r.office]||0)+1;
   const ds=new Set(r.contestIds);
   for(const id of r.contestIds){if(!id.startsWith(prefix)||contests.has(id)||canon(id.split(':')[1])!==canon(r.county))throw Error('2009原始选区键错误');contests.add(id);}
   for(const id of r.candidateIds){if(candidates.has(id)||!ds.has(id.slice(0,id.lastIndexOf(':')))||!/:[1-9]\d*$/.test(id))throw Error('2009原始候选键错误');candidates.add(id);}
  }
  if(contests.size!==372||candidates.size!==1459||officeCounts.council!==17||officeCounts.mayor!==17||officeCounts.township!==14)throw Error('2009原始来源凭据总数错误');
  const entries=(evidence?.entries||[]).map(e=>{
   if(e.office!==office||e.sourceConflict||e.referenceOnly||e.rosterVerified!==true)return e;
   if(!(Number(e.year)===2009||(office==='mayor'&&Number(e.year)===2010&&Number(e.electionYear)===2009)))return e;
   const r=rs.find(r=>r.office===office&&canon(r.county)===canon(e.county)&&r.accepted);
   if(!r)return e;
   const ds=(snapshot.contests||[]).filter(d=>d.election_id==='2009-'+office&&canon(d.county_name)===canon(r.county));
   const cids=new Set(ds.map(d=>d.contest_id)),cs=new Set((snapshot.candidacies||[]).filter(c=>cids.has(c.contest_id)).map(c=>c.candidacy_id));
   if(!exactIds(r.contestIds,cids)||!exactIds(r.candidateIds,cs)||!exactIds(e.contestIds,cids)||!exactIds(e.candidateIds,cs)||e.expectedContests!==cids.size||e.expectedCandidates!==cs.size)return e;
   return {...e,sourceVerified:true,voteVerificationReport:local2009SourcePath,note:[e.note,'2009-12-05原始开票清册按选区、号次、姓名、性别、明列推荐、票数及原始当选标记逐项对账；不将个人现任、乡镇细分或历史几何一并认定。'].filter(Boolean).join('；')};
  });
  return {...evidence,entries};
 }


 const local2005ChiayiPath='reports/research-handoffs/20261206-2005-chiayi-verification.json';
 function appendLocal2005Chiayi(snapshot,office,evidence,proof){
  const expected={council:[2006,7,56,'geography,source'],township:[2005,18,34,'geography,source']};
  const spec=expected[office];
  if(!spec||Number(snapshot.year)!==spec[0])return evidence;
  if(proof?.schemaVersion!==1||proof.county!=='嘉义县'||proof.actualElectionDate!=='2005-12-03'||proof.records?.length!==2)throw Error('2005嘉义核验凭据格式错误');
  const r=proof.records.find(x=>x.office===office);
  if(!r||r.auditYear!==spec[0]||r.contestIds?.length!==spec[1]||r.candidateIds?.length!==spec[2]||Object.keys(r.dimensions||{}).sort().join(',')!==spec[3])throw Error('2005嘉义核验范围错误');
  const ds=(snapshot.contests||[]).filter(d=>d.election_id==='2005-'+office&&defaultNorm(d.county_name)==='嘉义县'&&d.election_date===proof.actualElectionDate);
  const ids=new Set(ds.map(d=>d.contest_id)),cs=new Set((snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)).map(c=>c.candidacy_id));
  if(!exactIds(r.contestIds,ids)||!exactIds(r.candidateIds,cs))return evidence;
  return {...evidence,entries:(evidence?.entries||[]).map(e=>{
   if(Number(e.year)!==2005||e.office!==office||defaultNorm(e.county)!=='嘉义县'||e.sourceConflict||e.referenceOnly||e.rosterVerified!==true||!exactIds(e.contestIds,ids)||!exactIds(e.candidateIds,cs))return e;
   return {...e,sourceVerified:true,voteVerificationReport:local2005ChiayiPath,...(r.dimensions.geography?{geographyVerified:true,townVerificationReport:local2005ChiayiPath}:{}),note:[e.note,r.note].filter(Boolean).join('；')};
  })};
 }

 const chiayi2005MayorPath='sources/history-expansion/research/2005-chiayi-county-mayor-official/source.json';
 function appendChiayi2005Mayor(snapshot,office,evidence,proof){
  if(office!=='mayor'||Number(snapshot.year)!==2006)return evidence;
  const cid='2005-mayor:嘉义县:regional:嘉义县',ids=new Set([cid]),candIds=new Set([cid+':1',cid+':2']);
  if(proof?.contest_id!==cid||proof.actualElectionDate!=='2005-12-03'||proof.auditYear!==2006||proof.candidates?.length!==2||proof.taskIds?.source_verification!=='39726b8c4235f39306403359'||proof.taskIds?.geography_verification!=='4a72da5fbb83b6d920b440b2'||!['townPdf','precinctPdf','registerPdf'].every(k=>/^[a-f0-9]{64}$/.test(proof[k]?.sha256||'')&&proof[k].url.startsWith('https://web.cec.gov.tw/'))||proof.townPdf.pages!==2||proof.precinctPdf.pages!==22)throw Error('2005嘉义县长原件凭据不符');
  const ds=(snapshot.contests||[]).filter(d=>d.election_id==='2005-mayor'&&defaultNorm(d.county_name)==='嘉义县'&&d.election_date===proof.actualElectionDate),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id));
  if(ds.length!==1||!exactIds([cid],new Set(ds.map(d=>d.contest_id)))||cs.length!==2||!exactIds([...candIds],new Set(cs.map(c=>c.candidacy_id)))||ds[0].seats!==1)return evidence;
  const total=proof.countyTotals;
  if(!Array.isArray(total)||total.length!==9||total.some(x=>!Number.isSafeInteger(x)||x<0)||total[0]+total[1]!==total[2]||total[2]+total[3]!==total[4]||total[4]+total[5]!==total[6]||total[6]+total[7]!==total[8]||['valid_votes','invalid_votes','ballots_cast','registered_voters'].some((k,i)=>ds[0][k]!==total[[2,3,4,8][i]]))return evidence;
  for(const [i,c] of proof.candidates.entries()){
   const x=cs.find(r=>r.candidacy_id===cid+':'+(i+1));
   if(!x||String(c.ballot_number)!==String(i+1)||c.votes!==total[i]||c.elected_official!==(i===0)||Object.entries(c).some(([k,v])=>k==='ballot_number'?String(x[k])!==String(v):x[k]!==v))return evidence;
  }
  return {...evidence,entries:(evidence?.entries||[]).map(e=>Number(e.year)===2006&&e.office===office&&defaultNorm(e.county_name??e.county)==='嘉义县'&&!e.sourceConflict&&!e.referenceOnly&&e.rosterVerified===true&&exactIds(e.contestIds,ids)&&exactIds(e.candidateIds,candIds)?{...e,sourceVerified:true,geographyVerified:true,voteVerificationReport:chiayi2005MayorPath,townVerificationReport:chiayi2005MayorPath,note:[e.note,'2005嘉义县长原始名册及18乡镇36票格、72项投票统计独立复核；467投票所汇总与原表闭合。未认证历史矢量或个人现任。'].filter(Boolean).join('；')}:e)};
 }

 const yilan2005PostElectionPath='sources/history-expansion/research/2005-yilan-council-official/post-election-event-official-meeting-review.json';
function appendYilan2005PostElection(snapshot,office,evidence,p){
 const fail=()=>{throw Error('宜兰2005第8区任内异动原件范围不符')};
 const id='2005-council:宜兰县:regional:第8选举区',d=snapshot?.contests?.find(x=>x.contest_id===id),cs=snapshot?.candidacies?.filter(x=>x.contest_id===id);
 const orig=[[1,'游祥德',7515,true],[4,'劉石純',7498,true],[2,'張春煌',4686,true],[3,'楊政誠',4470,false],[5,'陳慧珠',2416,false]];
 const events=[['2007-12-31',4,'劉石純','invalidation_final',true],['2008-01-29',3,'楊政誠','replacement_announced',false]];
 if(Number(snapshot.year)!==2006||office!=='council'||p?.schemaVersion!==1||p.office!==office||p.date!=='2005-12-03'||p.auditYear!==2006||p.county!=='宜兰县'||p.district!==8||d?.election_date!==p.date||d.seats!==3||cs?.length!==5||p.source?.kind!=='official-cec-meeting-minutes'||p.source.meeting!==375||p.source.date!=='2008-02-01'||p.source.url!=='https://web.cec.gov.tw/api/file/9db403a2-8f94-4ae6-8c39-3d2c3439485d.pdf'||p.source.sha256!=='3614e13bec295a2f697e4c8f7831319398776c66100e7458a93ddd06faf0c4c6'||p.source.bytes!==441354||p.source.pages?.join()!=='2,3,4'||p.source.reopenedByRoot!==true||p.court?.finalDate!=='2007-12-31'||p.court.directCourtJudgmentsRetrieved!==false||p.announcement?.date!=='2008-01-29'||p.announcement.document!=='中選一字第0973100042號'||p.announcement.verifiedByMeetingPage!==4||p.announcement.access!=='public indexed text; direct HTTP521, bytes not retrieved'||JSON.stringify(p.originalCandidates?.map(x=>[x.number,x.name,x.votes,x.initialElected]))!==JSON.stringify(orig)||JSON.stringify(p.events?.map(x=>[x.date,x.number,x.name,x.kind,x.initialElected]))!==JSON.stringify(events))fail();
 for(const [n,name,v,e] of orig){const c=cs.find(x=>Number(x.ballot_number)===n);if(!c||c.candidate_name_official!==name||c.votes!==v||c.elected_official!==e)fail();}
 const rows=evidence?.entries?.filter(e=>e.office===office&&defaultNorm(e.county_name??e.county)==='宜兰县'&&Number(e.electionYear??e.year)===2005);
 if(rows?.length!==1||!rows[0].contestIds?.includes(id)||rows[0].postElectionEventReport||rows[0].sourceVerified!==true)fail();
 const note='任内异动（不改变初次选举结果）：第8区刘石纯（初当选7,498票）当选无效判决2007-12-31确定并解除职权；杨政诚（初落选4,470票）2008-01-29公告递补。中选会2008-02-01第375次会议追认。';
 return {...evidence,entries:evidence.entries.map(e=>e===rows[0]?{...e,note:[e.note,note].filter(Boolean).join('；'),postElectionEvents:p.events,postElectionEventReport:yilan2005PostElectionPath}:e)};
}
 const yilanLocalAcceptancePath='reports/research-handoffs/20261206-yilan-local-provincial-winner-acceptance.json';
 function appendYilanLocalAcceptance(snapshot,office,evidence,proof){
  if(![1998,2002,2005,2006].includes(Number(snapshot.year)))return evidence;
  if(proof?.schemaVersion!==1||proof.county!=='宜兰县'||proof.records?.length!==9)throw Error('宜兰核验凭据格式错误');
  const r=proof.records.find(r=>r.office===office&&r.auditYear===Number(snapshot.year));
  if(!r)return evidence;
  const ds=(snapshot.contests||[]).filter(d=>d.election_id===r.year+'-'+office&&defaultNorm(d.county_name)==='宜兰县'&&d.election_date===r.date);
  const ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),byId=new Map(cs.map(c=>[c.candidacy_id,c]));
  if(!exactIds(r.contestIds,ids)||!exactIds(r.candidateIds,new Set(byId.keys()))||r.rows?.length!==cs.length||new Set(r.rows.map(x=>x.id)).size!==cs.length)return evidence;
  const trim=x=>String(x??'').replace(/\s/g,'');
  if(r.rows.some(x=>{const c=byId.get(x.id);return !c||trim(c.candidate_name_official)!==trim(x.name)||c.gender!==x.gender||c.votes!==x.votes||c.elected_official!==x.elected||trim(c.party_name_official)!==(trim(x.party)||'無')}))return evidence;
  const permitted=(office==='mayor'&&[1997,2001,2005].includes(r.year))||(office==='township'&&[1998,2005].includes(r.year))||(office==='council'&&[2002,2005].includes(r.year));
  if(r.sourceVerified!==permitted)return evidence;
  return {...evidence,entries:(evidence?.entries||[]).map(e=>{
   if(e.office!==office||defaultNorm(e.county_name??e.county)!=='宜兰县'||Number(e.electionYear??e.year)!==r.year||e.referenceOnly||e.rosterVerified!==true||!exactIds(e.contestIds,ids)||!exactIds(e.candidateIds,new Set(byId.keys())))return e;
   return {...e,note:[e.note,r.notes].filter(Boolean).join('；'),voteVerificationReport:yilanLocalAcceptancePath,...(permitted&&!e.sourceConflict?{sourceVerified:true}:{}),...(r.year===1998&&office==='council'&&proof.adjudication1998?.status==='resolved'&&proof.conflict1998?.length===2&&proof.conflict1998.every(x=>{const c=byId.get(x.id);return c&&c.votes===x.votes&&c.elected_official===x.original&&x.original!==x.nccu;})&&!e.sourceConflict?{resolvedSourceConflict:proof.adjudication1998,sourceConflict:false}:r.year===1998&&office==='council'?{sourceConflict:true,sourceConflictReference:yilanLocalAcceptancePath,conflictNote:[e.conflictNote,r.notes].filter(Boolean).join('；')}: {})};
  })};
 }
 const pingtung2005Path='reports/research-handoffs/20261206-pingtung-2005-three-offices-acceptance.json';
 function appendPingtung2005(snapshot,office,evidence,proof){
  const spec={council:[2006,16,93,true],township:[2005,33,92,false],mayor:[2006,1,4,true]}[office];
  if(!spec||Number(snapshot.year)!==spec[0])return evidence;
  if(proof?.schemaVersion!==1||proof.county!=='屏东县'||proof.actualElectionDate!=='2005-12-03'||proof.records?.length!==3)throw Error('屏东2005核验凭据格式错误');
  const r=proof.records.find(x=>x.office===office);
  if(!r||r.auditYear!==spec[0]||r.dimensions?.source!==true||r.dimensions?.geography!==spec[3]||r.rows?.length!==spec[2]||r.contests?.length!==spec[1])return evidence;
  const ds=(snapshot.contests||[]).filter(d=>d.election_id==='2005-'+office&&defaultNorm(d.county_name)==='屏东县'&&d.election_date===proof.actualElectionDate),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),byId=new Map(cs.map(c=>[c.candidacy_id,c]));
  if(ds.length!==spec[1]||cs.length!==spec[2]||!exactIds(r.contestIds,ids)||!exactIds(r.candidateIds,new Set(byId.keys()))||new Set(r.rows.map(x=>x.id)).size!==cs.length||new Set(r.contests.map(x=>x.id)).size!==ds.length)return evidence;
  for(const p of r.contests){const d=ds.find(x=>x.contest_id===p.id);if(!d||['seats','registered_voters','ballots_cast','valid_votes','invalid_votes'].some(k=>d[k]!==p[k]))return evidence;}
  const fields=['candidate_name_official','gender','party_name_official','votes','elected_official',...(office==='township'?[]:['incumbent_at_election'])];
  for(const p of r.rows){const c=byId.get(p.id);if(!c||String(c.ballot_number)!==String(p.ballot_number)||fields.some(k=>c[k]!==p[k]))return evidence;}
  return {...evidence,entries:(evidence?.entries||[]).map(e=>{
   if(e.office!==office||defaultNorm(e.county_name??e.county)!=='屏东县'||Number(e.electionYear??e.year)!==2005||e.referenceOnly||e.sourceConflict||e.rosterVerified!==true||!exactIds(e.contestIds,ids)||!exactIds(e.candidateIds,new Set(byId.keys())))return e;
   return {...e,sourceVerified:true,voteVerificationReport:pingtung2005Path,...(spec[3]?{geographyVerified:true,townVerificationReport:pingtung2005Path}:{}),note:[e.note,r.note].filter(Boolean).join('；')};
  })};
 }
 const pingtungFivePath='reports/research-handoffs/20261207-pingtung-five-returns-acceptance.json';
 function appendPingtungFive(snapshot,office,evidence,proof){
  const specs={'1994:mayor':[1993,1,4,132],'1998:mayor':[1997,1,3,99],'2002:mayor':[2001,1,3,99],'1998:township':[1998,33,83,0],'2002:township':[2002,33,88,0]},spec=specs[Number(snapshot.year)+':'+office];
  if(!spec)return evidence;
  if(proof?.schemaVersion!==1||proof.county!=='屏东县'||proof.records?.length!==5)throw Error('屏东五届核验凭据格式错误');
  const r=proof.records.find(x=>x.office===office&&x.year===spec[0]&&x.auditYear===Number(snapshot.year));
  if(!r||r.contests?.length!==spec[1]||r.rows?.length!==spec[2]||r.townVotes?.length!==spec[3]||r.townProfiles?.length!==(office==='mayor'?33:0))return evidence;
  const ds=(snapshot.contests||[]).filter(d=>d.election_id===r.year+'-'+office&&defaultNorm(d.county_name)==='屏东县'&&d.election_date===r.date),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),byId=new Map(cs.map(c=>[c.candidacy_id,c])),f=['registered_voters','ballots_cast','valid_votes','invalid_votes'],fields=['candidate_name_official','gender','party_name_official','votes','elected_official','incumbent_at_election'];
  if(ds.length!==spec[1]||cs.length!==spec[2]||!exactIds(r.contestIds,ids)||!exactIds(r.candidateIds,new Set(byId.keys()))||!exactIds(r.contests.map(x=>x.id),ids)||!exactIds(r.rows.map(x=>x.id),new Set(byId.keys())))return evidence;
  if(r.contests.some(x=>{const d=ds.find(d=>d.contest_id===x.id);return ['seats',...f].some(k=>d[k]!==x[k]);})||r.rows.some(x=>{const c=byId.get(x.id);return String(c.ballot_number)!==String(x.ballot_number)||fields.some(k=>c[k]!==x[k]);}))return evidence;
  if(office==='mayor'){
   const ps=(snapshot.townProfiles||[]).filter(x=>x.office===office&&defaultNorm(x.county)==='屏东县'),vs=(snapshot.rows||[]).filter(x=>x.type===office&&defaultNorm(x.county)==='屏东县'&&x.level==='town'),pm=new Map(ps.map(x=>[defaultNorm(x.town),x])),vm=new Map(vs.map(x=>[defaultNorm(x.town)+':'+Number(x.number),x.votes]));
   if(ps.length!==33||vs.length!==spec[3]||pm.size!==33||vm.size!==spec[3]||!exactIds(r.townProfiles.map(x=>defaultNorm(x.town)),new Set(pm.keys()))||!exactIds(r.townVotes.map(x=>defaultNorm(x.town)+':'+x.number),new Set(vm.keys())))return evidence;
   if(r.townProfiles.some(x=>f.some(k=>pm.get(defaultNorm(x.town))[k]!==x[k]))||r.townVotes.some(x=>vm.get(defaultNorm(x.town)+':'+x.number)!==x.votes))return evidence;
  }
  return {...evidence,entries:(evidence?.entries||[]).map(e=>{
   if(e.office!==office||defaultNorm(e.county_name??e.county)!=='屏东县'||Number(e.electionYear??e.year)!==r.year||e.referenceOnly||e.sourceConflict||e.rosterVerified!==true||!exactIds(e.contestIds,ids)||!exactIds(e.candidateIds,new Set(byId.keys())))return e;
   return {...e,sourceVerified:true,voteVerificationReport:pingtungFivePath,...(office==='mayor'?{geographyVerified:true,townVerificationReport:pingtungFivePath}:{}),note:[e.note,r.note].filter(Boolean).join('；')};
  })};
 }
 const kinmen2026OriginalPath='sources/history-expansion/research/2026-kinmen-council-county-original/evidence.json';
 function appendKinmen2026Original(snapshot,evidence,archive,proof){
  const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],ids=['council:09020:01','council:09020:02','council:09020:03'],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sum=a=>a.reduce((n,v)=>n+v,0),sort=(a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:Number(a[1])-Number(b[1]);
  const base=evidence||{},fail=()=>base;
  if(Number(snapshot.year)!==2026||proof?.county!=='金门县'||proof.pollingDate!=='2026-11-28'||proof.towns?.length!==6||proof.sources?.length!==2||proof.precinctCount!==101||proof.sources.some(s=>!/^https:\/\//.test(s.url)||!(/^[a-f0-9]{64}$/).test(s.sha256)))return fail();
  const ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='金门县'),rr=(snapshot.rows||[]).filter(r=>r.type==='council'&&r.county==='金门县');
  if(!same(ds.map(d=>d.contest_id).sort(),ids)||rr.length!==117)return fail();
  const stations=proof.towns.flatMap(t=>t.precinct_ids||[]);
  if(stations.length!==101||new Set(stations).size!==101||!same(stations.map(Number).sort((a,b)=>a-b),Array.from({length:101},(_,i)=>i+1)))return fail();
  const checks=[],source=proof.sources[0].url,report=kinmen2026OriginalPath,meta={year:2026,office:'council',county:'金门县',electorate:'regional',source,report,note:'金门县选委会县表3-2、8-2；原表乡镇及选区统计与当前运行数据逐键核对，不认证历史边界、姓名、现任或正式发布状态。'};
  let townCount=0,districtCount=0;
  for(const d of ds){
   const id=d.contest_id,ts=proof.towns.filter(t=>t.contest_id===id),a=archive?.[id],district=Number(id.slice(-2)),dr=rr.filter(r=>r.level==='district'&&r.district.includes('第'+district+'选举区'));
   if(!ts.length||!a?.town_profiles?.length||ts.length!==a.town_profiles.length||new Set(ts.map(t=>t.town)).size!==ts.length||dr.length!==[19,11,4][district-1])return fail();
   for(const t of ts){
    const tr=rr.filter(r=>r.level==='town'&&r.town===t.town&&r.district.includes('第'+district+'选举区')),p=a.town_profiles.find(p=>canonicalTown(p.town)===canonicalTown(t.town)),v=t.candidate_votes_by_ballot||{},s=t.original_stats||{};
    if(!p||!same(fields.map(f=>p[f]),fields.map(f=>s[f]))||tr.length!==dr.length||Object.keys(v).length!==tr.length||new Set(tr.map(r=>r.number)).size!==tr.length||tr.some(r=>v[r.number]!==r.votes)||sum(Object.values(v))!==s.valid_votes||s.ballots_cast!==s.valid_votes+s.invalid_votes||s.registered_voters<s.ballots_cast)return fail();
    townCount+=tr.length;
   }
   if(!fields.every(f=>d[f]===proof.countyAndDistricts?.[id.slice(-2)]?.[f]&&d[f]===sum(ts.map(t=>t.original_stats[f])))||dr.some(r=>r.votes!==sum(ts.map(t=>t.candidate_votes_by_ballot[r.number]))))return fail();
   districtCount+=dr.length;
   checks.push({...meta,contest_id:id,kind:'council_town_profiles',label:'金门第'+district+'区原表乡镇四项统计',expected:ts.map(t=>[canonicalTown(t.town),...fields.map(f=>t.original_stats[f])]).sort(sort)});
  }
  if(townCount!==83||districtCount!==34||!fields.every(f=>sum(ds.map(d=>d[f]))===proof.countyAndDistricts?.county_total?.[f]))return fail();
  checks.push({...meta,kind:'council_town_vote_cells',label:'金门六乡镇83笔原表候选票',expected:proof.towns.flatMap(t=>Object.entries(t.candidate_votes_by_ballot).map(([n,v])=>[canonicalTown(t.town),Number(n),v])).sort(sort)});
  checks.push({...meta,kind:'council_profile',label:'金门县表8-2四项合计',source:proof.sources[1].url,expected:fields.map(f=>proof.countyAndDistricts.county_total[f])});
  const entries=(base.entries||[]).map(e=>Number(e.year)===2026&&e.office==='council'&&e.county==='金门县'&&e.rosterVerified===true&&!e.sourceConflict?{...e,geographyVerified:true,townVerificationReport:report,note:[e.note,'金门县原表6乡镇83笔候选票及四项统计完整核验；未核验法定历史边界。'].filter(Boolean).join('；')}:e);
  const old=(base.verifiedChecks||[]).filter(e=>e.report!==report);
  return {...base,entries,verifiedChecks:[...old,...checks]};
 }
 const kinmen2026CandidatePath='sources/history-expansion/research/2026-kinmen-council-county-original/candidate-verification-20261227.json';
 function appendKinmen2026CandidateSource(snapshot,evidence,p){
  const base=evidence||{},rows=p?.rows,ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='金门县'),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),byId=new Map(cs.map(c=>[c.candidacy_id,c]));
  const fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sum=(xs,key)=>xs.reduce((a,x)=>a+x[key],0),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(snapshot.year!==2026||p?.schemaVersion!==1||p.year!==2026||p.office!=='council'||p.county!=='金门县'||p.pollingDate!=='2026-11-28'||ds.length!==3||cs.length!==34||byId.size!==34||rows?.length!==34||p.contests?.length!==3)return base;
  if(p.candidateExport?.sha256!=='f0a87b1ecf08478cf3b0c7d2025d13b68bf38f51aa221d861f3d7487395272a5'||p.candidateExport?.sheetXmlSha256!=='a3e1276c01ad8502b533368648114c33d2b8209cfeb7da36c8157323b8f06e3c'||!p.candidateExport?.url?.startsWith('https://db.cec.gov.tw/ElecTable/Election/ElecTickets?')||p.registration?.sha256!=='d778c943797028dd1a89f4e7cb6661ef7be921d233d69773176ee0331700bce9'||p.registration?.url!=='https://web.cec.gov.tw/api/file/9a122fc1-c3be-4a9a-8e8f-837bd9571551.pdf'||p.winningNotice?.sha256!=='0200a50191f8d473a620b4d0122251b0bd6d7ca826f61df3ef5bb4a2c7e87794'||p.winningNotice?.url!=='https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf'||p.winningNotice?.document!=='中选务字第1153150417号'||!same(p.winningNotice.pages,[34,35])||p.originalGeography?.path!==kinmen2026OriginalPath||p.originalGeography?.pollingOriginalSha256!=='2609db6713acd64552435018b295e56d7c508cc66bd292dec16d95fa8f60dbb1'||p.originalGeography?.countyOriginalSha256!=='cb862fbee9fb61d9a773fdcac02548db64ea61e75c70e5ebfecb64f4bd663658')return base;
  const matches=(base.entries||[]).filter(e=>e.year===2026&&e.office==='council'&&e.county==='金门县');
  // The pre-existing independently replayed 101-station geography proof must also pass.
  if(matches.length!==1||matches[0].sourceConflict||matches[0].rosterVerified!==true||matches[0].geographyVerified!==true||!exactIds(matches[0].contestIds,ids)||!exactIds(matches[0].candidateIds,new Set(byId.keys()))||!exactIds(p.contests.map(x=>x.id),ids)||!exactIds(rows.map(x=>x.candidacyId),new Set(byId.keys()))||new Set(rows.map(r=>r.workbookRow)).size!==34||!same(rows.map(r=>r.workbookRow).sort((a,b)=>a-b),Array.from({length:34},(_,i)=>i+2)))return base;
  const normalizeParty=x=>({'無黨籍及未經政黨推薦':'无党籍','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','中國國民黨':'中国国民党','新黨':'新党'})[x];
  for(const r of rows){
   const c=byId.get(r.candidacyId),d=ds.find(d=>d.contest_id===r.contestId);
   if(!c||!d||c.contest_id!==r.contestId||Number(c.ballot_number)!==r.ballot||!Number.isSafeInteger(r.ballot)||c.candidate_name_official!==r.name||c.gender!==r.gender||c.party_name_official!==r.party||normalizeParty(r.originalParty)!==r.party||c.incumbent_at_election!==r.incumbent||typeof r.incumbent!=='boolean'||c.elected_official!==r.elected||typeof r.elected!=='boolean'||c.votes!==r.votes||!valid(r.votes)||typeof r.rate!=='string'||!/^[0-9]+\.[0-9]{2}%$/.test(r.rate)||Number(r.rate.slice(0,-1))!==Number((r.votes*100/d.valid_votes).toFixed(2))||Math.abs(c.vote_share-r.votes*100/d.valid_votes)>0.000001)return base;
  }
  for(const q of p.contests){
   const d=ds.find(x=>x.contest_id===q.id),rr=rows.filter(r=>r.contestId===q.id);
   if(!d||!['seats',...fs].every(k=>valid(q[k])&&q[k]===d[k])||q.registered_voters<q.ballots_cast||q.ballots_cast!==q.valid_votes+q.invalid_votes||sum(rr,'votes')!==q.valid_votes||rr.filter(x=>x.elected).length!==q.seats||new Set(rr.map(x=>x.ballot)).size!==rr.length)return base;
  }
  if(sum(ds,'seats')!==19||rows.filter(x=>x.elected).length!==19||rows.filter(x=>x.incumbent).length!==12||sum(rows,'votes')!==45668||!same(fs.map(k=>sum(ds,k)),[121059,46750,45668,1082]))return base;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null))?.Converter({from:'t',to:'cn'});if(!norm)return base;
  const expected=rows.map(r=>[r.candidacyId,norm(r.name.normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·'),String(r.ballot),r.party,r.gender,r.incumbent,r.elected,r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  const note='金门县官方数据库导出34名逐人结果，县选委登记册34人、12月4日正式当选公告19人及县表3-2、8-2逐键复核。仅本县议员来源核验，不认证法定边界、不改变2026全台发布状态或验票后的有效结果。';
  return {...base,entries:base.entries.map(e=>e===matches[0]?{...e,sourceVerified:true,voteVerificationReport:kinmen2026CandidatePath,note:[e.note,note].filter(Boolean).join('；')}:e),verifiedChecks:[...(base.verifiedChecks||[]).filter(c=>c.report!==kinmen2026CandidatePath),{year:2026,office:'council',county:'金门县',electorate:'regional',kind:'candidate_records',label:'金门34名官方逐人结果完整复核',source:[p.candidateExport.url,p.registration.url,p.winningNotice.url].join('；'),report:kinmen2026CandidatePath,note,expected}]};
 }
 const penghu2026OriginalPath='sources/history-expansion/research/2026-penghu-council-county-original/evidence.json';
 const lienchiang2026CandidatePath='sources/history-expansion/research/2026-lienchiang-council-original/candidate-verification-20261227.json';
 function appendLienchiang2026CandidateSource(snapshot,evidence,p){
  const base=evidence||{},rows=p?.rows,ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='连江县'),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),byId=new Map(cs.map(c=>[c.candidacy_id,c]));
  const fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sum=(xs,key)=>xs.reduce((a,x)=>a+x[key],0),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(snapshot.year!==2026||p?.schemaVersion!==1||p.year!==2026||p.office!=='council'||p.county!=='连江县'||p.pollingDate!=='2026-11-28'||ds.length!==4||cs.length!==14||byId.size!==14||rows?.length!==14||p.contests?.length!==4)return base;
  const pin=(x,url,sha,bytes)=>x?.url===url&&x.sha256===sha&&x.bytes===bytes;
  if(!pin(p.candidateExport,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=007&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=09&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC",'2718375e4c756939d4310c3ae5292433a8d719ca7b9502d27c908268bdd2f74a',22881)||p.candidateExport.sheetXmlSha256!=='10b4dfe3235580d828e19511ec1899964d643218846dddd090a174aac1098524'||p.candidateExport.gitBlob!=='1b8c510a6358c39aee67b09ae3ba3ad960c3e389'||!pin(p.profileExport,"https://db.cec.gov.tw/ElecTable/Election/ElecProfiles?dataType=profiles&typeId=ELC&subjectId=T2&legisId=T1&themeId=af8aa609f3922c09826ebcb168ed305f&dataLevel=A&prvCode=09&cityCode=007&areaCode=00&deptCode=000&liCode=0000",'1b8cf55ad6ab1f069efa302f161b37fd049efeaaed758335335c65f1a76daad9',20295)||p.profileExport.sheetXmlSha256!=='14b8958e7145faf32cb7526331ec7bc47a2e05f2e3bc32c391a2d0ad755a8153'||p.profileExport.gitBlob!=='40e71c9a1572416fea26a8505d79819a18f84265'||!pin(p.registration,'https://web.cec.gov.tw/api/file/f40cafa0-acfa-43c1-8763-e26487ed6172.pdf','e44ad90fb666de3d19e59db94432a9dc97f5fe682fc1b976522defe397fb4ff8',290603)||p.registration.physicalPage!==1||p.registration.imageReviewed!==true||p.registration.document!=='連選一字第1153150151號'||p.registration.date!=='2026-11-17'||!pin(p.winningNotice,'https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf','0200a50191f8d473a620b4d0122251b0bd6d7ca826f61df3ef5bb4a2c7e87794',1140445)||p.winningNotice.physicalPage!==35||p.winningNotice.document!=='中选务字第1153150417号'||p.winningNotice.date!=='2026-12-04')return base;
  const matches=(base.entries||[]).filter(e=>e.year===2026&&e.office==='council'&&e.county==='连江县');
  if(matches.length!==1||matches[0].sourceConflict||matches[0].rosterVerified!==true||!exactIds(matches[0].contestIds,ids)||!exactIds(matches[0].candidateIds,new Set(byId.keys()))||!exactIds(p.contests.map(x=>x.id),ids)||!exactIds(rows.map(x=>x.candidacyId),new Set(byId.keys()))||new Set(rows.map(r=>r.workbookRow)).size!==14||!same(rows.map(r=>r.workbookRow).sort((a,b)=>a-b),Array.from({length:14},(_,i)=>i+2)))return base;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null))?.Converter({from:'t',to:'cn'});if(!norm)return base;
  const normText=v=>norm(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·');
  const party=x=>({'無黨籍及未經政黨推薦':'无党籍','中國國民黨':'中国国民党','更生黨':'更生党'})[x];
  for(const r of rows){
   const c=byId.get(r.candidacyId),d=ds.find(d=>d.contest_id===r.contestId);
   if(!c||!d||c.contest_id!==r.contestId||Number(c.ballot_number)!==r.ballot||!Number.isSafeInteger(r.ballot)||c.candidate_name_official!==r.name||normText(c.candidate_name)!==normText(r.name)||c.gender!==r.gender||c.party_name_official!==r.party||party(r.originalParty)!==r.party||c.incumbent_at_election!==r.incumbent||typeof r.incumbent!=='boolean'||c.elected_official!==r.elected||typeof r.elected!=='boolean'||c.votes!==r.votes||!valid(r.votes)||typeof r.rate!=='string'||!/^[0-9]+\.[0-9]{2}%$/.test(r.rate)||Number(r.rate.slice(0,-1))!==Number((r.votes*100/d.valid_votes).toFixed(2))||Math.abs(c.vote_share-r.votes*100/d.valid_votes)>0.000001)return base;
  }
  const canonicalD=['01','02','03','04'],townCounts=[7,3,2,2],srcs=[["https://vote.cec.gov.tw/2026-local/zh-TW/T1/09007010000000000.html","210ac4c14dc09a4735f8854e75bd3e181239c98db11615eaf78a2c829b337275",6315],["https://vote.cec.gov.tw/2026-local/zh-TW/T1/09007020000000000.html","62b0d43794099234709dceb6667212cdeed55337b8816ea7759162ada6c41f51",4381],["https://vote.cec.gov.tw/2026-local/zh-TW/T1/09007030000000000.html","7550b0c2bf159110fb40cdaef62029b273b58d26999ac92ae862ec3152177f07",3902],["https://vote.cec.gov.tw/2026-local/zh-TW/T1/09007040000000000.html","8a3d1f9b69412d34bc80d4c3376c1b4198ca357eb7d97907d9b662064be44669",3902]];
  if(p.districtResultPages?.length!==4||p.registration.districtNames?.length!==4)return base;
  for(const [i,number] of canonicalD.entries()){
   const id='council:09007:'+number,q=p.contests.find(q=>q.id===id),d=ds.find(x=>x.contest_id===id),rr=rows.filter(r=>r.contestId===id).sort((a,b)=>a.ballot-b.ballot),t=p.districtResultPages[i];
   if(!d||!q||q.workbookRow!==i+3||!['seats',...fs].every(k=>valid(q[k])&&q[k]===d[k])||q.registered_voters<q.ballots_cast||q.ballots_cast!==q.valid_votes+q.invalid_votes||rr.length!==townCounts[i]||rr.length!==q.candidate_count||sum(rr,'votes')!==q.valid_votes||rr.filter(x=>x.elected).length!==q.seats||rr.filter(x=>x.gender==='男').length!==q.male_candidates||rr.filter(x=>x.gender==='女').length!==q.female_candidates||rr.filter(x=>x.gender==='男'&&x.elected).length!==q.male_winners||rr.filter(x=>x.gender==='女'&&x.elected).length!==q.female_winners||!same(rr.map(r=>r.ballot),Array.from({length:rr.length},(_,i)=>i+1))||!same(rr.map(r=>r.name),p.registration.districtNames[i])||t?.contestId!==id||t.httpStatus!==200||!pin(t,...srcs[i])||!same(t.rows,rr.map(r=>[r.ballot,r.name,r.gender,r.originalParty,r.votes,r.rate,r.elected])))return base;
  }
  const winnerKey=a=>a[0]+'|'+a[1],w=rows.filter(r=>r.elected).map(r=>[r.contestId.slice(-2),r.name,r.gender,r.originalParty==='無黨籍及未經政黨推薦'?'無':r.originalParty,r.votes]).sort((a,b)=>winnerKey(a).localeCompare(winnerKey(b)));
  if(!same(w,[...(p.winningNotice.rows||[])].sort((a,b)=>winnerKey(a).localeCompare(winnerKey(b))))||w.length!==9||sum(ds,'seats')!==9||rows.filter(x=>x.incumbent).length!==8||sum(rows,'votes')!==7791||!same(fs.map(k=>sum(ds,k)),[11667,7922,7791,131]))return base;
  const expected=rows.map(r=>[r.candidacyId,normText(r.name),String(r.ballot),r.party,r.gender,r.incumbent,r.elected,r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  const note='连江县当届官方数据库14名逐人结果及四区投票概况两份工作簿、四区T1正式结果原表、11月17日候选公告及12月4日当选公告逐键核对；四区16项投票统计与候选票和一致。仅本县议员候选人及选区级来源核验，不认证分乡村、法定边界、全台发布状态或变更之后的验票结果。初报差异保留。';
  const meta={year:2026,office:'council',county:'连江县',electorate:'regional',source:[p.candidateExport.url,p.profileExport.url,p.registration.url,p.winningNotice.url,...p.districtResultPages.map(t=>t.url)].join('；'),report:lienchiang2026CandidatePath,note};
  return {...base,entries:base.entries.map(e=>e===matches[0]?{...e,sourceVerified:true,voteVerificationReport:lienchiang2026CandidatePath,note:[e.note,note].filter(Boolean).join('；')}:e),verifiedChecks:[...(base.verifiedChecks||[]).filter(c=>c.report!==lienchiang2026CandidatePath),{...meta,kind:'candidate_records',label:'连江14名官方逐人结果完整复核',expected},{...meta,kind:'council_district_profiles',label:'连江四选区原表16项投票统计完整复核',expected:p.contests.map(d=>[d.id,...fs.map(f=>d[f])]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)}]};
 }
 const chiayi2026CandidatePath='sources/history-expansion/research/2026-chiayi-city-council-original/candidate-verification-20261227.json';
 function appendChiayi2026CandidateSource(snapshot,evidence,p){
  const base=evidence||{},rows=p?.rows,ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='嘉义市'),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),byId=new Map(cs.map(c=>[c.candidacy_id,c]));
  const fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sum=(xs,key)=>xs.reduce((a,x)=>a+x[key],0),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(snapshot.year!==2026||p?.schemaVersion!==1||p.year!==2026||p.office!=='council'||p.county!=='嘉义市'||p.pollingDate!=='2026-11-28'||ds.length!==2||cs.length!==37||byId.size!==37||rows?.length!==37||p.contests?.length!==2)return base;
  const pin=(x,url,sha,bytes)=>x?.url===url&&x.sha256===sha&&x.bytes===bytes;
  if(!pin(p.candidateExport,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=020&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC",'c0e00d755e823c309e0a27db7a396440f006152d1d0fc94c04cde41a4c14d991',33101)||p.candidateExport.sheetXmlSha256!=='48dfdb9b3b9ee2d480826faf645680706096e3405330dbd3ac5bf521882a8361'||p.candidateExport.gitBlob!=='7c81e5caeeb4bdaae72cb54854d8a4ec761fe381'||!pin(p.profileExport,"https://db.cec.gov.tw/ElecTable/Election/ElecProfiles?dataType=profiles&typeId=ELC&subjectId=T2&legisId=T1&themeId=af8aa609f3922c09826ebcb168ed305f&dataLevel=A&prvCode=10&cityCode=020&areaCode=00&deptCode=000&liCode=0000",'3220907c9fe3891f975bdec3e35ce36672b526ac79d0f66dc6a05a274930b522',19117)||p.profileExport.sheetXmlSha256!=='a8208de83b81e9f0f86d503cd9c1926358d7c9c94432f1164752fccbba755fd6'||p.profileExport.gitBlob!=='17dd3aef8d14218904e45320ec9a213570dee70b'||!pin(p.registration,'https://web.cec.gov.tw/api/file/dabc76da-691f-40b7-a8f6-352956eab202.pdf','b360c887ff7ec883ee6a3a399227c14ec752a1f1d2bd426601412cbee63c45d2',462081)||p.registration.physicalPage!==1||p.registration.imageReviewed!==true||p.registration.document!=='嘉市選一字第1153150218號'||p.registration.date!=='2026-11-17'||!pin(p.winningNotice,'https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf','0200a50191f8d473a620b4d0122251b0bd6d7ca826f61df3ef5bb4a2c7e87794',1140445)||!same(p.winningNotice.physicalPages,[33,34])||p.winningNotice.document!=='中选务字第1153150417号'||p.winningNotice.date!=='2026-12-04')return base;
  const matches=(base.entries||[]).filter(e=>e.year===2026&&e.office==='council'&&e.county==='嘉义市');
  if(matches.length!==1||matches[0].sourceConflict||matches[0].rosterVerified!==true||!exactIds(matches[0].contestIds,ids)||!exactIds(matches[0].candidateIds,new Set(byId.keys()))||!exactIds(p.contests.map(x=>x.id),ids)||!exactIds(rows.map(x=>x.candidacyId),new Set(byId.keys()))||new Set(rows.map(r=>r.workbookRow)).size!==37||!same(rows.map(r=>r.workbookRow).sort((a,b)=>a-b),Array.from({length:37},(_,i)=>i+2)))return base;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null))?.Converter({from:'t',to:'cn'});if(!norm)return base;
  const normText=v=>norm(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·');
  const party=x=>({"無黨籍及未經政黨推薦":"无党籍","中國國民黨":"中国国民党","民主進步黨":"民主进步党","小民參政歐巴桑聯盟":"小民参政欧巴桑联盟","台聯黨":"台联党","台灣民眾黨":"台湾民众党"})[x];
  for(const r of rows){
   const c=byId.get(r.candidacyId),d=ds.find(d=>d.contest_id===r.contestId);
   if(!c||!d||c.contest_id!==r.contestId||Number(c.ballot_number)!==r.ballot||!Number.isSafeInteger(r.ballot)||c.candidate_name_official!==r.name||normText(c.candidate_name)!==normText(r.name)||c.gender!==r.gender||c.party_name_official!==r.party||party(r.originalParty)!==r.party||c.incumbent_at_election!==r.incumbent||typeof r.incumbent!=='boolean'||c.elected_official!==r.elected||typeof r.elected!=='boolean'||c.votes!==r.votes||!valid(r.votes)||typeof r.rate!=='string'||!/^[0-9]+\.[0-9]{2}%$/.test(r.rate)||Number(r.rate.slice(0,-1))!==Number((r.votes*100/d.valid_votes).toFixed(2))||Math.abs(c.vote_share-r.votes*100/d.valid_votes)>0.000001)return base;
  }
  const canonicalD=['01','02'],townCounts=[16,21],srcs=[["https://vote.cec.gov.tw/2026-local/zh-TW/T1/10020010000000000.html","c54b13140fe5b8b43e5c0940671df955531c64eb114edd25a752a09529cc03aa",10680],["https://vote.cec.gov.tw/2026-local/zh-TW/T1/10020020000000000.html","6a4a6493db01f51767d4298ae2c982d775fdde70bc1cd0c7a99ebc49bcf4c802",13194]];
  if(p.districtResultPages?.length!==2||p.registration.districtNames?.length!==2)return base;
  for(const [i,number] of canonicalD.entries()){
   const id='council:10020:'+number,q=p.contests.find(q=>q.id===id),d=ds.find(x=>x.contest_id===id),rr=rows.filter(r=>r.contestId===id).sort((a,b)=>a.ballot-b.ballot),t=p.districtResultPages[i];
   if(!d||!q||q.workbookRow!==i+3||!['seats',...fs].every(k=>valid(q[k])&&q[k]===d[k])||q.registered_voters<q.ballots_cast||q.ballots_cast!==q.valid_votes+q.invalid_votes||rr.length!==townCounts[i]||rr.length!==q.candidate_count||sum(rr,'votes')!==q.valid_votes||rr.filter(x=>x.elected).length!==q.seats||rr.filter(x=>x.gender==='男').length!==q.male_candidates||rr.filter(x=>x.gender==='女').length!==q.female_candidates||rr.filter(x=>x.gender==='男'&&x.elected).length!==q.male_winners||rr.filter(x=>x.gender==='女'&&x.elected).length!==q.female_winners||!same(rr.map(r=>r.ballot),Array.from({length:rr.length},(_,i)=>i+1))||!same(rr.map(r=>r.name),p.registration.districtNames[i])||t?.contestId!==id||t.httpStatus!==200||!pin(t,...srcs[i])||!same(t.rows,rr.map(r=>[r.ballot,r.name,r.gender,r.originalParty,r.votes,r.rate,r.elected])))return base;
  }
  const winnerKey=a=>a[0]+'|'+a[1],w=rows.filter(r=>r.elected).map(r=>[r.contestId.slice(-2),r.name,r.gender,r.originalParty==='無黨籍及未經政黨推薦'?'無':r.originalParty,r.votes]).sort((a,b)=>winnerKey(a).localeCompare(winnerKey(b)));
  if(!same(w,[...(p.winningNotice.rows||[])].sort((a,b)=>winnerKey(a).localeCompare(winnerKey(b))))||w.length!==23||sum(ds,'seats')!==23||rows.filter(x=>x.incumbent).length!==18||sum(rows,'votes')!==130776||!same(fs.map(k=>sum(ds,k)),[217263,133461,130776,2685]))return base;
  const expected=rows.map(r=>[r.candidacyId,normText(r.name),String(r.ballot),r.party,r.gender,r.incumbent,r.elected,r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  const note='嘉义市当届官方库37名逐人结果、两区四项投票统计原始工作簿、两区T1正式结果、11月17日当地候选名册原图及12月4日中央当选公告逐键核对。所有票数和原数据保持；仅本市议员候选人及两选区来源核验，不认证地理、分乡村或法定边界。';
  const meta={year:2026,office:'council',county:'嘉义市',electorate:'regional',source:[p.candidateExport.url,p.profileExport.url,p.registration.url,p.winningNotice.url,...p.districtResultPages.map(t=>t.url)].join('；'),report:chiayi2026CandidatePath,note};
  return {...base,entries:base.entries.map(e=>e===matches[0]?{...e,sourceVerified:true,voteVerificationReport:chiayi2026CandidatePath,note:[e.note,note].filter(Boolean).join('；')}:e),verifiedChecks:[...(base.verifiedChecks||[]).filter(c=>c.report!==chiayi2026CandidatePath),{...meta,kind:'candidate_records',label:'嘉义市37名官方逐人结果完整复核',expected},{...meta,kind:'council_district_profiles',label:'嘉义市两选区原表8项投票统计完整复核',expected:p.contests.map(d=>[d.id,...fs.map(f=>d[f])]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)}]};
 }
 const chiayiCounty2026CandidatePath='sources/history-expansion/research/2026-chiayi-county-council-original/candidate-verification-20261227.json';
 function appendChiayiCounty2026CandidateSource(snapshot,evidence,p){
  const base=evidence||{},rows=p?.rows,ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='嘉义县'),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),byId=new Map(cs.map(c=>[c.candidacy_id,c]));
  const fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sum=(xs,key)=>xs.reduce((a,x)=>a+x[key],0),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(snapshot.year!==2026||p?.schemaVersion!==1||p.year!==2026||p.office!=='council'||p.county!=='嘉义县'||p.pollingDate!=='2026-11-28'||ds.length!==7||cs.length!==52||byId.size!==52||rows?.length!==52||p.contests?.length!==7)return base;
  const pins=[{"url":"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=010&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","sha256":"587bf8fbde6b983bbfbc4ea64872bc2db76296cd2c890cbdddc2c710a207016e","sheetXmlSha256":"0cd497ce02c9cea725edac81a71524cad011fda91edc59ad51b0c1ee680b079a","bytes":39267,"gitBlob":"168f3afc199c6245e6b914c56e5b1bfee0166631","sourceFile":"regional-candidates.xlsx","locator":"sheet1 A2:J52","electorate":"regional"},{"url":"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?dataType=tickets&typeId=ELC&subjectId=T2&legisId=T3&themeId=a6b41318d92cf5f8157207739b01910b&dataLevel=A&prvCode=10&cityCode=010&areaCode=00&deptCode=000&liCode=0000","sha256":"74da0e9b2a0a8735273d829cd4ad791d6073a90267d1659b087ed4ea2684579d","sheetXmlSha256":"2cd4c60b329660b5f092f122f9cd17cd06bac0d66745341a321aa5f8c740a34e","bytes":17148,"gitBlob":"3ee954eec80d42b3120d849604cf7ced13330281","sourceFile":"mountain-candidates.xlsx","locator":"sheet1 A2:J2","electorate":"mountain"},{"url":"https://db.cec.gov.tw/ElecTable/Election/ElecProfiles?dataType=profiles&typeId=ELC&subjectId=T2&legisId=T1&themeId=af8aa609f3922c09826ebcb168ed305f&dataLevel=A&prvCode=10&cityCode=010&areaCode=00&deptCode=000&liCode=0000","sha256":"a298587275ebce0f17652eaccc5c86b6df6922b470f1eafffd59443463059e0a","sheetXmlSha256":"4c3d57215458e3a739b1983ee2f64d95618009aec640648eba22d36d6c6e583a","bytes":21544,"gitBlob":"4a5022b1982a091e75a0093b117c1ec8798d048e","sourceFile":"regional-profiles.xlsx","locator":"sheet1 A3:O8","electorate":"regional"},{"url":"https://db.cec.gov.tw/ElecTable/Election/ElecProfiles?dataType=profiles&typeId=ELC&subjectId=T2&legisId=T3&themeId=a6b41318d92cf5f8157207739b01910b&dataLevel=A&prvCode=10&cityCode=010&areaCode=00&deptCode=000&liCode=0000","sha256":"b70224f0341dfdb20c5e22be0759a5e14f3cdbdc20ee51d09f1382543b2ace85","sheetXmlSha256":"c78eb6def784661a006f8f23ed96c6695a221c3ed6ad7fcc864d19d8dda08e8d","bytes":18495,"gitBlob":"bb8a2a7e94ed90913187c89a3d0e2cf842549201","sourceFile":"mountain-profiles.xlsx","locator":"sheet1 A3:O3","electorate":"mountain"}],keys=['url','sha256','sheetXmlSha256','bytes','gitBlob','sourceFile','locator','electorate'];
  if(p.workbooks?.length!==4||!p.workbooks.every((a,i)=>keys.every(k=>a[k]===pins[i][k])))return base;
  if(p.registration?.url!=="https://web.cec.gov.tw/api/file/4eb5e000-8f29-4af9-ace0-b167a171f116.pdf"||p.registration.date!=='2026-10-27'||p.registration.agency!=='嘉義縣選舉委員會'||!same(p.registration.physicalPages,[1,2])||p.registration.rows?.length!==52||p.winningNotice?.url!=="https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf"||p.winningNotice.document!=='中选务字第1153150417号'||p.winningNotice.date!=='2026-12-04'||!same(p.winningNotice.physicalPages,[23,24,25])||p.winningNotice.rows?.length!==37)return base;
  const matches=(base.entries||[]).filter(e=>e.year===2026&&e.office==='council'&&e.county==='嘉义县');
  if(matches.length!==1||matches[0].sourceConflict||matches[0].rosterVerified!==true||!exactIds(matches[0].contestIds,ids)||!exactIds(matches[0].candidateIds,new Set(byId.keys()))||!exactIds(p.contests.map(x=>x.id),ids)||!exactIds(rows.map(x=>x.candidacyId),new Set(byId.keys()))||!same(rows.filter(x=>x.workbook===0).map(r=>r.workbookRow).sort((a,b)=>a-b),Array.from({length:51},(_,i)=>i+2))||!same(rows.filter(x=>x.workbook===1).map(r=>r.workbookRow),[2]))return base;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null))?.Converter({from:'t',to:'cn'});if(!norm)return base;
  const normText=v=>norm(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·');
  const party=x=>({"無黨籍及未經政黨推薦":"无党籍","中國國民黨":"中国国民党","民主進步黨":"民主进步党","小民參政歐巴桑聯盟":"小民参政欧巴桑联盟","台聯黨":"台联党","台灣民眾黨":"台湾民众党"})[x];
  for(const r of rows){
   const c=byId.get(r.candidacyId),d=ds.find(d=>d.contest_id===r.contestId);
   if(!c||!d||d.electorate!==(r.contestId.endsWith(':07')?'mountain':'regional')||r.workbook!==(r.contestId.endsWith(':07')?1:0)||c.contest_id!==r.contestId||Number(c.ballot_number)!==r.ballot||!Number.isSafeInteger(r.ballot)||c.candidate_name_official!==r.name||normText(c.candidate_name)!==normText(r.name)||c.gender!==r.gender||c.party_name_official!==r.party||party(r.originalParty)!==r.party||c.incumbent_at_election!==r.incumbent||typeof r.incumbent!=='boolean'||c.elected_official!==r.elected||typeof r.elected!=='boolean'||c.votes!==r.votes||!valid(r.votes)||typeof r.rate!=='string'||!/^[0-9]+\.[0-9]{2}%$/.test(r.rate)||Number(r.rate.slice(0,-1))!==Number((r.votes*100/d.valid_votes).toFixed(2))||Math.abs(c.vote_share-r.votes*100/d.valid_votes)>0.000001)return base;
  }
  const canonicalD=['01','02','03','04','05','06','07'],townCounts=[9,14,7,8,4,9,1],srcs=["https://vote.cec.gov.tw/2026-local/zh-TW/T1/10010010000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10010020000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10010030000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10010040000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10010050000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10010060000000000.html"];
  if(p.districtResultPages?.length!==6||p.mountainResult?.contestId!=='council:10010:07'||p.mountainResult.candidateWorkbook!==1||p.mountainResult.profileWorkbook!==3)return base;
  for(const [i,number] of canonicalD.entries()){
   const id='council:10010:'+number,q=p.contests.find(q=>q.id===id),d=ds.find(x=>x.contest_id===id),rr=rows.filter(r=>r.contestId===id).sort((a,b)=>a.ballot-b.ballot),t=p.districtResultPages[i],regs=p.registration.rows.filter(a=>a[0]===id).sort((a,b)=>a[1]-b[1]);
   if(!d||!q||q.workbook!==(i===6?3:2)||q.workbookRow!==(i===6?3:i+3)||!['seats',...fs].every(k=>valid(q[k])&&q[k]===d[k])||q.registered_voters<q.ballots_cast||q.ballots_cast!==q.valid_votes+q.invalid_votes||rr.length!==townCounts[i]||rr.length!==q.candidate_count||sum(rr,'votes')!==q.valid_votes||rr.filter(x=>x.elected).length!==q.seats||rr.filter(x=>x.gender==='男').length!==q.male_candidates||rr.filter(x=>x.gender==='女').length!==q.female_candidates||rr.filter(x=>x.gender==='男'&&x.elected).length!==q.male_winners||rr.filter(x=>x.gender==='女'&&x.elected).length!==q.female_winners||!same(rr.map(r=>r.ballot),Array.from({length:rr.length},(_,i)=>i+1))||!same(regs,rr.map(r=>[id,r.ballot,r.name,r.gender,r.originalParty==='無黨籍及未經政黨推薦'?'無':r.originalParty])))return base;
   if(i<6&&(t?.contestId!==id||t.url!==srcs[i]||t.publicationTime!=='2026-12-04 13:02'||!same(t.rows,rr.map(r=>[r.ballot,r.name,r.gender,r.originalParty,r.votes,r.rate,r.elected]))))return base;
   if(i===6&&(rr.length!==1||rr[0].name!=='武清山'||rr[0].votes!==2118||rr[0].rate!=='100.00%'||rr[0].elected!==true))return base;
  }
  const winnerKey=a=>a[0]+'|'+a[1],w=rows.filter(r=>r.elected).map(r=>[r.contestId.slice(-2),r.name,r.gender,r.originalParty==='無黨籍及未經政黨推薦'?'無':r.originalParty,r.votes]).sort((a,b)=>winnerKey(a).localeCompare(winnerKey(b)));
  if(!same(w,[...(p.winningNotice.rows||[])].sort((a,b)=>winnerKey(a).localeCompare(winnerKey(b))))||w.length!==37||sum(ds,'seats')!==37||rows.filter(x=>x.incumbent).length!==29||sum(rows,'votes')!==267009||!same(fs.map(k=>sum(ds,k)),[412830,274982,267009,7973]))return base;
  const expected=rows.map(r=>[r.candidacyId,normText(r.name),String(r.ballot),r.party,r.gender,r.incumbent,r.elected,r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  const note='嘉义县区域及山地四份官方原始工作簿逐人逐区核对：52名、7区28项统计。10月27日县选委会抽签52名、12月4日中央当选公告37名及1–6区T1结果逐键一致；山地第7区单候选有原始山地两簿和正式当选公告，T1未读取，附录列明字节限制。不认证分乡村、地理或法定边界。';
  const meta={year:2026,office:'council',county:'嘉义县',electorate:'',source:[...p.workbooks.map(w=>w.url),p.registration.url,p.winningNotice.url,...p.districtResultPages.map(t=>t.url)].join('；'),report:chiayiCounty2026CandidatePath,note};
  return {...base,entries:base.entries.map(e=>e===matches[0]?{...e,sourceVerified:true,voteVerificationReport:chiayiCounty2026CandidatePath,note:[e.note,note].filter(Boolean).join('；')}:e),verifiedChecks:[...(base.verifiedChecks||[]).filter(c=>c.report!==chiayiCounty2026CandidatePath),{...meta,kind:'candidate_records',label:'嘉义县52名区域及山地官方逐人结果完整复核',expected},{...meta,kind:'council_district_profiles',label:'嘉义县七选区原表28项投票统计完整复核',expected:p.contests.map(d=>[d.id,...fs.map(f=>d[f])]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)}]};
 }
 const keelung2026IncumbentPath="sources/history-expansion/research/2026-keelung-city-council-original/partial-incumbent-replay-20261227.json";
 function appendKeelung2026Incumbent(snapshot,evidence,p){
  const base=evidence||{},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),rows=p?.officialRegional?.rows,
   ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='基隆市'),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),by=new Map(cs.map(c=>[c.candidacy_id,c])),
   pins=[["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:01","council:10017:01:003",1,"黃紀仁","民主進步黨",5852,23,true,false,"地區第01選舉區，黃紀仁，民主進步黨，號次1，得票數5852，得票率23%，當選。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:01","council:10017:01:005",2,"林廷翰","台灣民眾黨",2614,10.27,false,false,"地區第01選舉區，林廷翰，台灣民眾黨，號次2，得票數2614，得票率10.27%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:01","council:10017:01:004",3,"江清容","民主進步黨",4199,16.5,true,false,"地區第01選舉區，江清容，民主進步黨，號次3，得票數4199，得票率16.5%，當選。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:01","council:10017:01:002",4,"呂美玲","中國國民黨",3772,14.82,true,true,"地區第01選舉區，呂美玲，中國國民黨，號次4，得票數3772，得票率14.82%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:01","council:10017:01:006",5,"林孟泓","無黨籍及未經政黨推薦",1053,4.14,false,false,"地區第01選舉區，林孟泓，無黨籍及未經政黨推薦，號次5，得票數1053，得票率4.14%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:01","council:10017:01:008",6,"王珍玨","無黨籍及未經政黨推薦",539,2.12,false,false,"地區第01選舉區，王珍玨，無黨籍及未經政黨推薦，號次6，得票數539，得票率2.12%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:01","council:10017:01:001",7,"藍敏煌","中國國民黨",6024,23.67,true,true,"地區第01選舉區，藍敏煌，中國國民黨，號次7，得票數6024，得票率23.67%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:01","council:10017:01:007",8,"張文彬","無黨籍及未經政黨推薦",1393,5.47,false,false,"地區第01選舉區，張文彬，無黨籍及未經政黨推薦，號次8，得票數1393，得票率5.47%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:02","council:10017:02:002",1,"韓世昱","中國國民黨",7461,26.04,true,true,"地區第02選舉區，韓世昱，中國國民黨，號次1，得票數7461，得票率26.04%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:02","council:10017:02:008",2,"李程祥","無黨籍及未經政黨推薦",702,2.45,false,false,"地區第02選舉區，李程祥，無黨籍及未經政黨推薦，號次2，得票數702，得票率2.45%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:02","council:10017:02:004",3,"陳宜","民主進步黨",4805,16.77,true,true,"地區第02選舉區，陳宜，民主進步黨，號次3，得票數4805，得票率16.77%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:02","council:10017:02:003",4,"陳軍佐","民主進步黨",4006,13.98,true,true,"地區第02選舉區，陳軍佐，民主進步黨，號次4，得票數4006，得票率13.98%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:02","council:10017:02:001",5,"何淑萍","中國國民黨",4035,14.08,true,true,"地區第02選舉區，何淑萍，中國國民黨，號次5，得票數4035，得票率14.08%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:02","council:10017:02:009",6,"林廷奕","無黨籍及未經政黨推薦",190,0.66,false,false,"地區第02選舉區，林廷奕，無黨籍及未經政黨推薦，號次6，得票數190，得票率0.66%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:02","council:10017:02:005",7,"黃申棟","台灣民眾黨",3787,13.22,true,false,"地區第02選舉區，黃申棟，台灣民眾黨，號次7，得票數3787，得票率13.22%，當選。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:02","council:10017:02:007",8,"李嘉濠","無黨籍及未經政黨推薦",2948,10.29,false,false,"地區第02選舉區，李嘉濠，無黨籍及未經政黨推薦，號次8，得票數2948，得票率10.29%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:02","council:10017:02:006",9,"鄭素禎","親民黨",716,2.5,false,false,"地區第02選舉區，鄭素禎，親民黨，號次9，得票數716，得票率2.5%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:03","council:10017:03:004",1,"林杏潔","無黨籍及未經政黨推薦",4746,23.12,true,false,"地區第03選舉區，林杏潔，無黨籍及未經政黨推薦，號次1，得票數4746，得票率23.12%，當選。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:03","council:10017:03:005",2,"莊傑宇","無黨籍及未經政黨推薦",2934,14.29,false,false,"地區第03選舉區，莊傑宇，無黨籍及未經政黨推薦，號次2，得票數2934，得票率14.29%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:03","council:10017:03:001",3,"曾維祥","中國國民黨",5770,28.11,true,false,"地區第03選舉區，曾維祥，中國國民黨，號次3，得票數5770，得票率28.11%，當選。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:03","council:10017:03:002",4,"鄭文婷","民主進步黨",7080,34.49,true,true,"地區第03選舉區，鄭文婷，民主進步黨，號次4，得票數7080，得票率34.49%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:04","council:10017:04:008",1,"莊敬聖","無黨籍及未經政黨推薦",1841,7.38,false,false,"地區第04選舉區，莊敬聖，無黨籍及未經政黨推薦，號次1，得票數1841，得票率7.38%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:04","council:10017:04:001",2,"宋瑋莉","中國國民黨",4107,16.46,true,true,"地區第04選舉區，宋瑋莉，中國國民黨，號次2，得票數4107，得票率16.46%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:04","council:10017:04:002",3,"郭美秀","中國國民黨",2742,10.99,false,true,"地區第04選舉區，郭美秀，中國國民黨，號次3，得票數2742，得票率10.99%，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:04","council:10017:04:005",4,"吳巧瀅","民主進步黨",3704,14.85,true,false,"地區第04選舉區，吳巧瀅，民主進步黨，號次4，得票數3704，得票率14.85%，當選。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:04","council:10017:04:003",5,"林祐德","中國國民黨",2992,11.99,true,false,"地區第04選舉區，林祐德，中國國民黨，號次5，得票數2992，得票率11.99%，當選。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:04","council:10017:04:007",6,"李昀靜","無黨籍及未經政黨推薦",1634,6.55,false,false,"地區第04選舉區，李昀靜，無黨籍及未經政黨推薦，號次6，得票數1634，得票率6.55%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:04","council:10017:04:009",7,"許孟修","無黨籍及未經政黨推薦",128,0.51,false,false,"地區第04選舉區，許孟修，無黨籍及未經政黨推薦，號次7，得票數128，得票率0.51%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:04","council:10017:04:004",8,"施偉政","民主進步黨",6663,26.7,true,true,"地區第04選舉區，施偉政，民主進步黨，號次8，得票數6663，得票率26.7%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:04","council:10017:04:006",9,"呂承祐","台灣民眾黨",1140,4.57,false,false,"地區第04選舉區，呂承祐，台灣民眾黨，號次9，得票數1140，得票率4.57%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:012",1,"黃忠賢","無黨籍及未經政黨推薦",1799,4.25,false,false,"地區第05選舉區，黃忠賢，無黨籍及未經政黨推薦，號次1，得票數1799，得票率4.25%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:010",2,"黃舒琳","親民黨",405,0.96,false,false,"地區第05選舉區，黃舒琳，親民黨，號次2，得票數405，得票率0.96%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:009",3,"吳程澤","台灣基進",254,0.6,false,false,"地區第05選舉區，吳程澤，台灣基進，號次3，得票數254，得票率0.6%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:002",4,"秦鉦","中國國民黨",4165,9.85,true,true,"地區第05選舉區，秦鉦，中國國民黨，號次4，得票數4165，得票率9.85%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:007",5,"劉韋巡","民主進步黨",2095,4.95,false,false,"地區第05選舉區，劉韋巡，民主進步黨，號次5，得票數2095，得票率4.95%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:005",6,"張之豪","民主進步黨",7151,16.91,true,true,"地區第05選舉區，張之豪，民主進步黨，號次6，得票數7151，得票率16.91%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:008",7,"李文耀","台灣民眾黨",3273,7.74,true,false,"地區第05選舉區，李文耀，台灣民眾黨，號次7，得票數3273，得票率7.74%，當選。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:004",8,"張家馨","中國國民黨",4257,10.07,true,false,"地區第05選舉區，張家馨，中國國民黨，號次8，得票數4257，得票率10.07%，當選。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:006",9,"吳驊珈","民主進步黨",5414,12.8,true,true,"地區第05選舉區，吳驊珈，民主進步黨，號次9，得票數5414，得票率12.8%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:011",10,"黃永翔","無黨籍及未經政黨推薦",2010,4.75,false,false,"地區第05選舉區，黃永翔，無黨籍及未經政黨推薦，號次10，得票數2010，得票率4.75%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:001",11,"俞叁發","中國國民黨",4302,10.17,true,true,"地區第05選舉區，俞叁發，中國國民黨，號次11，得票數4302，得票率10.17%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:05","council:10017:05:003",12,"鄭愷玲","中國國民黨",7158,16.93,true,true,"地區第05選舉區，鄭愷玲，中國國民黨，號次12，得票數7158，得票率16.93%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:06","council:10017:06:001",1,"連恩典","中國國民黨",6328,31.42,true,true,"地區第06選舉區，連恩典，中國國民黨，號次1，得票數6328，得票率31.42%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:06","council:10017:06:003",2,"莫璦緁","台灣進步黨",232,1.15,false,false,"地區第06選舉區，莫璦緁，台灣進步黨，號次2，得票數232，得票率1.15%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:06","council:10017:06:005",3,"蔡長宏","無黨籍及未經政黨推薦",2775,13.78,false,false,"地區第06選舉區，蔡長宏，無黨籍及未經政黨推薦，號次3，得票數2775，得票率13.78%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:06","council:10017:06:002",4,"朱書昕","民主進步黨",4900,24.33,true,false,"地區第06選舉區，朱書昕，民主進步黨，號次4，得票數4900，得票率24.33%，當選。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:06","council:10017:06:004",5,"陳冠羽","無黨籍及未經政黨推薦",5906,29.32,true,true,"地區第06選舉區，陳冠羽，無黨籍及未經政黨推薦，號次5，得票數5906，得票率29.32%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:07","council:10017:07:003",1,"楊秀玉","親民黨",4598,17.04,true,true,"地區第07選舉區，楊秀玉，親民黨，號次1，得票數4598，得票率17.04%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:07","council:10017:07:002",2,"曾怡芳","民主進步黨",9842,36.47,true,true,"地區第07選舉區，曾怡芳，民主進步黨，號次2，得票數9842，得票率36.47%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:07","council:10017:07:004",3,"張耿輝","無黨籍及未經政黨推薦",4920,18.23,true,true,"地區第07選舉區，張耿輝，無黨籍及未經政黨推薦，號次3，得票數4920，得票率18.23%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:07","council:10017:07:005",4,"陳安淇","無黨籍及未經政黨推薦",1913,7.09,false,false,"地區第07選舉區，陳安淇，無黨籍及未經政黨推薦，號次4，得票數1913，得票率7.09%。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:07","council:10017:07:001",5,"蔡旺璉","中國國民黨",5379,19.93,true,true,"地區第07選舉區，蔡旺璉，中國國民黨，號次5，得票數5379，得票率19.93%，當選，現任。"],["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","council:10017:07","council:10017:07:006",6,"戴璟安","無黨籍及未經政黨推薦",331,1.23,false,false,"地區第07選舉區，戴璟安，無黨籍及未經政黨推薦，號次6，得票數331，得票率1.23%。"]],
   sup={"candidacyId":"council:10017:08:001","contestId":"council:10017:08","ballot":2,"name":"陳明建","incumbent":true,"officialCouncil":"https://www.kmc.gov.tw/index.php/mac/mi/pn/303-pa-01","officialMinistry":"https://www.moi.gov.tw/LocalOfficial_Content.aspx?TYP=KND0002&_PARENT_ID=ER11112CB00030&_TYP=REP&n=574","officialGazette":"https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/06%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1/115%E5%B9%B4/18%E5%9F%BA%E9%86%86%E5%B8%82/0809%E5%9F%BA%E9%86%86%E5%B8%82%E7%AC%AC%E5%85%AB%E7%AC%AC%E4%B9%9D%E9%81%B8%E8%88%89%E5%8D%80.pdf#page=1","gazetteText":"基隆市議會第15、18、19、20屆議員","contemporaneousReport":"https://www.taisounds.com/news/content/70/312463","reportDate":"2026-11-28","reportText":"茹妮老王擊敗現任議員陳明建。","officialCouncilMeeting":"https://vod.kmc.gov.tw/k_video/kpdf/%E7%AC%AC20%E5%B1%86%E7%AC%AC19-20%E6%AC%A1%E8%87%A8%E6%99%82%E6%9C%83%E8%AD%B0%E7%B4%80%E8%A6%81.pdf#page=21","meetingDate":"2026-03-12","proof":"第20屆現任議員、當屆第8區2號，官方本人公報經歷、議會在任頁及會議紀錄，並有投票日新聞明稱落選時仍是現任。未以2022當選推算。"},holds=[{"candidacyId":"council:10017:08:002","contestId":"council:10017:08","name":"拔耐．茹妮老王","incumbencyEvidence":"not independently confirmed here; keep existing value, no score"},{"candidacyId":"council:10017:09:001","contestId":"council:10017:09","name":"高願孝","incumbencyEvidence":"not independently confirmed here; keep existing value, no score"},{"candidacyId":"council:10017:09:002","contestId":"council:10017:09","name":"徐馬政妘","incumbencyEvidence":"not independently confirmed here; keep existing value, no score"},{"candidacyId":"council:10017:09:003","contestId":"council:10017:09","name":"林崇道 Motu Quyat","incumbencyEvidence":"not independently confirmed here; keep existing value, no score"},{"candidacyId":"council:10017:09:004","contestId":"council:10017:09","name":"高李茂俊","incumbencyEvidence":"not independently confirmed here; keep existing value, no score"}],url="https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=017&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC";
  if(snapshot.year!==2026||p?.schemaVersion!==1||p.year!==2026||p.office!=='council'||p.county!=='基隆市'||p.status!=='partial_incumbent_replay_source_provisional'||p.sourceVerified!==false||p.geographyVerified!==false||p.boundaryVerified!==false||p.priorResultsReport!==keelung2026PublicResultsPath||ds.length!==9||cs.length!==59||by.size!==59||rows?.length!==53||p.officialRegional.url!==url||p.officialRegional.matchedRows!==53||p.officialRegional.trueCount!==21||p.officialRegional.falseCount!==32||!same(p.incumbentSupplement,sup)||!same(p.holds,holds))return base;
  const entry=(base.entries||[]).filter(e=>e.year===2026&&e.office==='council'&&e.county==='基隆市'),regionalIds=new Set(ds.filter(d=>d.electorate==='regional').map(d=>d.contest_id)),regional=cs.filter(c=>regionalIds.has(c.contest_id));
  if(entry.length!==1||entry[0].sourceConflict||entry[0].rosterVerified!==true||!exactIds(entry[0].contestIds,ids)||!exactIds(entry[0].candidateIds,new Set(by.keys()))||regional.length!==53||!exactIds(rows.map(r=>r.candidacyId),new Set(regional.map(c=>c.candidacy_id)))||!same(rows.map(r=>[r.url,r.contestId,r.candidacyId,r.ballot,r.name,r.party,r.votes,r.rate,r.elected,r.incumbent,r.sourceLiteral]),pins))return base;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null))?.Converter({from:'t',to:'cn'});if(!norm)return base;
  const party=v=>v==='無黨籍及未經政黨推薦'?'无党籍':norm(v);
  for(const r of rows){const c=by.get(r.candidacyId);if(!c||r.url!==url||c.contest_id!==r.contestId||!regionalIds.has(c.contest_id)||Number(c.ballot_number)!==r.ballot||c.candidate_name_official!==r.name||party(r.party)!==c.party_name_official||c.votes!==r.votes||Math.abs(c.vote_share-r.rate)>.00501||c.elected_official!==r.elected||c.incumbent_at_election!==r.incumbent)return base;}
  const s=by.get(sup.candidacyId);if(!s||s.contest_id!==sup.contestId||s.candidate_name_official!==sup.name||Number(s.ballot_number)!==sup.ballot||s.incumbent_at_election!==true||!ds.some(d=>d.contest_id===s.contest_id&&d.electorate==='plains'))return base;
  const verifiedIds=[...rows.map(r=>r.candidacyId),sup.candidacyId].sort(),heldIds=new Set(holds.map(r=>r.candidacyId));if(verifiedIds.length!==54||new Set(verifiedIds).size!==54||heldIds.size!==5||verifiedIds.some(id=>heldIds.has(id))||[...heldIds].some(id=>!by.has(id)))return base;
  const note='基隆市新增54名现任字段专项：区域53名官方数据库完整逐人公开描述，21真32假；平地第8区陳明建由当届公报、官方议会在任记录与投票日旁证确认真。其他5名原住民现任字段不在此次专项；整县来源、乡镇村里和边界均不提升。';
  const meta={year:2026,office:'council',county:'基隆市',electorate:'',report:keelung2026IncumbentPath,note,kind:'candidate_incumbency_records',label:'基隆市54名现任字段专项（其余5名待核）',source:[url,sup.officialCouncil,sup.officialMinistry,sup.officialGazette,sup.officialCouncilMeeting,sup.contemporaneousReport].join('；'),candidateIds:verifiedIds,expected:[...rows.map(r=>[r.candidacyId,r.incumbent]),[sup.candidacyId,true]].sort((a,b)=>a[0].localeCompare(b[0]))};
  return {...base,entries:base.entries.map(e=>e===entry[0]?{...e,note:[e.note,note].filter(Boolean).join('；')}:e),verifiedChecks:[...(base.verifiedChecks||[]).filter(c=>c.report!==keelung2026IncumbentPath),meta]};
 }
 const miaoli2026PublicResultsPath="sources/history-expansion/research/2026-miaoli-council-original/public-result-incumbent-replay-20261227.json";
 function appendMiaoli2026PublicResults(snapshot,evidence,p){
  const base=evidence||{},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),rows=p?.candidateResults?.rows,
   ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='苗栗县'),ids=new Set(ds.map(d=>d.contest_id)),
   cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),by=new Map(cs.map(c=>[c.candidacy_id,c])),fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],
   pins=[["council:10005:01:011","council:10005:01",1,"彭賢淳","彭賢淳","男","無黨籍及未經政黨推薦",3395,"5.18",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","彭賢淳","無黨籍及未經政黨推薦",3395,5.18,false,false,"地區第01選舉區，彭賢淳，無黨籍及未經政黨推薦，號次1，得票數3395，得票率5.18%。"],["council:10005:01:014","council:10005:01",2,"呂晟","呂晟","男","無黨籍及未經政黨推薦",4631,"7.06",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","呂晟","無黨籍及未經政黨推薦",4631,7.06,true,false,"地區第01選舉區，呂晟，無黨籍及未經政黨推薦，號次2，得票數4631，得票率7.06%，當選。"],["council:10005:01:008","council:10005:01",3,"許櫻萍","許櫻萍","女","民主進步黨",6921,"10.55",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","許櫻萍","民主進步黨",6921,10.55,true,true,"地區第01選舉區，許櫻萍，民主進步黨，號次3，得票數6921，得票率10.55%，當選，現任。"],["council:10005:01:002","council:10005:01",4,"曾美露","曾美露","女","中國國民黨",4628,"7.06",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","曾美露","中國國民黨",4628,7.06,true,true,"地區第01選舉區，曾美露，中國國民黨，號次4，得票數4628，得票率7.06%，當選，現任。"],["council:10005:01:007","council:10005:01",5,"徐筱菁","徐筱菁","女","民主進步黨",5725,"8.73",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","徐筱菁","民主進步黨",5725,8.73,true,true,"地區第01選舉區，徐筱菁，民主進步黨，號次5，得票數5725，得票率8.73%，當選，現任。"],["council:10005:01:009","council:10005:01",6,"魏漢相","魏漢相","男","無黨籍及未經政黨推薦",1389,"2.12",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","魏漢相","無黨籍及未經政黨推薦",1389,2.12,false,false,"地區第01選舉區，魏漢相，無黨籍及未經政黨推薦，號次6，得票數1389，得票率2.12%。"],["council:10005:01:001","council:10005:01",7,"楊明燁","楊明燁","男","中國國民黨",7010,"10.69",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","楊明燁","中國國民黨",7010,10.69,true,true,"地區第01選舉區，楊明燁，中國國民黨，號次7，得票數7010，得票率10.69%，當選，現任。"],["council:10005:01:015","council:10005:01",8,"巫召清","巫召清","男","無黨籍及未經政黨推薦",3242,"4.94",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","巫召清","無黨籍及未經政黨推薦",3242,4.94,false,false,"地區第01選舉區，巫召清，無黨籍及未經政黨推薦，號次8，得票數3242，得票率4.94%。"],["council:10005:01:005","council:10005:01",9,"張志宇","張志宇","男","中國國民黨",2850,"4.35",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","張志宇","中國國民黨",2850,4.35,false,true,"地區第01選舉區，張志宇，中國國民黨，號次9，得票數2850，得票率4.35%，現任。"],["council:10005:01:012","council:10005:01",10,"湯維岳","湯維岳","男","無黨籍及未經政黨推薦",4404,"6.72",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","湯維岳","無黨籍及未經政黨推薦",4404,6.72,true,false,"地區第01選舉區，湯維岳，無黨籍及未經政黨推薦，號次10，得票數4404，得票率6.72%，當選。"],["council:10005:01:003","council:10005:01",11,"孫素娥","孫素娥","女","中國國民黨",4470,"6.82",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","孫素娥","中國國民黨",4470,6.82,true,true,"地區第01選舉區，孫素娥，中國國民黨，號次11，得票數4470，得票率6.82%，當選，現任。"],["council:10005:01:013","council:10005:01",12,"彭晧宇","彭晧宇","男","無黨籍及未經政黨推薦",7250,"11.06",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","彭晧宇","無黨籍及未經政黨推薦",7250,11.06,true,false,"地區第01選舉區，彭晧宇，無黨籍及未經政黨推薦，號次12，得票數7250，得票率11.06%，當選。"],["council:10005:01:010","council:10005:01",13,"林志豪","林志豪","男","無黨籍及未經政黨推薦",2224,"3.39",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","林志豪","無黨籍及未經政黨推薦",2224,3.39,false,false,"地區第01選舉區，林志豪，無黨籍及未經政黨推薦，號次13，得票數2224，得票率3.39%。"],["council:10005:01:004","council:10005:01",14,"鄭碧玉","鄭碧玉","女","中國國民黨",3941,"6.01",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","鄭碧玉","中國國民黨",3941,6.01,true,true,"地區第01選舉區，鄭碧玉，中國國民黨，號次14，得票數3941，得票率6.01%，當選，現任。"],["council:10005:01:006","council:10005:01",15,"黃萬盛","黃萬盛","男","中國國民黨",3493,"5.33",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","黃萬盛","中國國民黨",3493,5.33,false,false,"地區第01選舉區，黃萬盛，中國國民黨，號次15，得票數3493，得票率5.33%。"],["council:10005:02:001","council:10005:02",1,"黎尚安","黎尚安","女","中國國民黨",9844,"46.48",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","黎尚安","中國國民黨",9844,46.48,true,true,"地區第02選舉區，黎尚安，中國國民黨，號次1，得票數9844，得票率46.48%，當選，現任。"],["council:10005:02:002","council:10005:02",2,"羅貴星","羅貴星","男","民主進步黨",6789,"32.06",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","羅貴星","民主進步黨",6789,32.06,true,true,"地區第02選舉區，羅貴星，民主進步黨，號次2，得票數6789，得票率32.06%，當選，現任。"],["council:10005:02:003","council:10005:02",3,"謝昌年","謝昌年","男","無黨籍及未經政黨推薦",4545,"21.46",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","謝昌年","無黨籍及未經政黨推薦",4545,21.46,true,false,"地區第02選舉區，謝昌年，無黨籍及未經政黨推薦，號次3，得票數4545，得票率21.46%，當選。"],["council:10005:03:001","council:10005:03",1,"翁杰","翁杰","男","民主進步黨",8603,"20.51",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","翁杰","民主進步黨",8603,20.51,true,true,"地區第03選舉區，翁杰，民主進步黨，號次1，得票數8603，得票率20.51%，當選，現任。"],["council:10005:03:006","council:10005:03",2,"王建鑫","王建鑫","男","無黨籍及未經政黨推薦",2518,"6.00",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","王建鑫","無黨籍及未經政黨推薦",2518,6,false,false,"地區第03選舉區，王建鑫，無黨籍及未經政黨推薦，號次2，得票數2518，得票率6%。"],["council:10005:03:007","council:10005:03",3,"徐瑞轅","徐瑞轅","男","無黨籍及未經政黨推薦",7627,"18.19",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","徐瑞轅","無黨籍及未經政黨推薦",7627,18.19,true,false,"地區第03選舉區，徐瑞轅，無黨籍及未經政黨推薦，號次3，得票數7627，得票率18.19%，當選。"],["council:10005:03:005","council:10005:03",4,"郭汶沂","郭汶沂","男","無黨籍及未經政黨推薦",5818,"13.87",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","郭汶沂","無黨籍及未經政黨推薦",5818,13.87,true,false,"地區第03選舉區，郭汶沂，無黨籍及未經政黨推薦，號次4，得票數5818，得票率13.87%，當選。"],["council:10005:03:002","council:10005:03",5,"杜文卿","杜文卿","男","民主進步黨",4389,"10.47",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","杜文卿","民主進步黨",4389,10.47,false,false,"地區第03選舉區，杜文卿，民主進步黨，號次5，得票數4389，得票率10.47%。"],["council:10005:03:004","council:10005:03",6,"陳薈茗","陳薈茗","女","無黨籍及未經政黨推薦",7026,"16.75",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","陳薈茗","無黨籍及未經政黨推薦",7026,16.75,true,false,"地區第03選舉區，陳薈茗，無黨籍及未經政黨推薦，號次6，得票數7026，得票率16.75%，當選。"],["council:10005:03:003","council:10005:03",7,"周玉滿","周玉滿","女","無黨籍及未經政黨推薦",5957,"14.20",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","周玉滿","無黨籍及未經政黨推薦",5957,14.2,true,true,"地區第03選舉區，周玉滿，無黨籍及未經政黨推薦，號次7，得票數5957，得票率14.2%，當選，現任。"],["council:10005:04:004","council:10005:04",1,"廖英利","廖英利","女","中國國民黨",4770,"6.93",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","廖英利","中國國民黨",4770,6.93,false,true,"地區第04選舉區，廖英利，中國國民黨，號次1，得票數4770，得票率6.93%，現任。"],["council:10005:04:009","council:10005:04",2,"鄭秋風","鄭秋風","男","無黨籍及未經政黨推薦",5477,"7.95",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","鄭秋風","無黨籍及未經政黨推薦",5477,7.95,true,true,"地區第04選舉區，鄭秋風，無黨籍及未經政黨推薦，號次2，得票數5477，得票率7.95%，當選，現任。"],["council:10005:04:002","council:10005:04",3,"林寶珠","林寶珠","女","中國國民黨",4966,"7.21",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","林寶珠","中國國民黨",4966,7.21,true,true,"地區第04選舉區，林寶珠，中國國民黨，號次3，得票數4966，得票率7.21%，當選，現任。"],["council:10005:04:006","council:10005:04",4,"吳亭亭","吳亭亭","女","民主進步黨",6966,"10.12",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","吳亭亭","民主進步黨",6966,10.12,true,false,"地區第04選舉區，吳亭亭，民主進步黨，號次4，得票數6966，得票率10.12%，當選。"],["council:10005:04:001","council:10005:04",5,"李文斌","李文斌","男","中國國民黨",9610,"13.96",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","李文斌","中國國民黨",9610,13.96,true,true,"地區第04選舉區，李文斌，中國國民黨，號次5，得票數9610，得票率13.96%，當選，現任。"],["council:10005:04:005","council:10005:04",6,"邱毓興","邱毓興","男","民主進步黨",8545,"12.41",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","邱毓興","民主進步黨",8545,12.41,true,true,"地區第04選舉區，邱毓興，民主進步黨，號次6，得票數8545，得票率12.41%，當選，現任。"],["council:10005:04:008","council:10005:04",7,"吳翌立","吳翌立","女","時代力量",2600,"3.78",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","吳翌立","時代力量",2600,3.78,false,false,"地區第04選舉區，吳翌立，時代力量，號次7，得票數2600，得票率3.78%。"],["council:10005:04:012","council:10005:04",8,"謝美香","謝美香","女","無黨籍及未經政黨推薦",1731,"2.51",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","謝美香","無黨籍及未經政黨推薦",1731,2.51,false,false,"地區第04選舉區，謝美香，無黨籍及未經政黨推薦，號次8，得票數1731，得票率2.51%。"],["council:10005:04:003","council:10005:04",9,"廖秀紅","廖秀紅","女","中國國民黨",4905,"7.12",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","廖秀紅","中國國民黨",4905,7.12,true,true,"地區第04選舉區，廖秀紅，中國國民黨，號次9，得票數4905，得票率7.12%，當選，現任。"],["council:10005:04:011","council:10005:04",10,"張佳玲","張佳玲","女","無黨籍及未經政黨推薦",7475,"10.86",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","張佳玲","無黨籍及未經政黨推薦",7475,10.86,true,true,"地區第04選舉區，張佳玲，無黨籍及未經政黨推薦，號次10，得票數7475，得票率10.86%，當選，現任。"],["council:10005:04:010","council:10005:04",11,"陳碧華","陳碧華","女","無黨籍及未經政黨推薦",5344,"7.76",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","陳碧華","無黨籍及未經政黨推薦",5344,7.76,true,true,"地區第04選舉區，陳碧華，無黨籍及未經政黨推薦，號次11，得票數5344，得票率7.76%，當選，現任。"],["council:10005:04:007","council:10005:04",12,"蔡君婷","蔡君婷","女","台灣民眾黨",6473,"9.40",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","蔡君婷","台灣民眾黨",6473,9.4,true,false,"地區第04選舉區，蔡君婷，台灣民眾黨，號次12，得票數6473，得票率9.4%，當選。"],["council:10005:05:010","council:10005:05",1,"彭茜柔","彭茜柔","女","無黨籍及未經政黨推薦",6761,"11.36",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","彭茜柔","無黨籍及未經政黨推薦",6761,11.36,true,false,"地區第05選舉區，彭茜柔，無黨籍及未經政黨推薦，號次1，得票數6761，得票率11.36%，當選。"],["council:10005:05:012","council:10005:05",2,"鍾孟儒","鍾孟儒","女","無黨籍及未經政黨推薦",2884,"4.85",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","鍾孟儒","無黨籍及未經政黨推薦",2884,4.85,false,false,"地區第05選舉區，鍾孟儒，無黨籍及未經政黨推薦，號次2，得票數2884，得票率4.85%。"],["council:10005:05:008","council:10005:05",3,"陳永賢","陳永賢","男","無黨籍及未經政黨推薦",4598,"7.73",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","陳永賢","無黨籍及未經政黨推薦",4598,7.73,true,true,"地區第05選舉區，陳永賢，無黨籍及未經政黨推薦，號次3，得票數4598，得票率7.73%，當選，現任。"],["council:10005:05:006","council:10005:05",4,"蕭詠萱","蕭詠萱","女","無黨籍及未經政黨推薦",5425,"9.12",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","蕭詠萱","無黨籍及未經政黨推薦",5425,9.12,true,true,"地區第05選舉區，蕭詠萱，無黨籍及未經政黨推薦，號次4，得票數5425，得票率9.12%，當選，現任。"],["council:10005:05:009","council:10005:05",5,"古益弦","古益弦","男","無黨籍及未經政黨推薦",1022,"1.72",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","古益弦","無黨籍及未經政黨推薦",1022,1.72,false,false,"地區第05選舉區，古益弦，無黨籍及未經政黨推薦，號次5，得票數1022，得票率1.72%。"],["council:10005:05:003","council:10005:05",6,"陳光軒","陳光軒","男","民主進步黨",7992,"13.43",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","陳光軒","民主進步黨",7992,13.43,true,true,"地區第05選舉區，陳光軒，民主進步黨，號次6，得票數7992，得票率13.43%，當選，現任。"],["council:10005:05:002","council:10005:05",7,"鄭聚然","鄭聚然","男","中國國民黨",5084,"8.54",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","鄭聚然","中國國民黨",5084,8.54,true,true,"地區第05選舉區，鄭聚然，中國國民黨，號次7，得票數5084，得票率8.54%，當選，現任。"],["council:10005:05:005","council:10005:05",8,"林志學","林志學","男","台灣民眾黨",4127,"6.94",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","林志學","台灣民眾黨",4127,6.94,false,false,"地區第05選舉區，林志學，台灣民眾黨，號次8，得票數4127，得票率6.94%。"],["council:10005:05:011","council:10005:05",9,"黎煥強","黎煥強","男","無黨籍及未經政黨推薦",4457,"7.49",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","黎煥強","無黨籍及未經政黨推薦",4457,7.49,true,false,"地區第05選舉區，黎煥強，無黨籍及未經政黨推薦，號次9，得票數4457，得票率7.49%，當選。"],["council:10005:05:007","council:10005:05",10,"温俊勇","温俊勇","男","無黨籍及未經政黨推薦",2276,"3.83",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","温俊勇","無黨籍及未經政黨推薦",2276,3.83,false,true,"地區第05選舉區，温俊勇，無黨籍及未經政黨推薦，號次10，得票數2276，得票率3.83%，現任。"],["council:10005:05:004","council:10005:05",11,"陳詩弦","陳詩弦","男","民主進步黨",6406,"10.77",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","陳詩弦","民主進步黨",6406,10.77,true,false,"地區第05選舉區，陳詩弦，民主進步黨，號次11，得票數6406，得票率10.77%，當選。"],["council:10005:05:001","council:10005:05",12,"張淑芬","張淑芬","女","中國國民黨",8468,"14.23",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","張淑芬","中國國民黨",8468,14.23,true,true,"地區第05選舉區，張淑芬，中國國民黨，號次12，得票數8468，得票率14.23%，當選，現任。"],["council:10005:06:001","council:10005:06",1,"楊恭林","楊恭林","男","無黨籍及未經政黨推薦",6653,"34.40",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","楊恭林","無黨籍及未經政黨推薦",6653,34.4,true,true,"地區第06選舉區，楊恭林，無黨籍及未經政黨推薦，號次1，得票數6653，得票率34.4%，當選，現任。"],["council:10005:06:003","council:10005:06",2,"盛瑛","盛瑛","女","無黨籍及未經政黨推薦",8336,"43.10",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","盛瑛","無黨籍及未經政黨推薦",8336,43.1,true,false,"地區第06選舉區，盛瑛，無黨籍及未經政黨推薦，號次2，得票數8336，得票率43.1%，當選。"],["council:10005:06:002","council:10005:06",3,"詹錦章","詹錦章","男","無黨籍及未經政黨推薦",4353,"22.51",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","詹錦章","無黨籍及未經政黨推薦",4353,22.51,false,false,"地區第06選舉區，詹錦章，無黨籍及未經政黨推薦，號次3，得票數4353，得票率22.51%。"],["council:10005:07:002","council:10005:07",1,"朱仲一 Kalih．Tahes．Didiyun","朱仲一\nKalih．Tahes．Didiyun","男","無黨籍及未經政黨推薦",984,"46.97",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T2&liCode=0000&prvCode=10&subjectId=T2&themeId=2f43badcf08a92fee858a8d637b268a4&typeId=ELC","朱仲一 Kalih．Tahes．Didiyun","無黨籍及未經政黨推薦",984,46.97,false,false,"地區第07選舉區，朱仲一 Kalih．Tahes．Didiyun，無黨籍及未經政黨推薦，號次1，得票數984，得票率46.97%。"],["council:10005:07:001","council:10005:07",2,"風志雄","風志雄","男","無黨籍及未經政黨推薦",1111,"53.03",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T2&liCode=0000&prvCode=10&subjectId=T2&themeId=2f43badcf08a92fee858a8d637b268a4&typeId=ELC","風志雄","無黨籍及未經政黨推薦",1111,53.03,true,false,"地區第07選舉區，風志雄，無黨籍及未經政黨推薦，號次2，得票數1111，得票率53.03%，當選。"],["council:10005:08:002","council:10005:08",1,"黃茹君 Haking Yuma’","黃茹君\nHaking Yumaʼ","女","無黨籍及未經政黨推薦",1972,"50.81",true,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T3&liCode=0000&prvCode=10&subjectId=T2&themeId=a6b41318d92cf5f8157207739b01910b&typeId=ELC","黃茹君 Haking Yuma’","無黨籍及未經政黨推薦",1972,50.81,true,false,"地區第08選舉區，黃茹君 Haking Yuma’，無黨籍及未經政黨推薦，號次1，得票數1972，得票率50.81%，當選。"],["council:10005:08:001","council:10005:08",2,"劉美蘭 Iwan．Sigiy","劉美蘭\nIwan．Sigiy","女","中國國民黨",1909,"49.19",false,"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T3&liCode=0000&prvCode=10&subjectId=T2&themeId=a6b41318d92cf5f8157207739b01910b&typeId=ELC","劉美蘭 Iwan．Sigiy","中國國民黨",1909,49.19,false,true,"地區第08選舉區，劉美蘭 Iwan．Sigiy，中國國民黨，號次2，得票數1909，得票率49.19%，現任。"]],
   profiles=[["council:10005:01","regional",9,105388,67073,65573,1500],["council:10005:02","regional",3,31534,22347,21178,1169],["council:10005:03","regional",5,63384,43129,41938,1191],["council:10005:04","regional",9,110990,70728,68862,1866],["council:10005:05","regional",8,97565,60700,59500,1200],["council:10005:06","regional",2,27992,19971,19342,629],["council:10005:07","plains",1,3711,2152,2095,57],["council:10005:08","mountain",1,5393,3964,3881,83]],
   wins=[["彭晧宇",7250],["楊明燁",7010],["許櫻萍",6921],["徐筱菁",5725],["呂晟",4631],["曾美露",4628],["孫素娥",4470],["湯維岳",4404],["鄭碧玉",3941],["黎尚安",9844],["羅貴星",6789],["謝昌年",4545],["翁杰",8603],["徐瑞轅",7627],["陳薈茗",7026],["周玉滿",5957],["郭汶沂",5818],["李文斌",9610],["邱毓興",8545],["張佳玲",7475],["吳亭亭",6966],["蔡君婷",6473],["鄭秋風",5477],["陳碧華",5344],["林寶珠",4966],["廖秀紅",4905],["張淑芬",8468],["陳光軒",7992],["彭茜柔",6761],["陳詩弦",6406],["蕭詠萱",5425],["鄭聚然",5084],["陳永賢",4598],["黎煥強",4457],["盛瑛",8336],["楊恭林",6653],["風志雄",1111],["黃茹君 Haking Yuma’",1972]],urls=["https://vote.cec.gov.tw/2026-local/zh-TW/T1/10005010000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10005020000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10005030000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10005040000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10005050000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10005060000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T2/10005070000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T3/10005080000000000.html"],dbUrls=["https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T2&liCode=0000&prvCode=10&subjectId=T2&themeId=2f43badcf08a92fee858a8d637b268a4&typeId=ELC","https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=005&dataLevel=A&dataType=tickets&deptCode=000&legisId=T3&liCode=0000&prvCode=10&subjectId=T2&themeId=a6b41318d92cf5f8157207739b01910b&typeId=ELC"],statUrl="https://vote.cec.gov.tw/2026-local/zh-TW/ST/10005000000000000.html";
  if(snapshot.year!==2026||p?.schemaVersion!==1||p.year!==2026||p.office!=='council'||p.county!=='苗栗县'||p.status!=='all_public_results_and_indexed_incumbent_replay_source_provisional'||p.pollingDate!=='2026-11-28'||p.sourceVerified!==false||p.geographyVerified!==false||p.boundaryVerified!==false||ds.length!==8||cs.length!==56||by.size!==56||rows?.length!==56||p.statistics?.rows?.length!==8||!same(p.candidateResults.urls,urls)||p.candidateResults.sourceTimeLiteral!=='12/04 13:02'||!same(p.database?.urls,dbUrls)||p.database.matchedRows!==56||p.database.incumbents!==27||p.database.nonIncumbents!==29||p.statistics.url!==statUrl||p.statistics.sourceTimeLiteral!=='12/04 13:02'||!same(p.statistics.fields,fs))return base;
  const entry=(base.entries||[]).filter(e=>e.year===2026&&e.office==='council'&&e.county==='苗栗县');
  if(entry.length!==1||entry[0].sourceConflict||entry[0].rosterVerified!==true||!exactIds(entry[0].contestIds,ids)||!exactIds(entry[0].candidateIds,new Set(by.keys()))||!exactIds(rows.map(r=>r.candidacyId),new Set(by.keys()))||!exactIds(p.statistics.rows.map(r=>r.contestId),ids))return base;
  if(!same(rows.map(r=>[r.candidacyId,r.contestId,r.ballot,r.name,r.officialStorageName,r.gender,r.party,r.votes,r.rate,r.elected,r.database.url,r.database.name,r.database.party,r.database.votes,r.database.rate,r.database.elected,r.database.incumbent,r.database.sourceLiteral]),pins)||!same(p.statistics.rows.map(d=>[d.contestId,d.electorate,d.seats,...d.stats]),profiles)||!same(p.winningNotice?.rows,wins)||p.winningNotice.url!=='https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf'||p.winningNotice.visualReviewed!==true||p.winningNotice.document!=='中選務字第1153150417號'||!same(p.winningNotice.pages,[17,18]))return base;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null))?.Converter({from:'t',to:'cn'});if(!norm)return base;
  const sourceText=v=>norm(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·');
  const equivalent=v=>sourceText(v).replace(/[’ʼ]/g,"'").replace(/‧/g,'·');
  const party=v=>v==='無黨籍及未經政黨推薦'?'无党籍':norm(v);
  for(const r of rows){const c=by.get(r.candidacyId),d=ds.find(d=>d.contest_id===r.contestId),q=r.database,n=Number(r.contestId.slice(-2)),j=n<=6?0:n===7?1:2;
   if(!c||!d||c.contest_id!==r.contestId||q.candidacyId!==r.candidacyId||q.contestId!==r.contestId||q.ballot!==r.ballot||q.url!==dbUrls[j]||c.candidate_name_official!==r.officialStorageName||equivalent(c.candidate_name_official)!==equivalent(r.name)||equivalent(q.name)!==equivalent(r.name)||equivalent(c.candidate_name)!==equivalent(r.name)||Number(c.ballot_number)!==r.ballot||c.gender!==r.gender||c.party_name_official!==party(r.party)||q.party!==r.party||c.votes!==r.votes||q.votes!==r.votes||c.elected_official!==r.elected||q.elected!==r.elected||c.incumbent_at_election!==q.incumbent||Math.abs(c.vote_share-Number(r.rate))>.00501||Number(r.rate)!==q.rate)return base;}
  for(const r of profiles){const [id,elect,seats,...ss]=r,d=ds.find(d=>d.contest_id===id),members=rows.filter(c=>c.contestId===id);
   if(!d||d.electorate!==elect||d.seats!==seats||!same(fs.map(f=>d[f]),ss)||ss[1]!==ss[2]+ss[3]||members.reduce((a,c)=>a+c.votes,0)!==ss[2]||members.filter(c=>c.elected).length!==seats)return base;}
  if(rows.filter(r=>r.database.incumbent).length!==27||wins.some(([name,v])=>!rows.some(r=>equivalent(r.name)===equivalent(name)&&r.votes===v&&r.elected)))return base;
  const expected=rows.map(r=>[r.candidacyId,sourceText(r.officialStorageName),String(r.ballot),party(r.party),r.gender,r.database.incumbent,r.elected,r.votes]).sort((a,b)=>a[0].localeCompare(b[0]));
  const note='苗栗县2026议员八区官方公开计票表56名及四项投票统计32项逐一核对；官方数据库公开索引完整逐人现任27真29假，和12月4日当选公告38人一致。原始六工作簿及独立来源未取得，整个县来源、乡镇村里及边界核实不提升。';
  const meta={year:2026,office:'council',county:'苗栗县',electorate:'',report:miaoli2026PublicResultsPath,note};
  return {...base,entries:base.entries.map(e=>e===entry[0]?{...e,voteVerificationReport:miaoli2026PublicResultsPath,note:[e.note,note].filter(Boolean).join('；')}:e),
   verifiedChecks:[...(base.verifiedChecks||[]).filter(c=>c.report!==miaoli2026PublicResultsPath),{...meta,kind:'candidate_records',label:'苗栗县56名公开计票及官方数据库现任字段复核',source:[...urls,...dbUrls].join('；'),expected},{...meta,kind:'council_district_profiles',label:'苗栗县八选区32项公开投票统计',source:statUrl,expected:profiles.map(d=>[d[0],...d.slice(3)]).sort((a,b)=>a[0].localeCompare(b[0]))}]};
 }
 const keelung2026PublicResultsPath="sources/history-expansion/research/2026-keelung-city-council-original/public-result-replay-20261227.json";
 function appendKeelung2026PublicResults(snapshot,evidence,p){
  const base=evidence||{},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),rows=p?.candidateResults?.rows,
    ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='基隆市'),ids=new Set(ds.map(d=>d.contest_id)),
    cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),by=new Map(cs.map(c=>[c.candidacy_id,c])),fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],
    pins=[["council:10017:01:003","council:10017:01",1,"黃紀仁","男","民主進步黨",5852,"23.00",true],["council:10017:01:005","council:10017:01",2,"林廷翰","男","台灣民眾黨",2614,"10.27",false],["council:10017:01:004","council:10017:01",3,"江清容","女","民主進步黨",4199,"16.50",true],["council:10017:01:002","council:10017:01",4,"呂美玲","女","中國國民黨",3772,"14.82",true],["council:10017:01:006","council:10017:01",5,"林孟泓","男","無黨籍及未經政黨推薦",1053,"4.14",false],["council:10017:01:008","council:10017:01",6,"王珍玨","女","無黨籍及未經政黨推薦",539,"2.12",false],["council:10017:01:001","council:10017:01",7,"藍敏煌","男","中國國民黨",6024,"23.67",true],["council:10017:01:007","council:10017:01",8,"張文彬","男","無黨籍及未經政黨推薦",1393,"5.47",false],["council:10017:02:002","council:10017:02",1,"韓世昱","男","中國國民黨",7461,"26.04",true],["council:10017:02:008","council:10017:02",2,"李程祥","男","無黨籍及未經政黨推薦",702,"2.45",false],["council:10017:02:004","council:10017:02",3,"陳宜","女","民主進步黨",4805,"16.77",true],["council:10017:02:003","council:10017:02",4,"陳軍佐","男","民主進步黨",4006,"13.98",true],["council:10017:02:001","council:10017:02",5,"何淑萍","女","中國國民黨",4035,"14.08",true],["council:10017:02:009","council:10017:02",6,"林廷奕","男","無黨籍及未經政黨推薦",190,"0.66",false],["council:10017:02:005","council:10017:02",7,"黃申棟","男","台灣民眾黨",3787,"13.22",true],["council:10017:02:007","council:10017:02",8,"李嘉濠","男","無黨籍及未經政黨推薦",2948,"10.29",false],["council:10017:02:006","council:10017:02",9,"鄭素禎","女","親民黨",716,"2.50",false],["council:10017:03:004","council:10017:03",1,"林杏潔","女","無黨籍及未經政黨推薦",4746,"23.12",true],["council:10017:03:005","council:10017:03",2,"莊傑宇","男","無黨籍及未經政黨推薦",2934,"14.29",false],["council:10017:03:001","council:10017:03",3,"曾維祥","男","中國國民黨",5770,"28.11",true],["council:10017:03:002","council:10017:03",4,"鄭文婷","女","民主進步黨",7080,"34.49",true],["council:10017:04:008","council:10017:04",1,"莊敬聖","男","無黨籍及未經政黨推薦",1841,"7.38",false],["council:10017:04:001","council:10017:04",2,"宋瑋莉","女","中國國民黨",4107,"16.46",true],["council:10017:04:002","council:10017:04",3,"郭美秀","女","中國國民黨",2742,"10.99",false],["council:10017:04:005","council:10017:04",4,"吳巧瀅","女","民主進步黨",3704,"14.85",true],["council:10017:04:003","council:10017:04",5,"林祐德","男","中國國民黨",2992,"11.99",true],["council:10017:04:007","council:10017:04",6,"李昀靜","女","無黨籍及未經政黨推薦",1634,"6.55",false],["council:10017:04:009","council:10017:04",7,"許孟修","男","無黨籍及未經政黨推薦",128,"0.51",false],["council:10017:04:004","council:10017:04",8,"施偉政","男","民主進步黨",6663,"26.70",true],["council:10017:04:006","council:10017:04",9,"呂承祐","男","台灣民眾黨",1140,"4.57",false],["council:10017:05:012","council:10017:05",1,"黃忠賢","男","無黨籍及未經政黨推薦",1799,"4.25",false],["council:10017:05:010","council:10017:05",2,"黃舒琳","女","親民黨",405,"0.96",false],["council:10017:05:009","council:10017:05",3,"吳程澤","男","台灣基進",254,"0.60",false],["council:10017:05:002","council:10017:05",4,"秦鉦","男","中國國民黨",4165,"9.85",true],["council:10017:05:007","council:10017:05",5,"劉韋巡","男","民主進步黨",2095,"4.95",false],["council:10017:05:005","council:10017:05",6,"張之豪","男","民主進步黨",7151,"16.91",true],["council:10017:05:008","council:10017:05",7,"李文耀","男","台灣民眾黨",3273,"7.74",true],["council:10017:05:004","council:10017:05",8,"張家馨","男","中國國民黨",4257,"10.07",true],["council:10017:05:006","council:10017:05",9,"吳驊珈","女","民主進步黨",5414,"12.80",true],["council:10017:05:011","council:10017:05",10,"黃永翔","男","無黨籍及未經政黨推薦",2010,"4.75",false],["council:10017:05:001","council:10017:05",11,"俞叁發","男","中國國民黨",4302,"10.17",true],["council:10017:05:003","council:10017:05",12,"鄭愷玲","女","中國國民黨",7158,"16.93",true],["council:10017:06:001","council:10017:06",1,"連恩典","男","中國國民黨",6328,"31.42",true],["council:10017:06:003","council:10017:06",2,"莫璦緁","女","台灣進步黨",232,"1.15",false],["council:10017:06:005","council:10017:06",3,"蔡長宏","男","無黨籍及未經政黨推薦",2775,"13.78",false],["council:10017:06:002","council:10017:06",4,"朱書昕","女","民主進步黨",4900,"24.33",true],["council:10017:06:004","council:10017:06",5,"陳冠羽","男","無黨籍及未經政黨推薦",5906,"29.32",true],["council:10017:07:003","council:10017:07",1,"楊秀玉","女","親民黨",4598,"17.04",true],["council:10017:07:002","council:10017:07",2,"曾怡芳","女","民主進步黨",9842,"36.47",true],["council:10017:07:004","council:10017:07",3,"張耿輝","男","無黨籍及未經政黨推薦",4920,"18.23",true],["council:10017:07:005","council:10017:07",4,"陳安淇","女","無黨籍及未經政黨推薦",1913,"7.09",false],["council:10017:07:001","council:10017:07",5,"蔡旺璉","男","中國國民黨",5379,"19.93",true],["council:10017:07:006","council:10017:07",6,"戴璟安","男","無黨籍及未經政黨推薦",331,"1.23",false],["council:10017:08:002","council:10017:08",1,"拔耐．茹妮老王","女","無黨籍及未經政黨推薦",1999,"55.92",true],["council:10017:08:001","council:10017:08",2,"陳明建","男","無黨籍及未經政黨推薦",1576,"44.08",false],["council:10017:09:003","council:10017:09",1,"林崇道 Motu Quyat","男","無黨籍及未經政黨推薦",232,"32.04",false],["council:10017:09:002","council:10017:09",2,"徐馬政妘","女","無黨籍及未經政黨推薦",375,"51.80",true],["council:10017:09:001","council:10017:09",3,"高願孝","男","民主進步黨",71,"9.81",false],["council:10017:09:004","council:10017:09",4,"高李茂俊","男","無黨籍及未經政黨推薦",46,"6.35",false]],
    profiles=[["council:10017:01","regional",4,42279,25939,25446,493],["council:10017:02","regional",5,44785,29156,28650,506],["council:10017:03","regional",3,32518,21006,20530,476],["council:10017:04","regional",4,39790,25391,24951,440],["council:10017:05","regional",7,67386,43092,42283,809],["council:10017:06","regional",3,32407,20455,20141,314],["council:10017:07","regional",4,43380,27434,26983,451],["council:10017:08","plains",1,6396,3629,3575,54],["council:10017:09","mountain",1,1306,736,724,12]],
    urls=["https://vote.cec.gov.tw/2026-local/zh-TW/T1/10017010000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10017020000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10017030000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10017040000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10017050000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10017060000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10017070000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T2/10017080000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T3/10017090000000000.html"],statUrl="https://vote.cec.gov.tw/2026-local/zh-TW/ST/10017000000000000.html";
  if(snapshot.year!==2026||p?.schemaVersion!==1||p.year!==2026||p.office!=='council'||p.county!=='基隆市'||p.status!=='all_public_results_replayed_source_provisional'||p.sourceVerified!==false||p.geographyVerified!==false||p.boundaryVerified!==false||ds.length!==9||cs.length!==59||by.size!==59||rows?.length!==59||p.statistics?.rows?.length!==9||!same(p.candidateResults.urls,urls)||p.candidateResults.sourceTimeLiteral!=='12/04 13:02'||p.statistics.url!==statUrl||p.statistics.sourceTimeLiteral!=='12/04 13:02'||!same(p.statistics.fields,fs))return base;
  const entry=(base.entries||[]).filter(e=>e.year===2026&&e.office==='council'&&e.county==='基隆市');
  if(entry.length!==1||entry[0].sourceConflict||entry[0].rosterVerified!==true||!exactIds(entry[0].contestIds,ids)||!exactIds(entry[0].candidateIds,new Set(by.keys()))||!exactIds(rows.map(r=>r.candidacyId),new Set(by.keys()))||!exactIds(p.statistics.rows.map(r=>r.contestId),ids))return base;
  if(!same(rows.map(r=>[r.candidacyId,r.contestId,r.ballot,r.name,r.gender,r.party,r.votes,r.rate,r.elected]),pins)||!same(p.statistics.rows.map(d=>[d.contestId,d.electorate,d.seats,...d.stats]),profiles))return base;
  if(p.registration?.url!=='https://web.cec.gov.tw/api/file/c6347f6a-b81d-417d-a6b6-ad0b1e7e662f.pdf'||p.registration.visualReviewed!==true||p.registration.matchedNames!==59||p.drawing?.url!=='https://web.cec.gov.tw/api/file/efe74705-3231-4466-b9fb-44b78f8d78c2.pdf'||p.drawing.visualReviewed!==true||p.drawing.matchedRows!==59||p.winningNotice?.url!=='https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf'||p.winningNotice.visualReviewed!==true||p.winningNotice.matchedRows!==32)return base;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null))?.Converter({from:'t',to:'cn'});if(!norm)return base;
  const sourceText=v=>norm(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·');
  const party=v=>v==='無黨籍及未經政黨推薦'?'无党籍':norm(v);
  for(const r of rows){const c=by.get(r.candidacyId),d=ds.find(d=>d.contest_id===r.contestId);
   if(!c||!d||c.contest_id!==r.contestId||c.candidate_name_official!==r.name||sourceText(c.candidate_name)!==sourceText(r.name)||Number(c.ballot_number)!==r.ballot||c.gender!==r.gender||c.party_name_official!==party(r.party)||c.votes!==r.votes||c.elected_official!==r.elected||Math.abs(c.vote_share-Number(r.rate))>.00501)return base;}
  for(const r of profiles){const [id,elect,seats,...ss]=r,d=ds.find(d=>d.contest_id===id),members=rows.filter(c=>c.contestId===id);
   if(!d||d.electorate!==elect||d.seats!==seats||!same(fs.map(f=>d[f]),ss)||ss[1]!==ss[2]+ss[3]||members.reduce((a,c)=>a+c.votes,0)!==ss[2]||members.filter(c=>c.elected).length!==seats)return base;}
  const expected=rows.map(r=>[r.candidacyId,sourceText(r.name),String(r.ballot),party(r.party),r.gender,r.elected,r.votes]).sort((a,b)=>a[0].localeCompare(b[0]));
  const note='基隆市2026市议员九区官方最终公开计票表59名及四项投票统计36项逐一核对；第8平地、第9山地票表分别独立。现任字段未取得独立原始工作簿，整县来源、乡镇村里及边界核实状态不提升。';
  const meta={year:2026,office:'council',county:'基隆市',electorate:'',report:keelung2026PublicResultsPath,note};
  return {...base,entries:base.entries.map(e=>e===entry[0]?{...e,voteVerificationReport:keelung2026PublicResultsPath,note:[e.note,note].filter(Boolean).join('；')}:e),
    verifiedChecks:[...(base.verifiedChecks||[]).filter(c=>c.report!==keelung2026PublicResultsPath),{...meta,kind:'candidate_public_result_records',label:'基隆市59名官方公开计票结果（不含现任）',source:urls.join('；'),expected},{...meta,kind:'council_district_profiles',label:'基隆市九选区36项官方公开投票统计',source:statUrl,expected:profiles.map(d=>[d[0],...d.slice(3)]).sort((a,b)=>a[0].localeCompare(b[0]))}]};
 }
 const hsinchuCity2026CandidatePath='sources/history-expansion/research/2026-hsinchu-city-council-original/candidate-verification-20261227.json';
 function appendHsinchuCity2026CandidateSource(snapshot,evidence,p){
  const base=evidence||{},rows=p?.rows,ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='新竹市'),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),byId=new Map(cs.map(c=>[c.candidacy_id,c]));
  const fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sum=(xs,key)=>xs.reduce((a,x)=>a+x[key],0),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(snapshot.year!==2026||p?.schemaVersion!==1||p.year!==2026||p.office!=='council'||p.county!=='新竹市'||p.pollingDate!=='2026-11-28'||ds.length!==7||cs.length!==56||byId.size!==56||rows?.length!==56||p.contests?.length!==7)return base;
  const pins=[{"url":"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=018&dataLevel=A&dataType=tickets&deptCode=000&legisId=T1&liCode=0000&prvCode=10&subjectId=T2&themeId=af8aa609f3922c09826ebcb168ed305f&typeId=ELC","sha256":"77ea55e447890531cbe3524aab5d9a016fbdf57a192a15e4a4f544f2c4d08c98","sheetXmlSha256":"eda082d8951165e97fc9e96d416d9ef2fddbf8a7cb68536404f832d535fbae3c","bytes":38326,"gitBlob":"d93b4fc69922f30a69359566dbd773fdc4dcfff7","sourceFile":"regional-candidates.xlsx","locator":"sheet1 A2:J50","electorate":"regional"},{"url":"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?dataType=tickets&typeId=ELC&subjectId=T2&legisId=T2&themeId=2f43badcf08a92fee858a8d637b268a4&dataLevel=A&prvCode=10&cityCode=018&areaCode=00&deptCode=000&liCode=0000","sha256":"dc17beb37993f49ed5503fa78d636bea0b6bd9478e8159c63edd2bee001cf956","sheetXmlSha256":"9bfbbcba148149ae5dfb0388c059deac16b55cee1946ae758ba6eace431ea11f","bytes":17569,"gitBlob":"2af54afa76ff51386c5565c69d11b01962832b59","sourceFile":"plains-candidates.xlsx","locator":"sheet1 A2:J3","electorate":"plains"},{"url":"https://db.cec.gov.tw/ElecTable/Election/ElecTickets?dataType=tickets&typeId=ELC&subjectId=T2&legisId=T3&themeId=a6b41318d92cf5f8157207739b01910b&dataLevel=A&prvCode=10&cityCode=018&areaCode=00&deptCode=000&liCode=0000","sha256":"e855b90110093ea5edb1457b9e098d8b57587b1fbc29dcfc89792413f89c7add","sheetXmlSha256":"e5e8cbeb8636744f33ea2b4d3ed35424cd369790418cd42bf8cce997897cab33","bytes":18905,"gitBlob":"a4550c741a832ac53041a6b18eeaf7a6f34c09c9","sourceFile":"mountain-candidates.xlsx","locator":"sheet1 A2:J6","electorate":"mountain"},{"url":"https://db.cec.gov.tw/ElecTable/Election/ElecProfiles?dataType=profiles&typeId=ELC&subjectId=T2&legisId=T1&themeId=af8aa609f3922c09826ebcb168ed305f&dataLevel=A&prvCode=10&cityCode=018&areaCode=00&deptCode=000&liCode=0000","sha256":"07835abbd2e34dc5f171d301f0dfc99ed702642b003b339d85e36792402241de","sheetXmlSha256":"e0c4fb1ebd32c63dd77caf6643707c61aa7c6f12550a6dea051d1f855f9973a5","bytes":20938,"gitBlob":"92d5e061b7fdf29eb76ec3e1a44f2b6fc8470e9f","sourceFile":"regional-profiles.xlsx","locator":"sheet1 A3:O7","electorate":"regional"},{"url":"https://db.cec.gov.tw/ElecTable/Election/ElecProfiles?dataType=profiles&typeId=ELC&subjectId=T2&legisId=T2&themeId=2f43badcf08a92fee858a8d637b268a4&dataLevel=A&prvCode=10&cityCode=018&areaCode=00&deptCode=000&liCode=0000","sha256":"4ee31a2bc82054433e91ae52ab060da217ce7a38db65007e1bcaae4f5a557ed6","sheetXmlSha256":"020d21cabe3f616734b66089a91383d4067bcbe19c96bf0433e15f0d9520ee4d","bytes":18489,"gitBlob":"3b26670fa36a0ce6e4ad4781318c8df717ff99be","sourceFile":"plains-profiles.xlsx","locator":"sheet1 A3:O3","electorate":"plains"},{"url":"https://db.cec.gov.tw/ElecTable/Election/ElecProfiles?dataType=profiles&typeId=ELC&subjectId=T2&legisId=T3&themeId=a6b41318d92cf5f8157207739b01910b&dataLevel=A&prvCode=10&cityCode=018&areaCode=00&deptCode=000&liCode=0000","sha256":"5e862f7c788f57fe5516913b5057b00f24ac94e1c64ebc97ff703090feeed46b","sheetXmlSha256":"badfa5953967956e9df391b546ee9cdf822d645edd733ad10f5d5eaad17f63e0","bytes":18493,"gitBlob":"b4bd76215bd2f817f4cd7bad01be0a69dec1298d","sourceFile":"mountain-profiles.xlsx","locator":"sheet1 A3:O3","electorate":"mountain"}],keys=['url','sha256','sheetXmlSha256','bytes','gitBlob','sourceFile','locator','electorate'];
  if(p.workbooks?.length!==6||!p.workbooks.every((a,i)=>keys.every(k=>a[k]===pins[i][k])))return base;
  const pin=(x,y)=>x?.url===y.url&&x.sha256===y.sha256&&x.bytes===y.bytes&&x.httpStatus===200;
  if(!pin(p.registration,{"url":"https://web.cec.gov.tw/api/file/0ca92c0d-bc6c-496f-bbdb-c188087b59ac.pdf","sha256":"3e7bf92f920307ea76533b005d06b53aca2e49f48c7504b730e5941c219c6fe9","bytes":164362})||p.registration.date!=='2026-11-17'||p.registration.document!=='竹市選一字第1153150295號'||p.registration.imageReviewed!==true||!same(p.registration.physicalPages,[1,3,4])||p.registration.districtNames?.length!==7||!pin(p.winningNotice,{"url":"https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf","sha256":"0200a50191f8d473a620b4d0122251b0bd6d7ca826f61df3ef5bb4a2c7e87794","bytes":1140445})||p.winningNotice.document!=='中选务字第1153150417号'||p.winningNotice.date!=='2026-12-04'||!same(p.winningNotice.physicalPages,[32,33])||p.winningNotice.rows?.length!==35)return base;
  const matches=(base.entries||[]).filter(e=>e.year===2026&&e.office==='council'&&e.county==='新竹市');
  if(matches.length!==1||matches[0].sourceConflict||matches[0].rosterVerified!==true||!exactIds(matches[0].contestIds,ids)||!exactIds(matches[0].candidateIds,new Set(byId.keys()))||!exactIds(p.contests.map(x=>x.id),ids)||!exactIds(rows.map(x=>x.candidacyId),new Set(byId.keys()))||![49,2,5].every((n,i)=>same(rows.filter(x=>x.workbook===i).map(r=>r.workbookRow).sort((a,b)=>a-b),Array.from({length:n},(_,j)=>j+2))))return base;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null))?.Converter({from:'t',to:'cn'});if(!norm)return base;
  const normText=v=>norm(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·');
  const party=x=>({"無黨籍及未經政黨推薦":"无党籍","民主進步黨":"民主进步党","中國國民黨":"中国国民党","台灣民眾黨":"台湾民众党","時代力量":"时代力量"})[x];
  for(const r of rows){
   const c=byId.get(r.candidacyId),d=ds.find(d=>d.contest_id===r.contestId);
   if(!c||!d||d.electorate!==(['regional','plains','mountain'][r.workbook])||r.workbook!==(r.contestId.endsWith(':07')?2:r.contestId.endsWith(':06')?1:0)||c.contest_id!==r.contestId||Number(c.ballot_number)!==r.ballot||!Number.isSafeInteger(r.ballot)||c.candidate_name_official!==r.name||normText(c.candidate_name)!==normText(r.name)||c.gender!==r.gender||c.party_name_official!==r.party||party(r.originalParty)!==r.party||c.incumbent_at_election!==r.incumbent||typeof r.incumbent!=='boolean'||c.elected_official!==r.elected||typeof r.elected!=='boolean'||c.votes!==r.votes||!valid(r.votes)||typeof r.rate!=='string'||!/^[0-9]+\.[0-9]{2}%$/.test(r.rate)||Number(r.rate.slice(0,-1))!==Number((r.votes*100/d.valid_votes).toFixed(2))||Math.abs(c.vote_share-r.votes*100/d.valid_votes)>0.000001)return base;
  }
  const canonicalD=['01','02','03','04','05','06','07'],townCounts=[19,6,3,13,8,2,5],srcs=["https://vote.cec.gov.tw/2026-local/zh-TW/T1/10018010000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10018020000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10018030000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10018040000000000.html","https://vote.cec.gov.tw/2026-local/zh-TW/T1/10018050000000000.html"];
  if(p.districtResultPages?.length!==5||!same(p.minorityResults?.map(x=>[x.contestId,x.electorate,x.candidateWorkbook,x.profileWorkbook]),[['council:10018:06','plains',1,4],['council:10018:07','mountain',2,5]]))return base;
  for(const [i,number] of canonicalD.entries()){
   const id='council:10018:'+number,q=p.contests.find(q=>q.id===id),d=ds.find(x=>x.contest_id===id),rr=rows.filter(r=>r.contestId===id).sort((a,b)=>a.ballot-b.ballot),t=p.districtResultPages[i],w=(i===5?4:i===6?5:3);
   if(!d||!q||q.workbook!==w||q.workbookRow!==(i>=5?3:i+3)||!['seats',...fs].every(k=>valid(q[k])&&q[k]===d[k])||q.registered_voters<q.ballots_cast||q.ballots_cast!==q.valid_votes+q.invalid_votes||rr.length!==townCounts[i]||rr.length!==q.candidate_count||sum(rr,'votes')!==q.valid_votes||rr.filter(x=>x.elected).length!==q.seats||rr.filter(x=>x.gender==='男').length!==q.male_candidates||rr.filter(x=>x.gender==='女').length!==q.female_candidates||rr.filter(x=>x.gender==='男'&&x.elected).length!==q.male_winners||rr.filter(x=>x.gender==='女'&&x.elected).length!==q.female_winners||!same(rr.map(r=>r.ballot),Array.from({length:rr.length},(_,i)=>i+1))||!same(p.registration.districtNames[i],rr.map(r=>r.name)))return base;
   if(i<5&&(t?.contestId!==id||t.url!==srcs[i]||t.publicationTime!=='2026-12-04 13:02'||!same(t.rows,rr.map(r=>[r.ballot,r.name,r.gender,r.originalParty,r.votes,r.rate,r.elected]))))return base;
  }
  const winnerKey=a=>a[0]+'|'+a[1],w=rows.filter(r=>r.elected).map(r=>[r.contestId.slice(-2),r.name,r.gender,r.originalParty==='無黨籍及未經政黨推薦'?'無':r.originalParty,r.votes]).sort((a,b)=>winnerKey(a).localeCompare(winnerKey(b)));
  if(!same(w,[...(p.winningNotice.rows||[])].sort((a,b)=>winnerKey(a).localeCompare(winnerKey(b))))||w.length!==35||sum(ds,'seats')!==35||rows.filter(x=>x.incumbent).length!==27||sum(rows,'votes')!==222395||!same(fs.map(k=>sum(ds,k)),[362679,226711,222395,4316]))return base;
  const expected=rows.map(r=>[r.candidacyId,normText(r.name),String(r.ballot),r.party,r.gender,r.incumbent,r.elected,r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  const note='新竹市区域、平地及山地各自六份官方原始工作簿逐人逐区核对：56名、7区28项统计。11月17日签章候选原件两页56名、12月4日中央正式当选公告35名及1–5区T1结果逐键一致；平地第6、山地第7区各自两份原始簿与候选/当选原件，T1未读取。仅候选及选区统计源复核，不认证分乡村、地理或法定边界。';
  const meta={year:2026,office:'council',county:'新竹市',electorate:'',source:[...p.workbooks.map(w=>w.url),p.registration.url,p.winningNotice.url,...p.districtResultPages.map(t=>t.url)].join('；'),report:hsinchuCity2026CandidatePath,note};
  return {...base,entries:base.entries.map(e=>e===matches[0]?{...e,sourceVerified:true,voteVerificationReport:hsinchuCity2026CandidatePath,note:[e.note,note].filter(Boolean).join('；')}:e),verifiedChecks:[...(base.verifiedChecks||[]).filter(c=>c.report!==hsinchuCity2026CandidatePath),{...meta,kind:'candidate_records',label:'新竹市56名区域及原住民官方逐人结果完整复核',expected},{...meta,kind:'council_district_profiles',label:'新竹市七选区原表28项投票统计完整复核',expected:p.contests.map(d=>[d.id,...fs.map(f=>d[f])]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)}]};
 }
 const penghu2026CandidatePath='sources/history-expansion/research/2026-penghu-council-county-original/candidate-verification-20261227.json';
 function appendPenghu2026CandidateSource(snapshot,evidence,p){
  const base=evidence||{},rows=p?.rows,ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='澎湖县'),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),byId=new Map(cs.map(c=>[c.candidacy_id,c]));
  const fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sum=(xs,key)=>xs.reduce((a,x)=>a+x[key],0),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(snapshot.year!==2026||p?.schemaVersion!==1||p.year!==2026||p.office!=='council'||p.county!=='澎湖县'||p.pollingDate!=='2026-11-28'||ds.length!==6||cs.length!==36||byId.size!==36||rows?.length!==36||p.contests?.length!==6)return base;
  if(p.candidateExport?.sha256!=='a7d938a5e958943919b6989615abce1d4aabeefc06e5f6a69f41f1a94182daa0'||p.candidateExport?.sheetXmlSha256!=='aa5de28df89cd7b140fc44d1327fc1b735139f1a29453651f211c2000fc9d82a'||!p.candidateExport?.url?.startsWith('https://db.cec.gov.tw/ElecTable/Election/ElecTickets?')||p.registration?.sha256!=='ecc625c8996d6bf960a41c9c641989a8d23b1c198ab0af7f8035f322d0ff4395'||p.registration?.url!=='https://web.cec.gov.tw/api/file/bdf856d5-67ea-4fbd-924f-ecbfcb5aac3b.pdf'||p.winningNotice?.sha256!=='0200a50191f8d473a620b4d0122251b0bd6d7ca826f61df3ef5bb4a2c7e87794'||p.winningNotice?.url!=='https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf'||p.winningNotice?.document!=='中选务字第1153150417号'||!same(p.winningNotice.pages,[30,31])||p.originalGeography?.path!==penghu2026OriginalPath||p.originalGeography?.table2Sha256!=='d2da2de59da386f58b7ec17a2ba5473c7539d64dd1b6af23582eb114bf68a7ba'||p.originalGeography?.table3Sha256!=='66736ed4f2b6d1242829547df55783e89bae602459734f0c2e6a9f45d9b9b2b1')return base;
  const matches=(base.entries||[]).filter(e=>e.year===2026&&e.office==='council'&&e.county==='澎湖县');
  // The pre-existing independently replayed 121-station geography proof must also pass.
  if(matches.length!==1||matches[0].sourceConflict||matches[0].rosterVerified!==true||matches[0].geographyVerified!==true||!exactIds(matches[0].contestIds,ids)||!exactIds(matches[0].candidateIds,new Set(byId.keys()))||!exactIds(p.contests.map(x=>x.id),ids)||!exactIds(rows.map(x=>x.candidacyId),new Set(byId.keys()))||new Set(rows.map(r=>r.workbookRow)).size!==36||!same(rows.map(r=>r.workbookRow).sort((a,b)=>a-b),Array.from({length:36},(_,i)=>i+2)))return base;
  const normalizeParty=x=>({'無黨籍及未經政黨推薦':'无党籍','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','中國國民黨':'中国国民党','新黨':'新党'})[x];
  for(const r of rows){
   const c=byId.get(r.candidacyId),d=ds.find(d=>d.contest_id===r.contestId);
   if(!c||!d||c.contest_id!==r.contestId||r.table2PhysicalPage!==(r.contestId.endsWith(':01')?(r.ballot<=13?3:4):Number(r.contestId.slice(-2))+4)||Number(c.ballot_number)!==r.ballot||!Number.isSafeInteger(r.ballot)||c.candidate_name_official!==r.name||c.gender!==r.gender||c.party_name_official!==r.party||normalizeParty(r.originalParty)!==r.party||c.incumbent_at_election!==r.incumbent||typeof r.incumbent!=='boolean'||c.elected_official!==r.elected||typeof r.elected!=='boolean'||c.votes!==r.votes||!valid(r.votes)||typeof r.rate!=='string'||!/^[0-9]+\.[0-9]{2}%$/.test(r.rate)||Number(r.rate.slice(0,-1))!==Number((r.votes*100/d.valid_votes).toFixed(2))||Math.abs(c.vote_share-r.votes*100/d.valid_votes)>0.000001)return base;
  }
  for(const q of p.contests){
   const d=ds.find(x=>x.contest_id===q.id),rr=rows.filter(r=>r.contestId===q.id);
   if(!d||!['seats',...fs].every(k=>valid(q[k])&&q[k]===d[k])||q.registered_voters<q.ballots_cast||q.ballots_cast!==q.valid_votes+q.invalid_votes||sum(rr,'votes')!==q.valid_votes||rr.filter(x=>x.elected).length!==q.seats||new Set(rr.map(x=>x.ballot)).size!==rr.length)return base;
  }
  if(sum(ds,'seats')!==19||rows.filter(x=>x.elected).length!==19||rows.filter(x=>x.incumbent).length!==16||sum(rows,'votes')!==51405||!same(fs.map(k=>sum(ds,k)),[92166,52648,51405,1243]))return base;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null))?.Converter({from:'t',to:'cn'});if(!norm)return base;
  const expected=rows.map(r=>[r.candidacyId,norm(r.name.normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·'),String(r.ballot),r.party,r.gender,r.incumbent,r.elected,r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  const note='澎湖县官方数据库导出36名逐人结果，县选委候选人公告36人、12月4日正式当选公告19人及县表2-2、3-2逐键复核。仅本县议员来源核验，不认证法定边界、不改变2026全台发布状态或验票后的有效结果。';
  return {...base,entries:base.entries.map(e=>e===matches[0]?{...e,sourceVerified:true,voteVerificationReport:penghu2026CandidatePath,note:[e.note,note].filter(Boolean).join('；')}:e),verifiedChecks:[...(base.verifiedChecks||[]).filter(c=>c.report!==penghu2026CandidatePath),{year:2026,office:'council',county:'澎湖县',electorate:'regional',kind:'candidate_records',label:'澎湖36名官方逐人结果完整复核',source:[p.candidateExport.url,p.registration.url,p.winningNotice.url].join('；'),report:penghu2026CandidatePath,note,expected}]};
 }
 function appendPenghu2026Original(snapshot,evidence,archive,proof){
  const fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],base=evidence||{},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sum=xs=>xs.reduce((n,x)=>n+x,0);
  const towns=proof?.townAndDistricts,ss=proof?.sources;
  if(snapshot.year!==2026||proof?.schemaVersion!==1||proof.pollingDate!=='2026-11-28'||proof.precinctCount!==121||proof.matchingCandidateCells!==72||towns?.length!==6||!ss?.table2||!ss?.table3||Object.values(ss).some(x=>!/^https:\/\//.test(x.url)||!/^[a-f0-9]{64}$/.test(x.sha256)))return base;
  const districts=(snapshot.contests||[]).filter(d=>d.election_id==='2026-council'&&d.county_name==='澎湖县'),ids=Array.from({length:6},(_,i)=>'council:10016:0'+(i+1));
  if(!same(districts.map(d=>d.contest_id).sort(),ids)||!same(towns.map(t=>t.contest_id).sort(),ids)||new Set(towns.map(t=>t.town)).size!==6)return base;
  const stations=towns.flatMap(t=>t.precinctIds||[]).map(Number).sort((a,b)=>a-b);
  if(!same(stations,Array.from({length:121},(_,i)=>i+1)))return base;
  const checks=[],meta={year:2026,office:'council',county:'澎湖县',electorate:'regional',source:ss.table3.url,report:penghu2026OriginalPath,note:'澎湖县原表2-2及3-2；只核验候选票及四项统计，不认证候选人身份或历史边界。'};
  let cells=0;
  for(const t of towns){
   const id=t.contest_id,d=districts.find(x=>x.contest_id===id),a=archive?.[id],p=a?.town_profiles?.[0],v=t.candidate_votes_by_ballot||{},st=t.statistics||{},cs=(snapshot.candidacies||[]).filter(x=>x.contest_id===id),rr=(snapshot.rows||[]).filter(r=>r.type==='council'&&r.county==='澎湖县'&&r.electorate==='regional'&&r.level==='town'&&r.town===t.town),ar=a?.rows||[];
   if(!p||a.town_profiles.length!==1||canonicalTown(p.town)!==canonicalTown(t.town)||!fs.every(f=>Number.isSafeInteger(st[f])&&st[f]>=0&&p[f]===st[f]&&d[f]===st[f])||st.registered_voters<st.ballots_cast||st.ballots_cast!==st.valid_votes+st.invalid_votes||sum(Object.values(v))!==st.valid_votes)return base;
   const match=(rows,key)=>rows.length===Object.keys(v).length&&new Set(rows.map(r=>String(r[key]))).size===rows.length&&rows.every(r=>Number.isSafeInteger(r.votes)&&v[r[key]]===r.votes);
   if(!match(cs,'ballot_number')||!match(rr,'number')||!match(ar,'ballot_number')||ar.some(r=>canonicalTown(r.town)!==canonicalTown(t.town)))return base;
   cells+=cs.length+rr.length;
   checks.push({...meta,contest_id:id,kind:'council_town_profiles',label:t.town+'原表乡镇统计',expected:[[canonicalTown(t.town),...fs.map(f=>st[f])]]});
   checks.push({...meta,contest_id:id,kind:'council_town_ballot_votes',label:t.town+'原表候选人得票',expected:Object.entries(v).map(([n,x])=>[canonicalTown(t.town),Number(n),x]).sort((a,b)=>a[1]-b[1])});
  }
  if(cells!==72)return base;
  const entries=(base.entries||[]).map(e=>Number(e.year)===2026&&e.office==='council'&&e.county==='澎湖县'&&e.rosterVerified===true&&!e.sourceConflict?{...e,geographyVerified:true,townVerificationReport:penghu2026OriginalPath,note:[e.note,'澎湖原表核对6乡镇、36笔乡镇候选票及24项统计；不认证历史边界。'].filter(Boolean).join('；')}:e);
  return {...base,entries,verifiedChecks:[...(base.verifiedChecks||[]).filter(e=>e.report!==penghu2026OriginalPath),...checks]};
 }

 const penghu2024Path='sources/history-expansion/research/2024-penghu-five-ballots/evidence.json';
 const local2020TaichungPath='sources/history-expansion/research/2020-taichung-four-ballots/evidence.json',local2020PenghuPath='sources/history-expansion/research/2020-penghu-local-election-night/evidence.json';
 function verifyTaichung2020(snapshot,turnout,p){
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sum=a=>a.reduce((n,v)=>n+v,0),valid=a=>Array.isArray(a)&&a.every(x=>Number.isSafeInteger(x)&&x>=0),county="台中市",fields=["valid","invalid","cast","issued_not_cast","issued","unused","registered"];
 if(Number(snapshot.year)!==2020||p?.county!==county||p.electionDate!=="2020-01-11"||!/^https:\/\/web\.cec\.gov\.tw\/api\/file\//.test(p.source)||!/^[a-f0-9]{64}$/.test(p.sha256)||!same(p.fields,fields)||p.groups?.length!==11||p.partyBallotOrder?.length!==19||new Set(p.partyBallotOrder).size!==19)return false;
 const region=turnout?.ballots,keys=new Set(),towns=new Set(),regional=[],allRows=snapshot.rows.filter(r=>r.county===county&&["county","town","district"].includes(r.level));let cells=0,groups=0;
 for(const g of p.groups){const b=g.ballot,di=String(g.district),id=b+":"+di;if(keys.has(id)||!["regional","plains","mountain","party"].includes(b)||b==="regional"&&(!/^[1-8]$/.test(di))||b!=="regional"&&g.district!==null||!Array.isArray(g.rows)||g.rows.filter(r=>r.town==="-").length!==1||new Set(g.rows.map(r=>r.town)).size!==g.rows.length)return false;keys.add(id);
 const local=g.rows.filter(r=>r.town!=="-"),total=g.rows.find(r=>r.town==="-"),t=region?.[b];if(!t||!local.length)return false;
 for(const row of g.rows){const a=row.totals,v=row.candidateOrPartyVotes,isTotal=row.town==="-";if(!valid(a)||a.length!==7||!valid(v)||!v.length||sum(v)!==a[0]||a[0]+a[1]!==a[2]||a[2]+a[3]!==a[4]||a[4]+a[5]!==a[6]||!Number.isInteger(row.votePdfPage)||!Number.isInteger(row.statisticsPdfPage)||row.votePdfPage<1||row.statisticsPdfPage<1)return false;
 const profile=[a[6],a[2],a[0],a[1]],actual=isTotal?(b==="regional"?t.district?.[county]?.[di]:t.county?.[county]):t.town?.[county]?.[row.town];if(!same(profile,actual))return false;
 const rr=allRows.filter(r=>r.electorate===b&&r.level===(isTotal?(b==="regional"?"district":"county"):"town")&&(isTotal||r.town===row.town)&&(b!=="regional"||Number(r.district.match(/第(\d+)选区/)?.[1])===Number(di)));
 const order=b==="party"?p.partyBallotOrder:Array.from({length:v.length},(_,i)=>String(i+1)),key=r=>b==="party"?r.party:String(r.number);
 if(rr.length!==v.length||order.length!==v.length||new Set(rr.map(key)).size!==rr.length||!order.every((x,i)=>rr.find(r=>key(r)===x)?.votes===v[i]))return false;
 if(b==="regional"&&!isTotal){if(towns.has(row.town))return false;towns.add(row.town)}cells+=v.length;groups++;
 }
 if(!total.totals.every((v,i)=>v===sum(local.map(r=>r.totals[i])))||!total.candidateOrPartyVotes.every((v,i)=>v===sum(local.map(r=>r.candidateOrPartyVotes[i]))))return false;
 if(b==="regional")regional.push(total.totals);
 }
 return keys.size===11&&regional.length===8&&towns.size===29&&["plains","mountain","party"].every(b=>same(p.groups.find(g=>g.ballot===b).rows.filter(r=>r.town!=="-").map(r=>r.town).sort(),[...towns].sort()))&&groups===127&&cells===1375&&same([6,2,0,1].map(i=>sum(regional.map(a=>a[i]))),region.regional.county[county]);
}
function verifyPenghu2020(snapshot,office,turnout,p){
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sum=a=>a.reduce((n,v)=>n+v,0),county="澎湖县",towns=["马公市","湖西乡","白沙乡","西屿乡","望安乡","七美乡"],k=office==="president"?"president":office==="legislative"?"regional":"",b=p?.ballots?.[k],fields=["registered_voters","ballots_cast","valid_votes","invalid_votes"];
 if(Number(snapshot.year)!==2020||p?.electionDate!=="2020-01-11"||p.county!==county||p.sourceKind!=="county_election_commission_reference_copy"||!b||!/^[a-f0-9]{64}$/.test(b.sha256)||!/^https:\/\/web\.cec\.gov\.tw\/api\/file\//.test(b.url)||!same(Object.keys(b.townValues||{}).sort(),[...towns].sort())||!same((b.precincts||[]).map(r=>r.number).sort((a,b)=>a-b),Array.from({length:119},(_,i)=>i+1)))return false;
 const valid=a=>Array.isArray(a)&&a.length===10&&a.every(x=>Number.isSafeInteger(x)&&x>=0)&&sum(a.slice(0,3))===a[3]&&a[3]+a[4]===a[5]&&a[5]+a[6]===a[7]&&a[7]+a[8]===a[9],roll=xs=>Array.from({length:10},(_,i)=>sum(xs.map(x=>x[i])));
 if(!b.precincts.every(r=>towns.includes(r.town)&&valid(r.values)&&r.page===towns.indexOf(r.town)+2)||!valid(b.countyValues)||!same(roll(b.precincts.map(r=>r.values)),b.countyValues))return false;
 for(const town of ["",...towns]){const a=town?b.townValues[town]:b.countyValues;if(!valid(a)||town&&!same(roll(b.precincts.filter(r=>r.town===town).map(r=>r.values)),a))return false;const profile=[a[9],a[5],a[3],a[4]],rr=snapshot.rows.filter(r=>r.county===county&&r.electorate==="regional"&&r.level===(town?"town":"county")&&r.town===town).sort((x,y)=>Number(x.number)-Number(y.number));if(rr.length!==3||!rr.every((r,i)=>Number(r.number)===i+1&&r.votes===a[i]))return false;
 let actual;if(office==="president"){const rows=town?(snapshot.townProfiles||[]).filter(r=>r.county===county&&r.town===town):(snapshot.contests||[]).filter(r=>r.county_name===county);actual=rows.length===1?fields.map(f=>rows[0][f]):null;}else actual=town?turnout?.ballots?.regional?.town?.[county]?.[town]:turnout?.ballots?.regional?.county?.[county];if(!same(profile,actual))return false;
 if(!town&&office==="legislative"){const ds=snapshot.rows.filter(r=>r.county===county&&r.electorate==="regional"&&r.level==="district").sort((x,y)=>Number(x.number)-Number(y.number));if(ds.length!==3||!ds.every((r,i)=>Number(r.number)===i+1&&r.votes===a[i])||!same(profile,turnout.ballots.regional.district[county]["1"]))return false;}
 }return true;
}
 function append2020LocalOriginals(snapshot,office,evidence,turnout,taichung,penghu){
  const base=evidence||{},tc=office==='legislative'&&verifyTaichung2020(snapshot,turnout,taichung),ph=verifyPenghu2020(snapshot,office,turnout,penghu);
  return {...base,entries:(base.entries||[]).map(e=>{
   if(Number(e.year)!==2020||e.office!==office||e.rosterVerified!==true||e.sourceConflict)return e;
   if(e.county==='台中市'&&tc)return {...e,geographyVerified:true,townVerificationReport:local2020TaichungPath,note:[e.note,'台中地方原表四票种、29区与8区域选区全部复算相符；不认证法定边界或其他来源。'].filter(Boolean).join('；')};
   if(e.county==='澎湖县'&&ph)return {...e,...(office==='president'?{geographyVerified:true,townVerificationReport:local2020PenghuPath}:{}),note:[e.note,'澎湖地方参考原表逐所汇总与现库相符；区域民代仅区域票，其他票种、法定边界和全量来源不提升。'].filter(Boolean).join('；')};
   return e;
  })};
 }

 function appendPenghu2024FiveBallots(snapshot,office,evidence,turnout,proof){
  const county='澎湖县',kinds=office==='president'?['president']:office==='legislative'?['regional','party','plains','mountain']:[],fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],towns=['','马公市','湖西乡','白沙乡','西屿乡','望安乡','七美乡'],counts={president:3,regional:3,party:16,plains:9,mountain:10},sum=a=>a.reduce((x,y)=>x+y,0),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(Number(snapshot.year)!==2024||!kinds.length||proof?.county!==county||proof.electionDate!=='2024-01-13'||proof.schemaVersion!==1)return evidence;
  for(const kind of kinds){
   const b=proof.ballots?.[kind],n=counts[kind],key=r=>kind==='party'?r.party:String(r.number),keys=kind==='party'?proof.party_order:Array.from({length:n},(_,i)=>String(i+1));
   if(!b||!/^https:\/\/web\.cec\.gov\.tw\/api\/file\//.test(b.url)||!/^[a-f0-9]{64}$/.test(b.sha256)||!Array.isArray(b.pages)||!b.pages.length||!Array.isArray(keys)||keys.length!==n||new Set(keys).size!==n||b.rows?.length!==7||!same(b.rows.map(r=>r.town).sort(),[...towns].sort()))return evidence;
   const el=kind==='president'?'regional':kind;
   const relevant=(snapshot.rows||[]).filter(r=>r.county===county&&r.electorate===el&&['town','county'].includes(r.level));
   if(relevant.length!==7*n)return evidence;
   for(const row of b.rows){
    const rr=relevant.filter(r=>r.town===row.town&&r.level===(row.town?'town':'county')),v=row.votes_in_ballot_order,s=row.statistics;
    if(rr.length!==n||new Set(rr.map(key)).size!==n||v?.length!==n||v.some(x=>!Number.isSafeInteger(x)||x<0)||!s||fields.some(f=>!Number.isSafeInteger(s[f])||s[f]<0)||sum(v)!==s.valid_votes||s.ballots_cast!==s.valid_votes+s.invalid_votes||s.registered_voters<s.ballots_cast||keys.some((k,i)=>rr.find(r=>key(r)===k)?.votes!==v[i]))return evidence;
    const profiles=kind==='president'?(row.town?(snapshot.townProfiles||[]).filter(r=>r.county===county&&r.town===row.town):(snapshot.contests||[]).filter(r=>r.county_name===county)):null;
    const actual=kind==='president'?(profiles.length===1?fields.map(f=>profiles[0][f]):null):(row.town?turnout?.ballots?.[kind]?.town?.[county]?.[row.town]:turnout?.ballots?.[kind]?.county?.[county]);
    if(!same(actual,fields.map(f=>s[f])))return evidence;
   }
   const total=b.rows.find(r=>!r.town),local=b.rows.filter(r=>r.town);
   if(fields.some(f=>total.statistics[f]!==sum(local.map(r=>r.statistics[f])))||total.votes_in_ballot_order.some((v,i)=>v!==sum(local.map(r=>r.votes_in_ballot_order[i]))))return evidence;
  }
  const base=evidence||{};
  return {...base,entries:(base.entries||[]).map(e=>Number(e.year)===2024&&e.office===office&&e.county===county&&e.rosterVerified===true&&!e.sourceConflict?{...e,geographyVerified:true,townVerificationReport:penghu2024Path,note:[e.note,'澎湖县选委会2024年同届分乡原表：本票种全部县乡得票与四项投票统计逐键核对；不认证候选人身份、全量来源或历史边界。'].filter(Boolean).join('；')}:e)};
 }
  const chiayi1998ProofPath='sources/history-expansion/research/20261211-1998-chiayi-city-council-source-geography/formal-acceptance.json';
 function appendChiayi1998CouncilVerification(snapshot,evidence,archive,packet){
  const p=packet?.evidence, r=packet?.replay, s=packet?.sources, county='嘉义市', fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'], same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), get=(a)=>fields.map(k=>a?.[k]), digest=x=>/^[a-f0-9]{64}$/.test(x||'');
  const old=(evidence?.entries||[]).filter(e=>Number(e.year)===1998&&e.office==='council'&&e.county===county);
  if(Number(snapshot.year)!==1998||old.length!==1||old[0].rosterVerified!==true||old[0].sourceConflict||old[0].referenceOnly||
     packet.schemaVersion!==1||packet.sourcePR!==639||packet.fixedHead!=='933be4867fb3a3e4f1f16ad37284126a19243287'||
     !same(p?.election,{date:'1998-01-24',term:5,county:'嘉義市',office:'council',electorate:'regional'})||
     p.candidates?.length!==38||new Set(p.candidates.map(x=>x.id)).size!==38||p.summaries?.length!==3||
     r?.productionPatch!==null||!same(r?.matches,{candidateKeys:38,districtToTown:2,statisticsCells:20})||!digest(r?.archive?.sha256)||
     !s?.files?.['n98-city']?.url?.startsWith('https://vote.nccu.edu.tw/')||!digest(s?.files?.['n98-city']?.sha256)||
     !s?.files?.['chiayi98.csv']?.url?.startsWith('https://www.taiwanvotes.tw/')||!digest(s?.files?.['chiayi98.csv']?.sha256))return evidence;
  const contests=snapshot.contests.filter(d=>d.election_id==='1998-council'&&d.county_name===county&&d.electorate==='regional');
  const ids=new Set(contests.map(c=>c.contest_id)), members=snapshot.candidacies.filter(c=>ids.has(c.contest_id));
  if(contests.length!==2||members.length!==38||!exactIds(old[0].contestIds,ids)||!exactIds(old[0].candidateIds,new Set(members.map(c=>c.candidacy_id))))return evidence;
  const joint=Array(4).fill(0);
  for(const [n,scope,count] of [[1,'東區',20],[2,'西區',18]]){
   const con=contests.find(c=>c.district_number===n), original=p.summaries.find(c=>c.district===n), linked=archive?.[con?.contest_id], town=linked?.town_profiles?.[0], rows=linked?.rows, a=p.candidates.filter(c=>c.district===n);
   if(!con||!original||original.scope!==scope||a.length!==count||original.candidateCount!==count||rows?.length!==count||linked?.town_profiles?.length!==1||town.town!==(n===1?'东区':'西区')||
      !same(get(con),get(original.profile))||!same(get(town),get(con))||a.filter(x=>x.elected===true).length!==original.electedCount||
      a.reduce((total,c)=>total+c.votes,0)!==con.valid_votes)return evidence;
   for(const [i,val] of get(con).entries()){if(!Number.isSafeInteger(val)||val<0)return evidence;joint[i]+=val}
   for(const x of a){
    const c=members.find(c=>c.candidacy_id===x.id&&c.contest_id===con.contest_id), matches=rows.filter(t=>t.candidacy_id===x.id);
    if(!c||matches.length!==1||matches[0].town_official!==scope||
       !same([Number(c.ballot_number),c.candidate_name_official,c.party_name_official,c.gender,c.incumbent_at_election,c.votes,c.elected_official,matches[0].votes],
             [x.ballotNumber,x.name,x.mainPartyRaw,x.gender,x.incumbent,x.votes,x.elected,x.votes]))return evidence;
    const mark=String(c.elected_mark||'').trim(),ref=String(x.CECMarkRaw||'').trim();
    if(mark!==ref&&!(n===2&&x.ballotNumber===18&&!x.elected&&mark===''&&ref==='0'))return evidence;
   }
  }
  const city=p.summaries.find(x=>x.district===0);
  if(!city||city.candidateCount!==38||city.electedCount!==23||!same(joint,get(city.profile))||joint[1]!==joint[2]+joint[3])return evidence;
  return {...evidence,entries:evidence.entries.map(e=>e!==old[0]?e:{...e,sourceVerified:true,geographyVerified:true,voteVerificationReport:chiayi1998ProofPath,townVerificationReport:chiayi1998ProofPath,note:[e.note,'1998嘉义市两区38名候选人与20项统计经选举原表、政大及既有分行政区数据对账；不认证逐里法定范围、当届边界或妇保法定席次。'].filter(Boolean).join('；')})};
 }
 // Fixed replay of NCCU county returns and town statistics, CEC files and TaiwanVotes.
 // These checks certify vote tables and the administrative roster only.
 const presidentialReplayHashes={"2016": "0fbea334c88f7c35073dc71d798ed324c279b0d598dbcf339114ac50bdb8f8ee", "2020": "610b28968a04a93d6b902fe6893852444da0917970949ca54592a375470a059e", "2024": "2c371a21895bfbbe72a70d7238399bd1995b90a75d11c27dc980d639fdff1e5f"};
 async function presidentialReplay(s,evidence,fetcher){
  const year=s.year,hash=presidentialReplayHashes[year];
  if(!hash||s.office!=='president'||!evidence?.entries||!fetcher||!globalThis.crypto?.subtle)return evidence;
  const path='reports/research-handoffs/president-'+year+'-county-replay.json';
  const response=await fetcher(path,{cache:'no-cache'});
  if(!response.ok)return evidence;
  const proof=await response.json();
  const bytes=new TextEncoder().encode(JSON.stringify(proof));
  const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==hash)return evidence;
  const norm=x=>String(x??'').replaceAll('臺','台');
  const stats=(r,p)=>['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>r[k]===p[i]);
  return {...evidence,entries:evidence.entries.map(e=>{
   if(e.year!==year||e.office!=='president'||e.rosterVerified!==true||e.sourceConflict||e.referenceOnly||!Object.hasOwn(proof,e.county))return e;
   const p=proof[e.county],id='president:'+year+':'+e.county;
   const ds=s.contests.filter(d=>d.county_name===e.county),cs=s.candidacies.filter(c=>c.contest_id===id);
   if(ds.length!==1||ds[0].contest_id!==id||norm(ds[0].county_name_official)!==p.official||!stats(ds[0],p.county)||
      !exactIds(e.contestIds,new Set([id]))||!exactIds(e.candidateIds,new Set(cs.map(c=>c.candidacy_id)))||cs.length!==3)return e;
   const matches=(n,name,party,votes,values)=>['1','2','3'].includes(n)&&p.tickets[n-1][0]===name&&p.tickets[n-1][1]===party&&values[3+Number(n)]===votes;
   if(new Set(cs.map(c=>c.ballot_number)).size!==3||!cs.every(c=>matches(c.ballot_number,c.candidate_name_official,c.party_name_official,c.votes,p.county)))return e;
   const rows=s.rows.filter(r=>r.county===e.county),towns=new Map(),seen=new Set();
   for(const r of rows){
    const town=norm(r.town_official),key=town+'|'+r.number;
    if(r.type!=='president'||r.electorate!=='regional'||norm(r.county_official)!==p.official||seen.has(key))return e;
    seen.add(key);
    if(r.level==='town'&&r.town&&Object.hasOwn(p.towns,town)){
     if(towns.has(r.town)&&towns.get(r.town)!==town)return e;
     towns.set(r.town,town);
    }else if(r.level!=='county'||r.town||town)return e;
    if(!matches(r.number,r.name_official,r.party_official,r.votes,town?p.towns[town]:p.county))return e;
    const c=cs.find(c=>c.ballot_number===r.number);
    if(r.name!==c.candidate_name||r.party!==c.party_name||r.elected!==c.elected_official)return e;
   }
   const n=Object.keys(p.towns).length,profiles=s.townProfiles.filter(t=>t.county===e.county);
   if(rows.length!==3*(n+1)||towns.size!==n||profiles.length!==n||new Set(profiles.map(t=>t.town)).size!==n||
      !profiles.every(t=>t.year===year&&t.office==='president'&&towns.has(t.town)&&stats(t,p.towns[towns.get(t.town)])))return e;
   return {...e,sourceVerified:true,geographyVerified:true,voteVerificationReport:path,townVerificationReport:e.townVerificationReport||path,
    note:[e.note,'县市得票经政大、中选会和 TaiwanVotes 对账。乡镇统计核对政大及中选会，乡镇得票核对中选会及 TaiwanVotes 村里汇总。未核定当届边界。'].filter(Boolean).join('；')};
  })};
 }
 // Historical election-day names and candidate groups. No boundary promotion.
 const earlyPresidentialReplayHashes={"1996": "2bc9bb26c80545a79996e7d7300f5021dca803083e3a36c49a6b97c685510339", "2000": "b84c82f0c5a6c19d615e8a13687bb0553db1cb942fd3573d13512c9af9ba14a6", "2008": "8bfd77dd4ac14fb4a65c02191c15db8e06acb537a48ec3b8057016992d4866f4", "2012": "734d200b9f846545a4423005d6b833f79daea57597a736631787edd006731b5f"};
 async function earlyPresidentialReplay(s,evidence,fetcher){
  const year=s.year,hash=earlyPresidentialReplayHashes[year];
  if(!hash||s.office!=='president'||!evidence?.entries||!fetcher||!globalThis.crypto?.subtle)return evidence;
  const path='reports/research-handoffs/president-'+year+'-county-replay.json';
  const response=await fetcher(path,{cache:'no-cache'});
  if(!response.ok)return evidence;
  const proof=await response.json();
  const bytes=new TextEncoder().encode(JSON.stringify(proof));
  const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==hash)return evidence;
  const norm=x=>String(x??'').replaceAll('臺','台');
  const stats=(r,p)=>['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>r[k]===p[i]);
  return {...evidence,entries:evidence.entries.map(e=>{
   if(e.year!==year||e.office!=='president'||e.rosterVerified!==true||e.sourceConflict||e.referenceOnly||!Object.hasOwn(proof,e.county))return e;
   const p=proof[e.county],ticketCount=p.tickets.length,id='president:'+year+':'+e.county;
   const ds=s.contests.filter(d=>d.county_name===e.county),cs=s.candidacies.filter(c=>c.contest_id===id);
   if(ds.length!==1||ds[0].contest_id!==id||norm(ds[0].county_name_official)!==p.official||!stats(ds[0],p.county)||
      !exactIds(e.contestIds,new Set([id]))||!exactIds(e.candidateIds,new Set(cs.map(c=>c.candidacy_id)))||cs.length!==ticketCount)return e;
   const matches=(n,name,party,votes,values)=>typeof n==='string'&&/^[1-5]$/.test(n)&&Number(n)<=ticketCount&&p.tickets[n-1][0]===name&&p.tickets[n-1][1]===party&&values[3+Number(n)]===votes;
   if(new Set(cs.map(c=>c.ballot_number)).size!==ticketCount||!cs.every(c=>matches(c.ballot_number,c.candidate_name_official,c.party_name_official,c.votes,p.county)))return e;
   const rows=s.rows.filter(r=>r.county===e.county),towns=new Map(),seen=new Set();
   for(const r of rows){
    const town=norm(r.town_official),key=town+'|'+r.number;
    if(r.type!=='president'||r.electorate!=='regional'||norm(r.county_official)!==p.official||seen.has(key))return e;
    seen.add(key);
    if(r.level==='town'&&r.town&&Object.hasOwn(p.towns,town)){
     if(towns.has(r.town)&&towns.get(r.town)!==town)return e;
     towns.set(r.town,town);
    }else if(r.level!=='county'||r.town||town)return e;
    if(!matches(r.number,r.name_official,r.party_official,r.votes,town?p.towns[town]:p.county))return e;
    const c=cs.find(c=>c.ballot_number===r.number);
    if(r.name!==c.candidate_name||r.party!==c.party_name||r.elected!==c.elected_official)return e;
   }
   const n=Object.keys(p.towns).length,profiles=s.townProfiles.filter(t=>t.county===e.county);
   if(rows.length!==ticketCount*(n+1)||towns.size!==n||profiles.length!==n||new Set(profiles.map(t=>t.town)).size!==n||
      !profiles.every(t=>t.year===year&&t.office==='president'&&towns.has(t.town)&&stats(t,p.towns[towns.get(t.town)])))return e;
   return {...e,sourceVerified:true,geographyVerified:true,voteVerificationReport:path,townVerificationReport:e.townVerificationReport||path,
    note:[e.note,'县市得票与乡镇统计核对政大和中选会。乡镇得票复验既有 TaiwanVotes 资料与中选会原档。未核定当届边界。'].filter(Boolean).join('；')};
  })};
 }

 const kinmen2018ReplayPath='sources/history-expansion/research/2018-kinmen-council-source-replay/evidence.json',kinmen2018DirectReplayPath='sources/history-expansion/research/2018-kinmen-council-source-replay/root-direct-crosscheck.json';
 function appendKinmen2018Replay(snapshot,office,evidence,archive,p,q){
  const base=evidence||{},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sum=xs=>xs.reduce((a,b)=>a+b,0),sort=(a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:Number(a[1])-Number(b[1]),fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  const n=p?.nccu,cec=q?.officialCEC,tv=q?.taiwanVotes,w=p?.winnerEvidence,rows=n?.rows;
  if(Number(snapshot.year)!==2018||office!=='council'||p?.schemaVersion!==1||p.year!==2018||p.office!==office||p.county!=='金门县'||p.electionDate!=='2018-11-24'||p.directReplay?.path!==kinmen2018DirectReplayPath||p.directReplay.gitBlob!=='c6d55eb95e963fb43be84db5665115bd385baf5d'||q?.schemaVersion!==1||rows?.length!==35||tv?.districtRows?.length!==35||tv.townRows?.length!==88||tv.rawVillageCells!==538||cec?.townVotes?.length!==88||cec.townStats?.length!==6||!same(cec.physicalPages,[2,3,4,5,6])||p.extent?.candidates!==35||p.extent.winners!==19||p.extent.towns!==6||p.extent.townCandidateVotes!==88||p.extent.townStatistics!==24||p.extent.validVotes!==48197)return base;
  const pin=(s,url,bytes,sha)=>s?.url===url&&s.bytes===bytes&&s.sha256===sha;
  if(cec.http!==200||tv.http!==200||!pin(cec,'https://web.cec.gov.tw/api/file/0a9be4e9-8474-475e-9009-2c395e04f38a.pdf',752802,'aec0fded82dcfdbbb65e607f2178ad51cdc7236bc116eac33f9cdea84b8a8dca')||!pin(tv,'https://www.taiwanvotes.tw/data/csv/%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1_2018_%E9%87%91%E9%96%80%E7%B8%A3.csv?v=20261222132123',67425,'3f8275db7b75ad4a0db96c8f51660cab7b0dac43ccc2bdc765a47c721fb1a377')||n.url!=='https://vote.nccu.edu.tw/cec/vote3.asp?pass1=O:89@8>9:@888888iii(('||n.archivedReport!=='reports/nccu-candidate-roster-verification-20261201.json'||!pin(w?.countyNews,'https://www.kmdn.gov.tw/1117/1271/1272/300361?cprint=pt',24000,'cac92028533d8a5488fb0b3deebb81654ecdc67fe1a64701613e9a82c219da84')||!pin(w.cecMeeting,'https://web.cec.gov.tw/api/file/45c52e6d-7909-4b68-820a-d242c07bd939.pdf',239782,'58e8d6c29d1c5dd0e8f64262eb23451abcecc1139ae4ded27dbab87d7ff96589')||w.councilSwearing?.url!=='https://www.kmcc.gov.tw/8844/8847/8850/41182/')return base;
  const a=p.adjudication,ids=[1,2,3].map(i=>'2018-council:金门县:regional:第'+i+'选举区');
  if(a?.candidateId!==ids[1]+':11'||a.district!==2||a.number!==11||a.name!=='謝東龍'||a.votes!==1767||a.originalNCCUElected!==true||a.actualElected!==false||a.taiwanVotesMark!=='-'||a.taiwanVotesCells!==16||a.townVotes?.金沙鎮!==471||a.townVotes?.金湖鎮!==1296||a.reservedWinner?.number!==7||a.reservedWinner.name!=='王秀玉'||a.reservedWinner.votes!==949||a.reservedWinner.mark!=='!')return base;
  const townNames={'金城鎮':'金城镇','金寧鄉':'金宁乡','烏坵鄉':'乌坵乡','金沙鎮':'金沙镇','金湖鎮':'金湖镇','烈嶼鄉':'烈屿乡'},districtTowns=[['金城鎮','金寧鄉','烏坵鄉'],['金沙鎮','金湖鎮'],['烈嶼鄉']],districtCounts=[20,13,2],districtStats=[[63432,26753,25871,882],[43008,18872,18165,707],[11323,4760,4161,599]];
  const ds=(snapshot.contests||[]).filter(d=>d.election_id==='2018-council'&&d.county_name==='金门县'&&d.electorate==='regional'),di=new Map(ds.map(d=>[d.contest_id,ids.indexOf(d.contest_id)+1])),cs=(snapshot.candidacies||[]).filter(c=>di.has(c.contest_id)),key=x=>x.district+'|'+Number(x.number),townKey=x=>key(x)+'|'+x.town,nmap=new Map(rows.map(x=>[key(x),x])),tmap=new Map(tv.districtRows.map(x=>[key(x),x])),otmap=new Map(cec.townVotes.map(x=>[townKey(x),x])),ttmap=new Map(tv.townRows.map(x=>[townKey(x),x])),smap=new Map(cec.townStats.map(x=>[x.town,x]));
  if(ds.length!==3||!same(ds.map(d=>d.contest_id).sort(),ids)||cs.length!==35||new Set(cs.map(c=>c.candidacy_id)).size!==35||nmap.size!==35||tmap.size!==35||otmap.size!==88||ttmap.size!==88||smap.size!==6||sum(tv.districtRows.map(x=>x.cells))!==538||sum(tv.townRows.map(x=>x.cells))!==538||!same(p.winners?.map(x=>x.length),[10,7,2]))return base;
  const noParty=v=>['無','無黨籍','無黨籍及未經政黨推薦','无党籍','无党籍及未经政党推荐'].includes(v)?'無':v,winner=x=>['*','!','＊','！'].includes(x),statOK=x=>fs.every(f=>Number.isSafeInteger(x[f])&&x[f]>=0)&&x.registered_voters>=x.ballots_cast&&x.ballots_cast===x.valid_votes+x.invalid_votes;
  const checkRows=[],meta={year:2018,office:'council',county:'金门县',electorate:'regional',report:kinmen2018ReplayPath},checks=[],counts=[0,0,0];let discrep=0,winners=0,totalCells=0;
  for(const d of ds){
   const i=di.get(d.contest_id)-1,ts=districtTowns[i],a0=archive?.[d.contest_id],cc=cs.filter(c=>c.contest_id===d.contest_id);
   if(cc.length!==districtCounts[i]||new Set(cc.map(c=>Number(c.ballot_number))).size!==cc.length||!same(fs.map(f=>d[f]),districtStats[i])||!same((d.scope_names||[]).map(canonicalTown).sort(),ts.map(t=>townNames[t]).sort())||a0?.rows?.length!==cc.length*ts.length||a0?.town_profiles?.length!==ts.length)return base;
   const vr=new Map(a0.rows.map(x=>[Number(x.ballot_number)+'|'+canonicalTown(x.town),x])),pr=new Map(a0.town_profiles.map(x=>[canonicalTown(x.town),x])),townVotes=[],townStats=[];
   if(vr.size!==cc.length*ts.length||pr.size!==ts.length)return base;
   for(const c of cc){
    const k=(i+1)+'|'+Number(c.ballot_number),n0=nmap.get(k),v=tmap.get(k);
    if(!n0||!v||!Number.isSafeInteger(v.votes)||v.votes<0||!Number.isSafeInteger(v.cells)||v.cells<=0||n0.name!==c.candidate_name_official||v.name!==n0.name||n0.gender!==c.gender||n0.incumbent!==c.incumbent_at_election||noParty(n0.party)!==noParty(c.party_name_official)||noParty(v.party)!==noParty(c.party_name_official)||v.votes!==c.votes||n0.votes!==c.votes||winner(v.electedMark)!==c.elected_official||p.winners[i].includes(n0.name)!==c.elected_official)return base;
    if(n0.elected!==c.elected_official){if(c.candidacy_id!==a.candidateId||n0.elected!==true||c.elected_official!==false||v.electedMark!==a.taiwanVotesMark||v.cells!==16)return base;discrep++;}
    if(k==='2|7'&&(v.name!==a.reservedWinner.name||v.votes!==a.reservedWinner.votes||v.electedMark!=='!'))return base;
    let cv=0,cn=0;
    for(const t of ts){
     const o=otmap.get(k+'|'+t),z=ttmap.get(k+'|'+t),r=vr.get(Number(c.ballot_number)+'|'+townNames[t]);
     if(!o||!z||!r||r.candidacy_id!==c.candidacy_id||!Number.isSafeInteger(o.votes)||o.votes<0||!Number.isSafeInteger(z.cells)||z.cells<=0||z.name!==v.name||noParty(z.party)!==noParty(v.party)||z.electedMark!==v.electedMark||o.votes!==z.votes||o.votes!==r.votes||k==='2|11'&&o.votes!==a.townVotes[t])return base;
     townVotes.push([townNames[t],Number(c.ballot_number),o.votes]);cv+=o.votes;cn+=z.cells;totalCells++;
    }
    if(cv!==c.votes||cn!==v.cells)return base;
    counts[i]+=c.votes;if(c.elected_official)winners++;
    checkRows.push([c.candidacy_id,c.candidate_name,String(Number(c.ballot_number)),noParty(c.party_name)==='無'?'无党籍':c.party_name,c.gender,c.incumbent_at_election,c.elected_official,c.votes]);
   }
   for(const t of ts){
    const st=smap.get(t),r=pr.get(townNames[t]);
    if(!st||!r||!statOK(st)||!same(fs.map(f=>r[f]),fs.map(f=>st[f]))||sum(townVotes.filter(x=>x[0]===townNames[t]).map(x=>x[2]))!==st.valid_votes)return base;
    townStats.push([townNames[t],...fs.map(f=>st[f])]);
   }
   if(!fs.every(f=>sum(ts.map(t=>smap.get(t)[f]))===d[f]))return base;
   checks.push({...meta,contest_id:d.contest_id,kind:'council_town_ballot_votes',label:'第'+(i+1)+'区原表乡镇候选票',source:cec.url+'；'+tv.url,expected:townVotes.sort(sort),note:'当届原表与同CEC家族TaiwanVotes原始村级汇总、正式乡镇票逐键。'});
   checks.push({...meta,contest_id:d.contest_id,kind:'council_town_profiles',label:'第'+(i+1)+'区原表乡镇四项统计',source:cec.url,expected:townStats.sort(sort),note:'原表四统计及候选票合计、选区父闭合；已领未投保留内部原证据，不前台显示。'});
  }
  const roster=(base.entries||[]).filter(e=>e.year===2018&&e.office==='council'&&e.county==='金门县');
  if(discrep!==1||winners!==19||totalCells!==88||!same(counts,[25871,18165,4161])||roster.length!==1||roster[0].rosterVerified!==true||roster[0].sourceConflict||!exactIds(roster[0].contestIds,new Set(ids))||!exactIds(roster[0].candidateIds,new Set(cs.map(c=>c.candidacy_id))))return base;
  checks.push({...meta,kind:'candidate_records',label:'35人七项候选资料逐人核验',source:[n.url,w.countyNews.url,w.cecMeeting.url,tv.url].join('；'),expected:checkRows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0),note:'政大当届35人姓名/号次/性别/推荐党/现任/当选/得票逐键核对，唯一D2#11谢东龙当选标记以县选委会公布19人及TaiwanVotes明确落选裁定；无另行任职证明或法定边界认证。'});
  const previous=base.verifiedChecks||[],seen=new Set(previous.map(e=>JSON.stringify([e.year,e.office,e.county,e.kind,e.contest_id||null])));
  return {...base,verifiedChecks:[...previous,...checks.filter(e=>!seen.has(JSON.stringify([e.year,e.office,e.county,e.kind,e.contest_id||null])))]};
 }

 const yunlin2022CandidatePath='sources/history-expansion/research/2022-yunlin-council-candidate-source-replay/evidence.json';
 const yunlin2022DirectReplayPath='sources/history-expansion/research/2022-yunlin-council-candidate-source-replay/root-direct-crosscheck.json';
 const lienchiang2022CouncilTownPath='reports/research-handoffs/20261226-lienchiang-2022-council-town-source-replay.json';
 const penghu2022CouncilTownPath='reports/research-handoffs/20261226-penghu-2022-council-town-source-replay.json';
 function appendPenghu2022CouncilTown(snapshot,office,evidence,archive,p){
  const base=evidence||{},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sum=a=>a.reduce((x,y)=>x+y,0),src=p?.sources,rows=p?.taiwanVotesRows,original=p?.officialRows,stats=p?.officialStats;
  if(Number(snapshot.year)!==2022||office!=='council'||p?.schemaVersion!==1||p.year!==2022||p.office!==office||p.county!=='澎湖县'||p.electionDate!=='2022-11-26'||!same(p.extent,{districts:6,towns:6,candidates:29,winners:19,rawVillageCells:755,validVotes:50762,statFields:24})||rows?.length!==29||original?.length!==29||stats?.length!==6)return base;
  const pin=(x,url,bytes,sha256)=>x?.url===url&&x.bytes===bytes&&x.sha256===sha256;
  if(!pin(src?.cec,"https://web.cec.gov.tw/api/file/5c3f6506-0712-4562-9edc-b25d97a615b9.pdf",458586,"99e3a01b3d414e926efe3bf1fb3bcca023fd4e1b78f10528205232f4ed0a1e19")||!pin(src?.taiwanVotes,"https://www.taiwanvotes.tw/data/csv/%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1_2022_%E6%BE%8E%E6%B9%96%E7%B8%A3.csv?v=20261222132123",96137,"3e82b8c2f636c66465b2cbba83d30fdf10aa2052ac31238c79993075f0362e1a")||src?.nccu?.url!=="https://vote.nccu.edu.tw/cec/vote3.asp?pass1=O:8::8>:9>888888iii(("||src.nccu.sha256!=="35cff497a18df64f76345e3d65bf542aa8c137a0b1a8517a811932fe3689bc41"||src.nccu.archivedReport!=='reports/nccu-candidate-roster-verification-20261201.json')return base;
  const towns={'馬公市':'马公市','湖西鄉':'湖西乡','白沙鄉':'白沙乡','西嶼鄉':'西屿乡','望安鄉':'望安乡','七美鄉':'七美乡'},districts=Object.keys(towns),counts=[18,4,2,2,1,2],districtValid=[29936,7604,4735,3784,2697,2006],districtCells=[33,22,15,11,9,6],fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],num=d=>Number(String(d).match(/第0*([1-6])選舉區$/)?.[1]||0),key=(d,n)=>d+'|'+Number(n);
  const ds=(snapshot.contests||[]).filter(d=>d.election_id==='2022-council'&&d.county_name==='澎湖县'&&d.electorate==='regional'),di=new Map(ds.map(d=>[d.contest_id,num(d.district_name_official)])),cs=(snapshot.candidacies||[]).filter(c=>di.has(c.contest_id)),ci=new Map(cs.map(c=>[key(di.get(c.contest_id),c.ballot_number),c])),actual=(snapshot.rows||[]).filter(x=>x.type==='council'&&x.electorate==='regional'&&x.level==='town'&&x.county==='澎湖縣'),ai=new Map(actual.map(r=>[key(num(r.district),r.number),r])),roster=(base.entries||[]).filter(x=>x.year===2022&&x.office==='council'&&x.county==='澎湖县');
  if(ds.length!==6||new Set(di.values()).size!==6||cs.length!==29||ci.size!==29||actual.length!==29||ai.size!==29||roster.length!==1||roster[0].rosterVerified!==true||roster[0].sourceConflict||!exactIds(roster[0].contestIds,new Set(di.keys()))||!exactIds(roster[0].candidateIds,new Set(cs.map(c=>c.candidacy_id))))return base;
  const seen=new Set(),checks=[],dc=Array(6).fill(0),dv=Array(6).fill(0),om=new Map(original.map(x=>[key(x.district,x.number),x])),sm=new Map(stats.map(x=>[x.district,x]));let winners=0,cells=0;
  for(const row of rows){
   if(!Array.isArray(row)||row.length!==8)return base;
   const [district,town,n,name,party,mark,votes,count]=row,d=num(district),k=key(d,n),c=ci.get(k),a=ai.get(k),o=om.get(k),ar=archive?.[c?.contest_id],rr=ar?.rows?.filter(x=>Number(x.ballot_number)===Number(n));
   if(seen.has(k)||!d||!c||!a||!o||town!==districts[d-1]||o.town!==town||a.town!==town||a.name!==name||c.candidate_name_official!==name||o.name.normalize('NFKC')!==name||party!==a.party||party!==c.party_name_official||mark!==a.electedMark||['*','!'].includes(mark)!==c.elected_official||votes!==c.votes||votes!==a.votes||o.votes!==votes||o.page!==(d===1?(Number(n)<=13?2:3):d+2)||count!==districtCells[d-1]||rr?.length!==1||rr[0].town!==towns[town]||rr[0].votes!==votes||rr[0].candidacy_id!==c.candidacy_id)return base;
   seen.add(k);dc[d-1]++;dv[d-1]+=votes;cells+=count;if(c.elected_official)winners++;checks.push([towns[town],Number(n),c.candidate_name,votes]);
  }
  checks.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]);
  if(om.size!==29||seen.size!==29||!same(dc,counts)||!same(dv,districtValid)||ds.some(x=>x.valid_votes!==districtValid[di.get(x.contest_id)-1])||winners!==19||cells!==755||!same(checks,p.townExpected)||sm.size!==6)return base;
  const meta={year:2022,office:'council',county:'澎湖县',electorate:'regional',report:penghu2022CouncilTownPath};
  const add=[{...meta,kind:'town_candidate_votes',label:'29项六乡镇候选人得票与县表2-2逐键核对',source:[src.cec.url,src.taiwanVotes.url,src.nccu.url].join('；'),expected:checks,note:'县选委会原表p2–8；755村票格聚合29乡票与实际乡票、6区总票闭合。台湾Votes同CEC来源家族复算，既有政大29人不重复计。'}];
  for(const d of ds){
   const i=di.get(d.contest_id),st=sm.get(i),ar=archive?.[d.contest_id],t=ar?.town_profiles?.[0],v=st?.values,r=st?.printed;
   if(!st||st.town!==districts[i-1]||st.page!==i+2||!Array.isArray(v)||v.length!==4||!Array.isArray(r)||r.length!==8||!same(v,[r[6],r[2],r[0],r[1]])||r[3]!==0||r[4]!==r[2]||r[5]+r[4]!==r[6]||v[1]>v[0]||v[1]!==v[2]+v[3]||v[2]!==districtValid[i-1]||!t||ar.town_profiles.length!==1||t.town!==towns[st.town]||fs.some((f,j)=>!Number.isSafeInteger(v[j])||v[j]<0||d[f]!==v[j]||t[f]!==v[j]))return base;
   add.push({...meta,contest_id:d.contest_id,kind:'council_town_profiles',label:towns[st.town]+'县表2-2原表四项投票统计',source:src.cec.url+'#page='+st.page,expected:[[towns[st.town],...v]],note:'原表实投、有效、无效及选举人数与现存乡镇统计和选区总数逐值核对；无新增原值、无边界或整县来源认证。'});
  }
  const previous=base.verifiedChecks||[],seenKeys=new Set(previous.map(x=>JSON.stringify([x.year,x.office,x.county,x.kind,x.contest_id||null])));
  return {...base,verifiedChecks:[...previous,...add.filter(x=>!seenKeys.has(JSON.stringify([x.year,x.office,x.county,x.kind,x.contest_id||null])))]};
 }
 function appendLienchiang2022CouncilTown(snapshot,office,evidence,p){
  const base=evidence||{},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sum=a=>a.reduce((x,y)=>x+y,0),src=p?.sources,rows=p?.taiwanVotesRows,original=p?.officialRows;
  if(Number(snapshot.year)!==2022||office!=='council'||p?.schemaVersion!==1||p.year!==2022||p.office!==office||p.county!=='连江县'||p.electionDate!=='2022-11-26'||p.extent?.towns!==4||p.extent.districts!==4||p.extent.candidates!==15||p.extent.winners!==9||p.extent.rawVillageCells!==44||p.extent.validVotes!==8459||rows?.length!==15||original?.length!==15||p.rootIndependentReplay?.sameFourSourceHashes!==true||p.rootIndependentReplay.exactTownCandidateRows!==15||p.rootIndependentReplay.total!==8459||p.rootIndependentReplay.exactWinners!==9)return base;
  const pin=(x,url,bytes,sha256)=>x?.url===url&&x.bytes===bytes&&x.sha256===sha256;
  if(!pin(src?.results,"https://www.matsu-news.gov.tw/news/article/205485",41174,"85e388319d16677952ec1753a79b6ea2550a7d00c3843176b8b347f1dc3ef02e")||!pin(src?.winners,"https://www.matsu-news.gov.tw/news/article/205616",41463,"cfba05975a4de2e57f47a53ecd52b3e53ae31e0b9ba4094e383dd83df861f0be")||!pin(src?.registration,"https://www.matsu-news.gov.tw/news/article/202748",40498,"51955af8223f6adbe61c20cfd2e824a760a0a9e131ecf2d5b6d84d17e1608013")||!pin(src?.taiwanVotes,"https://www.taiwanvotes.tw/data/csv/%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1_2022_%E9%80%A3%E6%B1%9F%E7%B8%A3.csv?v=20261222132123",6302,"9a87ae1ee2b65631e21ed4c2e8afa672e3b17ed99c4b0eeb43c453ba943dd24d")||src?.nccu?.url!=="https://vote.nccu.edu.tw/cec/vote3.asp?pass1=O:8::8>9:A888888iii(("||src.nccu.archivedSHA256!=="62898316da7ace2bdd222deb6d544887fc749ced7c944ae5b44f9c826c0bef78"||src.nccu.archivedReport!=='reports/nccu-candidate-roster-verification-20261201.json')return base;
  const towns={'南竿鄉':'南竿乡','北竿鄉':'北竿乡','莒光鄉':'莒光乡','東引鄉':'东引乡'},districts=['南竿鄉','北竿鄉','莒光鄉','東引鄉'],districtValid=[4506,2049,941,963],districtCounts=[8,3,2,2],num=d=>Number(String(d).match(/第0*([1-4])選舉區$/)?.[1]||0),key=(d,n)=>d+'|'+Number(n);
  const ds=(snapshot.contests||[]).filter(d=>d.election_id==='2022-council'&&d.county_name==='连江县'&&d.electorate==='regional'),di=new Map(ds.map(d=>[d.contest_id,num(d.district_name_official)])),cs=(snapshot.candidacies||[]).filter(c=>di.has(c.contest_id)),ci=new Map(cs.map(c=>[key(di.get(c.contest_id),c.ballot_number),c])),actual=(snapshot.rows||[]).filter(x=>x.type==='council'&&x.electorate==='regional'&&x.level==='town'&&x.county==='連江縣'),ai=new Map(actual.map(r=>[key(num(r.district),r.number),r])),roster=(base.entries||[]).filter(x=>x.year===2022&&x.office==='council'&&x.county==='连江县');
  if(ds.length!==4||new Set(di.values()).size!==4||cs.length!==15||ci.size!==15||actual.length!==15||ai.size!==15||roster.length!==1||roster[0].rosterVerified!==true||roster[0].sourceConflict||!exactIds(roster[0].contestIds,new Set(di.keys()))||!exactIds(roster[0].candidateIds,new Set(cs.map(c=>c.candidacy_id))))return base;
  const seen=new Set(),checks=[],dc=[0,0,0,0],dv=[0,0,0,0],om=new Map(original.map(x=>[x[0],x]));let winners=0,cells=0;
  for(const row of rows){
   if(!Array.isArray(row)||row.length!==8)return base;
   const [district,town,n,name,party,mark,votes,count]=row,d=num(district),k=key(d,n),c=ci.get(k),a=ai.get(k),o=om.get(name);
   if(seen.has(k)||!d||!c||!a||!o||town!==districts[d-1]||a.town!==town||a.name!==name||c.candidate_name_official!==name||party!==a.party||party!==c.party_name_official||mark!==a.electedMark||['*','!'].includes(mark)!==c.elected_official||votes!==c.votes||votes!==a.votes||o[1]!==votes||!Array.isArray(o[2])||o[2].some(v=>!Number.isSafeInteger(v)||v<0)||o[2].length!==[5,2,2,1][d-1]||sum(o[2])!==votes||!Number.isSafeInteger(count)||count!==[4,2,2,1][d-1])return base;
   seen.add(k);dc[d-1]++;dv[d-1]+=votes;cells+=count;if(c.elected_official)winners++;checks.push([towns[town],Number(n),c.candidate_name,votes]);
  }
  checks.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]);
  if(om.size!==15||seen.size!==15||!same(dc,districtCounts)||!same(dv,districtValid)||ds.some(x=>x.valid_votes!==districtValid[di.get(x.contest_id)-1])||winners!==9||cells!==44||!same(checks,p.townExpected))return base;
  const previous=base.verifiedChecks||[];
  if(previous.some(x=>x.year===2022&&x.office==='council'&&x.county==='连江县'&&x.kind==='town_candidate_votes'))return base;
  return {...base,verifiedChecks:[...previous,{year:2022,office:'council',county:'连江县',electorate:'regional',kind:'town_candidate_votes',label:'15项乡镇候选人得票逐键核对',source:[src.results.url,src.taiwanVotes.url,src.nccu.url].join('；'),report:lienchiang2022CouncilTownPath,expected:checks,note:'县选委会原票披露与44村票格聚合15项乡票及四选区总票闭合，根独立复取原件。TaiwanVotes同CEC来源家族复算，政大15人名录早已核验，本次不重复计。不认证投票统计、村里或历史边界。'}]};
 }
 function appendYunlin2022CandidateReplay(snapshot,office,evidence,p,q){
  const base=evidence||{},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sum=xs=>xs.reduce((a,b)=>a+b,0),rows=p?.rows,reg=q?.registration,tv=q?.taiwanVotes,bulletin=q?.cecDistrict5Bulletin;
  const districtCounts=[18,12,14,7,11,7],validVotes=[80513,52383,72987,50358,59406,49652];
  if(Number(snapshot.year)!==2022||office!=='council'||p?.schemaVersion!==1||p.year!==2022||p.office!==office||p.county!=='云林县'||p.electionDate!=='2022-11-26'||p.directReplay?.path!==yunlin2022DirectReplayPath||p.directReplay.gitBlob!=='d75bedfecf88835d452f3d9dea687da0e8fe4bf9'||q?.schemaVersion!==1||rows?.length!==69||reg?.rows?.length!==69||tv?.districtRows?.length!==69||tv.townRows?.length!==232||tv.rawVillageCells!==4519||!same(p.districts?.map(d=>[d.number,d.candidates,d.valid]),districtCounts.map((n,i)=>[i+1,n,validVotes[i]]))||p.extent?.candidates!==69||p.extent.validVotes!==365299||p.extent.winners!==43||p.extent.townships!==20||p.extent.townCandidateGroups!==232)return base;
  if(reg.http!==200||reg.bytes!==146858||reg.sha256!=='cf2c1fbab597a3f9268620fb1ba5a7a80ee3f172c1279a3c8b820b99fcf1ed70'||reg.url!=='https://web.cec.gov.tw/api/file/c33361cc-4039-43d3-9a65-5634da079c00.pdf'||bulletin?.http!==200||bulletin.bytes!==6850513||bulletin.sha256!=='b806d79bc96208bf19044048a108d98157a9e5b255654c956e557cdd41401f30'||bulletin.url!=='https://eebulletin.cec.gov.tw/111/12%E9%9B%B2%E6%9E%97%E7%B8%A3/02%E7%B8%A3%E8%AD%B0%E5%93%A1/%E9%9B%B2%E6%9E%97%E7%B8%A3%E8%AD%B0%E5%93%A1%E7%AC%AC05%E9%81%B8%E5%8D%80.pdf'||tv.http!==200||tv.bytes!==575792||tv.sha256!=='5f6971eaa13dc9c52960e31ab6f9f3f477cb4a1eb6c4b4b0a4022ce9457f71ed'||tv.url!=='https://www.taiwanvotes.tw/data/csv/%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1_2022_%E9%9B%B2%E6%9E%97%E7%B8%A3.csv?v=20261222132123'||p.nccu?.archivedSHA256!=='4fde3cd663c281a08c1c681c522efbdbfa85e64fbe9a549f3973ddb785c4e1a8'||p.nccu.url!=='https://vote.nccu.edu.tw/cec/vote3.asp?pass1=O:8::8>:8A888888iii(('||p.nccu.archivedReport!=='reports/nccu-candidate-roster-verification-20261201.json')return base;
  const a=p.adjudication;
  if(a?.candidateId!=='cand-47498d9202e4c1608215'||a.district!==5||a.number!==6||a.name!=='丁慶錡'||a.originalNCCUParty!=='皇君人民政黨'||a.actualRecommendation!=='台灣君民黨'||a.votes!==563||a.elected!==false||a.taiwanVotesCells!==61)return base;
  const noParty=v=>['無','無黨籍','無黨籍及未經政黨推薦','无党籍','无党籍及未经政党推荐'].includes(v)?'無':v;
  const num=x=>Number(String(x).match(/第0*([1-6])選舉區$/)?.[1]||0),ds=(snapshot.contests||[]).filter(d=>d.election_id==='2022-council'&&d.county_name==='云林县'&&d.electorate==='regional'),di=new Map(ds.map(d=>[d.contest_id,num(d.district_name_official)]));
  const cs=(snapshot.candidacies||[]).filter(c=>di.has(c.contest_id)),index=new Map(cs.map(c=>[di.get(c.contest_id)+'|'+Number(c.ballot_number),c])),candidateKey=x=>num(x.district)+'|'+Number(x.number),nmap=new Map(rows.map(x=>[x.district+'|'+x.number,x])),rmap=new Map(reg.rows.map(x=>[x.district+'|'+x.name,x])),tmap=new Map(tv.districtRows.map(x=>[candidateKey(x),x]));
  if(ds.length!==6||new Set(di.values()).size!==6||cs.length!==69||index.size!==69||nmap.size!==69||rmap.size!==69||tmap.size!==69)return base;
  const checkRows=[],sumDistrict=Array(6).fill(0),countDistrict=Array(6).fill(0);let mismatches=0,winners=0;
  for(const [k,c] of index){
   const n=nmap.get(k),r=rmap.get(di.get(c.contest_id)+'|'+c.candidate_name_official),v=tmap.get(k),winner=x=>['*','!','＊','！'].includes(x);
   if(!n||!r||!v||!Number.isSafeInteger(v.votes)||v.votes<0||!Number.isSafeInteger(v.cells)||v.cells<=0||n.name!==c.candidate_name_official||r.name!==n.name||v.name!==n.name||n.number!==Number(c.ballot_number)||r.gender!==c.gender||n.gender!==c.gender||n.votes!==c.votes||v.votes!==c.votes||n.elected!==c.elected_official||winner(v.electedMark)!==c.elected_official||n.incumbent!==c.incumbent_at_election||noParty(r.party)!==noParty(c.party_name_official)||noParty(v.party)!==noParty(c.party_name_official))return base;
   if(noParty(n.party)!==noParty(c.party_name_official)){if(c.candidacy_id!==a.candidateId||k!=='5|6'||n.party!==a.originalNCCUParty||c.party_name_official!==a.actualRecommendation||v.cells!==61)return base;mismatches++;}
   countDistrict[n.district-1]++;sumDistrict[n.district-1]+=v.votes;if(c.elected_official)winners++;
   checkRows.push([c.candidacy_id,c.candidate_name,String(Number(c.ballot_number)),noParty(c.party_name)==='無'?'无党籍':c.party_name,c.gender,c.incumbent_at_election,c.elected_official,c.votes]);
  }
  if(mismatches!==1||winners!==43||!same(countDistrict,districtCounts)||!same(sumDistrict,validVotes)||ds.some(d=>d.valid_votes!==validVotes[di.get(d.contest_id)-1])||sum(tv.districtRows.map(x=>x.cells))!==4519)return base;
  const townName={'斗六市':'斗六市','斗南鎮':'斗南镇','虎尾鎮':'虎尾镇','西螺鎮':'西螺镇','土庫鎮':'土库镇','北港鎮':'北港镇','古坑鄉':'古坑乡','大埤鄉':'大埤乡','莿桐鄉':'莿桐乡','林內鄉':'林内乡','二崙鄉':'二仑乡','崙背鄉':'仑背乡','麥寮鄉':'麦寮乡','東勢鄉':'东势乡','褒忠鄉':'褒忠乡','臺西鄉':'台西乡','元長鄉':'元长乡','四湖鄉':'四湖乡','口湖鄉':'口湖乡','水林鄉':'水林乡'};
  const townKey=x=>candidateKey(x)+'|'+x.town,actual=(snapshot.rows||[]).filter(x=>x.type==='council'&&x.county==='雲林縣'&&x.level==='town'&&x.electorate==='regional'),actualMap=new Map(actual.map(x=>[townKey(x),x])),tvTownMap=new Map(tv.townRows.map(x=>[townKey(x),x])),townChecks=[],townTotals=new Map();
  if(actual.length!==232||actualMap.size!==232||tvTownMap.size!==232||new Set(tv.townRows.map(x=>x.town)).size!==20||sum(tv.townRows.map(x=>x.cells))!==4519)return base;
  for(const [k,x] of tvTownMap){
   const y=actualMap.get(k),c=index.get(candidateKey(x)),district=tmap.get(candidateKey(x));
   if(!y||!c||!district||!townName[x.town]||!Number.isSafeInteger(x.votes)||x.votes<0||!Number.isSafeInteger(x.cells)||x.cells<=0||x.name!==y.name||x.name!==c.candidate_name_official||noParty(x.party)!==noParty(y.party)||noParty(x.party)!==noParty(c.party_name_official)||x.votes!==y.votes||x.electedMark!==district.electedMark||['*','!','＊','！'].includes(x.electedMark)!==y.elected)return base;
   const z=townTotals.get(candidateKey(x))||[0,0];z[0]+=x.votes;z[1]+=x.cells;townTotals.set(candidateKey(x),z);
   townChecks.push([townName[x.town],Number(x.number),c.candidate_name,x.votes]);
  }
  if(townTotals.size!==69||[...townTotals].some(([k,v])=>v[0]!==tmap.get(k).votes||v[1]!==tmap.get(k).cells))return base;
  const roster=(base.entries||[]).filter(e=>e.year===2022&&e.office==='council'&&e.county==='云林县');
  if(roster.length!==1||roster[0].rosterVerified!==true||roster[0].sourceConflict||!exactIds(roster[0].contestIds,new Set(di.keys()))||!exactIds(roster[0].candidateIds,new Set(cs.map(c=>c.candidacy_id))))return base;
  const common={year:2022,office:'council',county:'云林县',electorate:'regional',report:yunlin2022CandidatePath};
  const add=[{...common,kind:'candidate_records',label:'完整名录与七项候选资料逐人核对',source:[p.nccu.url,reg.url,bulletin.url,tv.url].join('；'),expected:checkRows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0),note:'政大69条逐键核对；丁庆锜政大旧党名由2022正式登记、公报及TaiwanVotes裁定，保留正式库原值。仅候选资料核验。'},{...common,kind:'town_candidate_votes',label:'232项乡镇候选人得票与台湾Votes逐键对账',source:tv.url,expected:townChecks.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]),note:'4519原票格聚合的232项乡镇候选得票、6选区总票闭合。同CEC来源家族复算；不认证独立地理、统计、边界或整县来源。'}];
  const previous=base.verifiedChecks||[],keys=new Set(previous.map(x=>JSON.stringify([x.year,x.office,x.county,x.kind])));
  return {...base,verifiedChecks:[...previous,...add.filter(x=>!keys.has(JSON.stringify([x.year,x.office,x.county,x.kind])))]};
 }

 const pingtung1998and2002CouncilProofPath='reports/research-handoffs/20261226-pingtung-1998-2002-council-original-town-replay.json';
 function appendPingtung1998and2002Council(snapshot,office,evidence,archive,packet){
  const year=Number(snapshot?.year),county='屏东县',eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'],values=p=>keys.map(k=>p?.[k]),safe=x=>Number.isSafeInteger(x)&&x>=0,sort=(a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:(a[1]||0)-(b[1]||0);
  const specs={1998:{date:'1998-01-24',url:'https://web.cec.gov.tw/api/file/a32b8600-c34a-4652-9ff0-54c3867fa13e.pdf',sha:'b30d31febd12476cf290c9aaa6bb2d691f386073d7b5f61765a8d20d1382fdab',bytes:3136800,heads:['6de26acdad78afeb8ad4b289e73ac39dccf2035a','da849fbe0bbcd011375f0187bd5e920b22795b88'],candidates:133,rows:691,conflicts:[[8,'万丹乡',9,10,1636,1637],[9,'高树乡',33,27,4643,4637]]},2002:{date:'2002-01-26',url:'https://web.cec.gov.tw/api/file/944f16bf-e1ba-46ee-9f99-46b21540a5a5.pdf',sha:'97e50e866f22d9f1466ad94c54fd21a3802cf34b8edd74becb01248eae0631a3',bytes:3114934,heads:['9adbfd57e90bd86de353d7481acd101cd88824a2'],candidates:119,rows:614,conflicts:[[1,'屏东市',151254,151532,151254,151532]]}};
  const spec=specs[year],p=packet?.years?.[year],src=packet?.sources?.[year],old=evidence?.entries?.filter(e=>Number(e.year)===year&&e.office==='council'&&e.county===county);
  if(!spec||office!=='council'||!archive||packet?.schemaVersion!==1||packet.county!==county||packet.office!==office||!eq([src?.date,src?.url,src?.sha256,src?.bytes,src?.heads],[spec.date,spec.url,spec.sha,spec.bytes,spec.heads])||p?.districts?.length!==16||new Set(p.districts.map(x=>x.district)).size!==16||
   p.districts.reduce((n,x)=>n+(x.votes?.length||0),0)!==spec.rows||p.districts.reduce((n,x)=>n+(x.profiles?.length||0),0)!==99||old?.length!==1||old[0].rosterVerified!==true||old[0].referenceOnly||old[0].sourceConflict)return evidence;
  const ds=(snapshot.contests||[]).filter(d=>d.election_id===year+'-council'&&d.county_name===county),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id));
  if(ds.length!==16||cs.length!==spec.candidates||!exactIds(old[0].contestIds,ids)||!exactIds(old[0].candidateIds,new Set(cs.map(c=>c.candidacy_id))))return evidence;
  const checks=[],actualConflicts=[],normName=x=>String(x??'').replaceAll('臺','台');
  const rawNameMatches=(name,normalized,official)=>typeof name==='string'&&(name===normalized||normName(name)===normName(official));
  for(const pd of p.districts){
   const d=ds.find(d=>Number(d.district_number)===pd.district),ar=archive[pd.id],members=cs.filter(c=>c.contest_id===pd.id);
   if(!d||pd.id!==d.contest_id||pd.electorate!==d.electorate||d.election_date!==spec.date||!ar||ar.contest_id!==d.contest_id||ar.county!==county||ar.electorate!==pd.electorate||!Array.isArray(pd.votes)||!Array.isArray(pd.profiles)||ar.rows?.length!==pd.votes.length||ar.town_profiles?.length!==pd.profiles.length||!Array.isArray(pd.printedDistrict)||pd.printedDistrict.length!==4||!pd.printedDistrict.every(safe))return evidence;
   const candidateVoteSums=new Map(),townVoteSums=new Map(),seenVote=new Set(),seenProfiles=new Set(),vchecks=[],schecks=[],rawSum=[0,0,0,0],actualSum=[0,0,0,0],conflict=spec.conflicts.find(x=>x[0]===pd.district);
   for(const x of pd.votes){
    if(!Array.isArray(x)||x.length!==4)return evidence;
    const [rawName,town,ballot,votes]=x,k=town+'|'+ballot,r=ar.rows.filter(r=>r.town===town&&Number(r.ballot_number)===ballot),c=members.filter(c=>Number(c.ballot_number)===ballot);
    if(seenVote.has(k)||!safe(ballot)||ballot<1||!safe(votes)||r.length!==1||c.length!==1||r[0].candidacy_id!==c[0].candidacy_id||r[0].votes!==votes||!rawNameMatches(rawName,r[0].town,r[0].town_official))return evidence;
    seenVote.add(k);candidateVoteSums.set(ballot,(candidateVoteSums.get(ballot)||0)+votes);townVoteSums.set(town,(townVoteSums.get(town)||0)+votes);vchecks.push([canonicalTown(defaultNorm(town)),ballot,votes]);
   }
   if(seenVote.size!==ar.rows.length||candidateVoteSums.size!==members.length||members.some(c=>candidateVoteSums.get(Number(c.ballot_number))!==c.votes)||[...townVoteSums.values()].reduce((n,v)=>n+v,0)!==d.valid_votes)return evidence;
   for(const x of pd.profiles){
    if(!Array.isArray(x)||x.length!==6)return evidence;
    const [rawName,town,...stats]=x,r=ar.town_profiles.filter(r=>r.town===town),hit=r[0],actual=values(hit);
    if(seenProfiles.has(town)||r.length!==1||!rawNameMatches(rawName,town,hit.official_town)||!stats.every(safe)||!actual.every(safe)||stats[1]!==stats[2]+stats[3]||actual[1]!==actual[2]+actual[3]||townVoteSums.get(town)!==stats[2])return evidence;
    seenProfiles.add(town);
    if(!eq(stats,actual)){
     if(!conflict||town!==conflict[1]||stats[0]!==conflict[2]||actual[0]!==conflict[3]||!eq(stats.slice(1),actual.slice(1)))return evidence;
     actualConflicts.push([pd.district,town,stats[0],actual[0],pd.printedDistrict[0],d.registered_voters]);
    }
    stats.forEach((v,i)=>{rawSum[i]+=v;actualSum[i]+=actual[i]});schecks.push([canonicalTown(defaultNorm(town)),...stats]);
   }
   if(seenProfiles.size!==ar.town_profiles.length||townVoteSums.size!==seenProfiles.size||!eq(rawSum,pd.printedDistrict)||!eq(actualSum,values(d))||(!conflict&&!eq(rawSum,actualSum))||conflict&&(!eq(rawSum.slice(1),actualSum.slice(1))||pd.printedDistrict[0]!==conflict[4]||d.registered_voters!==conflict[5]))return evidence;
   const common={year,office,county,contest_id:d.contest_id,source:src.url,report:pingtung1998and2002CouncilProofPath};
   checks.push({...common,kind:'council_town_ballot_votes',label:'乡镇候选人得票原表逐键核对',expected:vchecks.sort(sort),note:'仅此选区原始乡镇候选人票格核实，注册选民差异及历史边界不在此项。'});
   if(!conflict)checks.push({...common,kind:'council_town_profiles',label:'乡镇四项投票统计原表核对',expected:schecks.sort(sort),note:'仅此选区四项统计对账，不认证其他选区或完整法定地界。'});
  }
  if(!eq(actualConflicts.sort((a,b)=>a[0]-b[0]),spec.conflicts)||checks.length!==32-spec.conflicts.length)return evidence;
  const previous=evidence.verifiedChecks||[],key=c=>JSON.stringify([Number(c.year),c.office,c.county,c.kind,c.contest_id||null]),existing=new Map();
  for(const c of previous){const k=key(c);if(checks.some(x=>key(x)===k)){if(existing.has(k)||!eq(c.expected,checks.find(x=>key(x)===k).expected))return evidence;existing.set(k,c)}}
  const add=checks.filter(c=>!existing.has(key(c)));return add.length?{...evidence,verifiedChecks:[...previous,...add]}:evidence;
 }
 const countyMayor2026ProofPath='sources/history-expansion/research/2026-county-mayor-cec-results-replay/evidence.json';
 function appendCountyMayor2026ResultSource(snapshot,office,evidence,p){
  const base=evidence||{},sha=s=>/^[a-f0-9]{64}$/.test(s||''),fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(office!=='mayor'||snapshot.year!==2026||p?.schemaVersion!==1||p.year!==2026||p.office!=='mayor'||p.pollingDate!=='2026-11-28'||p.scopes?.length!==22||p.candidateExport?.rows!==58||p.profileExport?.rows!==16||p.originalArchive?.files!==44||p.metroCandidateExport?.rows!==23||p.metroProfileExport?.rows!==6)return base;
  if(p.candidateExport.sha256!=='b7b59e76e623c5215939e389c4d1647a70ee9b28a507ebfa00ffc72bc22937b9'||p.candidateExport.sheetXmlSha256!=='25808d54aeea7008d67236b7d7ff8d917696d3ab060f451b1ebdb14a382c553a'||p.profileExport.sha256!=='5d4a0c0407a8ad3487e10c50ad8b96b4633f87e2db7f3fe21a726d8af94a653a'||p.profileExport.sheetXmlSha256!=='df6cdf12857e0eb0704881008549d3ec1af5aaaccaae47b4486b2c8adfdf782b'||p.originalArchive.sha256!=='04ed6c0bede3da28f43040e2e53e510a72eae19db88564787a9a4eb0165ee229'||p.winningNotice?.url!=='https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf'||p.winningNotice?.sha256!=='0200a50191f8d473a620b4d0122251b0bd6d7ca826f61df3ef5bb4a2c7e87794'||JSON.stringify(p.winningNotice?.pages)!=='[1,2]'||p.winningNotice?.document!=='中选务字第1153150417号')return base;
  const officialDB='https://db.cec.gov.tw/ElecTable/Election/',countyQuery='&deptCode=000&legisId=00&liCode=0000&prvCode=00&subjectId=C2&themeId=a6c6cd25c412b6f615fd67cf86a33ca1&typeId=ELC',metroQuery='&deptCode=000&legisId=00&liCode=0000&prvCode=00&subjectId=C1&themeId=30c6d409ffd4adbb8c006ce93b1527a1&typeId=ELC',prefix='?areaCode=00&cityCode=000&dataLevel=C&dataType=';
  if(p.candidateExport.url!==officialDB+'ElecTickets'+prefix+'tickets'+countyQuery||p.profileExport.url!==officialDB+'ElecProfiles'+prefix+'profiles'+countyQuery||p.metroCandidateExport.url!==officialDB+'ElecTickets'+prefix+'tickets'+metroQuery||p.metroProfileExport.url!==officialDB+'ElecProfiles'+prefix+'profiles'+metroQuery||p.metroCandidateExport.sha256!=='2ee1b940c8262af43dd59df2403e9d0cd99a8255fa9f546c165dcec0a646922a'||p.metroCandidateExport.sheetXmlSha256!=='311195720a8e5f4e03b2a806cac57b1ecc8d2af281b6d9fa84029f74bd517ed2'||p.metroProfileExport.sha256!=='bf2f71ebd167a9e1c2c6ec1f84af29c99628ec1644d571ce046784c9c154cdf2'||p.metroProfileExport.sheetXmlSha256!=='bcaed9d59c3fe4799780e5ea90ec079724c59b9acdea89384a4586ceef8dad65')return base;
  const codes=['09007','09020','10002','10004','10005','10007','10008','10009','10010','10013','10014','10015','10016','10017','10018','10020','63000','64000','65000','66000','67000','68000'],held=new Set(['10009','10015']);
  if(!exactIds(p.scopes.map(x=>x.contestId),new Set(codes.map(x=>'mayor:'+x)))||!exactIds(p.scopes.filter(s=>s.sourceVerificationEligible===false).map(s=>s.contestId),new Set([...held].map(x=>'mayor:'+x)))||!exactIds(p.scopes.filter(s=>s.sourceVerificationEligible===true).map(s=>s.contestId),new Set(codes.filter(x=>!held.has(x)).map(x=>'mayor:'+x)))||p.scopes.reduce((n,x)=>n+(x.candidates?.length||0),0)!==81)return base;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null))?.Converter({from:'t',to:'cn'});if(!norm)return base;
  const normText=v=>norm(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('．','·');
  const party=x=>({'無黨籍及未經政黨推薦':'无党籍','民主進步黨':'民主进步党','中國國民黨':'中国国民党','台灣民眾黨':'台湾民众党','台聯黨':'台联党','台灣團結聯盟':'台湾团结联盟','時代力量':'时代力量','新黨':'新党','親民黨':'亲民党','台灣基進':'台湾基进','台灣工黨':'台湾工党','台灣麻將最大黨':'台湾麻将最大党','臺灣SoR無法黨':'台湾SoR无法党','三勢團結促進聯盟':'三势团结促进联盟','司法正義黨':'司法正义党','司法改革黨':'司法改革党'})[x];
  const accepted=new Map(),checks=[];
  for(const q of p.scopes){
   const code=q.contestId.slice(6),metro=Number(code)>=63000;if(held.has(code)||q.sourceVerificationEligible!==true||q.exportGroup!==(metro?'metro':'county'))continue;
   const ds=(snapshot.contests||[]).filter(d=>d.election_id==='2026-mayor'&&d.contest_id===q.contestId),d=ds[0],cs=(snapshot.candidacies||[]).filter(c=>c.contest_id===q.contestId),rows=q.candidates,byId=new Map(cs.map(c=>[c.candidacy_id,c]));
   const entry=(base.entries||[]).filter(e=>e.year===2026&&e.office==='mayor'&&e.county===q.county);
   if(ds.length!==1||d.county_name!==q.county||d.seats!==1||q.seats!==1||entry.length!==1||entry[0].sourceConflict||entry[0].rosterVerified!==true||!exactIds(entry[0].contestIds,new Set([q.contestId]))||!exactIds(entry[0].candidateIds,new Set(byId.keys()))||!rows?.length||rows.length!==cs.length||byId.size!==cs.length||!exactIds(rows.map(r=>r.candidacyId),new Set(byId.keys()))||new Set(rows.map(r=>r.ballot)).size!==rows.length||new Set(rows.map(r=>r.workbookRow)).size!==rows.length)continue;
   if(q.tc?.url!=='https://vote.cec.gov.tw/2026-local/zh-TW/TC/'+code+'000000000000.html'||q.sc?.url!=='https://vote.cec.gov.tw/2026-local/zh-TW/SC/'+code+'000000000000.html'||!sha(q.tc.sha256)||!sha(q.sc.sha256)||q.winnerNoticePhysicalPage!==(metro?1:2)||q.profileWorkbookRow<3||q.profileWorkbookRow>(metro?8:18)||!fs.every(f=>valid(q.stats?.[f])&&q.stats[f]===d[f])||d.registered_voters<d.ballots_cast||d.ballots_cast!==d.valid_votes+d.invalid_votes)continue;
   if(code==='65000'){if(d.turnout_source!=null||q.priorTurnoutSource!==null||q.sc.sha256!=='98526cbc436b90c5512097d2f6f8245b75d8703c9d3e4c45d09c6408a13c8d7a')continue;}else if(code==='64000'){if(d.turnout_source?.url!=='https://web.cec.gov.tw/api/file/643e3894-b35e-408a-bceb-1b127bcdcdb0.pdf'||p.kaohsiungPriorOriginal?.sha256!=='20756234220a7c04848b9054159cd8757dbf037aa566bfb1fe534915495589c3'||p.kaohsiungPriorOriginal?.imageReviewed!==true||q.sc.sha256!=='cef37986a685318619e464f95af4ccfd69206b4584091331ee73306968bfc052'||JSON.stringify(p.kaohsiungPriorOriginal?.stats)!==JSON.stringify(fs.map(f=>q.stats[f])))continue;}else if(d.turnout_source?.sha256!==q.sc.sha256)continue;
   if(rows.some(r=>{const c=byId.get(r.candidacyId),protectedTaipeiName=r.candidacyId==='mayor:63000:004';return !c||r.contestId!==q.contestId||Number(c.ballot_number)!==r.ballot||r.originalTCRow!==r.ballot||r.workbookRow<2||r.workbookRow>(metro?24:59)||c.candidate_name_official!==r.name||(protectedTaipeiName?(r.name!=='蕭文乾'||r.displayName!=='萧文乾'||c.candidate_name!=='萧文乾'):(r.displayName!=null||normText(c.candidate_name)!==normText(r.name)))||c.gender!==r.gender||c.party_name_official!==r.party||party(r.originalParty)!==r.party||c.incumbent_at_election!==r.incumbent||typeof r.incumbent!=='boolean'||c.elected_official!==r.elected||typeof r.elected!=='boolean'||c.votes!==r.votes||!valid(r.votes)||typeof r.rate!=='string'||!/^[0-9]+\.[0-9]{2}%$/.test(r.rate)||Number(r.rate.slice(0,-1))!==Number((r.votes*100/d.valid_votes).toFixed(2))||Math.abs(c.vote_share-r.votes*100/d.valid_votes)>0.000001}))continue;
   if(rows.reduce((n,r)=>n+r.votes,0)!==d.valid_votes||rows.filter(r=>r.elected).length!==d.seats)continue;
   const note='本县市长当届 CEC 官方逐人导出、原计票TC/SC表及12月4日正式当选公告逐键核对；仅确认本县候选人及县级四项统计来源。不认证分乡票、法定边界或全台正式发布状态。云林、花莲重计例外由原有正式重计规则处理，本批不覆盖。'+(code==='65000'?'新北资产缺独立投票统计来源指针，本次直接SC与官方导出一致。':code==='64000'?'高雄县表8-1印刷原图四项一致，保留原来源。':'');
   accepted.set(entry[0],note);
   const meta={year:2026,office:'mayor',county:q.county,electorate:'regional',source:[(metro?p.metroCandidateExport:p.candidateExport).url,(metro?p.metroProfileExport:p.profileExport).url,q.tc.url,q.sc.url,p.winningNotice.url].join('；'),report:countyMayor2026ProofPath,note};
   checks.push({...meta,kind:'candidate_records',label:'县市长所有候选人官方结果逐人核对',expected:rows.map(r=>[r.candidacyId,r.candidacyId==='mayor:63000:004'?r.displayName:normText(r.name),String(r.ballot),r.party,r.gender,r.incumbent,r.elected,r.votes]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)});
   checks.push({...meta,kind:'regional_profile',label:'县市长县级四项统计官方原表核对',expected:fs.map(f=>q.stats[f])});
  }
  if(!accepted.size)return base;
  return {...base,entries:base.entries.map(e=>accepted.has(e)?{...e,sourceVerified:true,voteVerificationReport:countyMayor2026ProofPath,note:[e.note,accepted.get(e)].filter(Boolean).join('；')}:e),verifiedChecks:[...(base.verifiedChecks||[]).filter(c=>c.report!==countyMayor2026ProofPath),...checks]};
 }

 const lienchiang1998RegionalReplayPath='sources/history-expansion/research/kinmen-lienchiang-1992-1998-original-crosscheck/1998-lienchiang-regional-direct-replay-20261227.json';
 const lienchiang1998RegionalOriginalPath='sources/history-expansion/research/kinmen-lienchiang-1992-1998-original-crosscheck/evidence.json';
 function appendLienchiang1998RegionalReplay(snapshot,office,evidence,turnout,p,original){
  const base=evidence||{},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),tot=[4734,2755,2443,312],cid='legislative:1998:regional:连江县:连江县选举区',pid=cid+':1:曹尔忠';
  if(office!=='legislative'||snapshot.year!==1998||p?.schemaVersion!==1||p.year!==1998||p.office!==office||p.electorate!=='regional'||p.county!=='连江县'||p.pollingDate!=='1998-12-05'||p.source?.url!=='https://client.matsu.idv.tw/literature/matsunews/1998_12.pdf#page=11'||p.source.sha256!=='b6dc039a8be45f89079763b6420d3155768657dd7dfca4e0ced88115676878d7'||p.source.bytes!==46319171||p.source.httpStatus!==200||p.source.pdfPage!==11||p.source.printedPage!==2||p.source.visualRead?.footer!=='連江縣選委會：製表'||p.source.visualRead?.allEightStationRowsVisuallyMatched!==true||original?.sources?.m1998?.sha256!==p.source.sha256||!same(original.lienchiang1998?.rows,p.stations)||!same(p.countyStats,tot)||p.candidate?.id!==pid||p.candidate.contestId!==cid||p.candidate.namePrinted!=='曹爾忠'||p.candidate.nameRuntime!=='曹尔忠'||p.candidate.votes!==2443||p.candidate.ballot!==1||p.candidate.elected!==true)return base;
  const expected=[[1,"南竿乡",996,631,568,63,0],[2,"南竿乡",790,512,477,35,0],[3,"南竿乡",852,495,443,52,0],[4,"北竿乡",666,353,277,76,0],[5,"北竿乡",263,150,122,28,0],[6,"莒光乡",426,159,140,19,0],[7,"莒光乡",226,122,113,9,0],[8,"东引乡",515,333,303,30,0]],rows=p.stations.map(s=>[s.station,s.town,s.electorate,s.ballots,s.regionalCandidateVotes?.[0],s.invalidPrinted,s.issuedNotCast]);
  if(!same(rows,expected)||rows.some(r=>r[2]<r[3]||r[3]!==r[4]+r[5]||r[6]!==0))return base;
  const towns={};for(const r of rows){const z=towns[r[1]]||(towns[r[1]]=[0,0,0,0]);for(let i=0;i<4;i++)z[i]+=r[i+2];}
  if(!same(towns,p.townStats)||!same(tot,Array.from({length:4},(_,j)=>Object.values(towns).reduce((n,v)=>n+v[j],0))))return base;
  const ds=(snapshot.contests||[]).filter(d=>d.electorate==='regional'&&d.county_name==='连江县'),cs=(snapshot.candidacies||[]).filter(c=>c.contest_id===cid),rr=(snapshot.rows||[]).filter(r=>r.electorate==='regional'&&r.county==='连江县'&&r.level==='town');
  if(ds.length!==1||ds[0].contest_id!==cid||ds[0].seats!==1||cs.length!==1||cs[0].candidacy_id!==pid||cs[0].candidate_name!=='曹尔忠'||Number(cs[0].ballot_number)!==1||cs[0].votes!==2443||cs[0].elected_official!==true||rr.length!==4||new Set(rr.map(r=>r.town)).size!==4||rr.some(r=>!towns[r.town]||Number(r.number)!==1||r.name!=='曹尔忠'||r.votes!==towns[r.town][2]||r.elected!==true))return base;
  const regional=turnout?.ballots?.regional;
  if(!same(regional?.county?.['连江县'],tot)||Object.entries(towns).some(([town,z])=>!same(regional?.town?.['连江县']?.[town],z))||Object.keys(regional?.town?.['连江县']||{}).length!==4)return base;
  const es=base.entries||[],hits=es.filter(e=>e.year===1998&&e.office===office&&e.county==='连江县');
  if(hits.length!==1||hits[0].sourceConflict||hits[0].rosterVerified!==true||!same(hits[0].contestIds,[cid])||!same(hits[0].candidateIds,[pid]))return base;
  const note='1998-12-06《马祖日报》印页2/PDF 11刊连江县选委会制表的第四届区域民代投开票结果统计表，现已直取原PDF并逐列复阅；唯一法定区域选区四乡候选票格和四项统计逐键核对，县级4734/2755/2443/312精确。仅区域候选名录和票统计来源核验，不认证少数民族地方票、历史行政边界、其他年或全台来源；1995平地一票及1992两所疑对调仍保留。';
  const meta={year:1998,office,county:'连江县',electorate:'regional',source:p.source.url,report:lienchiang1998RegionalReplayPath,note},sort=(a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0;
  const checks=[{...meta,kind:'regional_profile',label:'连江县区域县级选委会原表四项统计复核',expected:tot},{...meta,kind:'regional_town_vote_cells',label:'连江县区域四乡选委会原表4候选票格复核',expected:Object.entries(towns).map(([town,z])=>[town,1,z[2]]).sort(sort)},{...meta,kind:'ballot_town_profiles',label:'连江县区域四乡选委会原表16项投票统计复核',expected:Object.entries(towns).map(([town,z])=>[town,...z]).sort(sort)}];
  return {...base,entries:es.map(e=>e===hits[0]?{...e,sourceVerified:true,voteVerificationReport:lienchiang1998RegionalReplayPath,source:[e.source,p.source.url].filter(Boolean).join('；'),note:[e.note,note].filter(Boolean).join('；')}:e),verifiedChecks:[...(base.verifiedChecks||[]).filter(e=>e.report!==lienchiang1998RegionalReplayPath),...checks]};
 }
 async function prepareOptions(snapshot,office,services){
  const options={turnout:services.turnout||null,evidence:services.evidence||null};
  if(services.fetcher&&Number(snapshot.year)===2022&&office==='council'&&options.evidence){try{const p=await services.fetcher(lienchiang2022CouncilTownPath,{cache:'no-cache'});if(p.ok)options.evidence=appendLienchiang2022CouncilTown(snapshot,office,options.evidence,await p.json());}catch{/* preserve prior scope */}}
  if(services.fetcher&&Number(snapshot.year)===2022&&office==='council'&&options.evidence){try{const [p,q]=await Promise.all([yunlin2022CandidatePath,yunlin2022DirectReplayPath].map(path=>services.fetcher(path,{cache:'no-cache'})));if(p.ok&&q.ok)options.evidence=appendYunlin2022CandidateReplay(snapshot,office,options.evidence,await p.json(),await q.json());}catch{/* no promotion for unavailable or mismatched replay scope */}}
  // Published candidate roster, not an independent vote return.
  if(services.fetcher&&Number(snapshot.year)===1994&&['council','township'].includes(office)&&options.evidence){
   try{
    const report='sources/history-expansion/research/1994-lienchiang-published-candidate-rosters/evidence.json',response=await services.fetcher(report,{cache:'no-cache'});
    if(response.ok){
     const p=await response.json(),isCouncil=office==='council',rows=isCouncil?p.county_council:p.township,expected=isCouncil?15:4;
     const ds=(snapshot.contests||[]).filter(d=>d.election_id===(isCouncil?'1994-council-counties':'1994-township')&&d.county_name==='连江县'),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id)),matched=new Set();
     if(p.county!=='連江縣'||p.poll_date!=='1994-01-29'||p.reported_registered_roster_publication_date!=='1994-01-18'||p.source?.pdf_page!==37||p.second_check?.pdf_page!==39||!p.source.url.startsWith('https://client.matsu.idv.tw/')||!/^[a-f0-9]{64}$/.test(p.source.sha256)||ds.length!==4||cs.length!==expected||rows?.length!==expected)throw Error('连江同期公布名录范围不符');
     for(const x of rows){
      const d=ds.find(d=>isCouncil?Number(d.district_number)===x.district:defaultNorm(d.district_name_official)===defaultNorm(x.town));
      const hits=cs.filter(c=>c.contest_id===d?.contest_id&&Number(c.ballot_number)===x.ballot&&c.candidate_name_official===x.name);
      if(hits.length!==1||matched.has(hits[0].candidacy_id))throw Error('连江同期名录候选键不符');
      matched.add(hits[0].candidacy_id);
     }
     const entries=options.evidence.entries||[],matches=entries.filter(e=>Number(e.year)===1994&&e.office===office&&defaultNorm(e.county)==='连江县');
     if(matches.length>1||matches[0]?.sourceConflict||matched.size!==expected)throw Error('连江独立名录目标不唯一或冲突');
     const old=matches[0]||{year:1994,office,county:'连江县'};
     const entry={...old,referenceOnly:false,rosterVerified:true,expectedContests:4,expectedCandidates:expected,contestIds:[...ids].sort(),candidateIds:[...matched].sort(),source:[old.source,p.source.url,p.second_check.url].filter(Boolean).join('；'),rosterVerificationReport:report,note:[old.note,'1994-01-19《马祖日报》报道1月18日选委会公布后完整名单，1月20日同报人数复核；原图及指纹为蛋卷交接，主聊天未重开原PDF，正式资产逐姓名号次核对通过。仅独立候选成员及号次核验，不认证票数、推荐、当选公告、投票统计或边界。'].filter(Boolean).join('；')};
     options.evidence={...options.evidence,entries:[...entries.filter(e=>e!==matches[0]),entry]};
    }
   }catch{/* no evidence promotion for unavailable/mismatched sources */}
  }
  if(services.fetcher&&Number(snapshot.year)===1994&&office==='council'&&options.evidence){
   try{
    const report='sources/history-expansion/research/1994-penghu-council-contemporary-crosscheck/evidence.json',response=await services.fetcher(report,{cache:'no-cache'});
    if(response.ok){
     const p=await response.json(),ds=(snapshot.contests||[]).filter(d=>d.election_id==='1994-council-counties'&&d.county_name==='澎湖县'),ids=new Set(ds.map(d=>d.contest_id)),cs=(snapshot.candidacies||[]).filter(c=>ids.has(c.contest_id));
     if(p.date!=='1994-01-29'||p.county!=='澎湖縣'||p.office!=='council'||p.districts?.length!==6||p.source?.pages?.length!==2||!p.source.pages.every(x=>x.url.startsWith('https://')&&/^[a-f0-9]{64}$/.test(x.sha256))||ds.length!==6||cs.length!==42||new Set(p.districts.map(d=>d.district)).size!==6)throw Error('澎湖同期名录范围不符');
     let winners=0,reelected=0,variants=0;
     for(const pd of p.districts){
      const d=ds.find(d=>Number(d.district_number)===pd.district),rows=cs.filter(c=>c.contest_id===d?.contest_id);
      if(!d||rows.length!==pd.candidates.length||new Set(pd.candidates.map(c=>c.number)).size!==rows.length||d.valid_votes!==pd.printedSubtotal||pd.candidates.reduce((s,c)=>s+c.votes,0)!==d.valid_votes)throw Error('澎湖选区对账不符');
      for(const x of pd.candidates){
       const c=rows.find(c=>Number(c.ballot_number)===x.number);
       if(!c||c.votes!==x.votes||c.elected_official!==x.elected)throw Error('澎湖候选结果不符');
       if(c.candidate_name_official!==x.printedName){if(pd.district!==4||x.number!==2||c.candidate_name_official!=='莊双喜'||x.printedName!=='莊雙喜')throw Error('澎湖候选姓名不符');variants++}
       if(x.elected){if(!['△','○'].includes(x.marker)||c.incumbent_at_election!==(x.marker==='△'))throw Error('澎湖现任标记不符');winners++;if(x.marker==='△')reelected++}
      }
     }
     const totals=['registered_voters','valid_votes','invalid_votes','ballots_cast'].map(k=>ds.reduce((s,d)=>s+d[k],0));
     if(winners!==19||reelected!==11||variants!==1||totals.join(',')!=='64330,45729,632,46361')throw Error('澎湖县合计不符');
     const entries=options.evidence.entries||[],matches=entries.filter(e=>Number(e.year)===1994&&e.office==='council'&&['澎湖縣','澎湖县'].includes(e.county));
     if(matches.length!==1||matches[0].sourceConflict)throw Error('澎湖核验目标不唯一或仍冲突');
     options.evidence={...options.evidence,entries:entries.map(e=>e===matches[0]?{...e,rosterVerified:true,referenceOnly:false,expectedContests:6,expectedCandidates:42,contestIds:[...ids].sort(),candidateIds:cs.map(c=>c.candidacy_id).sort(),source:p.source.pages.map(x=>x.url).join('；'),rosterVerificationReport:report,note:[e.note,'1994-01-30《建国日报》第3版独立同期完整结果名录42人，号次、得票、当选标记一致；保留莊雙喜／莊双喜原字异文。19名当选者11连任8新任；第2版县合计一致。未认证正式推荐、落选者现任、法定应选名额、分乡镇统计或历史边界。'].filter(Boolean).join('；')}:e)};
    }
   }catch{/* unavailable or mismatched evidence is not counted */}
  }
  if(services.fetcher&&Number(snapshot.year)===2020&&['president','legislative'].includes(office)){
   const localRead=async path=>{try{const r=await services.fetcher(path,{cache:'no-cache'});return r.ok?await r.json():null}catch{return null}};
   const [taichung,penghu]=await Promise.all([office==='legislative'?localRead(local2020TaichungPath):null,localRead(local2020PenghuPath)]);
   options.evidence=append2020LocalOriginals(snapshot,office,options.evidence,options.turnout,taichung,penghu);
  }
  if(services.fetcher&&Number(snapshot.year)===2024&&['president','legislative'].includes(office)){try{const response=await services.fetcher(penghu2024Path,{cache:'no-cache'});if(response.ok)options.evidence=appendPenghu2024FiveBallots(snapshot,office,options.evidence,options.turnout,await response.json());}catch{/* unavailable or invalid evidence is not counted */}}
  if(office==='president'&&earlyPresidentialReplayHashes[snapshot.year]){
   try{options.evidence=await earlyPresidentialReplay(snapshot,options.evidence,services.fetcher)}catch{/* retain existing evidence on error */}
  }
  if(office==='president'&&presidentialReplayHashes[snapshot.year]){
   try{options.evidence=await presidentialReplay(snapshot,options.evidence,services.fetcher)}catch{/* Retain prior evidence on unavailable or malformed input. */}
  }
  if(services.fetcher&&[1994,1998,2002].includes(Number(snapshot.year))&&['mayor','township'].includes(office)){try{const response=await services.fetcher(pingtungFivePath,{cache:'no-cache'});if(response.ok)options.evidence=appendPingtungFive(snapshot,office,options.evidence,await response.json());}catch{/* unavailable or invalid evidence is not counted */}}
  if(services.fetcher&&((Number(snapshot.year)===2006&&['mayor','council'].includes(office))||(Number(snapshot.year)===2005&&office==='township'))){try{const response=await services.fetcher(pingtung2005Path,{cache:'no-cache'});if(response.ok)options.evidence=appendPingtung2005(snapshot,office,options.evidence,await response.json());}catch{/* unavailable evidence is not counted */}}
  if(services.fetcher&&[1998,2002,2005,2006].includes(Number(snapshot.year))&&['mayor','council','township'].includes(office)){try{const response=await services.fetcher(yilanLocalAcceptancePath,{cache:'no-cache'});if(response.ok)options.evidence=appendYilanLocalAcceptance(snapshot,office,options.evidence,await response.json());}catch{/* unavailable evidence is not counted */}}
  if(services.fetcher&&Number(snapshot.year)===2006&&office==='council'&&options.evidence){try{const response=await services.fetcher(yilan2005PostElectionPath,{cache:'no-cache'});if(response.ok)options.evidence=appendYilan2005PostElection(snapshot,office,options.evidence,await response.json());}catch{/* preserve initial elected status and original evidence */}}
  if(services.fetcher&&office==='mayor'&&Number(snapshot.year)===2006){try{const response=await services.fetcher(chiayi2005MayorPath,{cache:'no-cache'});if(response.ok)options.evidence=appendChiayi2005Mayor(snapshot,office,options.evidence,await response.json());}catch{/* unavailable or invalid evidence is not counted */}}
  if(services.fetcher&&((office==='council'&&Number(snapshot.year)===2006)||(office==='township'&&Number(snapshot.year)===2005))){try{const response=await services.fetcher(local2005ChiayiPath,{cache:'no-cache'});if(response.ok)options.evidence=appendLocal2005Chiayi(snapshot,office,options.evidence,await response.json());}catch{/* unavailable supplemental evidence is not counted */}}

  if([2009,2010].includes(Number(snapshot.year))&&['mayor','council','township'].includes(office)&&services.fetcher){try{const response=await services.fetcher(local2009SourcePath,{cache:'no-cache'});if(response.ok)options.evidence=appendLocal2009Sources(snapshot,office,options.evidence,await response.json());}catch{/* unavailable supplemental evidence is not counted */}}

  if(Number(snapshot.year)===2010&&['mayor','council'].includes(office)&&services.fetcher){try{const response=await services.fetcher(local2010DimensionPath,{cache:'no-cache'});if(response.ok)options.evidence=appendLocal2010Dimensions(snapshot,office,options.evidence,await response.json());}catch{/* unavailable supplemental evidence is not counted */}}

  if(services.fetcher&&Number(snapshot.year)===1994&&(office==='mayor'&&(snapshot.contests||[]).some(d=>d.county_name==='澎湖县'&&d.election_date==='1993-11-27')||office==='township'&&(snapshot.partialTownshipReturns||[]).some(d=>d.county==='澎湖縣'&&d.winners?.length))){
   const response=await services.fetcher(penghuLaterReviewPath,{cache:'no-cache'});if(!response.ok)throw Error('澎湖同期刊物档案读取失败');options.penghuLaterReview=await response.json();
  }
  // The dated announcement checkpoint is deliberately separate from the large evidence archive.
  // Compare against effective candidate records in analyze(); do not promote provisional publication.
  if(office==='mayor'&&Number(snapshot.year)===2026&&services.fetcher){
   const report='reports/2026-12-04-formal-announcement-verification.json';
   try{
    const response=await services.fetcher(report,{cache:'no-cache'});
    if(response.ok){
     const r=await response.json();
     if(r.date==='2026-12-04'&&typeof r.secondarySource==='string'&&Array.isArray(r.verified)){
      const previous=options.evidence?.verifiedChecks||[],seen=new Set(previous.map(e=>JSON.stringify([e.year,e.office,e.county,e.kind]))),add=[];
      for(const x of r.verified){
       if(x.passed!==true||typeof x.county!=='string'||typeof x.name!=='string'||x.elected!==true)continue;
       const base={year:2026,office:'mayor',county:x.county,electorate:'regional',source:r.secondarySource,report};
       const checks=[{...base,kind:'candidate_elected:'+x.name,expected:true,label:x.name+'：12月4日公告转述当选身份核对'}];
       if(Number.isSafeInteger(x.votes)&&x.votes>=0)checks.push({...base,kind:'candidate_votes:'+x.name,expected:x.votes,label:x.name+'：12月4日公告转述得票核对'});
       for(const c of checks){const key=JSON.stringify([c.year,c.office,c.county,c.kind]);if(!seen.has(key)){seen.add(key);add.push(c)}}
      }
      options.evidence={...options.evidence,verifiedChecks:[...previous,...add]};
     }
    }
   }catch{/* unavailable supplementary evidence must not be counted */}
  }
  if(office==='mayor'&&Number(snapshot.year)===2026&&services.fetcher&&options.evidence)try{const r=await services.fetcher(countyMayor2026ProofPath,{cache:'no-cache'});if(r.ok)options.evidence=appendCountyMayor2026ResultSource(snapshot,office,options.evidence,await r.json());}catch{/* partial original proof never promotes unread or conflicting scope */}
  // The published 2026 winner notices already contain the full roster. Compare
  // all elected rows by stable IDs, not the older partial text extraction.
  if(Number(snapshot.year)===2026&&['mayor','council','township'].includes(office)&&services.fetcher&&options.evidence){
   const report='assets/history-2026-winner-notices.json';
   try{
    const response=await services.fetcher(report,{cache:'no-cache'});
    if(response.ok){
     const r=await response.json(),ns=r.winnerNotices;
     if(r.schemaVersion!==1||r.year!==2026||!Array.isArray(ns)||ns.length!==61||new Set(ns.map(x=>x.office+'|'+x.county)).size!==61)throw Error('2026正式当选公告证据格式错误');
     const all=ns.flatMap(x=>x.winners||[]);
     if(all.length!==1145||new Set(all.map(x=>x.candidateId)).size!==1145)throw Error('2026正式当选名录重复或缺失');
     const previous=options.evidence.verifiedChecks||[],seen=new Set(previous.map(e=>JSON.stringify([e.year,e.office,e.county,e.kind]))),add=[];
     const canonical=v=>String(v??'').normalize('NFKC').replace(/\s+/g,'').replace(/[‧．.]/g,'·').replace(/’/g,"'").replace(/啓/g,'啟').replace(/吴/g,'吳');
     for(const x of ns.filter(x=>x.office===office)){
      if(!x.county||!x.pdfUrl||!/^https:\/\//.test(x.pdfUrl)||!/^[0-9a-f]{64}$/.test(x.sha256||'')||!x.winners.length)throw Error('2026公告来源错误');
      const expected=x.winners.map(w=>{
       if(!w.candidateId||!w.contestId||!w.name||!['男','女'].includes(w.gender)||!w.party||!Number.isSafeInteger(w.votes)||w.votes<0||!Number.isInteger(w.page)||w.page<1)throw Error('2026正式当选公告字段错误');
       return [w.contestId,w.candidateId,canonical(w.openingNameAsStored||w.name),w.party,w.gender,w.votes,true];
      }).sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:0);
      const c={year:2026,office,county:x.county,kind:'formal_winner_roster',expected,notice:{date:x.date,documentNumber:x.documentNumber,sha256:x.sha256,articleUrl:x.articleUrl},source:x.pdfUrl,report,label:'正式当选公告：全部当选人逐键核对',note:'当选名录非全部候选人票表；姓名原文及原库异文另存，不能替代全量来源、地理或边界核验。'};
      if(office==='township'&&x.county==='宜兰县'&&x.documentNumber==='宜選一字第1153150231號'){
       c.note+='大同乡原当选公告使用初开票；法院重计后当选人不变。';
       const amendment=snapshot.provenance?.datongCourtRecount20261207?.countyAmendment;
       if(amendment?.status==='winner-votes-corrected-only'&&amendment.replacesDocumentField===x.documentNumber){
        c.note+='县选委会12月14日仅更正赖正兰得票为1,934票；完整修订票表尚未取得。';
       }
      }
      if(office==='council'&&x.county==='台北市')c.note+='第2、8区用印原图与文字、当届公报名异文见 sources/history-expansion/research/2026-taipei-council-winner-name-variants/evidence.json；不改现行姓名。';
      const key=JSON.stringify([c.year,c.office,c.county,c.kind]);if(!seen.has(key)){seen.add(key);add.push(c)}
     }
     options.evidence={...options.evidence,verifiedChecks:[...previous,...add]};
    }
   }catch{/* unavailable or malformed supplementary proof is not counted */}
  }
  if(office==='council'&&Number(snapshot.year)===1994&&services.fetcher&&(snapshot.contests||[]).some(d=>d.election_id==='1994-council-counties'&&d.county_name==='花莲县')){
   const response=await services.fetcher(hualien1994WinnerProofPath,{cache:'no-cache'});
   if(!response.ok)throw Error('1994花莲县当选原件读取失败');
   options.evidence=appendHualien1994WinnerEvidence(snapshot,options.evidence,await response.json());
  }
  if(office==='council'&&services.local?.loadCouncilTownArchive){try{options.councilTown=await services.local.loadCouncilTownArchive(snapshot,services.fetcher)}catch(e){options.archiveError='待补齐或读取失败'}}
  if(office==='council'&&[1998,2002].includes(Number(snapshot.year))&&options.councilTown&&services.fetcher&&options.evidence){try{const response=await services.fetcher(pingtung1998and2002CouncilProofPath,{cache:'no-cache'});if(response.ok)options.evidence=appendPingtung1998and2002Council(snapshot,office,options.evidence,options.councilTown,await response.json());}catch{/* missing, conflicting or mismatched original scope cannot promote */}}
  if(services.fetcher&&Number(snapshot.year)===2022&&office==='council'&&options.evidence&&options.councilTown){try{const p=await services.fetcher(penghu2022CouncilTownPath,{cache:'no-cache'});if(p.ok)options.evidence=appendPenghu2022CouncilTown(snapshot,office,options.evidence,options.councilTown,await p.json());}catch{/* preserve prior scope */}}
  if(office==='council'&&Number(snapshot.year)===2018&&options.councilTown&&services.fetcher){try{const [p,q]=await Promise.all([kinmen2018ReplayPath,kinmen2018DirectReplayPath].map(path=>services.fetcher(path,{cache:'no-cache'})));if(p.ok&&q.ok)options.evidence=appendKinmen2018Replay(snapshot,office,options.evidence,options.councilTown,await p.json(),await q.json());}catch{/* missing or contradictory evidence never promotes */}}
  if(office==='council'&&Number(snapshot.year)===1998&&options.councilTown&&services.fetcher){try{const response=await services.fetcher(chiayi1998ProofPath,{cache:'no-cache'});if(response.ok)options.evidence=appendChiayi1998CouncilVerification(snapshot,options.evidence,options.councilTown,await response.json());}catch{/* unavailable, conflicting or out-of-scope evidence does not promote checks */}}
  if(office==='council'&&Number(snapshot.year)===2026&&services.fetcher){
   try{const fetcher=services.fetcher,response=await fetcher(districtNoticeFile,{cache:'no-cache'});if(response.ok)options.councilDistrictNotice=await response.json()}catch{/* supplemental evidence is optional */}
   if(options.councilTown)try{const response=await services.fetcher(penghu2026OriginalPath,{cache:'no-cache'});if(response.ok)options.evidence=appendPenghu2026Original(snapshot,options.evidence,options.councilTown,await response.json());}catch{/* unavailable or invalid evidence is not counted */}
   if(options.councilTown)try{const response=await services.fetcher(penghu2026CandidatePath,{cache:'no-cache'});if(response.ok)options.evidence=appendPenghu2026CandidateSource(snapshot,options.evidence,await response.json());}catch{/* unavailable or invalid candidate evidence never promotes source */}
   if(options.councilTown)try{const response=await services.fetcher(kinmen2026OriginalPath,{cache:'no-cache'});if(response.ok)options.evidence=appendKinmen2026Original(snapshot,options.evidence,options.councilTown,await response.json());}catch{/* unavailable or invalid evidence is not counted */}
   if(options.councilTown)try{const response=await services.fetcher(kinmen2026CandidatePath,{cache:'no-cache'});if(response.ok)options.evidence=appendKinmen2026CandidateSource(snapshot,options.evidence,await response.json());}catch{/* unavailable or invalid candidate evidence never promotes source */}
   if(options.councilTown)try{const response=await services.fetcher(lienchiang2026CandidatePath,{cache:'no-cache'});if(response.ok)options.evidence=appendLienchiang2026CandidateSource(snapshot,options.evidence,await response.json());}catch{/* unavailable or invalid candidate evidence never promotes source */}
   if(options.councilTown)try{const response=await services.fetcher(chiayi2026CandidatePath,{cache:'no-cache'});if(response.ok)options.evidence=appendChiayi2026CandidateSource(snapshot,options.evidence,await response.json());}catch{/* unavailable or invalid candidate evidence never promotes source */}
   if(options.councilTown)try{const response=await services.fetcher(chiayiCounty2026CandidatePath,{cache:'no-cache'});if(response.ok)options.evidence=appendChiayiCounty2026CandidateSource(snapshot,options.evidence,await response.json());}catch{/* unavailable or invalid candidate evidence never promotes source */}
   if(options.councilTown)try{const response=await services.fetcher(miaoli2026PublicResultsPath,{cache:'no-cache'});if(response.ok)options.evidence=appendMiaoli2026PublicResults(snapshot,options.evidence,await response.json());}catch{/* unavailable public source proof does not promote source */}
   if(options.councilTown)try{const response=await services.fetcher(keelung2026IncumbentPath,{cache:'no-cache'});if(response.ok)options.evidence=appendKeelung2026Incumbent(snapshot,options.evidence,await response.json());}catch{/* unavailable incumbent proof does not promote source */}
   if(options.councilTown)try{const response=await services.fetcher(keelung2026PublicResultsPath,{cache:'no-cache'});if(response.ok)options.evidence=appendKeelung2026PublicResults(snapshot,options.evidence,await response.json());}catch{/* unavailable public result proof does not promote source */}
   if(options.councilTown)try{const response=await services.fetcher(hsinchuCity2026CandidatePath,{cache:'no-cache'});if(response.ok)options.evidence=appendHsinchuCity2026CandidateSource(snapshot,options.evidence,await response.json());}catch{/* unavailable or invalid candidate evidence never promotes source */}
  }
  if(office==='legislative'&&Number(snapshot.year)===1998&&services.fetcher&&options.turnout&&options.evidence){try{const [p,q]=await Promise.all([lienchiang1998RegionalReplayPath,lienchiang1998RegionalOriginalPath].map(path=>services.fetcher(path,{cache:'no-cache'})));if(p.ok&&q.ok)options.evidence=appendLienchiang1998RegionalReplay(snapshot,office,options.evidence,options.turnout,await p.json(),await q.json());}catch{/* unavailable source or mismatch never promotes */}}
  if(office==='legislative'&&Number(snapshot.year)===1998&&services.fetcher){
   const response=await services.fetcher(eastGazettePath,{cache:'no-cache'});if(!response.ok)throw Error('花莲县志核验档案读取失败');
   const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null)).Converter({from:'t',to:'cn'});
   const checks=eastGazetteChecks(await response.json(),norm),previous=options.evidence?.verifiedChecks||[],keys=new Set(previous.map(e=>JSON.stringify([e.year,e.office,e.county,e.kind])));
   options.evidence={...options.evidence,verifiedChecks:[...previous,...checks.filter(e=>!keys.has(JSON.stringify([e.year,e.office,e.county,e.kind])))]};
  }
  if(office==='legislative'&&services.party){options.partyModel=services.party.build(snapshot.year,snapshot);options.nominationCount=services.party.nominationCount?.(snapshot.year)}
  return options;
 }

 // Geographic anomalies supplement field coverage; absence of a flag is not independent verification.
 function applyGeographicReport(result,year,office,report){
  if(!result||result.error)return result;
  const columns=report?.columns||[],idx=Object.fromEntries(columns.map((k,i)=>[k,i]));
  const readable=Array.isArray(report?.issues)&&['year','office','county','status','fields','district','note','source','electorate'].every(k=>Number.isInteger(idx[k]));
  const findings=readable?report.issues.filter(r=>Number(r[idx.year])===Number(year)&&r[idx.office]===office&&String(r[idx.fields]).startsWith('geographic_')).map(r=>({county:r[idx.county],district:r[idx.district],electorate:r[idx.electorate],status:r[idx.status],field:r[idx.fields],note:r[idx.note],source:r[idx.source]})):[];
  const scopedConflicts=readable&&Number.isInteger(idx.conflictScope)?report.issues.filter(r=>Number(r[idx.year])===Number(year)&&r[idx.office]===office&&r[idx.status]==='conflict'):null;
  const scopes=(report?.geographicCorrespondence?.scannedScopes||[]).filter(s=>Number(s.year)===Number(year)&&s.office===office);
  const key=c=>countyKey(defaultNorm(c),Number(year));
  const attach=(entry,all=false)=>{
   if(!entry)return entry;
   const subset=findings.filter(f=>all||key(f.county)===key(entry.county)),scanned=scopes.some(s=>all||key(s.county)===key(entry.county));
   const conflict=subset.some(f=>f.status==='conflict'),flag=conflict?'conflict':subset.length?'unverified':scanned?'screened':readable?'not_scanned':'unavailable';
   const confirmed=(report?.geographicCorrespondence?.externalMatches||[]).filter(m=>m.status==='matches_external_profile'&&Number(m.year)===Number(year)&&m.office===office&&(all||key(m.county)===key(entry.county)));
   const out={...entry,geographicCorrespondence:{status:flag,findings:subset,confirmations:confirmed,revision:report?.revision||null}};
   if(!['na','error'].includes(entry.status)){
    if(conflict){out.status='conflict';out.verificationStatus='conflict';if(subset.some(f=>['geographic_parent_child_totals','geographic_duplicate_profile','geographic_scope_mismatch'].includes(f.field)))out.dataStatus='conflict'}
    else if(subset.length){if(entry.verificationStatus==='verified')out.verificationStatus='partial';if(entry.status==='recorded')out.status='partial_verified'}
   }
   if(scopedConflicts){const rows=scopedConflicts.filter(r=>all||key(r[idx.county])===key(entry.county));out.conflictBreakdown={core:rows.filter(r=>r[idx.conflictScope]==='core').length,ancillary:rows.filter(r=>r[idx.conflictScope]==='ancillary').length};out.conflictScope=out.conflictBreakdown.core?'core':out.conflictBreakdown.ancillary?'ancillary':out.status==='conflict'?'unclassified':null;}
   return out;
  };
  return {...result,all:attach(result.all,true),counties:(result.counties||[]).map(e=>attach(e))};
 }
  // Same county/year matrix and independent collection/verification axes.
 function byElectionMatrix(report,manifest,office){
  const originals=new Map((manifest.contests||[]).map(c=>[c.id,c]));
  const records=(report.records||[]).filter(r=>r.office===office),years=[...new Set(records.map(r=>r.year))].sort((a,b)=>a-b);
  const key=r=>countyKey(defaultNorm(r.county).replaceAll('義','义'),r.date<'2010-12-25'&&r.year===2010?2009:r.year);
  const metric=(group,label,complete,total)=>({group,label,complete,total});
  function entry(rows,county){
   const tickets=rows.filter(r=>r.tickets==='verified'),town=rows.filter(r=>r.town!=='na'),candidates=tickets.reduce((n,r)=>n+r.number.expected,0);
   const measure=k=>tickets.reduce((n,r)=>n+r[k].checked,0);
   const partialEvidence=rows.some(r=>r.partialRoster?.count>0||r.partialTurnout||r.citywideSummary),missing=tickets.length===0&&!partialEvidence,coreGap=tickets.length<rows.length||['number','party','gender','incumbent'].some(k=>measure(k)<candidates);
   const otherGap=rows.some(r=>r.turnout!=='verified'||r.town==='pending');
   const electorateConflicts=rows.filter(r=>r.electorateConflict),conflicts=rows.filter(r=>{const c=originals.get(r.id);return r.electorateConflict||(Array.isArray(c?.source_conflicts)&&c.source_conflicts.length>0)});
   const verified=rows.some(r=>r.tickets==='verified'||r.turnout==='verified'||r.town==='verified'),sourcePending=rows.some(r=>r.sourceReview==='pending');
   const originalChecked=rows.length>0&&rows.every(r=>{const a=originals.get(r.id)?.original_core_audit;return typeof a?.report==='string'&&a.report.startsWith('sources/')&&!r.partialRoster&&r.tickets==='verified'&&r.turnout==='verified'&&r.town!=='pending'&&r.sourceReview!=='pending'});
   const metrics=[metric('coverage','已确认补选场次',rows.length,null),metric('coverage','已收录完整票表候选人',candidates,null),metric('core','选区候选人票表',tickets.length,rows.length)];
   if(candidates>0)for(const [f,label] of [['number','候选人号次'],['party','候选人政党'],['gender','候选人性别'],['incumbent','选举时现任（补缺席位）']])metrics.push(metric('identity',label,measure(f),candidates));
   metrics.push(metric('statistics','投票概况',rows.filter(r=>r.turnout==='verified').length,rows.length));
   const citywide=rows.filter(r=>r.citywideSummary);
   if(citywide.length)metrics.push(metric('statistics','全市四项统计（另计，不替代选区统计）',citywide.filter(r=>r.citywideSummary.complete).length,citywide.length));
   if(town.length)metrics.push(metric('geography','分乡镇市区完整明细',town.filter(r=>r.town==='verified').length,town.length));
   if(electorateConflicts.length)metrics.push(metric('geography','有分母冲突但已对账的分乡镇得票笔数',electorateConflicts.reduce((n,r)=>n+r.partialTownVoteRecords,0),null));
   const levelMetrics=[],actual=rows.map(r=>originals.get(r.id)).filter(Boolean);
   if(actual.length){
    const audit=(group,key,label,list,test)=>levelMetrics.push({group,key,label,complete:list.filter(test).length,total:list.length||null});
    const people=actual.flatMap(c=>c.candidates||[]),towns=actual.flatMap(c=>c.town_results||[]);
    audit('core','seats','应选席次',actual,c=>valid(c.seats)&&c.seats>0);
    audit('core','winner_count','当选人数与席次',actual,c=>c.seats>0&&c.candidates?.length&&c.candidates.every(a=>typeof a.elected==='boolean')&&c.candidates.filter(a=>a.elected).length===c.seats);
    audit('core','valid_reconcile','候选人票数与有效票对账',actual,c=>c.candidates?.length&&c.candidates.every(a=>valid(a.votes))&&c.candidates.reduce((s,a)=>s+a.votes,0)===c.turnout?.valid);
    audit('core','name','候选人姓名',people,c=>c.name?.trim());
    audit('core','votes','候选人得票',people,c=>valid(c.votes));
    audit('core','elected','当选标记',people,c=>typeof c.elected==='boolean');
    for(const [i,k] of ['electorate','ballots','valid','invalid'].entries())audit('statistics',k,Object.values(fields)[i],actual,c=>valid(c.turnout?.[k]));
    if(towns.length)audit('geography','town_statistics','分乡镇市区投票统计',towns,t=>['electorate','ballots','valid','invalid'].every(k=>valid(t.turnout?.[k])));
   }
   return {county,levelMetrics,byElection:true,byRecords:rows,contests:rows.length,candidates,townRows:rows.reduce((n,r)=>n+r.towns,0),metrics,
    status:conflicts.length?'conflict':missing?'missing':coreGap||otherGap?'partial':sourcePending?'partial_verified':verified?'core':'unknown',
    dataStatus:electorateConflicts.length?'conflict':missing?'missing':coreGap||otherGap?'partial':'core_complete',verificationStatus:conflicts.length?'conflict':originalChecked&&!coreGap&&!otherGap?'contest_verified':verified||partialEvidence?'partial':'unverified',
    sourceState:conflicts.length?'conflict':sourcePending||partialEvidence&&!verified?'partial_verified':originalChecked?'verified':verified?'archive_checked':'unverified',rosterVerified:originalChecked&&!conflicts.length,
    verificationReports:[...new Set(rows.map(r=>originals.get(r.id)?.original_core_audit?.report).filter(Boolean))],
    coverageNotes:['已确认 '+rows.length+' 场；完整历史目录应有总量待核，不显示为100%。','字段比例仅针对已收录候选人；同年同区多次补选逐场保留。','补选现任仅指本次补缺席位；乡镇市区长本级结果不重复计入分乡镇明细。',...(rows.some(r=>r.partialRoster)?['另有 '+rows.filter(r=>r.partialRoster).length+' 场部分名录，已收录 '+rows.reduce((n,r)=>n+(r.partialRoster?.count||0),0)+' 人，其中确认当选 '+rows.reduce((n,r)=>n+(r.partialRoster?.knownWinners||0),0)+' 人；不计入完整票表。']:[]),...(rows.some(r=>r.partialTurnout)?['另有 '+rows.filter(r=>r.partialTurnout).length+' 场已收录部分投票统计，仍待完整原表。']:[]),...(sourcePending?['部分票表仍需官方原表核验。']:[]),...(conflicts.length?['存在已记录的来源差异，不覆盖原票数。']:[]),...electorateConflicts.map(r=>r.county+' '+r.date+'：县选举人数原印 '+r.electorateConflict.countyAsPrinted.toLocaleString('zh-CN')+'，各乡镇合计 '+r.electorateConflict.townSum.toLocaleString('zh-CN')+'；保留差异，不采用任一总分母。已对账的 '+r.partialTownVoteRecords+' 笔乡镇候选人票单列。')]};
  }
  return {years,results:years.map(year=>{const rows=records.filter(r=>r.year===year),groups=new Map();for(const r of rows){const k=key(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}return {byElection:true,all:entry(rows,'全部地区'),counties:[...groups].map(([county,part])=>entry(part,county))}})};
 }
 // Shared expansion loader: browser and generated audit consume the same reviewed sources.

const assembly1996NanganPartialPath='sources/history-expansion/research/lienchiang-1996-1998-contemporary-returns/nangan-plains-candidate.json';
function appendAssembly1996NanganPartial(out,p,regional,minority,norm=defaultNorm){
 const fail=()=>{throw Error('1996连江南竿平地单格凭证不符')};
 const county=out?.counties?.find(e=>e.county===countyKey(norm('連江縣'),1996)),d=regional?.districts?.find(x=>x.code==='03|023|01'),t=d?.towns?.find(x=>x.code==='03|023|01|001|0000'),b=minority?.ballots?.find(x=>x.ballot==='plains'),c=b?.candidates?.find(x=>x.number===1),q=p?.proposal,s=p?.evidence;
 if(out?.office!=='national-assembly'||out.year!==1996||!county||!out.all||p?.schemaVersion!==1||p.status!=='table-only-candidate-not-imported'||p.taskId!=='228c56abb239535b7875f0e0'||p.date!=='1996-03-23'||p.office!==out.office||p.ballot!=='plains'||p.county!=='連江縣'||p.town!=='南竿鄉'||d?.county!==p.county||t?.town!==p.town||regional.date!==p.date||minority.date!==p.date||b?.candidates?.length!==7||c?.name!=='廖國棟'||c.votes!==23108||c.number!==q?.number||c.name!==q.name||q.candidateId!=='national-assembly:1996:plains:plains:1'||q.scope!=='one candidate vote cell; research archive table only'||q.currentTownObservation!==null||q.printedTownSubtotal!==1||JSON.stringify(q.stationControls)!==JSON.stringify([{station:'0001',votes:1},{station:'0002',votes:0}])||s?.url!=='https://client.matsu.idv.tw/literature/matsunews/1996_03.pdf#page=47'||s.sha256!=='a8a73eade5715c6b12ebfe2d923f1c83c37cc14e3646ef95eed7db1cb5568a0f'||s.pdfPage!==47||s.printedPage!==2||s.tier!=='contemporary-newspaper-tally-not-signed-return'||p.preserve?.nationalVotes!==c.votes||['otherTownVotes','countyVotes','townStatistics','countyStatistics','newSeat'].some(k=>p.preserve[k]!==null)||[county,out.all].some(e=>e.verificationReports?.includes(assembly1996NanganPartialPath)))fail();
 const note='1996年3月《马祖日报》南竿平地第1号廖国栋两所原印1、0票，乡小计1票；仅此候选人单格可核，其他乡栏空白不当作零，不形成完整乡级或县级票表，不着色、不推统计或地方席次，法定全区得票不改。';
 county.partialMinorityCandidateTownReturns={ballot:'plains',town:p.town,source:assembly1996NanganPartialPath,candidate:{number:q.number,name:q.name,votes:q.printedTownSubtotal},knownFields:1,expectedFields:7,missingFields:6,mapRenderable:false,countyVotes:null,townStatistics:null,countyStatistics:null};
 for(const e of [out.all,county])addArchiveReview(e,[{group:'geography',label:'连江南竿平地地方候选票（同期原印部分格）',complete:1,total:7}],note,[assembly1996NanganPartialPath],e===county?{title:'1996连江南竿平地代表地方票（仅原表单格）',headers:['乡镇','号次','候选人','原印得票'],rows:[[norm(p.town),q.number,norm(q.name),q.printedTownSubtotal]],links:[['马祖日报印刷第2页',s.url]]}:null);
 return out;
}
const assemblyKaohsiungCityReturnsPath='sources/history-expansion/research/1991-1996-assembly-kaohsiung-city-returns/evidence.json';
const assembly1991LienchiangPath="sources/history-expansion/research/1991-lienchiang-assembly-local-returns/evidence.json";
function appendAssembly1991Lienchiang(out,p,stage,norm=defaultNorm){
 const bad=()=>{throw Error('1991连江分乡票表凭据不符')},county=out.counties.find(x=>x.county===countyKey(norm('連江縣'),1991)),s=stage?.districts?.find(d=>d.county==='連江縣'&&d.ballot==='regional'),ts=p?.towns,st=p?.stations,cols=p?.candidateColumnOrder,ct=p?.county;
 const names=['南竿鄉','北竿鄉','莒光鄉','東引鄉'],voterCounts=[1727,670,316,449],voterSource=p?.registeredVoterSource,counts=[6,4,2,1],votes=[[854,256,223],[117,347,33],[107,101,34],[198,126,19]],iscount=x=>Number.isSafeInteger(x)&&x>=0;
 if(out.office!=='national-assembly'||out.year!==1991||!county||!s||s.townReturns!==null||county.assembly1991LienchiangLocalReturns||p?.schemaVersion!==1||p.contest?.date!=='1991-12-21'||p.contest.county!=='連江縣'||p.contest.ballot!=='regional'||p.contest.office!=='national-assembly'||p.contest.seats!==2||p.source?.sha256!=='f89b332b4a4944d1aef64264a5ee0b2e285c1ce5785d177fb39bf9a9709e9890'||ts?.length!==4||st?.length!==13||cols?.length!==3||JSON.stringify(cols.map(c=>c.number))!=='[2,3,1]'||new Set(st.map(x=>x.asPrintedScope)).size!==13)bad();
 if(voterSource?.grade!=='contemporary_secondary'||voterSource.pdfPage!==45||voterSource.printedPage!==2||voterSource.originalTownTotalVerified!==true||voterSource.officialTownTotalVerified!==false||JSON.stringify(voterSource.originalPrintedTownElectorates)!=='[1727,670,316,449]'||voterSource.previousReview?.heldTown!=='莒光鄉'||voterSource.juguangPrintedElectorate!==316||voterSource.sha256!==p.source.sha256||voterSource.url!==p.source.url.replace(/#page=43$/,'#page=45'))bad();
 for(const [i,t] of ts.entries()){
  const rows=st.filter(x=>x.town===t.town);
  if(t.town!==names[i]||rows.length!==counts[i]||JSON.stringify(t.candidateVotes)!==JSON.stringify(votes[i])||t.candidateVotes.some((x,j)=>x!==rows.reduce((n,r)=>n+r.candidateVotes[j],0))||t.validVotes!==t.candidateVotes.reduce((n,v)=>n+v,0)||t.registeredVoters!==voterCounts[i]||[t.ballotsCast,t.invalidVotes].some(v=>v!==null))bad();
 }
 let derived=0;
 for(const r of st){if(r.rawCandidateVotes?.length!==3||r.candidateVotes?.length!==3||r.candidateVotes.some(v=>!iscount(v)))bad();for(let j=0;j<3;j++){if(r.rawCandidateVotes[j]===null){if(r.asPrintedScope!=='橋仔'||r.town!=='北竿鄉'||j!==2||r.candidateVotes[j]!==0)bad();derived++;}else if(r.rawCandidateVotes[j]!==r.candidateVotes[j])bad();}}
 if(derived!==1||p.borrowedOrDerived?.length!==1||p.borrowedOrDerived[0].raw!==null||p.borrowedOrDerived[0].value!==0||ct.validVotes!==2415||ct.ballotsCast!==2445||ct.invalidVotes!==30||ct.registeredVoters!==3162||ct.validVotes+ct.invalidVotes!==ct.ballotsCast||ct.turnoutPrintedPct!==77.33||Number((100*ct.ballotsCast/ct.registeredVoters).toFixed(2))!==77.32)bad();
 for(const [i,c] of cols.entries()){const r=s.candidates.find(x=>x.number===c.number&&x.name===c.name);if(!r||r.votes!==ct.candidateVotes[i]||r.votes!==ts.reduce((n,t)=>n+t.candidateVotes[i],0))bad();}
 if(['registered_voters','ballots_cast','valid_votes','invalid_votes'].some((k,i)=>s.statistics[k]!==[ct.registeredVoters,ct.ballotsCast,ct.validVotes,ct.invalidVotes][i]))bad();
 const extra=voterSource.derivedArchiveJuguang;
 if(extra&&(
  extra.method!=='sum_of_two_as_printed_subarea_electorates'||JSON.stringify(extra.sourcePages)!=='[45,43]'||
  JSON.stringify(extra.componentRows)!=='[["西莒",178],["東莒",138]]'||
  JSON.stringify(st.filter(x=>x.town==='莒光鄉').map(x=>x.asPrintedScope))!=='["西莒","東莒"]'||
  extra.total!==extra.componentRows.reduce((sum,row)=>sum+row[1],0)||extra.officialTownTotalVerified!==false
 ))bad();
 const note='1991连江四乡12格候选票、13所39格（38原报转录＋桥仔1格闭合推导0），均回加至现行县级三人票。县志独立支持县级得票及当选；同期报纸原页已独立复核，仍作为同期来源档案，不升格为正式分乡票表，不增加县级候选人数或席次。县级报道投票率77.33%，按人数复算77.32%，原值并存。12月23日同期报道原页高分辨率复阅确认四乡原印选举人数，莒光316与东西莒178、138及县级3162独立闭合，不以县级差额回填。四乡分乡实投原报合计2,475，与县级2,445不符，分乡实投及无效票继续留空。'+(extra?' 西莒、东莒原报分别列178、138位选举人；乡印316，仍为同期报道，非签章官方原表。':'');
 const metrics=[{group:'geography',label:'连江分乡候选票（同期报纸原页已复核）',complete:12,total:12},{group:'geography',label:'连江投开票所票格（38转录＋1推导）',complete:39,total:39},{group:'statistics',label:'连江分乡有效票（逐人票和）',complete:4,total:4},{group:'statistics',label:'连江分乡选举人数（同期报道）',complete:4,total:4},{group:'statistics',label:'连江分乡实投及无效票',complete:0,total:8}];
 for(const e of [county,out.all])addArchiveReview(e,metrics,note,[assembly1991LienchiangPath,'sources/history-expansion/research/1991-lienchiang-assembly-local-returns/newspaper-replay.json'],e===county?{title:'1991连江四乡候选人得票（同期报纸原页）',headers:['乡镇',...cols.map(c=>norm(c.name)),'有效票（票和）','选举人数（同期报道）'],rows:ts.map(t=>[norm(t.town),...t.candidateVotes,t.validVotes,t.registeredVoters??(t.town==='莒光鄉'&&extra?extra.total+'（原报东西莒相加，待官方核对）':'待核')]),links:[['候选票来源：同期马祖日报第2版',p.source.url],['选举人数来源：12月23日马祖日报第2版',voterSource.url],['县志公开转录','https://board.matsu.idv.tw/board_view.php?board=142&link=69967&pid=69967&start=14']]}:null);
 county.assembly1991LienchiangLocalReturns={status:'secondary-primary-pending',sourceReplayStatus:'contemporary-newspaper-original-page-verified',towns:ts,stations:st,source:p.source,registeredVoterSource:voterSource,derived:p.borrowedOrDerived};return out;
}

const assembly1991TaipeiTurnoutPath='sources/history-expansion/research/1991-assembly-taipei-city-d1-d3-bulletins/regional-turnout.json';
function appendAssembly1991TaipeiTurnout(result,proof,stage,bulletinRecords,norm){
 const city=result.counties.find(row=>row.county===countyKey(norm('臺北市'),1991));
 const fail=()=>{throw Error('1991台北市区域投票统计原表对账失败');};
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 const counts=['population','registered_candidates_male','registered_candidates_female','elected_male','elected_female'];
 const districts=proof?.districts;
 const source=proof?.source;
 const total=proof?.regionalTotal;
 const sum=(rows,read)=>rows.reduce((n,row)=>n+read(row),0);
 const valid=row=>[...fields,...counts].every(key=>Number.isSafeInteger(row[key])&&row[key]>=0)&&
  row.registered_voters>=row.ballots_cast&&row.ballots_cast===row.valid_votes+row.invalid_votes&&
  Number((100*row.ballots_cast/row.registered_voters).toFixed(2))===row.published_turnout_pct;
 if(!city||proof?.office!==result.office||proof.year!==result.year||proof.electionDate!==stage?.date||
    proof.county!=='臺北市'||proof.ballot!=='regional'||districts?.length!==3||
    source?.pdfPage!==278||source.printedPage!==264||source.reproductionOf?.page!==797||
    !/^[a-f0-9]{64}$/.test(source.sha256)||!total||!valid(total))fail();
 for(const [i,row] of districts.entries()){
  const district=stage.districts.find(d=>d.county===proof.county&&d.ballot==='regional'&&d.number===row.number);
  const registered=bulletinRecords.get(row.number);
  if(row.number!==i+1||!district||district.officialStatisticsSource!==assembly1991TaipeiTurnoutPath||
     district.officialStatisticsStatus!=='verified-city-gazette-reproduction'||!valid(row)||
     fields.some(key=>row[key]!==district.statistics[key])||
     sum(district.candidates,c=>c.votes)!==row.valid_votes||
     sum(district.candidates,c=>Number(c.elected))!==row.elected_male+row.elected_female||
     registered?.length!==row.registered_candidates_male+row.registered_candidates_female||
     registered.filter(c=>c.gender==='女').length!==row.registered_candidates_female||
     !exactIds(row.townScopeAsPrinted,new Set(district.reportedTownScope)))fail();
 }
 if([...fields,...counts].some(key=>sum(districts,d=>d[key])!==total[key]))fail();
 const note='《续修台北市志》印264页转录台北市选委会实录第797页，台北市三个区域选区四项投票统计逐项一致。区域合计选举人数1,788,330、实投1,085,836、有效1,065,155、无效20,681；区域口径只含这三个选区。逐人正式计票清册及分区下辖行政区投票数据待核。';
 for(const entry of [city,result.all]){
  const metric=entry.metrics.find(row=>row.label==='区域选区投票统计');
  if(!metric||metric.complete+districts.length>metric.total)fail();
  metric.complete+=districts.length;
  addArchiveReview(entry,[],note,[assembly1991TaipeiTurnoutPath],entry===city?{
   title:'1991台北市区域选区投票统计',
   headers:['选区','选举人数','实投','有效票','无效票','投票率'],
   rows:[...districts.map(row=>['第'+row.number+'选区',...fields.map(key=>row[key]),row.published_turnout_pct.toFixed(2)+'%']),
    ['台北市区域合计',...fields.map(key=>total[key]),total.published_turnout_pct.toFixed(2)+'%']],
   links:[['《续修台北市志》印264页',source.url]]
  }:null);
 }
}

function appendAssemblyKaohsiungCityReturns(out,proof,stage,norm=defaultNorm){
 const fail=()=>{throw Error('原高雄市代表原表核验失败')},year=out.year,ds=stage?.districts?.filter(d=>d.county==='高雄市'),city=out.counties.find(x=>x.county===countyKey(norm('高雄市'),year)),p=proof?.turnout1991,fs=proof?.turnoutFields;
 if(out.office!=='national-assembly'||![1991,1996].includes(year)||stage?.year!==year||ds?.length!==2||!city||proof?.dates?.[year]!==stage.date||fs?.join()!=='registered_voters,ballots_cast,valid_votes,invalid_votes,received_not_cast'||Object.values(proof.sources).filter(x=>x.sha256).some(x=>!/^[a-f0-9]{64}$/.test(x.sha256)))fail();
 const metric=(group,label,complete,total)=>({group,label,complete,total}),sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
 if(year===1991){
  if(Object.values(p).some(v=>v.length!==5||v.some(x=>!Number.isSafeInteger(x)||x<0)||v[1]!==v[2]+v[3]||v[1]+v[4]>v[0])||p.regional1.some((x,i)=>x+p.regional2[i]!==p.regionalTotal[i])||p.plainsCityOnly.some((x,i)=>x+p.mountainCityOnly[i]!==p.minorityTotalCityOnly[i]))fail();
  for(let i=1;i<=2;i++){const d=ds.find(x=>x.number===i);if(!d||fs.slice(0,4).some((f,n)=>d.statistics[f]!==p['regional'+i][n])||JSON.stringify(d.reportedTownScope)!==JSON.stringify(proof.regionalAreaMembership1991[i])||sum(d.candidates,c=>c.votes)!==d.statistics.valid_votes)fail();}
  const conflict=proof.conflicts?.[0],c=ds.find(x=>x.number===1).candidates.find(x=>x.number===1);
  if(conflict?.cityElectionHistoryRaw!==35155||conflict.centralNotice!==39155||c.votes!==39155||conflict.districtRawCandidateSum+4000!==conflict.districtPublishedValidVotes||sum(ds,d=>d.candidates.length)!==30||sum(ds,d=>d.candidates.filter(c=>c.elected).length)!==14)fail();
  const note='1991原高雄市两区四项投票统计及11行政区文字范围与选举史原表一致；30候选票中29格一致，黄丁全原印35,155与正式公告39,155异文，保留正式值，14当选标记一致。另补平地、山地少数民族市内四项投票统计，不分配当地席次或推算分区票；文字范围不等于矢量。';
  for(const x of [city,out.all]){const m=x.metrics.find(m=>m.label==='区域选区投票统计');if(!m||m.complete+2>m.total)fail();m.complete+=2;addArchiveReview(x,[metric('statistics','原高雄市少数民族市级四项投票统计',2,2),metric('geography','原高雄市当届文字选区范围',2,2)],note,[assemblyKaohsiungCityReturnsPath],x===city?{title:'1991原高雄市少数民族市内统计（非独立席次）',...minorityVotingSummary(p),links:[['高雄市选举史印刷134页',proof.sources.city_1991.url+'#page=1']]}:null);}
  city.assemblyKaohsiungCityMinorityStatistics=[{electorate:'plains',...Object.fromEntries(fs.map((f,i)=>[f,p.plainsCityOnly[i]]))},{electorate:'mountain',...Object.fromEntries(fs.map((f,i)=>[f,p.mountainCityOnly[i]]))}];
 }else{
  const q=proof['1996LegalSeats'];if(q?.district1!==8||q.district2!==7||q.cityTotal!==15||q.womenReservedSeats!==1||ds.find(d=>d.code==='02|000|01')?.seats!==8||ds.find(d=>d.code==='02|000|02')?.seats!==7||sum(ds,d=>d.candidates.length)!==29||sum(ds,d=>d.candidates.filter(c=>c.elected).length)!==15)fail();
  for(const x of [city,out.all])addArchiveReview(x,[metric('statistics','原高雄市两区共享妇女保障名额原表',1,1)],'1996原高雄市两区8、7席，全市15席共用1名妇女保障名额；29候选票及15当选标记一致，个人现任冲突仍保留。',[assemblyKaohsiungCityReturnsPath]);
  city.assemblyKaohsiungCitySharedWomenQuota={seats:15,womenReservedSeats:1,scope:'两区共用'};
 }
 return out;
}
const assemblyHsinchuLocalPath='sources/history-expansion/research/1991-1996-assembly-hsinchu-city/integrated-reporting.json';
const assemblyHsinchu1996NamePath='sources/history-expansion/research/1991-1996-assembly-hsinchu-city/1996-mountain-name-adjudication.json';
function appendAssemblyHsinchuLocalReview(out,p,regional,minority,norm=defaultNorm,proof=null){
 const bad=()=>{throw Error('新竹市代表地方报告档案不符')},sum=xs=>xs.reduce((a,b)=>a+b,0),year=out.year,city=out.counties.find(x=>x.county===countyKey(norm('新竹市'),year));
 if(!city||p.sourcePR!==99||p.acceptedVotes?.length!==38||p.acceptedStatistics?.length!==27||p.held?.length!==2||p.originalImagesReopenedByReviewer!==false||p.source?.scans?.length!==9)bad();
 const vs=p.acceptedVotes.filter(x=>x.year===year),ss=p.acceptedStatistics.filter(x=>x.year===year),rs=regional?.districts?.find(x=>x.county==='新竹市');
 if(year===1991){if(!rs||rs.townReturns!==null||vs.length!==27||ss.length!==19)bad();for(const c of rs.candidates)if(sum(vs.filter(x=>x.ballot==='regional'&&x.number===c.number).map(x=>x.acceptedValue))!==c.votes)bad();}
 else if(year!==1996||vs.length!==11||ss.length!==8)bad();
 let resolvedVariant=null;
 if(year===1996){
  const held=p.held.filter(x=>x.year===1996),g=(minority.districts||minority.ballots).find(x=>x.ballot==='mountain'),names=['林益陸','吳文明','華阿水','李繼生','馮寶成'];
  const v=held[0],others=vs.filter(x=>x.ballot==='mountain');
  if(proof?.schemaVersion!==1||proof.year!==1996||proof.county!=='新竹市'||proof.ballot!=='mountain'||proof.number!==1||proof.originalName!=='林益隆'||proof.adoptedName!==names[0]||proof.votes!==77||proof.printedPage!==851||proof.table!=='4-13'||proof.nationalVotes!==19973||JSON.stringify(proof.roster)!==JSON.stringify(names)||!proof.sources?.some(x=>x.url==='https://web.cec.gov.tw/api/file/c84f2ed2-5cdb-434c-ad88-847941e3e579.pdf#page=1')||held.length!==1||v.ballot!=='mountain'||v.number!==1||v.name!==proof.originalName||v.baselineName!==proof.adoptedName||v.value!==77||v.page!==851||v.table!=='4-13'||v.status!=='hold_name_variant'||g?.candidates?.length!==5||g.candidates.some((x,i)=>x.number!==i+1||x.name!==names[i])||g.candidates[0].votes!==19973||others.length!==4||new Set(others.map(x=>x.number)).size!==4||others.some(x=>x.number<2||x.number>5||x.name!==names[x.number-1]||x.baselineName!==x.name))bad();
  resolvedVariant={...v,adoptedName:proof.adoptedName,evidenceReport:assemblyHsinchu1996NamePath};
  vs.push({...v,name:proof.adoptedName,originalName:v.name,acceptedValue:v.value,status:'secondary-reporting-identity-resolved',decision:'按当届公报唯一号次及完整名单裁定姓名归属',evidenceReport:assemblyHsinchu1996NamePath});
  vs.sort((a,b)=>a.ballot.localeCompare(b.ballot)||a.number-b.number);
 }
 for(const v of vs){const g=v.ballot==='regional'?rs:(minority.districts||minority.ballots).find(x=>x.ballot===v.ballot),c=g?.candidates?.find(x=>x.number===v.number);if(!c||c.name!==v.baselineName||!Number.isSafeInteger(v.acceptedValue)||v.acceptedValue<0||v.acceptedValue>c.votes)bad();}
 for(const s of ss)if(!Number.isSafeInteger(s.value)||s.value<0)bad();
 const note=year===1991?'市志地方报告新增27格候选票及19项统计；区域三区逐人回加与既有市级票一致。郭方修北区及香山区采用市志正文6839、3269并保留表格异文；香山有效票原印20643、算术20634，未裁定正式值。':'市志少数民族市级候选票12格及8项选举人数；山地1号77票按当届公报及其他四名候选人号次姓名逐键对应，归入林益陸，保留市志原印林益隆；市级有效、实投及无效票不推定。';
 const replay=p.independent20261223,independent=year===1991&&replay?.year===1991&&replay.ballot==='regional'&&JSON.stringify(replay.reviewedPages)==='[843,844,845]'&&JSON.stringify(replay.sha256)==="[\"1a4b44c53ba261280e66b3646cf01421994cb2f6ffb4ff28a73cf5d200b17380\",\"12144969de75ba4ef2b2b4239f9aaf5ad2bd23c55dcdb2324d9fce96c223e452\",\"594f19e1c6cd1fa65e870ce236307e3274c7caf279b0f9fdd5c6a60853dcc4e5\"]"&&replay.exactElectionDayBoundary===false;
 const caveat=independent?' 地方志843–845区域票原页已独立复阅；非当届签章实录，不增加席次或认证精确历史边界。':' 仅地方志转录，非当届签章实录；主聊天已确认馆藏入口但未能重阅扫描，不增加席次或认证正式分乡票表。';
 const metrics=[{group:'geography',label:'新竹市地方候选票（市志转录待原表）',complete:vs.length,total:vs.length},{group:'statistics',label:'新竹市地方统计（市志转录待原表）',complete:ss.length,total:ss.length+(year===1991?1:0)}];
 for(const e of [city,out.all])addArchiveReview(e,metrics,note+caveat,year===1996?[assemblyHsinchuLocalPath,assemblyHsinchu1996NamePath]:[assemblyHsinchuLocalPath],e===city?{title:year+'新竹市地方候选票（待原表复核）',headers:['票种','报告地区','参考号次','姓名','原印票数','采用票数','页码'],rows:vs.map(x=>[x.ballot,norm(x.town||'新竹市'),x.number,norm(x.name),x.value,x.acceptedValue,x.page]),links:[['新竹市志馆藏',p.source.url]]}:null);
 addArchiveReview(city,[],note+caveat,[assemblyHsinchuLocalPath],{title:year+'新竹市地方投票统计（待原表复核）',headers:['票种','报告地区','统计项','人数／票数','页码'],rows:ss.map(x=>[x.ballot,norm(x.town||'新竹市'),x.field,x.value,x.page]),links:[['新竹市志馆藏',p.source.url]]});
 city.assemblyHsinchuLocalReporting={status:p.status,votes:vs,statistics:ss,held:p.held.filter(x=>x.year===year&&!resolvedVariant),resolvedVariants:resolvedVariant?[resolvedVariant]:[]};return out;
}
const penghu1991PartialTownPath='reports/research-handoffs/20261223-penghu1991-partial-town-candidates.json';
function appendPenghu1991PartialTown(out,p,stage,norm=defaultNorm){
 const fail=()=>{throw Error('1991澎湖部分分乡原印票核验失败')},expected=[["馬公市",3767,8982],["湖西鄉",803,2394],["白沙鄉",346,1640],["西嶼鄉",471,1101],["望安鄉",115,580],["七美鄉",96,504]],rows=[[1,"馬公市",8,49],[2,"馬公市",44,129],[3,"馬公市",109,201],[4,"馬公市",118,181],[5,"馬公市",143,242],[6,"馬公市",231,345],[7,"馬公市",104,210],[8,"馬公市",151,217],[9,"馬公市",107,194],[10,"馬公市",88,253],[11,"馬公市",41,158],[12,"馬公市",66,209],[13,"馬公市",106,368],[14,"馬公市",238,265],[15,"馬公市",208,206],[16,"馬公市",123,247],[17,"馬公市",122,231],[18,"馬公市",164,189],[19,"馬公市",88,265],[20,"馬公市",137,294],[21,"馬公市",113,239],[22,"馬公市",79,210],[23,"馬公市",65,140],[24,"馬公市",155,298],[25,"馬公市",93,370],[26,"馬公市",8,41],[27,"馬公市",60,123],[28,"馬公市",81,188],[29,"馬公市",21,114],[30,"馬公市",81,337],[31,"馬公市",31,165],[32,"馬公市",49,153],[33,"馬公市",46,193],[34,"馬公市",10,83],[35,"馬公市",107,212],[36,"馬公市",78,193],[37,"馬公市",149,411],[38,"馬公市",11,76],[39,"馬公市",27,99],[40,"馬公市",23,402],[41,"馬公市",60,314],[42,"馬公市",18,137],[43,"馬公市",6,31],[44,"湖西鄉",91,275],[45,"湖西鄉",12,87],[46,"湖西鄉",17,72],[47,"湖西鄉",8,101],[48,"湖西鄉",22,112],[49,"湖西鄉",11,59],[50,"湖西鄉",40,104],[51,"湖西鄉",36,219],[52,"湖西鄉",31,127],[53,"湖西鄉",6,7],[54,"湖西鄉",51,169],[55,"湖西鄉",9,46],[56,"湖西鄉",18,87],[57,"湖西鄉",16,53],[58,"湖西鄉",3,36],[59,"湖西鄉",9,74],[60,"湖西鄉",9,28],[61,"湖西鄉",21,151],[62,"湖西鄉",72,132],[63,"湖西鄉",95,111],[64,"湖西鄉",194,264],[65,"湖西鄉",32,80],[66,"白沙鄉",28,57],[67,"白沙鄉",52,166],[68,"白沙鄉",1,32],[69,"白沙鄉",4,24],[70,"白沙鄉",23,33],[71,"白沙鄉",14,38],[72,"白沙鄉",11,22],[73,"白沙鄉",58,339],[74,"白沙鄉",14,56],[75,"白沙鄉",53,103],[76,"白沙鄉",44,245],[77,"白沙鄉",28,235],[78,"白沙鄉",14,219],[79,"白沙鄉",1,38],[80,"白沙鄉",1,33],[81,"西嶼鄉",12,40],[82,"西嶼鄉",28,105],[83,"西嶼鄉",24,9],[84,"西嶼鄉",3,71],[85,"西嶼鄉",25,112],[86,"西嶼鄉",6,37],[87,"西嶼鄉",80,87],[88,"西嶼鄉",19,42],[89,"西嶼鄉",92,152],[90,"西嶼鄉",126,222],[91,"西嶼鄉",29,86],[92,"西嶼鄉",27,138],[93,"望安鄉",20,89],[94,"望安鄉",14,116],[95,"望安鄉",2,67],[96,"望安鄉",6,83],[97,"望安鄉",59,149],[98,"望安鄉",3,14],[99,"望安鄉",8,34],[100,"望安鄉",1,18],[101,"望安鄉",2,10],[102,"七美鄉",3,65],[103,"七美鄉",13,90],[104,"七美鄉",10,80],[105,"七美鄉",22,69],[106,"七美鄉",6,54],[107,"七美鄉",42,146]];
 const d=stage?.districts?.filter(x=>x.county==='澎湖縣'),e=out.counties.find(x=>x.county===countyKey(norm('澎湖縣'),1991));
 if(out.office!=='national-assembly'||out.year!==1991||p?.schemaVersion!==1||p.office!=='national-assembly'||p.ballot!=='regional'||p.nature!=='regular'||p.date!=='1991-12-21'||p.county!=='澎湖縣'||p.scope!=='partial_candidate_town_returns_only'||p.sources?.length!==2||p.sources[0].sha256!=='1d96f705196834b46ebf7858c4766cf76553af95d088969c38d4899d6b456ea4'||p.sources[1].sha256!=='93218772aa235770a7cf017cb807fdf489c8b0bd04eac742748d69d4571c4a1f'||p.sources[1].sameTypesetting!==true||JSON.stringify(p.sourceRows)!==JSON.stringify(rows)||JSON.stringify(p.townReturns?.map(t=>[t.town,...t.votes]))!==JSON.stringify(expected)||JSON.stringify(p.candidateColumns)!=='[{"number":2,"name":"陳麗玲","countyVotes":5598},{"number":3,"name":"鄭光博","countyVotes":15201}]'||JSON.stringify(p.heldCountyResiduals)!=='{"1":-22,"4":-190,"5":10}'||!e||d?.length!==1||d[0].townReturns!==null||d[0].candidates.length!==5||e.partialCandidateTownReturns)fail();
 const sums=new Map(),total=[0,0];for(const [i,town,...votes] of rows){if(!Number.isSafeInteger(i)||votes.some(v=>!Number.isSafeInteger(v)||v<0))fail();const curr=sums.get(town)||[0,0];votes.forEach((v,j)=>{curr[j]+=v;total[j]+=v});sums.set(town,curr)}
 if(rows.length!==107||rows.some((r,i)=>r[0]!==i+1)||JSON.stringify([...sums].map(([k,v])=>[k,...v]))!==JSON.stringify(expected)||JSON.stringify(total)!=='[5598,15201]'||p.candidateColumns.some(c=>!d[0].candidates.some(x=>x.number===c.number&&x.name===c.name&&x.votes===c.countyVotes)))fail();
 e.partialCandidateTownReturns={scope:p.scope,towns:p.townReturns,columns:p.candidateColumns,source:penghu1991PartialTownPath,knownFields:12,expectedFields:30,missingFields:18,mapRenderable:false};
 for(const v of [out.all,e]){v.townRows=(v.townRows||0)+12;addArchiveReview(v,[{group:'geography',label:'澎湖分乡镇候选票（同期原印部分列）',complete:12,total:30}],'澎湖同期报刊原印第2、3号两列107所逐格复核，6乡镇12票格闭合到既有县级5598／15201。其余三列差额未裁定，不填零、不计算乡镇有效票及得票率、不作地图着色；不把投票场所名称当作村里归属。',[penghu1991PartialTownPath],v===e?{title:'1991澎湖六乡镇部分候选人原印得票（两列）',headers:['乡镇市区','2号 陈丽玲','3号 郑光博','其他候选票、统计及地图'],rows:p.townReturns.map(t=>[norm(t.town),...t.votes,'待核']),links:[['建国日报1991-12-22原页',p.sources[0].url],['路与桥第114期原页（同排版）',p.sources[1].url]]}:null);}
 return out;
}
 async function loadExpansionCoverage(office,year,norm=defaultNorm,fetcher=root.fetch){
  year=Number(year);
  const fetch=fetcher,provider=(name,file)=>root[name]||(typeof module!=='undefined'&&module.exports?require(file):null);
  const readPath=async path=>{const r=await fetcher(path,{cache:'no-cache'});if(!r.ok)throw Error('统一规范档案读取失败：'+path);return r.json();};
  const config=await readPath('config/election-data-requirements.json');
  if(config.schemaVersion!==1||!config.expandedRegularYears?.[office]?.includes(year))throw Error('不支持的扩展选举规范范围');
  let initialProvincialReview=null;
  const result=await (async()=>{
if(year===1989&&office==='provincial-council'){const read=async name=>{const r=await fetch('sources/history-expansion/'+name+'.json',{cache:'no-cache'});if(!r.ok)throw Error('1989省议员档案读取失败');return r.json();};const [d,p,o,k,t,ty,mi,term,taipei]=await Promise.all(['provincial-council-1989-secondary-staging','early-election-aggregate-staging','provincial-council-yilan-1989-1998-official','provincial-council-kaohsiung-1989-official','taipei-1989-provincial-mayor-bulletin','provincial-council-1989-taoyuan-town-secondary','provincial-council-miaoli-1989-1994-town-review','provincial-council-1989-1994-incumbency-review','provincial-council-taipei-1989-official'].map(read));const h=await readPath(provincial1989HsinchuPath);const result=appendProvincial1989HsinchuReview(appendTaoyuanEarly(provincialTaipei1989OriginalCoverage(provincialTermReview(provincialMiaoliTownReview(provincialCouncil1989TaoyuanCoverage(provincialCouncil1989OfficialCoverage(d,p,o,norm,k,t),ty,norm),mi,d,norm),term,d,norm),taipei,d,norm),await readPath(taoyuanEarlyPath),ty,norm),h,d,norm);initialProvincialReview=[d,k,o,taipei,t,h,norm];return result;}
    if(office==='national-assembly'){
     const read=async name=>{const r=await fetch('sources/history-expansion/'+name+'.json',{cache:'no-cache'});if(!r.ok)throw Error('代表选举档案读取失败');return r.json()};
     if(year===1991){const [d,o,t,k,scope,inventory,aggregate,listText]=await Promise.all([...['national-assembly-1991-seat-distribution-staging','national-assembly-yilan-1991-1996-official','national-assembly-taipei-1991-official','national-assembly-kaohsiung-1991-official','national-assembly-1991-1996-regional-scope-crosswalk'].map(read),fetch('reports/history-expansion-national-assembly-1991-roster-inventory.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('1991代表名录清单读取失败');return r.json();}),fetch('reports/history-expansion-national-assembly-1991-aggregate-reconciliation.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('1991全域对账读取失败');return r.json();}),read('national-assembly-1991-list-text-review')]);return appendAssembly1991LienchiangWinners(appendAssembly1991SouthWinners(appendAssembly1991CentralWinners(appendAssembly1991CityWinners(appendAssembly1991EastWinners(appendAssembly1991WinnerNotice(appendAssembly1991PingtungKaohsiung(appendAssembly1991Tainan(appendAssembly1991West(appendAssembly1991CentralThree(appendAssembly1991Bulletins(assembly1991ListTextCoverage(assembly1991AggregateCoverage(assembly1991InventoryCoverage(earlyAssemblyKaohsiung1991Coverage(d,k,earlyAssemblyTaipei1991Coverage(d,t,earlyAssemblyOfficialCoverage(d,o,norm),norm),norm),inventory,scope,norm),aggregate,norm),listText),await readPath(assemblyEastBulletinPath),await readPath(assemblyCentralBulletinPath),await Promise.all(assembly1991BulletinStagePaths.map(readPath)),norm),await readPath(assembly1991CentralThreePath),await readPath(assembly1991BulletinStagePaths[2]),norm),await readPath(assembly1991TaichungPath),await readPath(assembly1991TaoyuanChanghuaPath),await Promise.all(assembly1991WestStagePaths.map(readPath)),scope,norm),await readPath(assembly1991TainanPath),await readPath(assembly1991WestStagePaths[0]),scope,norm),await readPath(assembly1991PingtungKaohsiungPath),await Promise.all([readPath(assembly1991WestStagePaths[0]),readPath(assembly1991KaohsiungCityStage)]),norm),await readPath(assembly1991WinnerNoticePath),await Promise.all(assembly1991WinnerStagePaths.map(readPath)),inventory,norm),await readPath(assembly1991EastWinnerPath),await readPath(assembly1991EastWinnerProofPath),await Promise.all([readPath(assembly1991BulletinStagePaths[0]),readPath(assembly1991BulletinStagePaths[1])]),await Promise.all([readPath(assemblyEastBulletinPath),readPath(assemblyCentralBulletinPath)]),norm),await readPath(assembly1991CityWinnerPath),await readPath(assembly1991CityWinnerProofPath),await readPath(assembly1991KaohsiungCityStage),norm),await readPath(assembly1991CentralWinnerPath),await readPath(assembly1991CentralWinnerProofPath),await Promise.all(["sources/history-expansion/national-assembly-1991-central-four-counties-secondary-staging.json","sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json","sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json","sources/history-expansion/national-assembly-1991-taoyuan-taichung-changhua-secondary-staging.json"].map(readPath)),norm),await readPath(assembly1991SouthWinnerPath),await readPath(assembly1991SouthWinnerProofPath),await readPath('sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json'),norm),await readPath(assembly1991LienchiangWinnerPath),await readPath(assembly1991BulletinStagePaths[0]),await readPath(assemblyEastBulletinPath),norm);}
     if(year===1996){const [regional,minority,lists,o,e,profile,partyCounts,kaohsiung,taipei]=await Promise.all(['national-assembly-1996-regional-raw-reconciled','national-assembly-1996-minority-raw-reconciled','national-assembly-1996-list-roster-staging','national-assembly-yilan-1991-1996-official','national-assembly-1996-list-election-evidence','national-assembly-1996-nccu-elected-profile-review','national-assembly-1996-nccu-party-count-review','national-assembly-1996-kaohsiung-county-original-review','national-assembly-taipei-1996-original-review'].map(read));return appendAssembly96AdditionalRosters(appendAssembly1996RegistrationReview(assembly1996IncumbentEvidence(appendAssembly1996NccuTownReview(assemblyTaipei1996OriginalCoverage(assembly1996KaohsiungOriginalCoverage(assembly1996PartyCountCoverage(assembly1996ProfileCoverage(earlyAssemblyListOfficialCoverage({year,regional,minority,lists},o,e,norm),profile,{regional,minority},norm),partyCounts,{regional,minority,lists}),kaohsiung,regional,norm),taipei,{regional,minority},norm),await readPath(assembly1996NccuTownPath),regional,norm),regional,await Promise.all(['sources/history-expansion/research/1996-assembly-changhua-incumbency/candidate-evidence.json','sources/history-expansion/research/1996-assembly-tainan-regional-evidence/candidate-evidence.json','reports/research-handoffs/20261207-assembly96-incumbency-34.json'].map(readPath)),norm),regional,taipei,await readPath(assembly1996RegistrationPath),norm),regional,await readPath(assembly96AdditionalRosterPath),norm);}
     const [snapshot,nomination]=await Promise.all([provider('HistoryNationalAssembly','./history-national-assembly.js').load(year,fetcher),read('national-assembly-2005-nomination-text-staging')]);return assembly2005OfficialReturns(assembly2005NominationCoverage(analyze(snapshot,office,norm),nomination,snapshot),snapshot,readPath);
    }
if(office==='provincial-council'){const [snapshot,proof,mi,term]=await Promise.all([provider('HistoryProvincialCouncil','./history-provincial-council.js').load(year,fetcher),fetch(kaohsiungProvincial1994Path,{cache:'no-cache'}),fetch('sources/history-expansion/provincial-council-miaoli-1989-1994-town-review.json',{cache:'no-cache'}),fetch('sources/history-expansion/provincial-council-1989-1994-incumbency-review.json',{cache:'no-cache'})]);if(!proof.ok||!mi.ok||!term.ok)throw Error('高雄县1994少数民族原表读取失败');return appendProvincial1994Adjudications(provincialTermReview(provincialMiaoliTownReview(analyze(snapshot,office,norm,{kaohsiungOriginal:await proof.json()}),await mi.json(),snapshot,norm),await term.json(),snapshot,norm),snapshot,norm);}
if(office==='governor')return analyze(await provider('HistoryGovernor','./history-governor.js').load(year,fetcher),office,norm);
   throw Error('扩展选举档案不支持');
  })();
  if(office==='national-assembly'&&[1991,1996].includes(year))appendAssemblyKaohsiungCityReturns(result,await readPath(assemblyKaohsiungCityReturnsPath),await readPath(year===1991?assembly1991KaohsiungCityStage:'sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json'),norm);
  if(office==='national-assembly'&&year===1996)appendAssembly1996NanganPartial(result,await readPath(assembly1996NanganPartialPath),await readPath('sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json'),await readPath('sources/history-expansion/national-assembly-1996-minority-raw-reconciled.json'),norm);
  if(office==='national-assembly'&&year===1991)appendAssembly1991Lienchiang(result,await readPath(assembly1991LienchiangPath),await readPath("sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json"),norm);
  if(office==='national-assembly'&&year===1991)appendPenghu1991PartialTown(result,await readPath(penghu1991PartialTownPath),await readPath('sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json'),norm);
  if(office==='national-assembly'&&year===1991){
   const [district2,otherDistricts,stage,turnout]=await Promise.all([assembly1991TaipeiCityD2BulletinPath,assembly1991TaipeiCityAdditionalBulletinsPath,assembly1991KaohsiungCityStage,assembly1991TaipeiTurnoutPath].map(readPath));
   appendAssembly1991TaipeiCityD2Bulletin(result,district2,stage,norm);
   appendAssembly1991TaipeiCityAdditionalBulletins(result,otherDistricts,stage,norm);
   const registrations=new Map([[2,district2.records],...otherDistricts.districts.map(d=>[d.district,d.records])]);
   appendAssembly1991TaipeiTurnout(result,turnout,stage,registrations,norm);
  }
  if(office==='national-assembly'&&[1991,1996].includes(year))appendAssemblyHsinchuLocalReview(result,await readPath(assemblyHsinchuLocalPath),year===1991?await readPath('sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json'):null,await readPath(year===1991?'sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json':'sources/history-expansion/national-assembly-1996-minority-raw-reconciled.json'),norm,year===1996?await readPath(assemblyHsinchu1996NamePath):null);
  const standardized=await applyExpansionStandard(result,config,readPath,norm);
  return initialProvincialReview?appendProvincial1989InitialNotice(standardized,...initialProvincialReview):standardized;
 }
 // Unknown statutory rules are verification tasks, never guessed zero quotas.


const governorNccu1994Path='reports/history-expansion-governor-1994-nccu-direct-integration.json',governorNccu1994Evidence='sources/history-expansion/research/1994-governor-nccu-direct-and-hsinchu/source-evidence.json',provincialNccu1994Path='sources/history-expansion/research/1994-1996-provincial-direct-and-by-election/direct-verification.json',provincial1996ByElectionPath='sources/history-expansion/research/1994-1996-provincial-direct-and-by-election/by-election-staging.json';
function appendGovernor1994Direct(out,snapshot,review,proof,norm=defaultNorm){
 const fail=()=>{throw Error('1994省长政大直接核验范围不符')},sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0),k=c=>countyKey(norm(c),1994),gs=review?.countySummaries,src=proof?.downloads,cv=proof?.coverage,all=out.all,rows=snapshot.rows.filter(r=>r.level==='town');
 if(out.office!=='governor'||out.year!==1994||review?.sourcePR!==104||gs?.length!==21||new Set(gs.map(g=>k(g.county))).size!==21||src?.length!==6||src.some(s=>!/^[a-f0-9]{64}$/.test(s.sha256)||!s.url.startsWith('https://'))||cv?.towns!==336||cv.counties!==21||cv.direct_candidate_town_votes_matched!==1677||cv.omitted_zero_rows!==3||cv.new_votes_to_import!==0||cv.local_chronicle_vote_cells_corroborated!==20||cv.local_chronicle_stat_fields_corroborated!==16||rows.length!==1680||snapshot.candidacies.length!==5||proof.candidate_names_traditional.some((name,i)=>norm(name)!==norm(snapshot.candidacies.find(c=>Number(c.ballot_number)===i+1)?.candidate_name)))fail();
 const omitted=rows.filter(r=>r.votes===0);if(omitted.length!==3||omitted.some(r=>Number(r.number)!==1)||!['宜兰县|大同乡','屏东县|雾台乡','高雄县|茂林乡'].every(x=>omitted.some(r=>norm(r.county)+'|'+canonicalTown(norm(r.town))===x)))fail();
 const baisha=rows.find(r=>norm(r.county)==='澎湖县'&&canonicalTown(norm(r.town))==='白沙乡'&&Number(r.number)===2);
 if(baisha?.votes!==68||proof.baisha?.nccu_town_votes!==68||proof.baisha.nccu_village_sum!==68||proof.baisha.nccu_village_entries!==15||proof.baisha.penghu_period_official_gazette_transcription!==65)fail();
 const nc=src.find(x=>x.filename==='nccu-county.html'),nat=src.find(x=>x.filename==='nccu-national.html');if(!nc||!nat||!nc.url.startsWith('https://vote.nccu.edu.tw/')||!nat.url.startsWith('https://vote.nccu.edu.tw/'))fail();
 for(const g of gs){
  const e=out.counties.find(e=>e.county===k(g.county)),ts=snapshot.townProfiles.filter(t=>k(t.county)===k(g.county)),rs=rows.filter(r=>k(r.county)===k(g.county)),z=rs.filter(r=>r.votes===0).length;if(!e||g.towns!==ts.length||g.printed!==rs.length-z||g.omitted!==z||rs.length!==ts.length*5)fail();
  addArchiveReview(e,[{group:'geography',label:'政大直接原印候选人分乡票核验',complete:g.printed,total:g.printed}], '政大直接网页逐乡原印 '+g.printed+' 格与现档一致；未印零 '+z+' 格另保留既有官方证据，不计政大原印。',[governorNccu1994Path,governorNccu1994Evidence]);
  e.coverageNotes=e.coverageNotes.map(n=>n.replace('政大原网页独立核查及当届历史测绘边界仍待核实','政大逐人及分乡票表已直接核验，当届历史测绘边界仍待核实'));
 }
 if(sum(gs,x=>x.printed)!==1677||sum(gs,x=>x.omitted)!==3||sum(gs,x=>x.towns)!==336)fail();
 all.coverageNotes=all.coverageNotes.map(n=>n.replace('政大原网页独立核查及当届历史测绘边界仍待核实','政大逐人及分乡票表已直接核验，当届历史测绘边界仍待核实'));
 addArchiveReview(all,[{group:'identity',label:'政大直接逐人总表核验',complete:5,total:5},{group:'geography',label:'政大直接原印候选人分乡票核验',complete:1677,total:1677}],'21县市336乡镇1677个政大原印候选票与现档一致，3个未印零仍按既有官方证据处理；不重复入库票数，不宣称政大直接核查全部地方四项统计。',[governorNccu1994Path,governorNccu1994Evidence],{title:'1994年省长政大直接分乡核验',headers:['县市','乡镇市区','原印票格相符','政大未印零'],rows:gs.map(x=>[k(x.county),x.towns,x.printed,x.omitted]),links:[['政大逐乡镇票表',nc.url],['政大候选人总表',nat.url]]});
 const hs=out.counties.find(x=>x.county==='新竹市'),hp=snapshot.townProfiles.filter(x=>k(x.county)==='新竹市');if(!hs||hp.length!==3)fail();
 for(const e of [hs,all])addArchiveReview(e,[{group:'geography',label:'新竹市志县市及分区票格核验',complete:20,total:20},{group:'statistics',label:'新竹市志四项投票统计核验',complete:16,total:16}],'新竹市志转录市级与东、北、香山三区的20个票格、16项统计相符；未重取底本选务实录。',[governorNccu1994Evidence]);
 const ph=out.counties.find(x=>x.county==='澎湖县'),decision=proof.baisha.adjudication;
 const baishaRows=rows.filter(r=>norm(r.county)==='澎湖县'&&canonicalTown(norm(r.town))==='白沙乡');
 const baishaProfile=snapshot.townProfiles.find(r=>norm(r.county)==='澎湖县'&&canonicalTown(norm(r.town))==='白沙乡');
 const mirrors=Object.values(decision?.cecRawMirror||{});
 if(decision?.status!=='adopted'||decision.preferredVotes!==baisha.votes||decision.periodicalVotesRetained!==65||mirrors.length!==3||mirrors.some(x=>!x.url.startsWith('https://raw.githubusercontent.com/MISNUK/CECDataSet/')||!/^[a-f0-9]{64}$/.test(x.sha256))||
    baishaRows.length!==5||baishaRows.some(r=>decision.cecCandidateVotes?.[Number(r.number)-1]!==r.votes)||Object.keys(fields).some(f=>decision.cecTownStatistics?.[f]!==baishaProfile?.[f])||
    sum(baishaRows,r=>r.votes)!==baishaProfile.valid_votes||baishaProfile.valid_votes-baisha.votes+65!==decision.sumIfPeriodicalValueUsed)fail();
 const baishaNccu=src.find(x=>x.filename==='nccu-baisha.html');
 for(const e of [ph,all])addArchiveReview(e,[],'白沙乡朱高正采用68票；政大15村累加与中选会资料镜像一致，五名候选票合计3,969与有效票闭合。同期刊物65票原值继续留档。',[governorNccu1994Evidence],e===ph?{title:'1994年省长白沙乡票数裁定',headers:['候选人','政大逐村合计','中选会资料镜像','同期刊物','采用'],rows:[['朱高正',68,68,65,68]],links:[['政大逐村票',baishaNccu.url],['中选会票表镜像',decision.cecRawMirror['elctks.csv'].url],['同期刊物',proof.baisha.source_gazette]]}:null);
 return out;
}
function appendProvincial1994Direct(out,snapshot,q,adjudications,norm=defaultNorm){
 const fail=()=>{throw Error('1994省议员政大直接核验范围不符')},sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0),keys=Object.keys(fields),k=c=>countyKey(norm(c),1994),safeSource=s=>s?.url?.startsWith('https://vote.nccu.edu.tw/')&&/^[a-f0-9]{64}$/.test(s.sha256),gs=q?.countySummaries,all=out.all,contests=snapshot.contests;
 if(out.office!=='provincial-council'||out.year!==1994||q?.office!==out.office||q.pollingDate!=='1994-12-03'||gs?.length!==21||new Set(gs.map(x=>x.contestId)).size!==21||snapshot.candidacies.length!==176||!safeSource(q.provinceSummarySource)||!safeSource(q.regionalCountySummarySource)||q.noDataMinorityDrilldowns?.length!==12||q.noDataMinorityDrilldowns.some(x=>!safeSource(x))||q.candidateSourceDifferences?.length!==7||q.minorityCandidates?.length!==10)fail();
 for(const [b,e] of [['I',166],['J',5],['K',5]]){const x=q.candidateSources[b];if(x?.count!==e||!safeSource(x.source))fail();}
 for(const x of q.candidateSourceDifferences){const row=snapshot.candidacies.find(c=>c.candidacy_id===x.id),d=adjudications.decisions.find(d=>d.id===x.id);if(!row||!d||norm(row.candidate_name)!==norm(x.candidate)||x.differences?.length!==1||x.differences[0].field!==d.field||x.differences[0].raw!==d.oldValue||x.differences[0].nccu!==d.oldValue||x.differences[0].effective!==d.newValue||row[d.field]!==d.oldValue)fail();}
 for(const x of q.minorityCandidates){const row=snapshot.candidacies.find(c=>c.candidacy_id===x.id);if(!row||norm(row.candidate_name)!==norm(x.candidate_name)||Number(row.ballot_number)!==Number(x.ballot_number)||row.votes!==x.votes||row.elected_official!==x.elected_official)fail();}
 for(const g of gs){
  const d=contests.find(x=>x.contest_id===g.contestId),e=d&&out.counties.find(x=>x.county===k(d.county_name)),ts=snapshot.townProfiles.filter(x=>x.contest_id===g.contestId),rs=snapshot.rows.filter(x=>x.contest_id===g.contestId&&x.level==='town'),zs=rs.filter(x=>x.votes===0);
  if(!d||!e||d.electorate!=='regional'||k(g.county)!==k(d.county_name)||!safeSource(g.candidateTownReturn)||!safeSource(g.townTurnout)||keys.some((f,i)=>d[f]!==g.sourceCountyStats[i])||ts.length!==g.townProfileCount||ts.length!==g.matchedTownProfiles+g.unprintedInvalidZero.length||rs.length!==g.printedMatchedVotes+g.unprintedCandidateZero.length||4*ts.length!==g.matchedTownStatCells+g.unprintedInvalidZero.length)fail();
  for(const [[town,num],[name,v]] of g.unprintedCandidateZero){if(v!==0||!zs.some(r=>canonicalTown(norm(r.town))===canonicalTown(norm(town))&&Number(r.number)===num&&norm(r.name)===norm(name)))fail();}
  for(const [town,printed,actual] of g.unprintedInvalidZero){const t=ts.find(t=>canonicalTown(norm(t.town))===canonicalTown(norm(town)));if(!t||printed[3]!==null||actual[3]!==0||keys.some((f,i)=>t[f]!==actual[i])||actual[1]!==actual[2])fail();}
  addArchiveReview(e,[{group:'geography',label:'政大直接原印区域分乡候选票核验',complete:g.printedMatchedVotes,total:g.printedMatchedVotes},{group:'statistics',label:'政大直接原印区域分乡投票统计核验',complete:g.matchedTownStatCells,total:g.matchedTownStatCells}],'政大逐乡直接核验 '+g.printedMatchedVotes+' 个原印票格、'+g.matchedTownStatCells+' 个原印统计格；未印零票及“--”按既有证据单独记录，不冒充政大原印。',[provincialNccu1994Path]);
 }
 if(sum(gs,x=>x.printedMatchedVotes)!==3156||sum(gs,x=>x.matchedTownStatCells)!==1342||sum(gs,x=>x.townProfileCount)!==336||sum(gs,x=>x.unprintedCandidateZero.length)!==12||sum(gs,x=>x.unprintedInvalidZero.length)!==2)fail();
 for(const [i,kind] of ['regional','plains','mountain','total'].entries()){const row=q.provinceSummary[i],ds=kind==='total'?contests:contests.filter(d=>d.electorate===kind);if(!row||keys.some(f=>row[f]!==sum(ds,d=>d[f])))fail();}
 const ph=q.penghuLocalAdjudication,county=snapshot.contests.find(d=>d.contest_id===ph?.contestId),pe=out.counties.find(e=>e.county==='澎湖县');
 const selected=gs.find(g=>g.contestId===ph?.contestId),mirrors=Object.values(ph?.cecRawMirror||{});
 if(ph?.status!=='adopted'||!county||!pe||k(county.county_name)!==pe.county||ph.towns?.length!==6||new Set(ph.towns.map(t=>canonicalTown(norm(t.town)))).size!==6||
    mirrors.length!==4||mirrors.some(x=>!x.url.startsWith('https://raw.githubusercontent.com/MISNUK/CECDataSet/')||!/^[a-f0-9]{64}$/.test(x.sha256))||
    ph.nccuSources?.length!==2||!ph.nccuSources.every(safeSource)||ph.nccuSources[0].sha256!==selected?.candidateTownReturn.sha256||ph.nccuSources[1].sha256!==selected?.townTurnout.sha256||
    keys.some(f=>ph.countyStatistics?.[f]!==county[f]||sum(ph.towns,t=>t.statistics[f])!==county[f]))fail();
 const roster=snapshot.candidacies.filter(c=>c.contest_id===ph.contestId);
 if(roster.length!==2||roster.some(c=>{const i=Number(c.ballot_number)-1;return norm(ph.candidateNames[i])!==norm(c.candidate_name)||ph.countyCandidateVotes[i]!==c.votes||sum(ph.towns,t=>t.candidateVotes[i])!==c.votes;}))fail();
 for(const t of ph.towns){
  const town=canonicalTown(norm(t.town)),s=snapshot.townProfiles.find(x=>x.contest_id===ph.contestId&&canonicalTown(norm(x.town))===town);
  const votes=snapshot.rows.filter(x=>x.contest_id===ph.contestId&&x.level==='town'&&canonicalTown(norm(x.town))===town);
  if(!s||keys.some(f=>t.statistics[f]!==s[f])||votes.length!==2||votes.some(x=>t.candidateVotes[Number(x.number)-1]!==x.votes)||sum(t.candidateVotes,v=>v)!==s.valid_votes||s.registered_voters<s.ballots_cast||s.ballots_cast!==s.valid_votes+s.invalid_votes)fail();
 }
 for(const e of [pe,all])addArchiveReview(e,[],'澎湖区域省议员六乡市候选票及四项统计经政大和中选会资料核对同值，县选举人数64,170。同期刊物64,218及其分乡合计64,200留档；少数民族报表另列。',[provincialNccu1994Path],e===pe?{title:'1994年澎湖区域省议员投票统计裁定',headers:['记录','选举人数'],rows:[['政大与中选会资料',ph.countyStatistics.registered_voters],['同期刊物县合计',ph.periodicalElectorate.countyPrinted],['同期刊物逐乡合计',ph.periodicalElectorate.sumPrintedTowns]],links:[['政大分乡票',ph.nccuSources[0].url],['政大分乡投票统计',ph.nccuSources[1].url],['中选会统计镜像',ph.cecRawMirror['elprof.csv'].url]]}:null);
 addArchiveReview(all,[{group:'core',label:'政大直接176人得票及当选核验',complete:176,total:176},{group:'geography',label:'政大直接区域分乡原印票格核验',complete:3156,total:3156},{group:'statistics',label:'政大直接区域分乡原印统计核验',complete:1342,total:1342}],'21县市336乡镇3156原印候选票及1342原印统计格吻合，12未印零票及2未印无效票按既有证据或闭合证明。7项性别/现任差异为已按当届公报裁定的旧值，不恢复。少数民族12个地方链接无返回，仍待地方票及统计；平地北南分列四项原表待核。',[provincialNccu1994Path],{title:'1994年省议员政大直接区域分乡核验',headers:['县市','乡镇数','原印票格','原印统计格','未印零票','未印无效票'],rows:gs.map(x=>[k(x.county),x.townProfileCount,x.printedMatchedVotes,x.matchedTownStatCells,x.unprintedCandidateZero.length,x.unprintedInvalidZero.length]),links:[['政大全省概况',q.provinceSummarySource.url],['政大区域县市概况',q.regionalCountySummarySource.url]]});
 return out;
}

const assemblyQuotaPaths={1991:'sources/history-expansion/research/1991-assembly-women-legal-quota/quota-evidence.json',1996:'sources/history-expansion/research/1996-assembly-women-legal-quota/quota-evidence.json'};
const assemblyQuotaIntegrationPath='reports/history-expansion-assembly-legal-quota-integration.json';
function assemblyLegalQuota(result,q,regional,list,minority,norm=defaultNorm){
 const year=result.year,early=year===1991,fail=()=>{throw Error('代表法定妇女保障共享组或席次核验失败')},sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0),quota=n=>n<5?0:Math.max(1,Math.floor(n/10)),groups=early?q.regionalGroups:q.regional,source=early?q.source:q.sources?.['constitutional-gazette'],key=c=>countyKey(norm(c),year),confirmed='quota-derived-from-official-seat-source',pending='quota-derived-from-secondary-seat-input-pending-original';
 if(result.office!=='national-assembly'||![1991,1996].includes(year)||q.year!==year||q.office!==result.office||q.date!==(early?'1991-12-21':'1996-03-23')||source?.issue!==(early?5403:5903)||source.url!==(early?'https://www.president.gov.tw/Page/294/40726':'https://www.president.gov.tw/Page/294/40712')||!/^[a-f0-9]{64}$/.test(source.sha256)||groups?.length!==25||new Set(groups.map(g=>g.groupId)).size!==25||new Set(groups.map(g=>g.countyOfficial)).size!==25||sum(groups,g=>g.districts.length)!==56||sum(groups,g=>g.seats)!==(early?219:228)||regional.districts.length!==56)fail();
 const rows=[],countryRecords=[];
 for(const g of groups){
  const ds=regional.districts.filter(d=>d.county===g.countyOfficial),e=result.counties.find(x=>x.county===key(g.countyOfficial)),n=early?g.womenReservedSeatsDerived:g.womenReservedSeats,known=!early||g.status===confirmed,shared=g.districts.length>1;
  if(!e||ds.length!==g.districts.length||!ds.length||new Set(g.districts.map(d=>early?d.number:d.code)).size!==ds.length||g.seats!==sum(g.districts,d=>d.seats)||!valid(n)||n!==quota(g.seats)||g.districts.some(d=>!ds.some(x=>early?x.number===d.number&&sum(x.partySeats,z=>z)===d.seats:x.code===d.code&&x.seats===d.seats)||(early?d.independentDistrictQuota:d.womenReservedSeats)!==(shared?null:n))||early&&(g.sharedCountyGroup!==shared||![confirmed,pending].includes(g.status)||known&&(!g.originalSources?.length||g.originalSources.some(s=>!s.url||!/^[a-f0-9]{64}$/.test(s.sha256)))))fail();
  if(early){const p=g.originalNotice,meta=q.originalRegionalNotice;if(!p||!meta||meta.noticeNumber!=='八十中選一字第三六四七五號'||meta.noticeDate!=='1991-10-22'||!(/^[a-f0-9]{64}$/.test(meta.sha256))||p.source!==meta.url||p.sha256!==meta.sha256||p.countyRaw.replace(/臺/g,'台')!==g.countyOfficial.replace(/臺/g,'台')||!Number.isInteger(p.printedPage)||p.printedPage<21||p.printedPage>23||!Array.isArray(p.districts)||p.districts.length!==g.districts.length||new Set(p.districts.map(d=>d.number)).size!==g.districts.length||p.districts.some(d=>!g.districts.some(x=>x.number===d.number&&x.seats===d.seats)||d.printedPage!==p.printedPage||!Array.isArray(d.townsRaw)||(d.scopeType==='listed'?d.number===null||!d.townsRaw.length||new Set(d.townsRaw).size!==d.townsRaw.length:d.scopeType!=='whole_county_city'||d.number!==null||d.townsRaw.length))||(p.printedWomenMinimum===null?!(p.blankBelowThreshold&&g.seats<5&&n===0):p.blankBelowThreshold||p.printedWomenMinimum!==n))fail();}
  const record={group_id:g.groupId,county:e.county,seats:g.seats,reserved_seats:known?n:null,provisional_reserved_seats:known?null:n,shared_across_districts:shared,source:source.url,source_status:early?(known?'law-derived-from-official-seat-input':'provisional-secondary-seat-input'):'law-derived-from-reconciled-seat-input',districts:g.districts.map(d=>({id:early?d.number:d.code,seats:d.seats,reserved_seats:known&&!shared?n:null}))};
  if(early){record.original_notice=g.originalNotice;record.source_status='original-election-notice-and-law';}
  e.assemblyLegalQuota=record;countryRecords.push(record);
  const old=e.metrics.find(m=>m.key==='reserved_seats');if(!old)fail();Object.assign(old,{label:'法定妇女保障名额及适用制度（县市共享组）',complete:known?1:0,total:1,auditState:'unverified'});
  e.verificationReports=[...new Set([...e.verificationReports,assemblyQuotaPaths[year],assemblyQuotaIntegrationPath,...(early?[q.originalRegionalNotice.sourceMetadata]:[])])];
  const status=known?(early?'当届选举公告＋法条':'已对账席次＋法条计算'):'二手席次暂算，待原件';
  e.coverageNotes.push('当届县市组 '+g.seats+' 席，法定妇保'+(known?' '+n:'暂算 '+n)+' 名。'+status+'；'+(shared?'各分区共享，不预分给任何一个选区。':'单一选区。'));
  e.centralEarlySections=[...(e.centralEarlySections||[]),{title:year+'年法定妇女保障名额（县市共享组）',headers:['县市组','应选席次','法定妇保','暂算妇保','依据'],rows:[[e.county,g.seats,known?n:'待核',known?'—':n,status]],links:[['当届法条公报',source.url],...(g.originalSources||[]).map((s,i)=>['当届席次原件 '+(i+1),s.url])]}];
  if(early)e.centralEarlySections.push({title:'1991年当届公告法定区域范围（非历史测绘边界）',headers:['选区','应选席次','公告原列行政区','原刊页'],rows:g.originalNotice.districts.map(d=>[d.number===null?'整县市':'第'+d.number+'选区',d.seats,d.scopeType==='whole_county_city'?norm(g.originalNotice.countyRaw):norm(d.townsRaw.join('、')),d.printedPage]),links:[['当届选举公告',g.originalNotice.source]]});
  rows.push([e.county,g.seats,g.districts.length,known?n:'待核',known?'—':n,status]);
 }
 const known=countryRecords.filter(g=>g.reserved_seats!==null),nTotal=sum(known,g=>g.reserved_seats),provisional=sum(countryRecords,g=>g.reserved_seats??g.provisional_reserved_seats);
 if(known.length!==25||sum(known,g=>g.districts.length)!==56||nTotal!==(early?19:20)||provisional!==(early?19:20))fail();
 const lists=early?q.lists.groups:q.list.groups,actual=early?regional.nonRegional.filter(x=>['national','overseas'].includes(x.ballot)).flatMap(x=>x.partySeats.map((n,i)=>({ballot:x.ballot,party:regional.parties[i],seats:n})).filter(x=>x.seats>0)):list.groups;
 if(lists.length!==(early?4:7)||new Set(lists.map(g=>g.ballot+'|'+(g.party||g.partyOfficial))).size!==lists.length||lists.some(g=>!actual.some(x=>x.ballot===g.ballot&&x.party===(early?g.party:g.partyOfficial)&&x.seats===(early?g.electedSeatsReference:g.seats))||(early?g.womenReservedSeatsDerived:g.womenReservedSeats)!==quota(early?g.electedSeatsReference:g.seats)))fail();
 const input=early?q.lists.originalSeatInput:null,originalListConfirmed=early&&!!input;
 if(originalListConfirmed){
  const h='a6bc1c0073cdd08521f45735bf06dcc9c2c631078917ea01ff880bd37d7f18bb',expected=[['national','中國國民黨',60,6,{'9':3,'10':30,'11':27}],['national','民主進步黨',20,2,{'11':5,'12':15}],['overseas','中國國民黨',15,1,{'9':15}],['overseas','民主進步黨',5,1,{'9':5}]];
  if(input.sourcePR!==344||input.sourceHead!=='8dd01a9fa6f1aeda0f17e3ae53d484a223a96cd2'||input.sha256!==h||input.noticeNumber!=='八十中選一字第三八一五七號'||input.noticeDate!=='1991-12-28'||input.lawSha256!==source.sha256||input.separateQuotaAnnouncementLocated!==false||JSON.stringify(input.pdfPages)!=='[9,10,11,12]'||input.groups?.length!==4)fail();
  for(const [ballot,party,seats,minimum,pageCounts] of expected){
   const r=input.groups.find(x=>x.ballot===ballot&&x.party===party),formal=ballot==='national'?list?.officialNationalWinnerEvidence:list?.officialOverseasWinnerEvidence,rows=formal?.records?.filter(x=>x.recommendedParty===party)||[],pages={};
   for(const x of rows){const page=ballot==='national'?x.printedPage-46:9;pages[page]=(pages[page]||0)+1;}
   if(!r||r.seats!==seats||r.minimum!==minimum||JSON.stringify(r.pageCounts)!==JSON.stringify(pageCounts)||formal?.source?.sha256!==h||formal.source.noticeNumber!==input.noticeNumber||rows.length!==seats||new Set(rows.map(x=>x.candidateName)).size!==seats||rows.some(x=>x.elected!==true)||JSON.stringify(pages)!==JSON.stringify(pageCounts)||!actual.some(x=>x.ballot===ballot&&x.party===party&&x.seats===seats))fail();
  }
 }
 const listRecords=lists.map(g=>({ballot:g.ballot,party:norm(early?g.party:g.partyOfficial),seats:early?g.electedSeatsReference:g.seats,reserved_seats:early?(originalListConfirmed?g.womenReservedSeatsDerived:null):g.womenReservedSeats,provisional_reserved_seats:early&&!originalListConfirmed?g.womenReservedSeatsDerived:null,source:source.url,source_status:early?(originalListConfirmed?'law-derived-from-original-elected-seat-input':g.status):g.evidence.cecReference?'official-meeting-crosschecked':'law-derived-from-existing-allocation',...(originalListConfirmed?{original_seat_input:input.url,original_seat_input_sha256:input.sha256,independent_quota_notice:false}:{})}));
 const counts=['national','overseas'].map(b=>sum(listRecords.filter(g=>g.ballot===b),g=>g.reserved_seats??g.provisional_reserved_seats));
 if(counts[0]!==(early?8:7)||counts[1]!==2||(!early&&listRecords.filter(g=>g.source_status==='official-meeting-crosschecked').length!==2))fail();
 const noQuota=early?q.minority:q.minority;
 if(early?(noQuota.status!=='na'||noQuota.womenReservedSeats!==null||JSON.stringify(noQuota.ballots)!=='["plains","mountain"]'||noQuota.seatsPerBallot!==3):noQuota.length!==2||noQuota.some(b=>b.status!=='na'||b.womenReservedSeats!==null||!['plains','mountain'].includes(b.ballot)||b.seats!==3)||new Set(noQuota.map(b=>b.ballot)).size!==2)fail();
 if(early?regional.nonRegional.filter(x=>['plains','mountain'].includes(x.ballot)).some(x=>sum(x.partySeats,z=>z)!==3):minority.ballots.some(x=>x.stats.seats!==3))fail();
 const all=result.all,metric=all.metrics.find(m=>m.key==='reserved_seats_list');if(!metric)fail();
 Object.assign(metric,{label:early?'旧制名单妇保配额原始席次输入核验':'旧制名单妇保法定配额（按票种及政党）',complete:early?(originalListConfirmed?4:0):7,total:early?4:7,auditState:'unverified'});
 all.metrics=all.metrics.filter(m=>!['reserved_seats_minority','reserved_seats_plains','reserved_seats_mountain'].includes(m.key));
 if(originalListConfirmed)all.metrics.push({key:'reserved_seats_list_original',auditField:'reserved_seats_list_original',auditState:'unverified',group:'statistics',label:'旧制名单妇保独立配额公告（非法定计算缺失）',complete:0,total:4});
 if(!early){all.metrics.push({key:'reserved_seats_original_notice',auditField:'reserved_seats_original_notice',auditState:'unverified',group:'statistics',label:'区域县市共享组原始法定名额分配公告独立核验',complete:0,total:25},{key:'reserved_seats_list_original',auditField:'reserved_seats_list_original',auditState:'unverified',group:'statistics',label:'旧制名单妇保正式配额独立原件核验',complete:2,total:7});}
 all.assemblyLegalQuota={year,regional:countryRecords,lists:listRecords,minority:['plains','mountain'].map(ballot=>({ballot,applicability:'na',reserved_seats:null,source:source.url})),summary:{regionalGroups:25,verifiedSeatInputGroups:known.length,regionalReservedKnown:nTotal,regionalProvisionalTotal:provisional,listsProvisional:early&&!originalListConfirmed,listNational:counts[0],listOverseas:counts[1]}};
 const links=[['当届法条公报',source.url],...(originalListConfirmed?[['当届正式初次当选公告',input.url]]:[]),...(!early?Object.entries(q.sources).filter(([k])=>['cec225','cec227'].includes(k)).map(([k,s])=>['中选会第'+k.slice(3)+'次会议',s.url]):[])];
 all.centralEarlySections=[...(all.centralEarlySections||[]),{title:year+'年区域妇保县市共享组（各组只计一次）',headers:['县市','应选席次','选区数','法定妇保','暂算妇保','证据状态'],rows,links},{title:year+'年旧制名单与少数民族妇保',headers:['票种','政党','应选席次','法定妇保','暂算妇保','证据状态'],rows:[...listRecords.map(g=>[g.ballot==='national'?'不分区':'侨选',g.party,g.seats,g.reserved_seats??'待核',g.provisional_reserved_seats??'—',early?(originalListConfirmed?'原公告当选席次输入＋法条计算；独立配额公告待核':'席次暂存，正式原件待核'):g.source_status==='official-meeting-crosschecked'?'会议原件核验':'法条及既有席次计算']),['平地少数民族','—',3,'不适用','—','当届法条不适用'],['山地少数民族','—',3,'不适用','—','当届法条不适用']],links}];
 all.verificationReports=[...new Set([...all.verificationReports,assemblyQuotaPaths[year],assemblyQuotaIntegrationPath,...(early?[q.originalRegionalNotice.sourceMetadata]:[])])];
 all.coverageNotes.push(early?'1991年10月22日原始选举公告核定25县市56区219席；16组明印19个法定妇保席，9组原印空栏且依法不达门槛。县市共享组只计一次。公告列299项乡镇归属及9个整县市区，非历史测绘边界。旧制名单'+(originalListConfirmed?'不分区8、侨选2按正式初次当选公告四组100席和法条计算，独立配额公告仍待核。':'不分区8、侨选2暂算，最终分配原件待核。'):'1996年25县市56区228席依法计算20个共享妇保名额；旧制名单按票种及党计算不分区7、侨选2，2组会议原件核验，其他配额保留独立原件核验任务。');
 all.coverageNotes.push('两届平地、山地少数民族不适用该届妇保条款，不填零或计入缺档分母。法定妇保与实际女性当选数、当选标记分别保存。');return result;
}

 const provincial94RosterPath='reports/research-handoffs/20261207-provincial94-regional-roster-341-343.json';
 function appendProvincial94Roster(out,raw,overlay,proof,norm=defaultNorm){
  const fail=()=>{throw Error('1994省议员区域独立名录核验失败')},prefix='provincial-council:1994:regional:',key=x=>x.districtCode+':'+x.number,hash=x=>/^[a-f0-9]{64}$/.test(x||''),src=proof?.sources,rs=proof?.rows,vs=proof?.nameVariants;
  if(out.office!=='provincial-council'||out.year!==1994||proof?.office!==out.office||proof.date!=='1994-12-03'||src?.length!==21||rs?.length!==166||vs?.length!==4||new Set(src.map(s=>s.districtCode)).size!==21||src.some(s=>!hash(s.sha256)||s.pdfPage!==1||!s.url.startsWith('https://bulletin.cec.gov.tw/'))||!hash(proof.winnerSource?.sha256)||proof.winners?.length!==12)fail();
  const cs=raw.candidacies.filter(c=>c.contest_id.startsWith(prefix)),by=new Map(cs.map(c=>[c.candidacy_id,c])),g=new Map(overlay.decisions.filter(x=>x.field==='gender').map(x=>[x.id,x])),vm=new Map(vs.map(x=>[key(x),x])),seen=new Set(),pending=new Set();
  let exact=0,named=0,none=0,blank=0;
  if(cs.length!==166||by.size!==166||vm.size!==4)fail();
  for(const x of rs){
   const id=prefix+key(x),c=by.get(id),s=src.find(s=>s.pr===x.pr&&s.key===x.sourceKey&&s.districtCode===x.districtCode),v=vm.get(key(x)),gg=g.get(id);
   if(!s||!c||seen.has(id)||Number(c.ballot_number)!==x.number||x.gender!==(gg?.newValue??c.gender)||gg&&(gg.oldValue!==c.gender||gg.sha256!==s.sha256))fail();
   seen.add(id);
   if(c.candidate_name===x.name){if(v)fail();exact++}else{if(!v||v.current!==c.candidate_name||v.bulletin!==x.name)fail();if(v.status==='unresolved')pending.add(x.districtCode);else if(v.secondOfficial!==proof.winnerSource.url||x.districtCode!=='01|001'||!proof.winners.some(w=>w.number===x.number&&w.name===x.name&&w.votes===c.votes))fail();}
   if(x.party==='')blank++;else if(x.party==='無'){if(!['无党籍','無黨籍','無'].includes(c.party_name))fail();none++;}else{if(c.party_name!==x.party)fail();named++;}
  }
  const ws=proof.winners,actual=cs.filter(c=>c.contest_id===prefix+'01|001'&&c.elected_official);
  if(seen.size!==166||exact!==162||named!==112||none!==4||blank!==50||pending.size!==2||!pending.has('01|003')||!pending.has('01|004')||actual.length!==12||new Set(ws.map(w=>w.number)).size!==12||ws.some(w=>{const c=actual.find(c=>Number(c.ballot_number)===w.number);return !c||c.votes!==w.votes||w.name!==(vm.get('01|001:'+w.number)?.bulletin??c.candidate_name)}))fail();
  for(const s of src){
   const d=raw.contests.find(c=>c.contest_id===prefix+s.districtCode),e=out.counties.find(e=>e.county===countyKey(norm(s.county),1994)),part=rs.filter(r=>r.districtCode===s.districtCode),actual=cs.filter(c=>c.contest_id===prefix+s.districtCode),ok=!pending.has(s.districtCode);
   if(!d||!e||countyKey(norm(d.county_name),1994)!==e.county||part.length!==actual.length||!part.length)fail();
   if(ok){e.rosterVerified=true;e.rosterCountVerified=true;e.evidenceDimensions={...(e.evidenceDimensions||{}),roster:true};}
   const note=ok?'独立当届公报覆盖全部区域候选号次及身份；台北两处姓名字形另有正式当选公告支持。':'全区号次及性别已匹配；仍有一处姓名异文待裁定，不提升独立名录维度。';
   addArchiveReview(e,[{group:'identity',label:'当届公报名录逐号核验',complete:part.length,total:part.length},{group:'identity',label:'原印姓名精确相符',complete:part.filter(x=>!vm.has(key(x))).length,total:part.length}],note+' 推荐空栏不等于无党籍；不认证现任、全票表或历史边界。',[provincial94RosterPath],{title:'1994年区域省议员独立公报名录',headers:['号次','公报姓名','原印性别','原印推荐','当前姓名'],rows:part.map(x=>[x.number,norm(x.name),x.gender,x.party?norm(x.party):'原印空白',norm(by.get(prefix+key(x)).candidate_name)]),links:[['当届公报第1页',s.url],...(s.districtCode==='01|001'?[['正式当选公告',proof.winnerSource.url]]:[])]});
  }
  addArchiveReview(out.all,[{group:'identity',label:'区域公报名录逐号核验',complete:166,total:166},{group:'coverage',label:'区域县市独立名录验收',complete:19,total:21},{group:'identity',label:'台北县正式当选名单与得票核验',complete:12,total:12}],'21份区域公报共166人；162原字一致、4姓名异文，其中2有第二当届原件支持，2待裁定。112明印推荐、4明确无、50空白。少数民族及全省独立名录维度不升级。',[provincial94RosterPath]);
  return out;
 }

 const earlyQuotaPath='sources/history-expansion/research/1989-1994-provincial-council-women-quotas/evidence.json';
 function appendEarlyQuotaEvidence(out,p,ds,norm=defaultNorm){
  const fail=()=>{throw Error('早期妇女保障名额证据核验失败')},sum=xs=>xs.reduce((n,x)=>n+x.womenReservedSeats,0),all=p?.records,src=p?.sources,year=out.year,city=out.office==='council',rows=all?.filter(x=>x.year===year&&x.office===out.office);
  if(p?.schemaVersion!==1||all?.length!==48||src?.schedule1989?.quotedSource?.number!=='78中選一字第25990號'||src.schedule1989.quotedSource.originalAnnouncementObtained!==false||src.schedule1989.sha256!=='8b16eca386fa013f2d3e06fa6d4a6801953ddeb2bef4725fb3a603c2b260a0dc'||src.threshold1994?.article!==17||src.comparativeTable?.values?.[1994]?.quota!==9||src.comparativeTable?.values?.[1989]?.quota!==9||rows?.length!==(city?6:21)||sum(rows)!==(city?5:9)||rows.some(x=>(city?x.ballot!==undefined:x.ballot!=='regional')||![0,1].includes(x.womenReservedSeats)))fail();
  const key=x=>countyKey(norm(x),year),kind=year===1994?'当届法条、区域应选席次与全省名额对账推导；非逐区公告原印':'同期学术文献所引选委会名额分配表；非公告原件';
  const links=year===1994?[['当届法条第17条',src.threshold1994.url],['历届配额表四',src.comparativeTable.url]]:[['同期公告转录表六',src.schedule1989.url]];
  if(city){
   const e=out.counties.find(x=>x.county==='原高雄市');
   if(year!==1989||!e||ds.length!==6||new Set(rows.map(x=>x.district)).size!==6||rows.some(x=>x.county!=='原高雄市'||ds.filter(d=>d.district_no===x.district&&d.statutory_womens_quota===null).length!==1||x.womenReservedSeats!==Number(x.district!==4)))fail();
   for(const v of [e,out.all]){v.earlyStatutoryQuotaEvidence=rows.map(x=>({...x,source:earlyQuotaPath}));addArchiveReview(v,[{key:'reserved_seats',auditField:'reserved_seats',group:'statistics',label:'原高雄市法定妇女保障名额（同期转录）',complete:6,total:6},{key:'reserved_seats_original_notice',auditField:'reserved_seats_original_notice',auditState:'unverified',group:'statistics',label:'原高雄市妇保原公告独立核验',complete:0,total:6}],'原高雄市第1、2、3、5、6区各1席，第4区0席（完整转录总计5席）；不是实际女性当选数。原公告仍待核，原有票数及姓名裁定不因妇保核验改变。',[earlyQuotaPath],{title:'1989原高雄市议员法定妇保',headers:['选区','妇保名额','依据'],rows:rows.map(x=>['第'+x.district+'选区',x.womenReservedSeats,kind]),links});}
  }else{
   if(![1989,1994].includes(year)||ds.length!==21||new Set(rows.map(x=>key(x.county))).size!==21||rows.some(x=>{const a=ds.filter(d=>key(d.county_name||d.county)===key(x.county));return a.length!==1||a[0].reserved_seats!=null||year===1994&&x.womenReservedSeats!==Number(a[0].seats>=4)}))fail();
   for(const v of [out.all,...out.counties]){const xs=v===out.all?rows:rows.filter(x=>key(x.county)===v.county),m=v.metrics.find(x=>x.key===(v===out.all?'reserved_seats_regional':'reserved_seats'));if(!xs.length||!m||m.complete!==0||m.total!==xs.length)fail();m.complete=xs.length;v.earlyStatutoryQuotaEvidence=xs.map(x=>({...x,source:earlyQuotaPath}));addArchiveReview(v,[{key:'reserved_seats_original_notice',auditField:'reserved_seats_original_notice',auditState:'unverified',group:'statistics',label:'区域妇保原公告独立核验',complete:0,total:xs.length}],kind+'；全省21区域选区9个名额。原公告待核，少数民族名额不推定，票表与冲突状态不改。',[earlyQuotaPath],{title:year+'年区域省议员法定妇保',headers:['县市','妇保名额','依据'],rows:xs.map(x=>[norm(x.county),x.womenReservedSeats,kind]),links});}
  }
  return out;
 }

const original1989QuotaPath='sources/history-expansion/research/1989-september-original-seat-announcement/independent-replay.json';
function appendInitial1989QuotaProvenance(out,proof,norm=defaultNorm){
 const fail=()=>{throw Error('1989初次公告妇保证据不符')};
 const provincial=out.office==='provincial-council', rows=proof?.positiveRows, url='https://www.judicial.gov.tw/tw/communique/dl-30689-9fd6fc4d12e24f9aa73ea032f476cac9.html';
 const nine=['台北縣','桃園縣','台中縣','彰化縣','雲林縣','台南縣','高雄縣','屏東縣','台中市'], kaohsiung=[1,2,3,5,6], taipei=[1,2,3,4,5];
 const expected=new Map(nine.map((n,i)=>['provincial-council|'+n,[1,i<7?3:4]]));
 for(const n of kaohsiung)expected.set('council|高雄市第'+n+'選舉區',[1,5]);
 for(const n of taipei)expected.set('council|台北市第'+n+'選舉區',[n===2?2:1,4]);
 const blank=proof?.kaohsiungCouncilDistrict4;
 if(out.year!==1989||(!provincial&&out.office!=='council')||proof?.schemaVersion!==1||proof.date!=='1989-12-02'||proof.researchPR!==175||
  proof.source?.sha256!=='10935986a0259444f00fd20014cfd2413fa9db82146ab2e6bfcd8ee23ccb9a8a'||proof.source.url!==url||proof.source.noticeDate!=='1989-09-20'||proof.source.noticeId!=='七十八中選一字第二五九九〇號'||
  blank?.originalQuota!==null||blank.sourcePage!==5||blank.currentDerivedQuota!==0||blank.seats!==3||proof.closureApproved!==false||rows?.length!==19)fail();
 const seen=new Set(), link=new Map(),key=x=>provincial?countyKey(norm(x),1989):x;
 for(const r of rows){
  const id=r.office+'|'+r.scopeAsPrinted, e=expected.get(id);
  if(!e||seen.has(id)||e[0]!==r.originalValue||r.actual!==e[0]||r.valueAlreadyPresent!==e[0]||r.sourcePage!==e[1]||r.printedPage!==r.sourcePage+27)fail();
  seen.add(id);
  if(provincial&&r.office==='provincial-council')link.set(key(r.scopeAsPrinted),r);
  if(!provincial&&r.office==='council'&&r.scopeAsPrinted.startsWith('高雄市'))link.set(Number(r.scopeAsPrinted[4]),r);
 }
 if(link.size!==(provincial?9:5))fail();
 const target=provincial?[out.all,...out.counties]:[out.all,out.counties.find(e=>e.county==='原高雄市')];
 for(const entry of target){
  const metrics=entry?.metrics.filter(m=>m.key==='reserved_seats_original_notice'), items=entry?.earlyStatutoryQuotaEvidence;
  if(metrics?.length!==1||metrics[0].complete!==0||metrics[0].total!==items?.length)fail();
  const m=metrics[0];let covered=0;
  entry.earlyStatutoryQuotaEvidence=items.map(x=>{
   const r=link.get(provincial?key(x.county):x.district);
   if(!r)return {...x,originalNotice:null};
   if(x.womenReservedSeats!==r.originalValue)fail();
   covered++;
   return {...x,originalNotice:{value:r.originalValue,page:r.sourcePage,url:url+'#page='+r.sourcePage,date:proof.source.noticeDate}};
  });
  m.complete=covered;m.label=(provincial?'区域':'原高雄市')+'妇保：初次公告原印数复核';
  m.auditState=covered===m.total?'verified':covered?'partial':'unverified';
  entry.verificationReports=[...new Set([...entry.verificationReports,original1989QuotaPath])];
  entry.coverageNotes=entry.coverageNotes.map(v=>v.replace(/原公告(仍)?待核，(?=少数民族名额|原有票数)/,('已核初次公告原印正数 '+covered+'／'+m.total+' 项；空白不算原印零，仍待后续公告，')));
  for(const section of entry.centralEarlySections||[]){
   if(section.title!==(provincial?'1989年区域省议员法定妇保':'1989原高雄市议员法定妇保'))continue;
   section.rows=section.rows.map((old,i)=>{const n=entry.earlyStatutoryQuotaEvidence[i].originalNotice;return n?[old[0],old[1],'1989-09-20 初次公告原印（PDF '+n.page+'）']:old});
   section.links=[...section.links,['1989-09-20 初次公告（后续更正未核）',url]];
  }
 }
 return out;
}

 function appendPenghu1989ProvincialLocal(out,raw,norm=defaultNorm){
 const groups=raw.localResearch?.townGroups||[],ge=raw.localResearch?.genderEvidence||[];
 if(!groups.length&&!ge.length)return out;
 const c=raw.contests.find(x=>x.district==='澎湖縣'&&x.electorate==='regional'),e=out.counties.find(x=>x.county===countyKey(norm('澎湖縣'),1989)),g=groups.find(x=>x.district==='澎湖縣'),fail=()=>{throw Error('1989澎湖省议员部分档案不符')};
 if(!c||!e||!g||g.towns.length!==5||new Set(g.towns.map(t=>t.town)).size!==5||g.towns.reduce((n,t)=>n+t.precincts,0)!==64||g.countyStatistics!==null||g.towns.some(t=>t.candidates.length!==c.candidates.length||new Set(t.candidates.map(v=>v.number)).size!==c.candidates.length||t.candidates.some(v=>!Number.isSafeInteger(v.votes)||v.votes<0||!c.candidates.some(x=>x.name===v.name&&x.number===v.number)))||g.towns.flatMap(t=>t.candidates).reduce((n,v)=>n+v.votes,0)!==g.derivedCandidateVoteSum||c.candidates.some(v=>g.towns.reduce((n,t)=>n+t.candidates.find(x=>x.number===v.number).votes,0)>v.votes))fail();
 if(ge.length!==2||new Set(ge.map(x=>x.number)).size!==2||ge.some(x=>x.district!==c.district||!['男','女'].includes(x.gender)||!x.sourceReport||!c.candidates.some(v=>v.name===x.candidate&&v.number===x.number&&v.gender===null)))fail();
 const note='1989澎湖五乡64所同期报载省议员候选票，10个乡级票格，马公未补。许素叶25,657／25,647异文未裁定，四项乡镇投票统计及原始清册待核；跨届公开性别资料不代替当届登记。';
 for(const z of [out.all,e]){
  const m=z.metrics.find(x=>x.label==='候选人性别');if(!m)fail();m.complete+=ge.length;
  addArchiveReview(z,[{group:'geography',label:'澎湖已存分乡候选票（报载，待正式原件）',complete:10,total:12,auditField:'town_returns',auditState:'unverified'}],note,[...g.sourcePaths,...ge.map(x=>x.sourceReport)],z===e?{title:'1989澎湖省议员分乡得票（报载，部分覆盖）',headers:['乡镇','号次','姓名','性别（跨届证据）','得票'],rows:g.towns.flatMap(t=>t.candidates.map(v=>[norm(t.town),v.number,norm(v.name),ge.find(x=>x.number===v.number)?.gender??'待核',v.votes])),links:[['同期报纸第7版','https://ens.phlib.nat.gov.tw/df_ufiles/paper/pb198912/pb19891203_07.jpg'],...ge.map(x=>[norm(x.candidate)+'性别来源',x.source])]}:null);
 }
 return out;
}

async function applyExpansionStandard(result,config,readPath,norm=defaultNorm){
  const {office,year}=result;
  const archive=n=>readPath('sources/history-expansion/'+n+'.json');
  const add=(e,key,label,complete,total,group='identity',state='partial')=>{
   if(!e.metrics.some(m=>m.key===key))e.metrics.push({key,label,complete,total,group,auditField:key,auditState:state});
   if((total===null||complete<total)&&!['na','error','conflict','missing'].includes(e.status)){
    if(e.dataStatus==='complete'||e.dataStatus==='core_complete')e.dataStatus='partial';
    if(e.status==='recorded')e.status='core'; // supplementary fields do not erase complete core results
   }
  };
  const quota=(e,ds,scope)=>{if(config.rules[office][scope]?.womenReservedSeats!=='historical_rule')return;const known=ds.filter(d=>(valid(d.reserved_seats)&&!!d.reserved_seats_source)||(d.reserved_seats_group&&valid(d.reserved_seats_group.reserved)&&!!d.reserved_seats_group.source&&d.reserved_seats_group.verification_status!=='pending_original_notice')).length;add(e,'reserved_seats','法定妇女保障名额及适用制度（'+scope+'）',known,ds.length,'statistics','unverified');};
  const key=c=>countyKey(norm(c),year);
  if(office==='governor'){
   const d=await readPath('assets/history-governor-1994.json'),x=config.incumbencyExceptions.find(r=>r.office===office&&r.electionDate===d.contests[0].election_date);
   if(!x||d.candidacies.filter(c=>norm(c.candidate_name)===x.candidateName&&c.incumbent_at_election===x.incumbent_at_election).length!==1)throw Error('1994省长现任裁定与正式数据不符');
   result.all.coverageNotes.push('宋楚瑜投票前担任台湾省政府主席，按项目确认的同级行政首长职务承继口径计为现任，不称此前已任民选省长。');
   result.all.verificationReports=[...new Set([...(result.all.verificationReports||[]),'config/election-data-requirements.json'])];
   const directEvidence=await readPath(governorNccu1994Evidence);
   appendPenghuLaterReview(result,d,await readPath(penghuLaterReviewPath),norm,directEvidence.baisha.adjudication);
   return appendGovernor1994Direct(result,d,await readPath(governorNccu1994Path),directEvidence,norm);
  }
  if(office==='provincial-council'){
   const d=year===1994?await readPath('assets/history-provincial-council-1994.json'):await archive('provincial-council-1989-secondary-staging');
   if(year===1989)appendPenghu1989ProvincialLocal(result,d,norm);
   if(year===1994){
    const adj=await readPath('assets/history-provincial-council-1994-adjudications.json'),direct=await readPath(provincialNccu1994Path);
    appendProvincial1994Direct(result,d,direct,adj,norm);
    appendPenghuLaterReview(result,d,await readPath(penghuLaterReviewPath),norm,direct.penghuLocalAdjudication);
    appendProvincial94Roster(result,d,adj,await readPath(provincial94RosterPath),norm);
   }
   for(const e of result.counties)quota(e,d.contests.filter(c=>c.electorate==='regional'&&key(c.county_name||c.county)===e.county),'regional');
   add(result.all,'minority_town_returns','少数民族选区完整县市及乡镇候选人票',0,null,'geography','unverified');
   add(result.all,'minority_turnout','少数民族县市及乡镇四项投票统计',0,null,'statistics','unverified');
   for(const scope of ['regional','plains','mountain']){
    const ds=d.contests.filter(c=>c.electorate===scope);
    const known=ds.filter(c=>valid(c.reserved_seats)&&!!c.reserved_seats_source).length;
    add(result.all,'reserved_seats_'+scope,'法定妇女保障名额及适用制度（'+scope+'）',known,ds.length,'statistics','unverified');
   }
   appendEarlyQuotaEvidence(result,await readPath(earlyQuotaPath),d.contests.filter(c=>c.electorate==='regional'),norm);
   if(year===1989)appendInitial1989QuotaProvenance(result,await readPath(original1989QuotaPath),norm);
  }else if(office==='national-assembly'&&year===1996){
   const [r,m,l,p]=await Promise.all(['national-assembly-1996-regional-raw-reconciled','national-assembly-1996-minority-raw-reconciled','national-assembly-1996-list-roster-staging','national-assembly-1996-nccu-elected-profile-review'].map(archive));
   const A=typeof module!=='undefined'&&module.exports?require('./history-assembly-1996.js'):root.HistoryAssembly1996,proofs=await Promise.all(A.incumbentEvidencePaths.map(readPath)),resolved=A.incumbentAdjudications(r,proofs),nonIncumbents=A.nonIncumbentAdjudications(r,proofs),city=A.taipeiIncumbencyReview(r);
   for(const e of result.counties){
    const ds=r.districts.filter(d=>key(d.county)===e.county),cs=ds.flatMap(d=>d.candidates),conflict=p.counties.find(c=>key(c.county)===e.county)?.incumbentConflict;
    quota(e,ds,'regional');
    add(e,'gender','区域候选人性别（已存值）',cs.filter(c=>['男','女'].includes(c.gender)).length,cs.length);
    const complete=ds.reduce((n,d)=>n+d.candidates.filter(c=>{const k=d.code+':'+c.number,v=city.get(k);return v?typeof v.value==='boolean':resolved.has(k)||nonIncumbents.has(k)||(!conflict&&typeof c.incumbent==='boolean');}).length,0);
    // The historical mirror flag describes the original discrepancy, not its current adjudication state.
    // Reconcile only elected-member aggregates against individually accepted evidence; never infer
    // the remaining candidates' incumbency from a closed aggregate.
    const profile=p.counties.find(c=>key(c.county)===e.county);
    const currentElected=ds.reduce((n,d)=>n+d.candidates.filter(c=>c.elected&&(city.has(d.code+':'+c.number)?city.get(d.code+':'+c.number).value===true:resolved.has(d.code+':'+c.number)||c.incumbent===true)).length,0);
    const cityPending=ds.some(d=>d.candidates.some(c=>city.get(d.code+':'+c.number)?.value===null));
    const aggregateClosed=!!conflict&&currentElected===profile.nccu.incumbent;
    const state=(conflict&&!aggregateClosed)||cityPending||(e.county===key('臺南市')&&resolved.has('03|021|01:5'))?'conflict':'unverified';
    if(conflict){
     e.incumbencyAggregateReview={original:profile.mirror.incumbent,reference:profile.nccu.incumbent,afterAdjudication:currentElected,status:aggregateClosed?'reconciled':'unresolved',source:'sources/history-expansion/national-assembly-1996-nccu-elected-profile-review.json'};
     if(aggregateClosed){
      e.coverageNotes.push('当选人现任汇总差额已由逐人证据裁定闭合：'+currentElected+'／'+profile.nccu.incumbent+'；原镜像异文留档，其他候选人仍待独立核实。');
      if(!cityPending&&!e.sourceConflictNote&&e.status==='conflict'&&e.verificationStatus==='conflict'){
       e.status='core';e.verificationStatus='partial';e.sourceState='archive_checked';
      }
     }
    }
    if(e.county===key('臺南市')&&resolved.has('03|021|01:5')){
     if(complete!==2||cs.length!==15||currentElected!==1)throw Error('1996原台南市现任范围错误');
     e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';
     e.sourceConflictNote='唐碧娥当届公报职业明确为国大代表，政大逐人N异文与李金亿姓名等原台南来源差异保留；其余13人现任仍待核。';
     const meta=resolved.get('03|021|01:5');
     for(const target of [e,result.all])addArchiveReview(target,[{group:'identity',label:'当届公报职业逐人证据裁定（原台南市）',complete:1,total:1}],'唐碧娥当届职业明确国大代表；官方履历与1991当时当选报道交叉核实。政大N异文与其余13人现任冲突保留。',[A.incumbentEvidencePaths[12]],{title:'1996年原台南市当届现任逐人裁定',headers:['选区','号次','姓名','原镜像','裁定','证据'],rows:[[norm('臺南市第一選區'),5,norm('唐碧娥'),'否','是',meta.incumbent_evidence]],links:[['当届公报',meta.incumbent_source],['立法院任期履历',meta.incumbent_additional_source]]});
    }
    // A separate local minority name/return ambiguity remains in Hsinchu City.
    if(e.county===key('新竹市')&&e.coverageNotes.some(t=>t.includes('77票暂不归属'))){
     e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';
     e.sourceConflictNote='新竹市少数民族地方票77票姓名异文待核；区域当选人现任汇总已闭合。';
    }
    add(e,'incumbent_at_election','区域候选人现任（含逐人证据裁定）',complete,cs.length,'identity',state);
    const metric=e.metrics.find(m=>m.key==='incumbent_at_election');if(metric)Object.assign(metric,{complete,total:cs.length,auditState:state,label:'区域候选人现任（含逐人证据裁定）'});
    if(e.county===key('南投縣')&&nonIncumbents.has('03|008|02:3')){
     const meta=nonIncumbents.get('03|008|02:3');
     if(nonIncumbents.size!==7||complete!==2||cs.length!==11)throw Error('1996南投非现任覆盖范围错误');
     for(const target of [e,result.all])addArchiveReview(target,[{group:'identity',label:'任期逐人证据裁定（南投县）',complete:1,total:1}],'当届公报、本人及同次选举对手独立回述仅任一届、立法院第三届履历与政大N确认湯火聖非现任；其余现任及来源冲突保留。',[A.incumbentEvidencePaths[11]],{title:'1996年南投县非现任逐人裁定',headers:['选区','号次','姓名','原镜像','裁定','证据'],rows:[[norm('南投縣第二選區'),3,norm('湯火聖'),'否','否',meta.incumbent_evidence]],links:[['本人任期回述',meta.incumbent_source],['同次选举对手回述',meta.incumbent_additional_source]]});
    }
    if(e.county===key('雲林縣')&&nonIncumbents.has('03|009|02:1')){
     const meta=nonIncumbents.get('03|009|02:1');
     if(![6,7].includes(nonIncumbents.size)||complete!==2||cs.length!==16)throw Error('1996云林非现任覆盖范围错误');
     for(const target of [e,result.all])addArchiveReview(target,[{group:'identity',label:'首次从政逐人证据裁定（云林县）',complete:1,total:1}],
      '当届公报、同期报道、地方志及独立从政经历回述与政大逐人N交叉核实，蔡永常非现任；出生年异文及其余现任冲突保留。',[A.incumbentEvidencePaths[10]],{title:'1996年云林县非现任逐人裁定',headers:['选区','号次','姓名','原镜像','裁定','证据'],
      rows:[[norm('雲林縣第二選區'),1,norm('蔡永常'),'否','否',meta.incumbent_evidence]],links:[['从政经历回述',meta.incumbent_source],['官方地方志',meta.incumbent_additional_source]]});
    }
   }
   add(result.all,'minority_town_returns','少数民族选区完整县市及乡镇候选人票',0,null,'geography','unverified');
   add(result.all,'minority_turnout','少数民族县市及乡镇四项投票统计',0,null,'statistics','unverified');
   for(const b of m.ballots){add(result.all,'reserved_seats_'+b.ballot,'法定妇女保障名额及适用制度（'+b.ballot+'）',valid(b.stats.reserved_seats)&&b.stats.reserved_seats_source?1:0,1,'statistics','unverified');}
   const nominees=l.groups.flatMap(g=>g.candidates);
   add(result.all,'nominee_gender','旧制名单逐人性别（已存值）',nominees.filter(c=>['男','女'].includes(c.gender)).length,nominees.length);
   add(result.all,'reserved_seats_list','旧制名单妇女保障制度及法定名额（统一字段）',l.groups.filter(g=>valid(g.reserved_seats)&&g.reserved_seats_source).length,l.groups.length,'statistics','unverified');
   add(result.all,'minority_incumbent','少数民族候选人现任（无已知来源冲突）',m.ballots.filter(b=>!p.minority.find(a=>a.ballot===b.ballot)?.incumbentConflict).flatMap(b=>b.candidates).filter(c=>typeof c.incumbent==='boolean').length,m.ballots.flatMap(b=>b.candidates).length,'identity','conflict');
  }else if(office==='national-assembly'&&year===1991){
   const d=await readPath('reports/history-expansion-national-assembly-1991-roster-inventory.json');
   for(const e of result.counties){
    const ds=d.districts.filter(c=>key(c.county)===e.county);
    quota(e,ds,'regional');
    add(e,'independent_roster','区域选区独立原件（非二手暂存）',ds.filter(c=>c.sourceTier==='official-archive').length,ds.length,'coverage','unverified');
    add(e,'direct_identity_review','区域候选人姓名、号次、推荐、性别、现任及当选逐项原件核验',0,null,'identity','unverified');
   }
   add(result.all,'minority_town_returns','少数民族选区完整县市及乡镇候选人票',0,null,'geography','unverified');
   add(result.all,'minority_turnout','少数民族县市及乡镇四项投票统计',0,null,'statistics','unverified');
   add(result.all,'reserved_seats_minority','少数民族法定妇女保障名额及适用制度',0,2,'statistics','unverified');
   add(result.all,'reserved_seats_list','旧制名单妇女保障制度及法定名额',0,null,'statistics','unverified');
   add(result.all,'nomination_rank','旧制正式提名名录及排序核验',result.all.officialListWinnerEvidence?.verifiedNominationRanks??0,160,'identity','unverified');
   add(result.all,'nominee_gender','旧制名单逐人性别核验',result.all.officialListWinnerEvidence?.matchedNomineeGenderFields??0,160,'identity','unverified');
  }else if(office==='national-assembly'&&year===2005){
   const d=await readPath('assets/history-national-assembly-2005.json'),ns=await archive('national-assembly-2005-nomination-text-staging'),people=d.lists.flatMap(g=>result.all.rosterVerified?g.nominees:g.members);
   add(result.all,'nominee_gender',result.all.rosterVerified?'正式提名者性别':'正式当选者性别（明确标记）',people.filter(c=>['男','女'].includes(c.gender||c.genderMarker)).length,people.length,'identity','unverified');
   add(result.all,'nomination_rank','最终提名顺序核验',result.all.rosterVerified?686:ns.totals.finalRankVerified,ns.totals.finalCountReference,'identity','unverified');
   add(result.all,'reserved_seats_list','名单妇女保障制度及法定名额',d.lists.filter(g=>valid(g.reserved_seats)&&g.reserved_seats_source).length,d.lists.length,'statistics','unverified');
  }
  if(office==='national-assembly'&&[1991,1996].includes(year)){const early=year===1991,[q,r,l,m]=await Promise.all([readPath(assemblyQuotaPaths[year]),archive(early?'national-assembly-1991-seat-distribution-staging':'national-assembly-1996-regional-raw-reconciled'),early?archive('national-assembly-1991-list-text-review'):archive('national-assembly-1996-list-roster-staging'),early?null:archive('national-assembly-1996-minority-raw-reconciled')]);assemblyLegalQuota(result,q,r,l,m,norm);}
  result.all.coverageNotes.push('统一标准：妇女保障以当届法定名额及来源为准，未录统一字段不等于零，也不等于尚无任何局部原件。');
  result.all.verificationReports=[...new Set([...(result.all.verificationReports||[]),'config/election-data-requirements.json'])];
  return result;
 }
 function isEarlyLocalCycle(office,year){return year===1989&&['mayor','council'].includes(office)||year===1990&&['council','township'].includes(office);}

const nantouCouncilYearbookPath='sources/history-expansion/research/1990-1994-nantou-council-county-profile/county-profiles.json',nantouExecutiveYearbookPath='sources/history-expansion/research/nantou-yearbook-executive-legislative/evidence.json';
function nantouStats(p,expected){
 const keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 if(!p||keys.some((k,i)=>!Number.isSafeInteger(p[k])||p[k]!==expected[i])||p.ballots_cast!==p.valid_votes+p.invalid_votes||p.ballots_cast>p.registered_voters)throw Error('南投县年报投票统计对账失败');
 return Object.fromEntries(keys.map(k=>[k,p[k]]));
}
function adjudicateNantouMayor1989(raw,proof){
 const rows=proof?.records?.filter(x=>x.office==='mayor'&&x.nature==='regular'&&x.election_date==='1989-12-02'&&x.level==='county'),p=rows?.[0],d=raw?.contests?.find(x=>x.county==='南投縣');
 if(proof?.county!=='南投縣'||proof.source_archive_sha256!=='b2e35ae198d922e3cb1a09c6d4515689d82f68a4f0151a316644f46f2153726d'||proof.tables?.['3-8']?.sha256!=='8af16cf549ff11fe9d5e8edef5431be1114d88230a27a905ce22e28cd193a621'||rows?.length!==1||p.table!=='3-8'||p.row!==22||p.winner_name_as_printed!=='林源朗'||p.candidate_counts_as_printed?.total!==3||raw.year!==1989||raw.office!=='mayor'||!d||d.candidates.length!==3||!d.candidates.some(x=>x.name==='林源朗')||d.candidates.reduce((n,x)=>n+x.votes,0)!==269317||d.sourceVoteSum!==269317)throw Error('1989南投县长年报来源不符');
 const stats=nantouStats(p.statistics,[343186,275278,269317,5961]);
 if(Object.keys(stats).some(k=>d[k]!=null&&d[k]!==stats[k]))throw Error('1989南投县长已有统计冲突');
 return {...raw,contests:raw.contests.map(x=>x===d?{...x,...stats,countyStatisticsSource:{url:proof.source_index,archive:proof.source_archive,locator:'3-8.xls 第22行',sha256:proof.tables['3-8'].sha256}}:x)};
}
function appendNantouMayor1989Profile(out,proof,norm){
 const e=out.counties.find(x=>x.county===countyKey(norm('南投縣'),1989)),d=e?.earlyMayor1989?.[0];
 if(out.office!=='mayor'||out.year!==1989||!d||!d.candidates.some(x=>x.name==='林源朗'&&x.elected===true)||!d.countyStatisticsSource)throw Error('1989南投县长正式当选证据不符');
 const stats=nantouStats(d,[343186,275278,269317,5961]),note='南投县政府统计要览3-8第22行，县选委会资料：四项县级投票统计与三人票数合计闭合；不推个人性别、推荐、现任或乡镇票。';
 for(const x of [e,out.all])addArchiveReview(x,[],note,[nantouExecutiveYearbookPath],x===e?{title:'1989南投县长县级投票统计',headers:['地区','选举人数','投票人数','有效票','无效票'],rows:[[norm('南投縣'),...Object.values(stats)]],links:[['县政府统计要览',proof.source_index]]}:null);
 if(e.status!=='conflict'){e.status='partial_verified';e.verificationStatus='partial';e.sourceState='archive_checked';}
 return out;
}
function appendNantou1990CountyProfile(out,proof,norm){
 const e=out.counties.find(x=>x.county===countyKey(norm('南投縣'),1990)),r=proof?.records?.find(x=>x.election_date==='1990-01-20'),conf=proof?.unresolved_1990_elected_sex_split;
 if(out.office!=='council'||out.year!==1990||proof?.county!=='南投縣'||proof.source?.member_sha256!=='b83b963dbfd685f880cf221197b54cb2bc7548d0df47978fdb228074e6bf2d3b'||r?.term!==12||r.source_cells!=='A19:Q19'||r.statistics?.candidate_count!==71||r.statistics?.elected_count!==37||conf?.yearbook?.male!==28||conf.yearbook.female!==9||conf.term_roster?.male!==29||conf.term_roster.female!==8||e?.earlyResearch?.kind!=='nantou'||e.earlyResearch.data?.members?.length!==37)throw Error('1990南投县议员年报范围不符');
 const stats=nantouStats(r.statistics,[343760,256067,251024,5043]),note='南投县1990年第12届县议员：县政府统计要览3-9第19行，县级四项完整，候选71及当选37为汇总；当选性别年表28男9女、议事录29男8女仍冲突。未取得逐人票表，不分摊七区。';
 for(const x of [e,out.all])addArchiveReview(x,[{group:'statistics',label:'南投县县级四项投票统计',complete:4,total:4}],note,[nantouCouncilYearbookPath],x===e?{title:'1990南投县议员县级投票统计',headers:['地区','选举人数','投票人数','有效票','无效票'],rows:[[norm('南投縣'),...Object.values(stats)]],links:[['县政府统计要览',proof.source.index_url]]}:null);
 e.nantouCountyProfile={...stats,source:proof.source.index_url,sourceLocator:r.source_cells};
 e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';
 e.earlyAuditGaps=[...(e.earlyAuditGaps||[]),{field:'source_conflict',status:'conflict',source:nantouCouncilYearbookPath,note:'1990当选性别汇总28男9女／任期名册29男8女；正式当选公告待核，不改逐人。'}];
 return out;
}

const lienchiang1990Path="sources/history-expansion/research/1990-lienchiang-township-returns/evidence.json";
const lienchiang1990GenderPath="sources/history-expansion/research/1990-lienchiang-township-gender/evidence.json";
const lienchiang1990ElectoratePath="sources/history-expansion/research/1990-lienchiang-township-electorate/evidence.json";
function appendLienchiang1990Returns(out,p,norm=defaultNorm,genderProof,electorateProof){
 const fail=()=>{throw Error('1990连江四乡县志票表证据不符')},ds=p?.districts,e=p?.contest,src=p?.sources;
 const expected=[['南竿鄉',1328,[['陳書禮',1328,true,false]]],['北竿鄉',552,[['王詩乾',552,true,false]]],['莒光鄉',305,[['曹爾思',180,true,false],['陳樂團',125,false,true]]],['東引鄉',286,[['陳寶銘',286,true,true]]]];
 if(out.office!=='township'||out.year!==1990||e?.date!=='1990-01-20'||e.county!=='連江縣'||e.office!=='township'||e.nature!=='regular'||e.expectedCandidates!==5||e.districtCount!==4||ds?.length!==4||p.county?.validVotes!==2471||p.county.registeredVoters!==null||p.county.ballotsCast!==null||p.county.invalidVotes!==null||src?.chronicle?.sha256!=='a53ce49bbf876887f49461d558fab90511c53200cb672f1bb49ea1eb2cb46f21'||src?.paper?.sha256!=='6409f7dd0299e72e33d61a34c1d4f9d01e9b16246a13aa75ac9ab171e3009df7')fail();
 for(const [i,d] of ds.entries()){
  if(d.district!==expected[i][0]||d.seats!==1||d.registeredVoters!==null||d.validVotes!==expected[i][1]||JSON.stringify(d.candidates.map(c=>[c.name,c.votes,c.elected,c.incumbent]))!==JSON.stringify(expected[i][2])||d.candidates.some(c=>c.ballotNumber!==null||c.gender!==null||c.partyRecommendation!==null)||d.candidates.reduce((n,c)=>n+c.votes,0)!==d.validVotes||d.candidates.filter(c=>c.elected).length!==1||d.ballotsCast!==(i===3?391:null)||d.invalidVotes!==(i===3?105:null)||!src[d.incumbencySource]?.url?.startsWith('https://'))fail();
 }
 if(JSON.stringify(p.juguangSubareaReturns.map(x=>x.candidateVotes))!==JSON.stringify([[99,29],[81,96]])||ds[3].validVotes+ds[3].invalidVotes!==ds[3].ballotsCast)fail();
 const genderRows=genderProof?.rows, genderByName=new Map((genderRows||[]).map(r=>[r.district+'|'+r.name,r]));
 if(genderProof?.contest?.date!==e.date||genderProof?.taskId!=='09ecbc212dd2bb9fdd321cb9'||genderRows?.length!==5||genderByName.size!==5||ds.some(d=>d.candidates.some(c=>{const g=genderByName.get(d.district+'|'+c.name);return !g||g.knownVotes!==c.votes||g.knownElected!==c.elected||g.previousGender!==null||g.proposedGender!=='男'||!g.sourceUrl?.startsWith('https://')||!g.locator;})))fail();
 const ep=electorateProof,er=ep?.rows,registered=new Map();
 if(ep?.taskId!=='9ef958511ae518502af526bb'||ep.pollingDate!==e.date||ep.county!==e.county||ep.office!==e.office||ep.nature!==e.nature||ep.source?.sha256!==src.paper.sha256||ep.source?.pdfPage!==43||ep.source?.status!=='contemporaneous-newspaper-explicit-count-not-official-return'||er?.length!==3||ep.missing?.district!=='莒光鄉'||ep.missing.registeredVoters!==null||ep.missing.countyRegisteredVoters!==null)fail();
 for(const r of er){const d=ds.find(x=>x.district===r.district),n=r.registeredVoters,raw=Number([...r.registeredVotersRaw].map(x=>'零一二三四五六七八九'.indexOf(x)).join(''));if(!d||registered.has(r.district)||d.registeredVoters!==null||!Number.isSafeInteger(n)||n<=0||n!==raw||n<d.validVotes||r.validVotesCrosscheck!==d.validVotes||(d.ballotsCast!==null&&(n<d.ballotsCast||r.ballotsCastAlreadyRecorded!==d.ballotsCast||r.invalidVotesAlreadyRecorded!==d.invalidVotes)))fail();registered.set(r.district,n);}
 if(JSON.stringify(ds.map(d=>registered.get(d.district)??null))!=='[1742,714,null,462]')fail();
 const county=countyKey(norm('連江縣'),1990),prior=out.counties.find(x=>x.county===county);
 if(prior&&prior.status!=='unknown')fail();
 const metric=(group,label,complete,total)=>({group,label,complete,total}),metrics=[metric('coverage','连江已录乡镇选区',4,4),metric('core','连江完整候选人得票',5,5),metric('identity','连江当选标记',4,4),metric('identity','连江投票日现任身份',5,5),metric('identity','连江候选号次',0,5),metric('identity','连江性别（跨资料身份核验）',5,5),metric('identity','连江正式推荐政党',0,5),metric('statistics','连江选举人数',registered.size,4),metric('statistics','连江投票人数',1,4),metric('statistics','连江有效票（逐人票和）',4,4),metric('statistics','连江无效票',1,4)];
 const note='1990-01-20四乡五名候选人得票及四位当选者与《连江县志》公开转录逐人一致；同期马祖日报原页由研究分支转录，主聊天未能重新打开。有效票以完整候选票精确加总；东引投票391、无效105由乡公所乡志检索原文核实。现任由各乡任期史料交叉核对。五人性别按同人同职的地方原刊、乡志与碑文称谓核验，非当届登记字段；同期《马祖日报》1990-01-22第2版（PDF43）乡长结果段补南竿1742、北竿714、东引462选举人数，与现有候选票及东引实投逐项对账；主聊天未重新取得扫描，按蛋卷原件转录和既有同档指纹接受。莒光及全县选举人数、号次、正式推荐、其他三乡实投和无效票、原始选务公告仍待核。';
 const gap=(field,note,status='unverified')=>({field,source:lienchiang1990Path,note,status});
 const entry={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'partial_verified',rosterVerified:false,rosterCountVerified:true,contests:4,candidates:5,towns:0,townRows:0,metrics,verificationReports:[lienchiang1990Path,lienchiang1990GenderPath,lienchiang1990ElectoratePath],coverageNotes:[note],earlyAuditGaps:[gap('independent_roster','当届正式登记清册待核'),gap('source_verification','同期报纸扫描与县选委会原表待复阅'),gap('ballot_number','5人号次待核','missing'),gap('party','5人当届正式推荐待核','missing'),gap('registered_voters','南竿、北竿、东引已补；莒光及全县选举人数待核','missing'),gap('ballots_cast','南竿、北竿、莒光实投待核','missing'),gap('invalid_votes','南竿、北竿、莒光无效票待核','missing'),gap('historical_boundary','当届历史边界待核')],archiveSource:src.paper.url.split('#')[0],archiveSecondarySource:src.chronicle.url,archiveDisplay:{title:'查看连江四乡逐人选举结果',secondary:'查看连江县志第四届乡长选举',party:'正式推荐政党',partyField:'nomination_as_printed'},archiveTownships:ds.map(d=>({town:norm(d.district),candidates:d.candidates.map(c=>({number:null,name:c.name,gender:genderByName.get(d.district+'|'+c.name).proposedGender,genderSource:genderByName.get(d.district+'|'+c.name).sourceUrl,genderEvidenceReport:lienchiang1990GenderPath,nomination_as_printed:null,votes:c.votes,elected:c.elected,incumbent:c.incumbent,unknownNumberEvidence:true,pdf_page:41,share:100*c.votes/d.validVotes,statistics:{registered_voters:registered.get(d.district)??null,ballots_cast:d.ballotsCast,valid_votes:d.validVotes,invalid_votes:d.invalidVotes},registeredVotersSource:registered.has(d.district)?ep.source.url:null,source:src.chronicle.url,incumbentSource:src[d.incumbencySource].url}))}))};
 out.counties=[...out.counties.filter(x=>x.county!==county),entry];out.all.contests+=4;out.all.candidates+=5;out.all.metrics.push(...metrics);out.all.verificationReports.push(lienchiang1990Path,lienchiang1990GenderPath,lienchiang1990ElectoratePath);out.all.coverageNotes.push(note);return out;
}

const kinmen1990PartialPath="sources/history-expansion/research/1990-1992-kinmen-township-returns/evidence.json";
function appendKinmen1990Partial(out,p,norm=defaultNorm){
 const fail=()=>{throw Error('1990金门县志部分票表证据不符')},r=p?.regular,c=r?.countyProfile,w=r?.winners,b=p?.byElection;
 const expected=[['金城鎮','徐文理',6306],['金寧鄉','許加發',3266],['金湖鎮','陳永財',2909],['金沙鎮','陳佳結',2240],['烈嶼鄉','林媽端',1246]];
 if(out.year!==1990||out.office!=='township'||p?.schemaVersion!==1||r?.date!=='1990-01-20'||r.county!=='金門縣'||r.nature!=='regular'||r.office!=='township'||w?.length!==5||JSON.stringify(w.map(x=>[x.district,x.name,x.votes]))!==JSON.stringify(expected)||w.some(x=>x.gender!=='男'||x.elected!==true||x.partyRecommendation!==null||x.ballotNumber!==null||x.incumbent!==null)||c?.registeredVoters!==23944||c.ballotsCast!==20753||c.candidateCount!==9||c.candidatesMale!==9||c.validVotes!==null||c.invalidVotes!==null||c.turnoutPrintedPct!==86.67||r.winnerCountScope?.referenceAggregateWinnerCount!==6||r.notElectedEntry?.participation!=='appointed-continuation'||p.sources?.winners?.sha256!=='e98c5c1fff9cfca4352b4a32cb6d1a82ade588efd512b092f564b6a8a0dbe909'||b?.date!=='1992-03-28'||b.candidates?.[0]?.votes!==3281)fail();
 const review=p.incumbencyReview, rows=review?.rows||[], known=new Map();
 if(review?.date!==r.date||review?.office!=='township'||review?.county!==r.county||rows.length!==4)fail();
 for(const x of rows){const key=x.district+'|'+x.name,src=review.sources?.[x.source];if(known.has(key)||w.filter(y=>y.district+'|'+y.name===key).length!==1||typeof x.incumbent!=='boolean'||x.incumbent!==(x.name===x.officeholderOnPollDay)||!(x.tenureHolderFrom<=r.date&&r.date<=x.tenureHolderTo)||!src?.url?.startsWith('https://')||!/^[a-f0-9]{64}$/.test(src.sha256))fail();known.set(key,{incumbent:x.incumbent,incumbentSource:src.url});}
 const winners=w.map(x=>({...x,...known.get(x.district+'|'+x.name)}));
 const county=countyKey(norm('金門縣'),1990),prior=out.counties.find(x=>x.county===county);if(prior&&prior.status!=='unknown')fail();
 const metric=(group,label,complete,total)=>({group,label,complete,total}),metrics=[metric('coverage','金门县志有票数的当选者',5,5),metric('core','金门已录候选人得票（非完整票表）',5,9),metric('identity','金门当选者原印性别',5,5),metric('identity','金门候选号次',0,9),metric('identity','金门正式推荐政党',0,9),metric('identity','金门现任身份',known.size,9),metric('statistics','金门县级四项投票统计',2,4)];
 const note='金门县志印283页由主聊天独立复阅图像：五乡镇当选者姓名、得票、性别与研究转录一致；县统计年报表3-11文字层确认县级选举人数23944、实投20753、候选9人及86.67%。原表另列乌坵任职人员但无票，研究县志大事记指派任续任，旧年报6人计数口径保留待核。五名胜者票数不等于全县有效票。四位其余候选人姓名票数、全员号次及正式推荐和各乡统计仍缺。四名当选者的投票日在任另据镇公所历任表及金宁乡志核验，仍有五名候选者待核。';
 const gap=(field,note,status='unverified')=>({field,source:kinmen1990PartialPath,note,status});
 const entry={county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'partial_verified',rosterVerified:false,rosterCountVerified:false,contests:5,candidates:0,towns:0,townRows:0,metrics,verificationReports:[kinmen1990PartialPath],coverageNotes:[note],earlyAuditGaps:[gap('candidate_results','其余4人姓名和得票、完整各乡票表待核','missing'),gap('independent_roster','正式登记清册待核'),gap('party','党籍不等于推荐，9人正式推荐待核','missing'),gap('ballot_number','9人号次待核','missing'),gap('incumbent_at_election','已核4人投票日在任；其余5人待核','missing'),gap('turnout','县级有效无效票及各乡四项统计待核','missing'),gap('source_conflict','旧表6人与五个有票数当选者的口径待核','conflict'),gap('historical_boundary','当届历史边界待核')],kinmen1990PartialReturns:{winners,countyProfile:c,scopeConflict:r.winnerCountScope},centralEarlySections:[{title:'1990金门五乡镇县志当选人（非完整候选人票表）',headers:['乡镇','当选人','性别','得票数','原印党籍（非推荐）','投票日现任'],rows:winners.map(x=>[norm(x.district),norm(x.name),x.gender,x.votes,norm(x.partyMembershipPrinted),x.incumbent===null?'待核':x.incumbent?'是':'否']),links:[['县志印283页',p.sources.winners.url+'#page=63'],['统计年报表3-11',p.sources.admin.url+'#page=25'],...rows.map(x=>[norm(x.district)+'历任表',review.sources[x.source].url])]} ,{title:'1990金门县级部分统计',headers:['选举人数','实投','有效票','无效票','候选人数'],rows:[[c.registeredVoters,c.ballotsCast,'待核','待核',c.candidateCount]],links:[['统计年报表3-11',p.sources.admin.url+'#page=25']]}]};
 out.counties=[...out.counties.filter(x=>x.county!==county),entry];out.all.contests+=5;out.all.metrics.push(...metrics);out.all.verificationReports.push(kinmen1990PartialPath);out.all.coverageNotes.push(note);return out;
}

const nantou1990TownshipPath="sources/history-expansion/research/1990-nantou-township-yearbook/evidence.json";
function appendNantou1990TownshipYearbook(out,p,norm=defaultNorm){
 const fail=()=>{throw Error('1990南投乡镇市长统计要览证据不符')},rs=p?.rows,keys=['electorate','ballots','valid','invalid'],expected=[["南投市","魏清彬",3,59422,45747,43565,2182],["埔里鎮","蔡和憲",3,53754,40049,39176,873],["草屯鎮","莊萬振",2,55230,42972,41561,1411],["竹山鎮","張明雄",3,39542,29272,28693,579],["集集鎮","黃炎明",2,8808,6829,6741,88],["名間鄉","李柏松",2,26569,20986,20615,371],["鹿谷鄉","陳調槐",3,14906,10949,10793,210],["中寮鄉","廖文章",2,13763,10739,10574,165],["魚池鄉","黃宋華",2,12627,8336,8169,167],["國姓鄉","莫健明",3,17376,12304,12088,216],["水里鄉","沈吉田",2,17369,11695,11290,405],["信義鄉","全文盛",5,10946,7589,7424,165],["仁愛鄉","沈明德",2,9379,6397,6284,113]];
 if(out.office!=='township'||out.year!==1990||p?.schemaVersion!==1||p.office!=='township'||p.nature!=='regular'||p.county!=='南投县'||p.date!=='1990-01-20'||p.source?.sha256!=="83c950b32ea5d5dfced6174b8334bff13e6cffaefa604b47a9ec242f07113dba"||JSON.stringify(p.source.workbooks?.map(x=>x.sha256))!=="[\"0f20965c9c63a82fcc14890eb7f5c9a189b24bf9ead1a4dcaf90815217ed1edb\",\"44643004baf78653647e1252566176599abff6dbbce4dd2469f6a79c489e7457\"]"||p.source.catalogUrl!=="https://www.nantou.gov.tw/big5/bureau/download_detail.php?cid=1375&dptid=376480000au230000&id=100565"||!Array.isArray(rs)||rs.length!==13||JSON.stringify(rs.map(x=>[x.district,x.winnerReported,x.candidatesReported,...keys.map(k=>x.originalTurnout[k])]))!==JSON.stringify(expected)||rs.reduce((n,x)=>n+x.candidatesReported,0)!==34)fail();
 for(const r of rs){const o=r.originalTurnout,v=r.proposedTurnout;if(r.date!==p.date||r.termLabel!==(r.district==='南投市'?'第4屆':'第11屆')||r.candidateVotes!==null||r.formalElectionNotice!==null||r.partyRecommendation!==null||v.electorate!==o.electorate||!Number.isSafeInteger(v.electorate)||v.electorate<=0)fail();if(r.district==='鹿谷鄉'){if(!r.arithmeticConflict||o.valid+o.invalid-o.ballots!==54||keys.slice(1).some(k=>v[k]!==null))fail()}else if(r.arithmeticConflict||keys.some(k=>!Number.isSafeInteger(v[k])||v[k]<0||v[k]!==o[k])||v.electorate<v.ballots||v.ballots!==v.valid+v.invalid)fail();}
 const county=countyKey(norm('南投縣'),1990),prior=out.counties.find(c=>c.county===county);if(prior&&prior.status!=='unknown')fail();
 const metric=(group,label,complete,total)=>({group,label,complete,total}),metrics=[metric('coverage','南投县乡镇市统计要览选区',13,13),metric('identity','南投县汇编所载当选姓名（非正式公告）',13,13),metric('core','南投县完整逐人票表',0,13),metric('statistics','南投县选举人数',13,13),metric('statistics','南投县投票人数',12,13),metric('statistics','南投县有效票',12,13),metric('statistics','南投县无效票',12,13),metric('statistics','南投县四项闭合投票统计',12,13)];
 const note="南投县政府96年统计要览表3-11，印3-26–3-29页：1990年1月20日13乡镇市选举，34人为参选汇总，原表列13名胜者；12地四项闭合、鹿谷仅录选举人数14906，实投10949与有效10793+无效210差54，不反推或混入1992补选。原工作簿与汇整表同一出版物；本轮复阅官方目录并逐行复算研究转录，未重取RAR原件。正式逐人票表、当选公告、推荐、性别、号次、现任及历史边界仍待核。";
 const gap=(field,note,status='unverified',district='')=>({field,source:nantou1990TownshipPath,note,status,district});
 const entry={county,status:'conflict',dataStatus:'partial',verificationStatus:'conflict',sourceState:'conflict',rosterVerified:false,rosterCountVerified:false,contests:13,candidates:0,towns:0,townRows:0,metrics,verificationReports:[nantou1990TownshipPath],coverageNotes:[note],earlyAuditGaps:[gap('candidate_results','34人完整名录和逐人得票待查','missing'),gap('independent_roster','正式登记清册及当选公告待核'),gap('elected','汇编当选姓名13人；正式当选公告待核'),gap('ballot_number','34人号次待核','missing'),gap('party','34人正式推荐待核','missing'),gap('gender','34人性别待核','missing'),gap('incumbent_at_election','34人投票日现任待核','missing'),gap('source_verification','官方汇编已获研究原档，正式选举原表及独立原件仍待核'),gap('turnout','鹿谷仅选举人数可录，实投及有效无效待查','missing','鹿谷乡'),gap('source_conflict','鹿谷原表10949实投，10793有效+210无效=11003，相差54','conflict','鹿谷乡'),gap('historical_boundary','当届法定范围与历史边界待核')],nantou1990TownshipSummary:{rows:rs,expectedCandidates:34,completeTurnoutRows:12},centralEarlySections:[{title:'1990南投13乡镇市长选举概况（汇编，不是完整候选人票表）',headers:['乡镇市','汇编所载当选人','参选人数','选举人数','投票人数','有效票','无效票'],rows:rs.map(r=>[norm(r.district),norm(r.winnerReported),r.candidatesReported,...keys.map(k=>r.proposedTurnout[k]??'待核')]),links:[['县政府96年统计要览，表3-11',p.source.catalogUrl]]}]};
 out.counties=[...out.counties.filter(c=>c.county!==county),entry];out.all.contests+=13;out.all.metrics.push(...metrics);out.all.verificationReports.push(nantou1990TownshipPath);out.all.coverageNotes.push(note);return out;
}


const taichung1990WaipuPath='sources/history-expansion/research/1990-waipu-township-returns/reviewed-profile.json',taichung1990TownFollowupPath='sources/history-expansion/research/1990-taichung-taiping-wuqi-longjing/evidence.json';
function appendTaichung1990Followup(out,proof,original,waipu,norm=defaultNorm){
 const fail=()=>{throw Error('1990原台中县追加地方志凭据不符')},c=out.counties.find(x=>x.county===countyKey(norm('臺中縣'),1990)),rows=proof?.rows;
 if(out.year!==1990||!c||!['township','council'].includes(out.office)||proof?.date!=='1990-01-20'||proof.county!=='臺中縣'||rows?.length!==10||new Set(rows.map(x=>x.office+'|'+x.contest+'|'+x.name)).size!==10||rows.some(x=>x.date!==proof.date||x.county!==proof.county||x.votes!==null||x.ballot_number!==null||x.party_recommendation!==null||!proof.sources[x.source_id]||!/^[a-f0-9]{64}$/.test(proof.sources[x.source_id].sha256)))fail();
 const town=rows.filter(x=>x.office==='township'),council=rows.filter(x=>x.office==='council'),m=(group,label,complete,total)=>({group,label,complete,total});
 if(town.map(x=>x.name).join('|')!=='余振瑩|李文峰|王瑞宏|劉瑞龍'||town.map(x=>x.incumbent_at_election).join('|')!=='false|false|true|false'||town[0].gender!=='男'||town[3].gender!=='男'||town[0].election_outcome!=='gazette_elected'||town[1].election_outcome!=='gazette_not_elected'||town[2].election_outcome!=='elected_term_roster_only'||town[3].election_outcome!==null||!original.county_local_extractions.some(x=>x.area==='龍井鄉'&&x.winner===town[3].name)||council.length!==6||council.filter(x=>x.gender==='女').length!==1||council.some(x=>x.contest!=='第七選區'||x.election_outcome!=='gazette_elected'||!original.county_council_term_roster.archive_membership.some(y=>y.name_as_displayed===x.name)))fail();
 if(out.office==='township'){
  const p=waipu,ks=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(p?.date!==proof.date||p.county!==proof.county||p.town!=='外埔鄉'||p.reportedWinner!=='姚應龍'||p.candidate_count!==2||ks.map(k=>p[k]).join('|')!=='16359|14308|14003|305'||p.reportedWinnerVotes!==7779||p.registered_voters<p.ballots_cast||p.valid_votes+p.invalid_votes!==p.ballots_cast||Number((100*p.ballots_cast/p.registered_voters).toFixed(2))!==p.recomputedTurnout||p.printedTurnout!==87.46||p.recomputedTurnout!==87.46||p.source.pdfSha256!=='ec38ca57632a471cd21e227a15a0de3b0941289c7afb4f4b8fc540175754f5f7'||p.source.pdfBytes!==51454657||p.source.visualInspection!==true||p.source.evidenceTier!=='official_local_gazetteer_original_image_verified'||p.sourceStatus!=='local_gazetteer_original_image_verified_partial_candidate_returns'||p.priorTranscription?.printedTurnout!==87.94||p.priorTranscription?.transcriptionSha256!=='710fd6fd852c2e9a5d71d32bf11089bf8a7f7b3085895138adaab98bbefdacdf'||p.otherCandidate!==null||p.formalNomination!==null||p.ballotNumber!==null||p.incumbent!==false||JSON.stringify(p.incumbentEvidence)!=="{\"scope\":\"gazetteer_same_office_actual_term_only\",\"sourceUrl\":\"https://www.taichung.gov.tw/media/268294/472514495371.pdf#page=9\",\"pdfPage\":9,\"printedPage\":366,\"pdfSha256\":\"ec38ca57632a471cd21e227a15a0de3b0941289c7afb4f4b8fc540175754f5f7\",\"pdfBytes\":51454657,\"table\":\"表6-7 外埔鄉歷屆鄉長名單\",\"officeHolder\":\"吳桂森\",\"term\":10,\"termStart\":\"1986-03-01\",\"termEnd\":\"1990-03-01\",\"candidate\":\"姚應龍\",\"candidateTerm\":11,\"candidateTermStart\":\"1990-03-01\",\"candidateTermEnd\":\"1994-03-01\",\"pollDate\":\"1990-01-20\",\"identityCrosscheckPage\":34,\"decision\":\"投票日吳桂森实际在任，姚應龍当届同名当选且其任期开始于投票后；仅乡志层级，不推定正式开票表、其余候选或推荐。\"}"||original.county_local_extractions.some(x=>x.area===p.town))fail();
  const n='外埔乡志政府发布原PDF34印391目验：四项统计闭合，姚应龙当选票7,779；原印及复算投票率均87.46%，旧87.94为转录误读并留档。PDF9印366历任乡长表明吴桂森投票日实际在任，姚应龙非现任；仍非当届正式开票表，未以票差补造另一候选票。太平乡两人名录及结果、梧栖镇届期连任线索、龙井乡既有当选人性别及现任证据分别列示；均非正式开票清册。';
  const metrics=[m('statistics','外埔乡志四项投票统计（原图）',4,4),m('core','外埔乡志当选人得票',1,1),m('identity','外埔乡志投票日非现任依据',1,1),m('identity','太平乡志候选姓名',2,2),m('identity','梧栖届期当选线索',1,1),m('identity','地方志现任身份依据',4,4),m('identity','新增乡镇候选人性别依据',2,2)];
  for(const v of [c,out.all])addArchiveReview(v,metrics,n,[taichung1990WaipuPath,taichung1990TownFollowupPath]);
  c.centralEarlySections=[...(c.centralEarlySections||[]),{title:'1990外埔乡长投票概况（乡志原图）',headers:['乡镇','当选人','当选得票','参选人数','选举人数','投票人数','有效票','无效票','原印投票率','复算投票率','投票日现任依据'],rows:[[norm(p.town),norm(p.reportedWinner),p.reportedWinnerVotes,p.candidate_count,...ks.map(k=>p[k]),p.printedTurnout+'%',p.recomputedTurnout+'%',p.incumbent?'是':'否']],links:[['外埔乡志选举段原图',p.source.url],['历任乡长表',p.incumbentEvidence.sourceUrl]]},{title:'1990太平、梧栖、龙井乡镇长地方志证据',headers:['乡镇','姓名','性别','投票日现任依据','地方志结果依据'],rows:town.map(x=>[norm(x.contest),norm(x.name),x.gender??'待核',x.incumbent_at_election?'是':'否',({gazette_elected:'乡志当选',gazette_not_elected:'乡志未当选',elected_term_roster_only:'届期名录连任线索'})[x.election_outcome]||'既有当选资料另列']),links:Object.values(proof.sources).map(x=>[x.title,x.url])}];
 }else{
  const n='太平市志核对原台中县第七选区六位已在届期名册的当选者及性别，5男1女；不增加候选总人数、不把地方志党籍当正式推荐或推定其他候选人结果。';
  for(const v of [c,out.all])addArchiveReview(v,[m('identity','第七区地方志当选人性别依据',6,6),m('identity','第七区地方志当选及选区依据',6,6)],n,[taichung1990TownFollowupPath]);
  c.centralEarlySections=[...(c.centralEarlySections||[]),{title:'1990原台中县第七选区地方志当选证据',headers:['选区','姓名','性别','地方志当选','正式推荐'],rows:council.map(x=>[norm(x.contest),norm(x.name),x.gender,'乡志当选','待核']),links:[['太平市志',proof.sources.tp.url]]}];
 }
 return out;
}

const mayor1989StudyPath='reports/research-handoffs/20261223-mayor1989-nccu-candidate-fields.json';
function appendMayor1989StudyFields(out,p,norm=defaultNorm){
 const expected=[["桃園縣","楊良茂",21836,1,"gender","男",8],["桃園縣","楊良茂",21836,1,"elected",false,8],["桃園縣","張貴木",237026,3,"gender","男",8],["桃園縣","張貴木",237026,3,"elected",false,8],["新竹縣","傅忠雄",94411,2,"gender","男",8],["新竹縣","傅忠雄",94411,2,"elected",false,8],["苗栗縣","張榮顯",14253,1,"number",1,9],["苗栗縣","張榮顯",14253,1,"gender","男",9],["苗栗縣","張榮顯",14253,1,"elected",false,9],["苗栗縣","張秋華",147760,2,"number",2,9],["苗栗縣","陳秀龍",87633,3,"number",3,9],["苗栗縣","陳秀龍",87633,3,"gender","男",9],["苗栗縣","陳秀龍",87633,3,"elected",false,9],["臺中縣","楊嘉猷",237156,1,"gender","男",9],["臺中縣","楊嘉猷",237156,1,"elected",false,9],["彰化縣","施松輝",285842,1,"gender","男",9],["彰化縣","施松輝",285842,1,"elected",false,9],["彰化縣","白忠信",19710,3,"gender","男",9],["彰化縣","白忠信",19710,3,"elected",false,9],["南投縣","楊國平",2130,3,"gender","男",9],["南投縣","楊國平",2130,3,"elected",false,9],["雲林縣","張清泉",22905,2,"gender","男",9],["雲林縣","張清泉",22905,2,"elected",false,9],["雲林縣","廖大林",89634,3,"gender","男",9],["雲林縣","廖大林",89634,3,"elected",false,9],["嘉義縣","何嘉榮",95721,1,"gender","男",10],["嘉義縣","何嘉榮",95721,1,"elected",false,10],["嘉義縣","侯海熊",57421,2,"gender","男",10],["嘉義縣","侯海熊",57421,2,"elected",false,10],["臺南縣","蔡四結",16954,1,"number",1,10],["臺南縣","蔡四結",16954,1,"gender","男",10],["臺南縣","蔡四結",16954,1,"elected",false,10],["臺南縣","李雅樵",243766,3,"number",3,10],["臺東縣","宋彥雄",22426,1,"gender","男",10],["臺東縣","宋彥雄",22426,1,"elected",false,10],["臺東縣","屠耀生",2956,2,"gender","男",10],["臺東縣","屠耀生",2956,2,"elected",false,10],["臺東縣","鄭烈",55193,3,"gender","男",10],["臺東縣","楊傳廣",8130,4,"gender","男",10],["臺東縣","楊傳廣",8130,4,"elected",false,10],["臺東縣","許添枝",1158,5,"gender","男",10],["臺東縣","許添枝",1158,5,"elected",false,10],["花蓮縣","吳國棟",83975,1,"number",1,11],["花蓮縣","吳國棟",83975,1,"gender","男",11],["花蓮縣","陳清水",48570,2,"number",2,11],["花蓮縣","陳清水",48570,2,"gender","男",11],["花蓮縣","陳清水",48570,2,"elected",false,11],["基隆市","王拓",66152,1,"gender","男",11],["基隆市","王拓",66152,1,"elected",false,11],["基隆市","金國凱",2454,2,"gender","男",11],["基隆市","金國凱",2454,2,"elected",false,11],["基隆市","林水木",88338,3,"gender","男",11],["臺中市","許榮淑",131924,1,"gender","女",11],["臺中市","許榮淑",131924,1,"elected",false,11],["臺中市","林柏榕",207959,2,"gender","男",11],["嘉義市","張榮藏",11016,1,"gender","男",12],["嘉義市","張榮藏",11016,1,"elected",false,12],["嘉義市","李宣鋒",634,2,"gender","男",12],["嘉義市","李宣鋒",634,2,"elected",false,12],["嘉義市","張文英",57627,3,"gender","女",12],["嘉義市","呂秀惠",41571,4,"gender","女",12],["嘉義市","呂秀惠",41571,4,"elected",false,12],["嘉義市","龍宜群",156,5,"gender","男",12],["嘉義市","龍宜群",156,5,"elected",false,12],["嘉義市","周哲宇",369,6,"gender","男",12],["嘉義市","周哲宇",369,6,"elected",false,12],["嘉義市","黃福卿",955,7,"gender","男",12],["嘉義市","黃福卿",955,7,"elected",false,12],["臺南市","陳森茂",83748,1,"gender","男",12],["臺南市","陳森茂",83748,1,"elected",false,12],["臺南市","蘇裕夫",25218,2,"gender","男",12],["臺南市","蘇裕夫",25218,2,"elected",false,12],["臺南市","施治明",171630,3,"gender","男",12],["臺南市","陳進興",21775,4,"gender","男",12],["臺南市","陳進興",21775,4,"elected",false,12]];
 const bad=()=>{throw Error('1989县市长同期研究候选字段不符')};
 if(out.office!=='mayor'||out.year!==1989||p?.schemaVersion!==1||p.office!=='mayor'||p.nature!=='regular'||p.date!=='1989-12-02'||p.reviewPR!==153||p.fixedHead!=='25e6dde6494195642583d67293cb6000a7562a4e'||p.source?.sha256!=='26bc6d222bbae1dd24dfc02af53affc63d4e116c353ef895d171df2b73048b4f'||p.source?.method_pdf_page!==13||JSON.stringify(p.adoption?.map(x=>[x.county,x.name,x.votes,x.asPrintedBallotNumber,x.field,x.value,x.pdfPage]))!==JSON.stringify(expected))bad();
 const contests=out.all.earlyMayor1989,byCounty=new Map(),keys=new Set();
 for(const r of p.adoption){
  const d=contests.find(c=>c.county===r.county),cs=d?.candidates,x=cs?.find(c=>c.name===r.name&&c.votes===r.votes),key=[r.county,r.name,r.field].join('|');
  if(!x||keys.has(key)||x[r.field]!==null||(x.number!=null&&x.number!==r.asPrintedBallotNumber)||r.printedPage!==r.pdfPage+110||r.sourceStatus!=='published-study exact table transcription, not official original'||(r.field==='elected'&&(r.value!==false||cs.filter(c=>c.elected===true).length!==1||!cs.some(c=>c.elected===true&&c.votes>x.votes)))||r.field==='number'&&cs.some(c=>c!==x&&c.number===r.value))bad();
  keys.add(key);x[r.field]=r.value;x.publishedStudyFields={...x.publishedStudyFields,[r.field]:{pdfPage:r.pdfPage,printedPage:r.printedPage,source:mayor1989StudyPath}};
  const arr=byCounty.get(r.county)||[];arr.push(r);byCounty.set(r.county,arr);
 }
 for(const e of [out.all,...out.counties.filter(x=>x.earlyMayor1989)]){
  const rows=e===out.all?p.adoption:byCounty.get(e.earlyMayor1989[0].county)||[];
  if(!rows.length)continue;
  if(e!==out.all&&e.earlyMayor1989[0]!==contests.find(c=>c.county===e.earlyMayor1989[0].county))bad();
  for(const [key,label] of [['number','号次'],['gender','性别']]){const count=rows.filter(r=>r.field===key).length,m=e.metrics.find(m=>m.label===label);if(!m||m.complete+count>m.total)bad();m.complete+=count;}
  const losses=rows.filter(r=>r.field==='elected').length;
  addArchiveReview(e,[{group:'identity',label:'同期研究明确候选号次及性别（非签章原件）',complete:rows.length-losses,total:rows.length-losses},{group:'core',label:'同期研究明确落选（未改变既有当选人）',complete:losses,total:losses}],'何金铭《选举研究》表1及方法页，逐人核对当届姓名、号次、票数，仅补此前空白的号次、性别、明确落选；既有当选人、票数、政党和现任不变。原登记和签章原件仍待核。',[mayor1989StudyPath]);
 }
 return out;
}
const mayor1989TenurePath='sources/history-expansion/mayor-1989-office-tenure-review-20261225.json';
function appendMayor1989TenureReview(out,proof,norm=defaultNorm){
 const bad=()=>{throw Error('1989县市长当届任期身份独立复核不符')};
 const expected=[["臺北縣","陳進炮",10889,1],["臺北縣","王精明",6806,2],["臺北縣","卓定俊",6842,3],["臺北縣","李錫錕",622248,4],["臺北縣","李華京",11323,5],["臺北縣","尤清",626333,6],["桃園縣","楊良茂",21836,1],["桃園縣","張貴木",237026,3],["桃園縣","劉邦友",307003,4],["新竹縣","范振宗",98569,1],["新竹縣","傅忠雄",94411,2],["苗栗縣","張榮顯",14253,1],["苗栗縣","張秋華",147760,2],["苗栗縣","陳秀龍",87633,3],["臺中縣","楊嘉猷",237156,1],["臺中縣","廖了以",351163,2],["彰化縣","施松輝",285842,1],["彰化縣","周清玉",296531,2],["彰化縣","白忠信",19710,3],["南投縣","林源朗",135743,2],["南投縣","楊國平",2130,3],["雲林縣","張清泉",22905,2],["雲林縣","廖大林",89634,3],["雲林縣","廖泉裕",207327,4],["高雄縣","蔡明耀",21359,1],["高雄縣","陳義秋",211690,2],["花蓮縣","吳國棟",83975,1],["澎湖縣","王乾同",34788,1],["臺中市","許榮淑",131924,1],["臺中市","林柏榕",207959,2],["臺南市","陳森茂",83748,1],["臺南市","蘇裕夫",25218,2],["臺南市","施治明",171630,3],["臺南市","陳進興",21775,4]];
 const groups=[["臺北縣","林豐正",6,1284441,"1985-12-20","1989-12-20"],["桃園縣","徐鴻志",4,574198,"1985-12-20","1989-12-19"],["新竹縣","陳進興",2,192980,"1985-12-20","1989-12-20"],["苗栗縣","謝金汀",3,249646,"1985-12-20","1989-12-20"],["臺中縣","陳庚金",2,588319,"1985-12-20","1989-12-20"],["彰化縣","黃石城",3,602083,"1985-12-20","1989-12-20"],["南投縣","吳敦義",3,269317,"1985-12-20","1989-12-20"],["雲林縣","許文志",4,331308,"1985-06-01","1989-12-31"],["高雄縣","余陳月瑛",3,532762,"1985-12-20","1989-12-20"],["花蓮縣","陳清水",2,132545,"1985-12-20","1989-12-20"],["澎湖縣","歐堅壯",1,34788,"1985-12-20","1989-12-20"],["臺中市","黃鏡峰",2,339883,"1989-07-20","1989-12-20"],["臺南市","林文雄",4,302371,"1985-12-20","1989-12-20"]];
 if(out.office!=='mayor'||out.year!==1989||proof?.schemaVersion!==1||proof.office!=='mayor'||proof.date!=='1989-12-02'||proof.nature!=='regular'||
   proof.fixedHead!=='a3a64539c1eec1ba1aa416e6d345b3f33e50e179'||proof.source?.sha256!=='26bc6d222bbae1dd24dfc02af53affc63d4e116c353ef895d171df2b73048b4f'||
   JSON.stringify(proof.groups?.map(g=>[g.county,g.tenure?.holder,g.rosterCount,g.rosterVoteSum,g.tenure?.from,g.tenure?.until]))!==JSON.stringify(groups)||
   JSON.stringify(proof.groups?.flatMap(g=>g.rows.map(r=>[g.county,r.name,r.votes,r.number])))!==JSON.stringify(expected)||
   proof.groups.some(g=>g.tenure.from>'1989-12-02'||g.tenure.until<'1989-12-02'||!g.tenure.sources?.length||g.tenure.sources.some(s=>!s[0]?.startsWith('https://')||!s[1])))bad();
 const contests=out.all.earlyMayor1989,seen=new Set(),allMetric=out.all.metrics.find(m=>m.label==='现任身份');
 if(!allMetric||allMetric.complete!==5||allMetric.total!==69)bad();
 for(const g of proof.groups){
  const c=contests.find(c=>c.county===g.county),e=out.counties.find(x=>x.county===countyKey(norm(g.county),1989)),metric=e?.metrics.find(m=>m.label==='现任身份');
  if(!c||!e||e.earlyMayor1989?.[0]!==c||c.candidates.length!==g.rosterCount||c.candidates.reduce((n,p)=>n+p.votes,0)!==g.rosterVoteSum||!metric||metric.complete+g.rows.length>metric.total)bad();
  for(const r of g.rows){
   const key=g.county+'|'+r.name,x=c.candidates.filter(x=>x.name===r.name&&x.votes===r.votes&&(x.number==null||x.number===r.number));
   if(seen.has(key)||x.length!==1||x[0].incumbent!==null||r.name===g.tenure.holder||r.value!==false||
      (g.county==='澎湖縣'?r.rosterSource!=='sources/history-expansion/penghu-mayor-1989-and-1993-review.json':(!Number.isInteger(r.pdfPage)||r.pdfPage<8||r.pdfPage>12||r.printedPage!==110+r.pdfPage)))bad();
   seen.add(key);x[0].incumbent=false;x[0].incumbentEvidence={source:mayor1989TenurePath,officeHolder:g.tenure.holder,decision:'同一法定职位实际在任任期覆盖投票日；当届候选号次、姓名、票数逐键对照。并非以现职空白或上届当选记录推定。'};
  }
  metric.complete+=g.rows.length;allMetric.complete+=g.rows.length;
  e.verificationReports=[...new Set([...e.verificationReports,mayor1989TenurePath])];e.coverageNotes.push('1989投票日同一法定职位实际在任者为'+norm(g.tenure.holder)+'；'+g.rows.length+'项候选人非现任身份经当届完整名录及独立任期证据复核。');
 }
 // Existing positive Hualien evidence was counted by appendEastLocal but not written into the display snapshot. Sync it once, no new metric increment.
 const hc=contests.find(c=>c.county==='花蓮縣'),hrow=out.counties.find(x=>x.county===countyKey(norm('花蓮縣'),1989)),h=hc?.candidates.find(x=>x.name==='陳清水'&&x.votes===48570&&x.number===2);
 if(!h||h.incumbent!==null||hrow?.metrics.find(m=>m.label==='现任身份')?.complete!==2||proof.syncExisting?.name!=='陳清水'||proof.syncExisting?.votes!==48570||proof.syncExisting?.value!==true||proof.syncExisting?.alreadyCounted!==1)bad();
 h.incumbent=true;h.incumbentEvidence={source:mayor1989TenurePath,decision:'同步既有县志印47页陈清水谋求连任证据；此前已计入现任完整度，不重复计数。'};
 if(seen.size!==34||allMetric.complete!==39||contests.flatMap(c=>c.candidates).filter(x=>typeof x.incumbent==='boolean').length!==39)bad();
 out.all.verificationReports=[...new Set([...out.all.verificationReports,mayor1989TenurePath])];out.all.coverageNotes.push('新增34项非现任身份，以投票日同一法定职位实际任期与当届候选名录逐项核验；既有花莲一项显示同步，未重复计数。未验证姓名异文及其他地区仍留空。');
 return out;
}
const mayor1989RemainingTenurePath='sources/history-expansion/mayor-1989-office-tenure-remaining-20261225.json';
function appendMayor1989RemainingTenureReview(out,proof,norm=defaultNorm){
 const bad=()=>{throw Error('1989县市长剩余任期身份复核不符')};
 const groups=[["宜蘭縣","陳定南",3,218505],["嘉義縣","何嘉榮",3,261022],["臺南縣","李雅樵",3,494957],["屏東縣","施孟雄",2,420961],["臺東縣","鄭烈",5,89863],["基隆市","張春熙",3,156944],["新竹市","任富勇",4,135070],["嘉義市","張博雅",7,112328]],rows=[["宜蘭縣","游耀長",1,3629,8],["宜蘭縣","李讚成",2,95839,8],["宜蘭縣","游錫堃",3,119037,8],["嘉義縣","侯海熊",2,57421,10],["嘉義縣","陳適庸",3,107880,10],["臺南縣","蔡四結",1,16954,10],["屏東縣","蘇貞昌",1,228481,10],["屏東縣","曾永權",2,192480,10],["臺東縣","宋彥雄",1,22426,10],["臺東縣","屠耀生",2,2956,10],["臺東縣","楊傳廣",4,8130,10],["臺東縣","許添枝",5,1158,10],["基隆市","王拓",1,66152,11],["基隆市","金國凱",2,2454,11],["基隆市","林水木",3,88338,11],["新竹市","施性融",1,42897,11],["新竹市","施姬美",2,12744,11],["新竹市","林聖崇",3,2973,11],["新竹市","童勝男",4,76456,11],["嘉義市","張榮藏",1,11016,12],["嘉義市","李宣鋒",2,634,12],["嘉義市","張文英",3,57627,12],["嘉義市","呂秀惠",4,41571,12],["嘉義市","龍宜群",5,156,12],["嘉義市","周哲宇",6,369,12],["嘉義市","黃福卿",7,955,12]],holds=[["桃園縣","曾宗振",2,8333],["南投縣","陳啟吉",1,131444],["雲林縣","呂耀旒",1,11442],["臺南縣","李宗藩",null,234237]];
 if(out.office!=='mayor'||out.year!==1989||proof?.schemaVersion!==1||proof.office!=='mayor'||proof.date!=='1989-12-02'||proof.nature!=='regular'||proof.fixedHead!=='791adc4e856af51e723f43b6fc23800cae0b4e6b'||proof.source?.sha256!=='26bc6d222bbae1dd24dfc02af53affc63d4e116c353ef895d171df2b73048b4f'||
  JSON.stringify(proof.groups?.map(g=>[g.county,g.tenure?.holder,g.rosterCount,g.rosterVoteSum]))!==JSON.stringify(groups)||
  JSON.stringify(proof.groups?.flatMap(g=>g.rows.map(r=>[g.county,r.name,r.number,r.votes,r.pdfPage])))!==JSON.stringify(rows)||
  JSON.stringify(proof.holds?.map(h=>[h.county,h.name,h.number,h.votes]))!==JSON.stringify(holds)||
  proof.groups.some(g=>g.tenure.verifiedDate!==proof.date||!g.tenure.coverage||g.tenure.sources?.length<2||g.tenure.sources.some(s=>!s[0]?.startsWith('https://')||!s[1])))bad();
 const contests=out.all.earlyMayor1989,seen=new Set(),allMetric=out.all.metrics.find(m=>m.label==='现任身份');
 if(!allMetric||allMetric.complete!==39||allMetric.total!==69)bad();
 for(const g of proof.groups){
  const c=contests.find(c=>c.county===g.county),e=out.counties.find(x=>x.county===countyKey(norm(g.county),1989)),metric=e?.metrics.find(m=>m.label==='现任身份');
  if(!c||!e||e.earlyMayor1989?.[0]!==c||c.candidates.length!==g.rosterCount||c.candidates.reduce((n,p)=>n+p.votes,0)!==g.rosterVoteSum||!metric||metric.complete+g.rows.length>metric.total||
   JSON.stringify(c.candidates.filter(x=>x.incumbent===true).map(x=>({name:x.name,number:x.number,votes:x.votes})))!==JSON.stringify(g.existingTrue)||
   g.existingTrue.some(x=>x.name!==g.tenure.holder))bad();
  for(const r of g.rows){
   const key=g.county+'|'+r.name,x=c.candidates.filter(x=>x.name===r.name&&x.votes===r.votes&&x.number===r.number);
   if(seen.has(key)||x.length!==1||x[0].incumbent!==null||r.name===g.tenure.holder||r.value!==false||r.printedPage!==110+r.pdfPage)bad();
   seen.add(key);x[0].incumbent=false;x[0].incumbentEvidence={source:mayor1989RemainingTenurePath,officeHolder:g.tenure.holder,decision:'同一法定职位实际在任证据覆盖投票日；当届候选号次、姓名及票数逐键核对。现职空白或上届当选不作判定依据。'};
  }
  metric.complete+=g.rows.length;allMetric.complete+=g.rows.length;
  e.verificationReports=[...new Set([...e.verificationReports,mayor1989RemainingTenurePath])];
  e.coverageNotes.push('1989投票日同一法定职位实际在任者为'+norm(g.tenure.holder)+'；新增'+g.rows.length+'项候选人非现任身份逐键复核。');
 }
 const actualHolds=contests.flatMap(c=>c.candidates.filter(x=>x.incumbent===null).map(x=>[c.county,x.name,x.number,x.votes]));
 if(seen.size!==26||allMetric.complete!==65||contests.flatMap(c=>c.candidates).filter(x=>typeof x.incumbent==='boolean').length!==65||JSON.stringify(actualHolds)!==JSON.stringify(holds))bad();
 out.all.verificationReports=[...new Set([...out.all.verificationReports,mayor1989RemainingTenurePath])];out.all.coverageNotes.push('新增8地26项非现任身份，4项姓名异文/号次仍留空，未重复计既有真或假值。');
 return out;
}
const mayor1989VariantPath='sources/history-expansion/mayor-1989-two-identity-variants-20261225.json';
function appendMayor1989VariantFields(out,p,norm=defaultNorm){
 const bad=()=>{throw Error('1989县市长两项姓名异文独立核验不符')};
 const expected=[["南投縣","陳啟吉","陳啓吉",131444,1,1,9,"吳敦義"],["臺南縣","李宗藩","李宗藩",234237,null,2,10,"李雅樵"]];
 if(out.office!=='mayor'||out.year!==1989||p?.schemaVersion!==1||p.office!=='mayor'||p.nature!=='regular'||p.date!=='1989-12-02'||p.fixedHead!=='296bced5997e5cd45706c12cf554029bcba4ae1c'||p.source?.sha256!=='26bc6d222bbae1dd24dfc02af53affc63d4e116c353ef895d171df2b73048b4f'||JSON.stringify(p.rows?.map(r=>[r.county,r.name,r.printedName,r.votes,r.priorNumber,r.number,r.pdfPage,r.holder]))!==JSON.stringify(expected)||p.rows.some(r=>r.gender!=='男'||r.incumbent!==false||r.elected!==false||r.printedPage!==110+r.pdfPage||r.identitySources?.length<2||!r.tenureSources?.length||[...r.identitySources,...r.tenureSources].some(s=>!s[0]?.startsWith('https://')||!s[1]))) bad();
 const contests=out.all.earlyMayor1989;
 for(const r of p.rows){
  const c=contests.find(c=>c.county===r.county), e=out.counties.find(e=>e.county===countyKey(norm(r.county),1989)), xs=c?.candidates.filter(x=>x.name===r.name&&x.votes===r.votes&&x.number===r.priorNumber),x=xs?.[0],winner=c?.candidates.filter(x=>x.elected===true);
  if(!c||!e||e.earlyMayor1989?.[0]!==c||xs.length!==1||x.gender!==null||x.incumbent!==null||x.elected!==null||r.name===r.holder||winner.length!==1||winner[0].votes<=x.votes||c.candidates.some(z=>z!==x&&z.number===r.number))bad();
  if(!c.candidates.some(z=>z.incumbentEvidence?.source===r.existingTenureProof&&z.incumbentEvidence?.officeHolder===r.holder))bad();
  const changes=['gender','elected'];if(x.number===null)changes.push('number');
  for(const f of changes){x[f]=r[f];x.publishedStudyFields={...x.publishedStudyFields,[f]:{pdfPage:r.pdfPage,printedPage:r.printedPage,source:mayor1989VariantPath}};}
  x.incumbent=false;x.incumbentEvidence={source:mayor1989VariantPath,officeHolder:r.holder,decision:'姓名身份独立档案相互印证；投票日同一法定职位另有实际在任者。'};
  const labels=['性别','现任身份',...(r.priorNumber===null?['号次']:[])];
  for(const d of [out.all,e]){
   for(const label of labels){const m=d.metrics.find(m=>m.label===label);if(!m||m.complete>=m.total)bad();m.complete++;}
   d.verificationReports=[...new Set([...d.verificationReports,mayor1989VariantPath])];
  }
  e.coverageNotes.push('同期研究表原页与独立姓名档案、实际同职任期交叉核验，仅补原空白字段；非签章登记原件。');
 }
 const holes=contests.flatMap(c=>c.candidates.filter(x=>x.incumbent===null).map(x=>[c.county,x.name]));
 if(JSON.stringify(holes)!==JSON.stringify([["桃園縣","曾宗振"],["雲林縣","呂耀旒"]])||out.all.metrics.find(m=>m.label==='现任身份').complete!==67||out.all.metrics.find(m=>m.label==='性别').complete!==67||out.all.metrics.find(m=>m.label==='号次').complete!==69)bad();
 out.all.coverageNotes.push('南投及台南两项候选身份异文经独立档案核实，新增2性别、2非现任、1号次及2明确落选；既有当选人、推荐、票数、统计及地理范围不变。');
 return out;
}
const mayor1989TaoyuanGenderPath='sources/history-expansion/mayor-1989-taoyuan-gender-exhaustion-20261225.json';
function appendMayor1989TaoyuanGender(out,p,norm=defaultNorm){
 const fail=()=>{throw Error('1989桃园县长官方候选性别全集核验不符')};
 const expected=[["楊良茂",1,21836,"男"],["曾宗振",2,8333,null],["張貴木",3,237026,"男"],["劉邦友",4,307003,"男"]];
 if(out.office!=='mayor'||out.year!==1989||p?.schemaVersion!==1||p.fixedHead!=='bdc005f1d819b16f809c962aecc06f09ee248e25'||p.office!=='mayor'||p.nature!=='regular'||p.date!=='1989-12-02'||p.county!=='桃園縣'||p.source?.sha256!=='dce2e1fa9bf4a0c869acb95dfca1f4f1541ceb8513be09548445599d41d14c55'||p.source?.bytes!==177999||JSON.stringify(p.source?.pdfPages)!=='[17,18]'||JSON.stringify(p.source?.printedPages)!=='[122,123]'||p.priorSource?.path!==taoyuanEarlyPath||p.priorSource?.sha256!=='1de801b109f6a0518742470e9c75e6a474bad7ea9f289af42f8ab458709fd6d3'||JSON.stringify(p.roster)!==JSON.stringify(expected)||JSON.stringify(p.officialRow)!==JSON.stringify({totalCandidates:4,male:4,femaleAsPrinted:'—',femaleExhausted:0,registered:788588,ballotsCast:595885,validVotes:574198,invalidVotes:21687,elected:'劉邦友'})||p.adoption?.name!=='曾宗振'||p.adoption?.number!==2||p.adoption?.votes!==8333||p.adoption?.field!=='gender'||p.adoption?.before!==null||p.adoption?.after!=='男')fail();
 const c=out.all.earlyMayor1989.find(c=>c.county==='桃園縣'),e=out.counties.find(e=>e.county===countyKey(norm('桃園縣'),1989)),prior=e?.taoyuanEarlyEvidence,old=prior?.profile;
 if(!c||!e||e.earlyMayor1989?.[0]!==c||JSON.stringify(c.candidates.map(x=>[x.name,x.number,x.votes,x.gender]))!==JSON.stringify(expected)||c.candidates.reduce((n,x)=>n+x.votes,0)!==574198||prior?.record?.sources?.yearbook?.sha256!==p.priorSource.sha256||old?.date!==p.date||old?.candidate_total!==4||old.candidate_male!==4||old.candidate_female!==0||!old.original_dash_female||old.valid_votes!==574198||old.registered!==788588||old.ballots_cast!==595885||old.invalid_votes!==21687||old.elected_name!=='劉邦友')fail();
 const x=c.candidates.find(x=>x.name===p.adoption.name);
 if(x.incumbent!==null||x.elected!==null||out.all.metrics.find(m=>m.label==='性别')?.complete!==67||e.metrics.find(m=>m.label==='性别')?.complete!==3)fail();
 x.gender='男';x.genderEvidence={source:mayor1989TaoyuanGenderPath,decision:'官方原表同一县同届全部4名候选均为男性；完整票表4人合计与官方有效票完全相符。仅补全集残差性别，不裁定姓名异文。'};
 for(const d of [out.all,e]){
  d.metrics.find(m=>m.label==='性别').complete++;
  d.verificationReports=[...new Set([...d.verificationReports,mayor1989TaoyuanGenderPath])];
  d.coverageNotes.push('桃园县统计年报两版表3-8均证第11届4名候选全部为男；完整名录及有效票精确对账，仅补1项性别，未裁定姓名、现任、落选、推荐，不重复计原投票统计。');
 }
 return out;
}
const mayor1989ChiayiNominationPath='sources/history-expansion/research/chiayi-city-1989-2014-original-evidence/evidence.json';
function appendChiayi1989NominationConflict(out,p,norm=defaultNorm){
 const v=p?.decisions?.['1989-12-02'],bad=()=>{throw Error('1989嘉义市正式推荐异文证据不符')};
 if(out.office!=='mayor'||out.year!==1989||p.schema_version!==1||p.county!=='嘉義市'||v?.ballot_number!==1||v.name!=='張榮藏'||v.existing_party!=='無黨籍'||v.party_nomination_supported!=='民主進步黨'||v.status!=='corroborated_historical_nomination_original_registration_pending'||p.sources?.chiayi_2022_candidate_statement?.sha256!=='6a367b4e6fb63d2b260b46831a6a5decfc6c1589732e16f3c8cb572ab84eba87')bad();
 const cs=out.all.earlyMayor1989,county=cs.find(c=>c.county==='嘉義市'),candidate=county?.candidates.find(x=>x.name===v.name&&x.number===1&&x.votes===11016);
 if(!candidate||candidate.party!==v.existing_party||candidate.gender!=='男'||candidate.elected!==false)bad();
 candidate.party=null;candidate.nominationEvidence={secondaryValue:v.existing_party,historicalNomination:v.party_nomination_supported,formalRegistration:null,source:mayor1989ChiayiNominationPath,reason:'同期研究与候选自述支持当年党内提名；当届正式推荐登记原件未取得，不能将二手无党籍或党内提名当作正式推荐。'};
 const note='1989嘉义市1号张荣藏：二手资料列无党籍，何金铭同期研究与2022选举公报候选自述均支持民进党提名；当届正式推荐登记待核。暂列推荐待核，保留两种原值，不改变票数、当选或其他字段。';
 const scope=out.counties.find(e=>e.earlyMayor1989?.includes(county));if(!scope)bad();
 for(const e of [out.all,scope]){const m=e.metrics.find(x=>x.label==='推荐政党');if(!m||m.complete<1)bad();m.complete--;e.status='conflict';e.verificationStatus='conflict';e.sourceState='conflict';e.sourceConflictReference=mayor1989ChiayiNominationPath;e.sourceConflictNote=[e.sourceConflictNote,note].filter(Boolean).join('；');addArchiveReview(e,[],note,[mayor1989ChiayiNominationPath]);}
 return out;
}
// Printed order = ballot number. 何金銘《選舉研究》表1, pp.119–122.
// Blank nomination cells are not used to infer affiliation. Retain the prior
// party records, including independent status, and require exact agreement.
const khMayorProofPath='sources/history-expansion/mayor-kaohsiung-1989-nomination.json';
const khTownProofPath='sources/history-expansion/township-kaohsiung-1990-official.json';
const table1Mayor1989Path='sources/history-expansion/mayor-1989-taipei-hsinchu-table1.json';
const mlTn89Path='sources/history-expansion/mayor-1989-miaoli-tainan-nominations.json';
function reconcileMlTn89(out,p,miaoli,table,norm){
 const bad=()=>{throw Error('1989苗栗县及原台南县提名对账失败')};
 const expected=[['苗栗縣',119,1,'張榮顯',14253,''],['苗栗縣',119,2,'張秋華',147760,'國提'],['苗栗縣',119,3,'陳秀龍',87633,''],['臺南縣',120,1,'蔡四結',16954,'自提'],['臺南縣',120,2,'李宗藩',234237,'民提'],['臺南縣',120,3,'李雅樵',243766,'國提']];
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(out.year!==1989||out.office!=='mayor'||p?.date!=='1989-12-02'||p.office!=='mayor'||p.nature!=='regular'||
    !equal(p.rows,expected)||!equal(p.study,table.study)||!equal(p.press,miaoli.mayorVoteAdjudication?.report)||
    p.press?.sha256!=='fff4c427ead0c8ad10917b7d7db5dc9a6c98d8310eda9e6f0a17d3f9188b1011'||p.press.page!==7||
    !equal(p.bar,{"url":"https://tnnbar.org.tw/wp-content/uploads/2020/06/%E7%AC%AC231%E6%9C%9F.pdf","pages":[3,4],"sha256":"a411cb9800485dc83c80ccb0213d5e7199408c65a57f07fd67c8e9fe5343a3e2"})||!equal(p.roster,{"url":"https://cloud.hakka.gov.tw/Attachment/1/912141673771.pdf","page":88,"sha256":"d2e1c3d5e01e1138dddb65d4cbcf0ccf967a940a36a7306802a2c1e8f94bd69f"})||p.recount!=="台南律师通讯231期第4版记载八乡镇验票，李宗藩多计3票、李雅樵少计3票、蔡四结少计1票。12月9日省当选公告仍列李雅樵243766票。未取得可对应的验前基数及全县验后逐人清册，不在公告票数上叠加差额。")bad();
 const metric=(e,k)=>e.metrics.find(m=>m.label===k);
 const party={'':'無黨籍','國提':'中國國民黨','民提':'民主進步黨','自提':'中國自強黨'};
 for(const county of ['苗栗縣','臺南縣']){
  const ml=county==='苗栗縣',e=out.counties.find(x=>x.earlyMayor1989?.[0]?.county===county),d=e?.earlyMayor1989[0];
  if(!e||e.status!=='partial_verified'||e.verificationStatus==='conflict'||e.dataStatus==='conflict'||e.partialArchives||
     e.earlyAuditGaps.some(g=>g.status==='conflict')||e.metrics.some(m=>m.group==='core'&&m.complete!==m.total))continue;
  const rows=p.rows.filter(x=>x[0]===county),pm=metric(e,'推荐政党'),r=metric(e,'已存候选人');
  if(e.contests!==1||e.candidates!==3||d.candidates.length!==3||!out.all.earlyMayor1989.includes(d)||
     !e.verificationReports.includes(provincialMayor1989WinnerPath)||!e.verificationReports.includes(mayor1989StudyPath)||
     r?.complete!==3||(r.total!=null&&r.total!==3)||pm?.complete!==0||pm.total!==3||
     d.sourceVoteSum!==rows.reduce((s,x)=>s+x[4],0))bad();
  for(const [,page,number,name,votes,code] of rows){
   const x=d.candidates[number-1],won=number===(ml?2:3);
   if(x.name!==name||x.number!==number||x.votes!==votes||x.gender!=='男'||x.party!=null||x.elected!==won||
      x.incumbent!==(!ml&&won)||(!x.incumbent&&x.incumbentEvidence?.officeHolder!==(ml?'謝金汀':'李雅樵')))bad();
   x.party=party[code];x.nominationEvidence={source:mlTn89Path,page,code,definitionPage:123};
  }
  const note=ml?'苗栗县统计年报表3-8及独立名册均列三人参选。何金铭表1印119、123页明确张秋华获国民党推荐，张荣显、陈秀龙自行参选。建国日报第7版另载张秋华的推荐政党。':'原台南县三人参选身份据何金铭表1印120、123页及台南律师通讯第231期第3版核对。'+p.recount;
  for(const a of [e,out.all]){
   const m=metric(a,'推荐政党');if(m.complete+3>m.total)bad();
   m.complete+=3;a.coverageNotes.push(note);a.verificationReports=[...new Set([...a.verificationReports,mlTn89Path])];
  }
  e.centralEarlySections=[...(e.centralEarlySections||[]),{title:'1989年县长参选身份核对',headers:['号次','姓名','参选身份','收录得票'],
   rows:d.candidates.map(x=>[x.number,norm(x.name),norm(x.party),x.votes]),
   links:[['提名表',p.study.url+'#page='+(ml?9:10)],['提名栏定义',p.study.url+'#page=13'],['当选人简介',p.press.url],
    ...(ml?[['独立名册',p.roster.url+'#page=88']]:[['参选记录',p.bar.url+'#page=3'],['八乡镇验票',p.bar.url+'#page=4']])]}];
  if(!ml)continue;
  const profile=e.miaoliEarlyEvidence?.profile,keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(!profile||!e.verificationReports.includes(miaoliEarlyPath)||!e.verificationReports.includes(miaoli.mayorVoteAdjudication.source)||
     profile.candidate_count!==3||profile.candidate_male_count!==3||profile.winner_as_printed!=='張秋華'||
     metric(e,'县市完整投票统计')?.complete!==1||!equal(keys.map(k=>profile[k]),[347892,260513,249646,10867])||
     d.sourceVoteSum!==profile.valid_votes||profile.valid_votes+profile.invalid_votes!==profile.ballots_cast||
     keys.some(k=>d[k]!=null&&d[k]!==profile[k]))bad();
  for(const k of keys)d[k]=profile[k];
  r.total=3;e.rosterVerified=e.rosterCountVerified=true;e.status='core';
  e.evidenceDimensions={...e.evidenceDimensions,roster:true};
  e.metrics.push({group:'core',label:'名册、参选身份、得票及当选逐人对账',complete:3,total:3});
  e.coverageNotes=e.coverageNotes.filter(n=>n!=='完整候选人名录及官方票表待核。'&&!n.startsWith('现有票表来自二手资料'));
 }
 return out;
}
function reconcileTaipeiHsinchu1989(out,p,norm){
 const expected=[["臺北縣",118,1,"陳進炮","男",10889,""],["臺北縣",118,2,"王精明","男",6806,""],["臺北縣",118,3,"卓定俊","男",6842,"復提"],["臺北縣",118,4,"李錫錕","男",622248,"國提"],["臺北縣",118,5,"李華京","男",11323,""],["臺北縣",118,6,"尤清","男",626333,"民提"],["新竹市",121,1,"施性融","男",42897,"民提"],["新竹市",121,2,"施姬美","女",12744,""],["新竹市",121,3,"林聖崇","男",2973,""],["新竹市",121,4,"童勝男","男",76456,"國提"]];
 const bad=()=>{throw Error('1989台北县、新竹市表1提名与原件核对未通过')};
 if(out.year!==1989||out.office!=='mayor'||p?.office!=='mayor'||p.year!==1989||p.date!=='1989-12-02'||p.nature!=='regular'||
    p.study?.definitionPage!==123||p.study.definition!=='印117–123：表1提名一列的空格由作者明确界定为自行参选。仅逐行使用该表列定义，不适用于公报、市志或其他空栏，也不采用研究模型的二分法。'||p.study.sha256!=='26bc6d222bbae1dd24dfc02af53affc63d4e116c353ef895d171df2b73048b4f'||
    p.study.url!=='https://jestw.nccu.edu.tw/uploads/paper/tw/1994%20%E4%BD%95%E9%87%91%E9%8A%98%E3%80%88%E5%80%99%E9%81%B8%E4%BA%BA%E5%8B%9D%E9%81%B8%E5%9B%A0%E7%B4%A0%E5%88%86%E6%9E%90%E6%A8%A1%E5%9E%8B%E5%88%9D%E6%8E%A2%EF%BC%9A%E7%AC%AC%E5%8D%81%E4%B8%80%E5%B1%86%E7%B8%A3%E5%B8%82%E9%95%B7%E9%81%B8%E8%88%89%E7%9A%84%E5%80%8B%E6%A1%88%E7%A0%94%E7%A9%B6%E3%80%89.pdf'||JSON.stringify(p.rows)!==JSON.stringify(expected)||
    JSON.stringify(p.sources)!==JSON.stringify([taipei1989BulletinPath,taipeiMayor1989OriginalPath,mayorHsinchuAdjudicationsPath]))bad();
 const names={'復提':'中國復興黨','國提':'中國國民黨','民提':'民主進步黨','':'無黨籍'};
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 const metric=(e,label)=>e.metrics.find(m=>m.label===label);
 for(const [name,counts,holder] of [['臺北縣',[1771296,1319949,1284441,35508],'林豐正'],['新竹市',[198937,139340,135070,4270],'任富勇']]){
  const tp=name==='臺北縣',rows=p.rows.filter(r=>r[0]===name);
  const e=out.counties.find(x=>x.earlyMayor1989?.[0]?.county===name),d=e?.earlyMayor1989[0];
  if(!e||e.status!=='partial_verified'||e.verificationStatus==='conflict'||e.dataStatus==='conflict'||e.partialArchives||
    e.earlyAuditGaps.some(g=>g.status==='conflict')||e.metrics.some(m=>m.group==='core'&&m.complete!==m.total))continue;
  const roster=metric(e,'已存候选人'),pm=metric(e,'推荐政党');
  if(e.contests!==1||e.candidates!==rows.length||d.candidates.length!==rows.length||!out.all.earlyMayor1989.includes(d)||
    !e.verificationReports.includes(tp?taipeiMayor1989OriginalPath:mayorHsinchuAdjudicationsPath)||
    (tp&&(!e.rosterVerified||!e.verificationReports.includes(taipei1989BulletinPath)||e.towns!==29||e.townRows!==174))||
    roster?.complete!==rows.length||(roster.total!=null&&roster.total!==rows.length)||pm?.complete!==(tp?3:2)||pm.total!==rows.length||
    fields.some((f,i)=>d[f]!==counts[i])||d.valid_votes+d.invalid_votes!==d.ballots_cast||d.sourceVoteSum!==d.valid_votes||
    rows.reduce((s,r)=>s+r[5],0)!==d.valid_votes)bad();
  const patches=rows.map(([,page,number,person,gender,votes,code],i)=>{
   const x=d.candidates[i],party=names[code];
   if(x.name!==person||x.votes!==votes||x.elected!==(number===rows.length)||x.incumbent!==false||
      x.incumbentEvidence?.officeHolder!==holder||x.number!=null&&x.number!==number||x.gender!=null&&x.gender!==gender||
      x.party!=null&&x.party!==party)bad();
   if(tp){
    const a=e.mayorTaipeiTownArchive?.candidates[i];
    if(a?.name!==person||a.votes!==votes||a.number!==number||a.gender!==gender||a.elected!==x.elected||
       a.printed_nomination!==(code?party:'無'))bad();
   }else if(x.number!==number||x.gender!==gender||x.source_review!==mayorHsinchuAdjudicationsPath||
     x.source_party_as_printed!==(code?party+'推薦':null))bad();
   return {x,number,gender,party,nominationEvidence:{source:table1Mayor1989Path,page,code,definitionPage:123}};
  });
  for(const {x,...data} of patches)Object.assign(x,data);
  const count=rows.filter(r=>r[6]==='').length;
  for(const a of [e,out.all]){
   const m=metric(a,'推荐政党');
   if(m.complete+count>m.total)bad();
   m.complete+=count;
   a.verificationReports=[...new Set([...a.verificationReports,table1Mayor1989Path])];
   a.coverageNotes=a.coverageNotes.map(n=>n.replace('候选人号次、性别及三项正式推荐按同届公报，现任待核。','候选人号次、性别及三项正式推荐按同届公报。').replace('未公布有效或无效票，不以次级候选人总票反推，候选人姓名异文仍保留。','有效和无效票另据市志核实。').replace('两空白推荐栏及现任身份不推断；','市志原空栏保留，参选身份另据表1及其说明核定；'));
   a.coverageNotes.push((tp?'原台北县公报及29乡镇结果':'新竹市志印877–879登记和结果表')+'与何金铭表1印'+rows[0][1]+'页逐人核对。按印123页对该表提名栏的明确定义，'+count+'人自行参选，显示为无党籍。原件栏位原样保留。');
  }
  roster.total=rows.length;e.rosterVerified=e.rosterCountVerified=true;e.status='core';
  e.evidenceDimensions={...e.evidenceDimensions,roster:true};
  e.metrics.push({group:'core',label:'名册、参选身份、得票及当选逐人对账',complete:rows.length,total:rows.length});
  e.coverageNotes=e.coverageNotes.filter(n=>n!=='完整候选人名录及官方票表待核。'&&!n.startsWith('现有票表来自二手资料'));
  e.centralEarlySections=[...(e.centralEarlySections||[]),{title:'1989年县市长参选身份核对',headers:['号次','姓名','参选身份','得票'],
   rows:patches.map(({x})=>[x.number,norm(x.name),norm(x.party),x.votes]),
   links:[['表1逐人记录',p.study.url+'#page='+(tp?8:11)],['提名栏定义',p.study.url+'#page=13']]}];
 }
 return out;
}
function verifyKhMayor(out,proof){
 const entry=out.counties.find(e=>e.county==='原高雄县'),d=entry?.earlyMayor1989?.[0];
 const rows=[['蔡明耀','無黨籍(脫黨)',21359,false],['陳義秋','中國國民黨',211690,false],['余陳月瑛','民主進步黨',299713,true]];
 const metric=(e,label)=>e.metrics.find(m=>m.label===label);
 if(out.office!=='mayor'||out.year!==1989||proof?.source!=='https://nccur.lib.nccu.edu.tw/retrieve/79593/101401.pdf#page=128'||
   proof.office!=='mayor'||proof.date!=='1989-12-02'||proof.nature!=='regular'||proof.county!=='高雄縣'||
   JSON.stringify(proof.rows)!==JSON.stringify(rows))throw Error('原高雄县长推荐资料不符');
 if(d?.county!=='高雄縣'||!out.all.earlyMayor1989.includes(d)||entry.status!=='partial_verified'||
    entry.verificationStatus==='conflict'||entry.earlyAuditGaps.some(g=>g.status==='conflict')||
    entry.partialArchives||entry.contests!==1||entry.towns!==27||entry.townRows!==81||
    !entry.verificationReports.includes(kaohsiungMayor1989Path)||d.candidates.length!==3||
    d.valid_votes!==532762||d.invalid_votes!==13419||d.ballots_cast!==546181||d.registered_voters!==688734||
    d.sourceVoteSum!==d.valid_votes||entry.metrics.some(m=>m.group==='core'&&m.complete!==m.total)||
    rows.some(([name,party,votes,win],i)=>{
      const c=d.candidates[i];
      return c.number!==i+1||c.name!==name||c.votes!==votes||c.elected!==win||c.party!==(i?party:null)||
        c.gender!==(i===2?'女':'男')||c.incumbent!==(i===2);
    }))return out;
 const roster=metric(entry,'已存候选人');
 if(roster?.complete!==3||(roster.total!=null&&roster.total!==3)||metric(entry,'推荐政党')?.complete!==2)return out;
 const c=d.candidates[0];
 c.party='無黨籍';
 c.nominationEvidence={source:khMayorProofPath,asPrinted:rows[0][1]};
 for(const e of [entry,out.all]){
   const m=metric(e,'推荐政党');
   if(m.complete>=m.total)throw Error('原高雄县推荐身份重复计数');
   m.complete++;
   e.verificationReports.push(khMayorProofPath);
   e.coverageNotes.push('原高雄县长蔡明耀按无党籍参选。政大论文《高雄县市合并改制对地方派系的影响》表3-2明列当届推荐，3人得票和当选标记均与选委会清册一致，27乡镇合计532,762票。保留清册原空栏。');
 }
 roster.total=3;
 entry.rosterVerified=entry.rosterCountVerified=true;
 entry.evidenceDimensions={...entry.evidenceDimensions,roster:true};
 entry.status='core';
 entry.metrics.push({group:'core',label:'县长逐人票与27乡镇对账',complete:3,total:3});
 entry.centralEarlySections=[...(entry.centralEarlySections||[]),{title:'原高雄县长参选身份核对',headers:['候选人','参选身份','得票'],rows:[['蔡明耀','无党籍',21359]],links:[['政大论文表3-2',proof.source]]}];
 return out;
}
function appendKhTown(out,proof,norm){
 const names='鳳山市 林園鄉 大寮鄉 大樹鄉 仁武鄉 大社鄉 鳥松鄉 岡山鎮 橋頭鄉 燕巢鄉 田寮鄉 阿蓮鄉 路竹鄉 湖內鄉 茄萣鄉 彌陀鄉 永安鄉 梓官鄉 旗山鎮 美濃鎮 六龜鄉 甲仙鄉 杉林鄉 內門鄉 茂林鄉 桃源鄉 三民鄉'.split(' ');
 const expected=[[1,3,10164,43004,60828],[1,1,20292,8966],[1,2,null,21223,15987],[1,1,13104,9037],[2,1,13976],[2,2,5749,8046],[2,3,6242,631,6278],[2,2,17510,19321,1404,415],[2,1,11555,4723],[3,2,6261,9250],[3,1,3729,1951],[3,1,8583,5195],[3,2,6932,9924,6027,2689],[3,2,2713,9090],[4,1,8473,5852,2000],[4,1,5753,5063],[4,1,3696,2546],[4,1,9841,8129],[4,1,11878,11396],[4,1,14057,9837],[5,1,4131,3681],[5,1,3682],[5,1,3255,3154],[5,1,7051],[5,2,398,414],[5,1,1670],[5,2,573,593]];
 const county=countyKey(norm('高雄縣'),1990);
 const fail=()=>{throw Error('1990原高雄县乡镇市长清册校验失败')};
 if(out.office!=='township'||out.year!==1990||proof?.date!=='1990-01-20'||proof.office!=='township'||
    proof.county!=='高雄縣'||proof.nature!=='regular'||proof.source?.url!=='https://web.cec.gov.tw/api/file/8915009d-e7ca-4889-b5f9-1b22b1d8df2a.pdf'||
    proof.source.sha256!=='66878866c0d9db7c165f2877d33ec44ae62311e5b5a7491f0d1a6d0b667eaacb'||
    proof.towns?.length!==27||out.counties.some(e=>e.county===county))fail();
 const archiveTownships=proof.towns.map(({town,candidates},i)=>{
   const [page,winner,...votes]=expected[i];
   if(town!==names[i]||candidates.length!==votes.filter(v=>v!==null).length)fail();
   return {town:norm(town),seats:1,candidates:candidates.map((x,j)=>{
     const n=j+(i===2?2:1);
     if(x.number!==n||x.votes!==votes[n-1]||x.elected!==(n===winner)||
        x.pdf_page!==page+Number(i===19&&n===2)||x.gender!==(i===0&&n===2?'女':'男')||
        ((i===6||i===24)&&n===1?x.name!==null:!x.name))fail();
     const raw=x.affiliation_as_printed;
     const nomination=['中國國民黨推薦','民主進步黨推薦'].includes(raw)?norm(raw.slice(0,-2)):null;
     return {...x,name:x.name&&norm(x.name),originalColumn:raw&&norm(raw),
       affiliation_as_printed:null,nomination_as_printed:nomination};
   })};
 });
 const rows=archiveTownships.flatMap(t=>t.candidates);
 if(rows.length!==57||rows.reduce((s,r)=>s+r.votes,0)!==497922||rows.filter(r=>r.elected).length!==27)fail();
 const metrics=[{group:'coverage',label:'原高雄县已录乡镇市',complete:27,total:27},
   {group:'core',label:'原高雄县有票数的清册栏',complete:57,total:null},
   {group:'identity',label:'原高雄县可辨姓名',complete:55,total:57},
   {group:'identity',label:'原高雄县当选标记',complete:27,total:27},
   {group:'statistics',label:'原高雄县乡镇市四项统计',complete:0,total:27}];
 const note='原高雄县选委会印558–562，27乡镇市57栏得票合计497,922，不作官方有效票。大寮乡1号空栏不计零票，鸟松乡1号仅见“秋东”、茂林乡1号中间字待辨。美浓镇跨页续表作美浓乡。党籍栏的〃为原表同上符号，未据此认定推荐。';
 out.counties.push({county,status:'partial_verified',dataStatus:'partial',verificationStatus:'partial',sourceState:'partial_verified',
   rosterVerified:false,rosterCountVerified:false,contests:27,candidates:57,towns:0,townRows:0,
   metrics,coverageNotes:[note],verificationReports:[khTownProofPath],archiveTownships,archiveSource:proof.source.url,
   archiveSecondarySource:proof.source.index,archiveDisplay:{title:'查看原高雄县逐选区候选人结果',secondary:'查看原高雄县选委会清册目录',party:'原表党籍及推荐标记',partyField:'originalColumn',printedOffset:557}});
 out.all.contests+=27;out.all.candidates+=57;
 out.all.metrics.push(...metrics);out.all.coverageNotes.push(note);out.all.verificationReports.push(khTownProofPath);
 return out;
}
const penghuNominationPath='sources/history-expansion/mayor-penghu-1989-nomination.json';
function verifyPenghuMayor(out,p){
 const e=out.counties.find(r=>r.county==='澎湖县'),d=e?.earlyMayor1989?.[0];
 const src=e?.mayorPenghuArchive?.election,c=d?.candidates?.[0],x=src?.candidates?.[0];
 if(p?.office!=='mayor'||p.date!=='1989-12-02'||p.county!=='澎湖縣'||p.nature!=='regular'||
    p.name!=='王乾同'||p.number!==1||p.nomination!=='中國國民黨'||p.url!=='https://jestw.nccu.edu.tw/uploads/paper/tw/11-2%E8%94%A1%E6%98%8E%E6%83%A0.pdf'||
    p.sha256!=='e4ef9e5ee96ad8c7a829766d1306723c25a2585bf9551561b1691cb292587090')throw Error('澎湖县长提名资料不符');
 if(out.office!=='mayor'||out.year!==1989||e?.status!=='partial_verified'||e.verificationStatus==='conflict'||
    !e.rosterVerified||e.earlyAuditGaps.some(g=>g.status==='conflict')||e.partialArchives||
    !e.verificationReports.includes(penghuMayorChroniclePath)||e.contests!==1||e.candidates!==1||
    !out.all.earlyMayor1989.includes(d)||d.county!==p.county||d.candidates.length!==1||c.party!==null||
    c.name!==p.name||c.gender!=='男'||c.incumbent!==false||!c.elected||c.votes!==34788||c.number!==1||
    d.valid_votes!==34788||d.sourceVoteSum!==34788||d.ballots_cast!==40605||d.invalid_votes!==5817||
    d.registered_voters!==62314||src?.date!==p.date||src.candidates.length!==1||x.name!==c.name||
    x.party_as_printed!==p.nomination||x.county_votes!==c.votes||x.elected!==true||e.towns!==6||
    src.towns.length!==6||x.town_votes.length!==6||x.town_votes.some((v,i)=>v!==src.towns[i].stats_as_printed.valid_votes)||
    x.town_votes.reduce((s,v)=>s+v,0)!==c.votes||e.metrics.some(m=>m.group==='core'&&m.complete!==m.total))return out;
 const roster=e.metrics.find(m=>m.label==='已存候选人');
 if(roster?.complete!==1||roster.total!=null&&roster.total!==1)return out;
 c.party=p.nomination;c.nominationEvidence={source:penghuNominationPath,page:142};
 for(const a of [e,out.all]){
   const m=a.metrics.find(r=>r.label==='推荐政党');
   if(m.complete>=m.total)throw Error('澎湖县长推荐重复计数');
   m.complete++;a.verificationReports.push(penghuNominationPath);
   a.coverageNotes.push('澎湖县长王乾同由中国国民党提名，依据蔡明惠《选举研究》印142页所载最终提名决定。与县志单人名册及六乡镇市34,788张有效票核对一致。');
 }
 roster.total=1;e.rosterCountVerified=true;e.status='core';
 e.evidenceDimensions={...e.evidenceDimensions,roster:true};
 e.metrics.push({group:'core',label:'县长逐人票与六乡镇市对账',complete:1,total:1});
 e.centralEarlySections=[...(e.centralEarlySections||[]),{title:'澎湖县长提名复核',headers:['候选人','推荐政党','得票'],rows:[['王乾同','中国国民党',34788]],links:[['提名记录（印142）',p.url+'#page=10']]}];
 return out;
}
function reconcileMayor1989Rosters(out,central){
 const D='民主進步黨',K='中國國民黨',I='無黨籍';
 const checks=[
  ['臺中縣',119,centralEarlyPath,[733876,609061,588319,20742],
   [['楊嘉猷',D,237156,false],['廖了以',K,351163,true]]],
  ['屏東縣',120,pingtungMayor1989Path,[575413,431078,420961,10117],
   [['蘇貞昌',D,228481,true],['曾永權',K,192480,false]]],
  ['基隆市',121,keelungEarlyYearbookPath,[224990,161099,156944,4155],
   [['王拓',D,66152,false],['金國凱',I,2454,false],['林水木',K,88338,true]]],
  ['臺南市',122,tainanEarlyYearbookPath,[417636,313869,302371,11498],
   [['陳森茂','工黨',83748,false],['蘇裕夫',I,25218,false],['施治明',K,171630,true],['陳進興',D,21775,false]]]
 ];
 if(out.office!=='mayor'||out.year!==1989)return out;
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 for(const [name,page,path,counts,rows] of checks){
  const entries=out.counties.filter(e=>e.earlyMayor1989?.[0]?.county===name);
  if(entries.length!==1)continue;
  const e=entries[0],d=e.earlyMayor1989[0],xs=d.candidates;
  const roster=e.metrics.find(m=>m.label==='已存候选人');
  if(e.status!=='partial_verified'||e.verificationStatus==='conflict'||e.dataStatus==='conflict'||
     e.partialArchives||e.contests!==1||e.earlyMayor1989.length!==1||!e.verificationReports.includes(path)||
     e.earlyAuditGaps.some(g=>g.status==='conflict')||e.candidates!==rows.length||xs.length!==rows.length||
     roster?.complete!==rows.length||(roster.total!=null&&roster.total!==rows.length)||
     e.metrics.some(m=>m.group==='core'&&m.complete!==m.total))continue;
  const p=name==='臺中縣'?central.yearbook_profiles_county.find(z=>z.office==='mayor'):d;
  if(!p||fields.some((k,i)=>p[k]!==counts[i]||(d[k]!=null&&d[k]!==counts[i]))||
     p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters||
     xs.reduce((n,x)=>n+x.votes,0)!==p.valid_votes||d.sourceVoteSum!==p.valid_votes||
     xs.filter(x=>x.elected===true).length!==1||
     rows.some(([person,party,votes,elected],i)=>!xs.some(x=>x.number===i+1&&
       x.name===person&&x.party===party&&x.votes===votes&&x.elected===elected)))continue;
  if(name==='臺中縣'){
   if(p.elected_name!=='廖了以'||p.candidate_count!==2||p.elected_count!==1||p.date_evidence!=='1989-12-02')continue;
   for(const k of fields)d[k]=p[k];
   const checked=new Set(['party']);
   if(xs.every(x=>x.gender==='男')&&p.male_candidates===xs.length)checked.add('gender');
   if(xs.every(x=>x.incumbent===false&&x.incumbentEvidence?.officeHolder==='陳庚金'))checked.add('incumbent_at_election');
   e.earlyAuditGaps=e.earlyAuditGaps.filter(g=>g.source!==path||!checked.has(g.field));
  }
  roster.total=rows.length;
  e.rosterVerified=true;e.rosterCountVerified=true;e.status='core';
  e.evidenceDimensions={...e.evidenceDimensions,roster:true};
  e.metrics.push({group:'core',label:'逐人票表及当选结果与县市有效票对账',complete:rows.length,total:rows.length});
  e.verificationReports=[...new Set([...e.verificationReports,mayor1989StudyPath])];
  e.coverageNotes=e.coverageNotes.filter(n=>!n.startsWith('现有票表来自二手资料')&&n!=='完整候选人名录及官方票表待核。');
  e.coverageNotes.push('何金铭《选举研究》表1印'+page+'页与县市统计、当选资料交叉核对。'+rows.length+'名候选人按号次逐人核对，合计'+p.valid_votes+'张有效票，当选1人。推荐栏空白未用于推断党籍，签章原件及历史边界另核。');
 }
 return out;
}
const qingshui1990TenurePath='sources/history-expansion/research/1990-qingshui-term-incumbency/evidence.json';
function appendQingshui1990Tenure(out,p,central,norm=defaultNorm){
 const bad=()=>{throw Error('1990清水镇长任期旁证不符')},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(out.office!=='township'||out.year!==1990||!same(p,{"schemaVersion":1,"office":"township","nature":"regular","date":"1990-01-20","county":"臺中縣","town":"清水鎮","source":{"title":"重修清水鎮志","url":"https://www.taichung.gov.tw/media/270401/551110255171.pdf","pdfPages":[306,307],"printedPages":[302,303],"bytes":40125537,"sha256":"920ce0ae324eecba0f71f457da5f6a4a455e7960edf217c3122b8a0c93855e69","evidenceScope":"government-published chronicle, not contemporaneous original candidate register or vote table"},"priorOffice":{"name":"許賜雄","term9Start":"1982-03-01","term9End":"1986-02-28","term10Start":"1986-03-01","term10End":"1990-02-28"},"nextOffice":{"name":"吳金生","term11Start":"1990-03-01","term11End":"1994-02-28"},"records":[{"name":"楊勇男","incumbentAtElection":false,"ballotNumber":null,"votes":null,"nomination":null,"gender":null,"winnerLead":null},{"name":"高育鴻","incumbentAtElection":false,"ballotNumber":null,"votes":null,"nomination":null,"gender":null,"winnerLead":null},{"name":"吳金生","incumbentAtElection":false,"ballotNumber":null,"votes":20218,"nomination":null,"gender":null,"winnerLead":true},{"name":"蔡政郎","incumbentAtElection":false,"ballotNumber":null,"votes":null,"nomination":null,"gender":null,"winnerLead":null},{"name":"楊丁財","incumbentAtElection":false,"ballotNumber":null,"votes":null,"nomination":null,"gender":null,"winnerLead":null}],"scope":"Five local-history named candidates confirmed not to hold the office on election day. Prior printed winner 20,218 retained, not newly counted. No formal nomination, official all-candidate returns or ballot numbers inferred."}))bad();
 const q=central?.county_local_extractions?.filter(x=>x.area==='清水鎮'),r=q?.[0];
 if(q?.length!==1||r.date!==p.date||r.winner!==p.nextOffice.name||r.winner_votes!==20218||!same(r.candidates_reported_by_local_history,p.records.map(x=>x.name))||r.list_order_is_candidate_number!==false||r.candidate_full_returns_pending!==true)bad();
 const c=out.counties.find(x=>x.county===countyKey(norm(p.county),1990));
 if(!c||!c.centralEarlySections?.some(x=>x.title==='原台中县乡镇长资料'&&x.rows.some(y=>y[0]===norm(p.town)&&y[1]===norm(p.nextOffice.name)&&y[2]===20218)))bad();
 const label='1990清水镇乡志现任旁证（非当届正式名册）',rows=p.records.map(x=>[norm(x.name),'否',x.votes??'待核',x.winnerLead===true?'乡志当选线索':'待核']);
 c.centralEarlySections.push({title:label,headers:['乡志记载候选姓名','选举时现任（乡志旁证）','既有乡志得票','当选'],rows,links:[['重修清水镇志印302页',p.source.url+'#page=306'],['同志印303页票数',p.source.url+'#page=307']]});
 c.coverageNotes.push('清水镇志明确第10届许赐雄任期1986-03-01至1990-02-28、吴金生第11届1990-03-01就职；本场乡志列名五人均非选举日现任。完整官方候选名册、号次、正式推荐、逐人得票和身份任务仍待核，未将乡志姓名计入正式名册。');
 c.verificationReports=[...new Set([...c.verificationReports,qingshui1990TenurePath])];
 out.all.verificationReports=[...new Set([...out.all.verificationReports,qingshui1990TenurePath])];
 return out;
}

async function loadEarlyLocalCoverage(office,year,norm=defaultNorm,fetch=root.fetch){
 if(!isEarlyLocalCycle(office,year))throw Error('早期地方选举范围错误');
 const read=async path=>{const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error('早期地方选举档案读取失败：'+path);return r.json();};
 const east=office!=='council'?await Promise.all([read(eastGazettePath),read(eastTownPath)]):null;
 const [central,hl,w]=office==='council'&&year===1989?[null,null,null]:await Promise.all([read(centralEarlyPath),read(hualienXiluoPath),read(hualienElectedPath)]);
 if(year===1989&&office==='council'){const [k,t,p]=await Promise.all([kaohsiungCity1989Path,taipeiCity1989Path,city1989RosterPath].map(async path=>{const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error('1989市议员档案读取失败');return r.json();}));return appendInitial1989QuotaProvenance(appendEarlyQuotaEvidence(appendTaipei1989Turnout(council1989Coverage(k,t,p),await (async()=>{const r=await fetch('sources/history-expansion/research/1989-taipei-city-council-actual-turnout/evidence.json',{cache:'no-cache'});if(!r.ok)throw Error('1989台北市实投公告读取失败');return r.json();})(),t),await read(earlyQuotaPath),k.districts,norm),await read(original1989QuotaPath),norm);}
if(year===1990&&office==='council'){const sources=await Promise.all([yilanCouncil1990Path,taipeiCouncil1990Path,kaohsiungCouncil1990Path,taipeiCouncil1990ResultsPath,penghu1990ChroniclePath,keelungEarlyYearbookPath,tainanEarlyYearbookPath,keelung1990WinnersPath,taitung1990ChroniclePath,tainan1990CouncilTermRosterPath,changhuaEarlyPath,miaoliEarlyPath,hsinchuCity1990CouncilPath,chiayiCity1990CouncilPath,hualien1990CouncilPath,nantou1990ResearchPath,yunlin1990ResearchPath,taoyuanEarlyPath].map(async path=>{const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error('1990县议员原件读取失败');return r.json();}));return appendTaichung1990Followup(appendPenghu1990Gender(appendNantou1990CountyProfile(appendHsinchu1990Incumbents(appendHsinchu1990Returns(appendPenghu1990Period(appendCentralEarly(appendTaoyuanEarly(council1990Coverage(sources[0],sources[1],norm,sources[2],sources[3],sources[4],sources[5],sources[6],sources[7],sources[8],sources[9],sources[10],sources[11],sources[12],sources[13],sources[14],sources[15],sources[16]),sources[17],null,norm),central,hl,w,null,norm),await read(penghu1990PeriodPath),norm,await read(penghu1990ReviewedPath)),await read(hsinchu1990ReturnsPath),await read(hsinchu1990EvidencePath),norm),await read(hsinchu1990IncumbentsPath),norm),await read(nantouCouncilYearbookPath),norm),await read(penghu1990GenderPath),norm),await read(taichung1990TownFollowupPath),central,null,norm);}
if(year===1990&&office==='township'){const [t,y,p,d,c,m,u,v]=await Promise.all([taipeiTownship1990Path,yilanTownship1990Path,penghu1990ChroniclePath,taitung1990ChroniclePath,changhuaEarlyPath,miaoliEarlyPath,yunlin1990ResearchPath,taoyuanEarlyPath].map(async path=>{const r=await fetch(path,{cache:'no-cache'});if(!r.ok)throw Error('1990乡镇市长原件读取失败');return r.json();}));return appendQingshui1990Tenure(appendTaoyuan1990DaxiMuseumReplay(appendTaoyuan1990LongtanDaxiReviewed(appendKhTown(appendYunlin1990Douliu(appendTaichung1990Followup(appendNantou1990TownshipYearbook(appendKinmen1990Partial(appendLienchiang1990Returns(appendYunlin1990Followup(appendYunlin1990FourTowns(appendPenghu1990Period(appendEastDaren1990(appendEastCityTown(appendEastLocal(appendCentralEarly(appendTaoyuanEarly(township1990Coverage(t,y,norm,p,d,c,m,u),v,null,norm),central,hl,w,null,norm),east[0],east[1],null,norm),await read(eastCityTownPath),norm),await read(eastDaren1990Path),norm),await read(penghu1990PeriodPath),norm,await read(penghu1990ReviewedPath)),await read(yunlin1990FourTownPath),norm),await read(yunlin1990FollowupPath),norm),await read(lienchiang1990Path),norm,await read(lienchiang1990GenderPath),await read(lienchiang1990ElectoratePath)),await read(kinmen1990PartialPath),norm),await read(nantou1990TownshipPath),norm),await read(taichung1990TownFollowupPath),central,await read(taichung1990WaipuPath),norm),await read(yunlin1990DouliuPath),norm),await read(khTownProofPath),norm),await read(taoyuan1990LongtanDaxiReviewedPath),norm),await read(taoyuan1990DaxiMuseumReplayPath).catch(()=>null),norm),await read(qingshui1990TenurePath),central,norm);}
if(year===1989&&office==='mayor'){const [r,t,k,y,p,o,g,i,h,l,f,b,n,c,m]=await Promise.all(['sources/history-expansion/mayor-1989-secondary-staging.json',taipei1989BulletinPath,kaohsiungMayor1989Path,yilanMayor1989Path,taipeiMayor1989OriginalPath,provincialMayor1989WinnerPath,pingtungMayor1989Path,incumbentMayor1989Path,penghuMayorChroniclePath,mayor1989LocalWinnerPath,mayor1989FinalWinnerPath,keelungEarlyYearbookPath,tainanEarlyYearbookPath,changhuaEarlyPath,miaoliEarlyPath].map(p=>fetch(p,{cache:'no-cache'})));if(!r.ok||!t.ok||!k.ok||!y.ok||!p.ok||!o.ok||!g.ok||!i.ok||!h.ok||!l.ok||!f.ok||!b.ok||!n.ok||!c.ok||!m.ok)throw Error('1989历史档案读取失败');const raw=await r.json(),hs=await read(mayorHsinchuAdjudicationsPath),nt=await read(nantouExecutiveYearbookPath),snapshot=adjudicateTainanMayor1989Name(adjudicateNantouMayor1989(adjudicateHsinchuMayor1989(raw,hs),nt),await read(mayorTainan1989NamePath)),extra=await fetch(taoyuanEarlyPath,{cache:'no-cache'});if(!extra.ok)throw Error('桃园早期档案读取失败');const mlProfile=await m.json(),pair=await read(table1Mayor1989Path);return reconcileMlTn89(reconcileTaipeiHsinchu1989(verifyPenghuMayor(verifyKhMayor(reconcileMayor1989Rosters(appendMayor1989TaoyuanGender(appendMayor1989VariantFields(appendMayor1989RemainingTenureReview(appendMayor1989TenureReview(appendChiayi1989NominationConflict(appendMayor1989StudyFields(appendNantouMayor1989Profile(appendHsinchuMayor1989Review(appendEastLocal(appendCentralEarly(appendTaoyuanEarly(earlyLocalCoverage(snapshot,office,norm,await t.json(),await k.json(),await y.json(),await p.json(),await o.json(),await g.json(),await i.json(),await h.json(),await l.json(),await f.json(),await b.json(),await n.json(),await c.json(),mlProfile),await extra.json(),snapshot,norm),central,hl,w,snapshot,norm),east[0],east[1],snapshot,norm),hs,norm),nt,norm),await read(mayor1989StudyPath),norm),await read(mayor1989ChiayiNominationPath),norm),await read(mayor1989TenurePath),norm),await read(mayor1989RemainingTenurePath),norm),await read(mayor1989VariantPath),norm),await read(mayor1989TaoyuanGenderPath),norm),central),await read(khMayorProofPath)),await read(penghuNominationPath)),pair,norm),await read(mlTn89Path),mlProfile,pair,norm);}
 throw Error('早期地方选举范围错误');
}

 // 1989 direct ballots remain explicitly staged. Do not treat a secondary party field as nomination.
 const legislative1989Path='sources/history-expansion/legislative-1989-secondary-staging.json';
 const legislative1989Audit='reports/history-expansion-legislative-1989-audit.json';
 // March notice text applies only to the explicitly enumerated regional districts; it is not an election-day geometry source.
 const legislative1989MarchNoticePath='sources/history-expansion/research/1989-legislative-march-scope-notice/raw/march-notice.pdf';
 const legislative1989MarchDistricts=new Set(["臺灣省第一選舉區","臺灣省第二選舉區","臺灣省第三選舉區","臺灣省第四選舉區","臺灣省第五選舉區","臺灣省第六選舉區","臺灣省第七選舉區","臺灣省第八選舉區","臺灣省第九選舉區","臺灣省第十選舉區","臺灣省第十一選舉區","臺灣省第十二選舉區","臺灣省第十三選舉區","臺灣省第十四選舉區","臺灣省第十五選舉區","臺灣省第十六選舉區","臺灣省第十七選舉區","臺灣省第十八選舉區","臺灣省第十九選舉區","臺灣省第二十選舉區","臺灣省第二十一選舉區","臺北市第一選舉區","臺北市第二選舉區","高雄市第一選舉區","高雄市第二選舉區"]);
 function legislative1989MarchScope(cs){return Array.isArray(cs)&&cs.some(c=>c.electorate==='regional'&&legislative1989MarchDistricts.has(String(c.district).replaceAll('台','臺')))};
 // Official 1989 initial winner notice: exact original district/name/vote match only.
 function legislative1989InitialWinners(raw){
  const p=raw?.localResearch?.initialWinnerNotice;
  if(!p)return new Map();
  const fail=()=>{throw Error('1989民代首次当选公告核验不符')};
  if(raw.office!=='legislative'||raw.date!=='1989-12-02'||p.schemaVersion!==1||p.office!==raw.office||p.pollingDate!==raw.date||p.noticeDate!=='1989-12-09'||p.noticeNumber!=='七十八中選一字第二七八二九號'||p.source?.catalogId!=='D8904191'||p.source.sha256!=='d618377f1a497096fdb08fa851c059ed8d3e2e05dd7350dad927c4a75e89377f'||p.source.originalImageReviewed!==true||p.continuation?.catalogId!=='D8904193'||p.continuation.issue!==5180||p.rows?.length!==83||p.sourceDistrictSequence?.length!==28)fail();
  const contests=raw.contests.filter(c=>['regional','plains','mountain'].includes(c.electorate)),expected=p.sourceDistrictSequence.flatMap(([d,n])=>Array(n).fill(d)),counts=new Map(),out=new Map();
  if(contests.length!==28||expected.length!==83||new Set(p.sourceDistrictSequence.map(x=>x[0])).size!==28)fail();
  for(const [i,x] of p.rows.entries()){
   const c=contests.find(c=>c.district===x.district&&c.electorate===x.ballot&&(c.county||'')===x.county),v=c?.candidates.find(v=>v.number===x.number&&v.name===x.name&&v.votes===x.votes),k=x.district+':'+x.number;
   const page=i<17?1:i<41?2:i<64?3:4;
   if(!v||!valid(v.votes)||v.elected_as_listed!==true||x.initialElected!==true||!['男','女'].includes(x.gender)||v.gender!=null&&v.gender!==x.gender||x.pdfPage!==page||x.printedPage!==page+4||x.district!==expected[i]||out.has(k))fail();
   out.set(k,x);counts.set(x.district,(counts.get(x.district)||0)+1);
  }
  for(const c of contests)if(counts.get(c.district)!==c.sourceSeats||c.candidates.filter(v=>v.elected_as_listed===true).length!==c.sourceSeats)fail();
  return out;
 }
 function legislative1989Coverage(raw,norm=defaultNorm){
  const ge=raw?.localResearch?.genderEvidence||[];
  if(ge.length){
   const seenGender=new Set();
   for(const g of ge){const c=raw.contests.find(x=>x.district===g.district),v=c?.candidates.find(x=>x.number===g.number&&x.name===g.candidate),k=g.district+':'+g.number;if(!v||v.gender!==null||!['男','女'].includes(g.gender)||seenGender.has(k)||!g.source?.startsWith('https://')||!g.sourceReport)throw Error('1989民代性别证据不符');seenGender.add(k);}
   raw={...raw,contests:raw.contests.map(c=>({...c,candidates:c.candidates.map(v=>{const g=ge.find(x=>x.district===c.district&&x.number===v.number);return g?{...v,gender:g.gender,genderEvidence:g}:v})}))};
  }
  if(raw?.office!=='legislative'||raw.year!==1989||raw.date!=='1989-12-02'||!Array.isArray(raw.contests)||!raw.contests.length)throw Error('1989民代档案结构错误');
  const initial=legislative1989InitialWinners(raw);
  if(initial.size)raw={...raw,contests:raw.contests.map(c=>({...c,candidates:c.candidates.map(v=>{const x=initial.get(c.district+':'+v.number);return x?{...v,gender:x.gender,initialElectedVerified:true,initialElectedNotice:raw.localResearch.initialWinnerNotice.noticeNumber}:v})}))};
  const groups=new Map(),seen=new Set();
  for(const c of raw.contests){
   if(seen.has(c.district)||!Array.isArray(c.candidates)||!c.candidates.length||!['regional','plains','mountain','occupation'].includes(c.electorate))throw Error('1989民代重复或无效选区');
   seen.add(c.district);
   if(c.electorate!=='regional'||!c.county)continue;
   const key=countyKey(norm(c.county),1989);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(c);
  }
  const countyGroups=raw.localResearch?.countyGroups||[],seenCountyGroups=new Set();
  for(const g of countyGroups){
   const k=[g.county,g.electorate,g.district].join('|'),c=raw.contests.find(x=>x.district===g.district&&x.electorate===g.electorate),stats=(raw.localResearch?.localStats||[]).filter(x=>x.county===g.county&&x.ballot===g.ballot),numbers=new Set();
   if(seenCountyGroups.has(k)||g.grain!=='county'||!['plains','mountain'].includes(g.electorate)||g.ballot!==(g.electorate==='mountain'?'山地原住民':'平地原住民')||!c||!groups.has(countyKey(norm(g.county),1989))||stats.length!==1||!Array.isArray(g.candidates)||g.candidates.length!==c.candidates.length||!g.sourcePaths?.length)throw Error('1989民代县市地方票档案结构不符');
   for(const p of g.candidates){const original=c.candidates.find(x=>x.number===p.number&&x.name===p.name);if(numbers.has(p.number)||!original||!valid(p.votes)||p.votes>original.votes)throw Error('1989民代县市地方票候选不符');numbers.add(p.number);}
   const stat=stats[0];if(!Object.keys(fields).every(k=>valid(stat[k]))||stat.registered_voters<stat.ballots_cast||stat.valid_votes+stat.invalid_votes!==stat.ballots_cast||g.candidates.reduce((n,p)=>n+p.votes,0)!==stat.valid_votes)throw Error('1989民代县市地方票对账不符');seenCountyGroups.add(k);
  }
  const metric=(group,label,complete,total)=>({group,label,complete,total});
  function entry(county,cs,all=false){
   const people=cs.flatMap(c=>c.candidates),sum=c=>c.candidates.reduce((n,x)=>n+(valid(x.votes)?x.votes:0),0),conflicts=cs.filter(c=>!c.candidates.every(x=>valid(x.votes))||sum(c)!==c.statistics?.valid_votes);
   const profiles=cs.filter(c=>Object.keys(fields).every(k=>valid(c.statistics?.[k]))&&c.statistics.registered_voters>=c.statistics.ballots_cast&&c.statistics.valid_votes+c.statistics.invalid_votes===c.statistics.ballots_cast).length;
   const research=raw.localResearch||{},districts=new Set(cs.map(c=>c.district)),countyNames=new Set(cs.flatMap(c=>String(c.county||'').split('、'))),townGroups=(research.townGroups||[]).filter(g=>districts.has(g.district)),localStats=(research.localStats||[]).filter(g=>all||countyNames.has(g.county)),verified=(research.verifiedKeys||[]).filter(k=>cs.some(c=>c.candidates.some(p=>c.district+':'+p.number===k))),townRows=townGroups.reduce((n,g)=>n+g.towns.reduce((m,t)=>m+t.candidates.length,0),0),townCount=townGroups.reduce((n,g)=>n+g.towns.length,0),cityGroups=countyGroups.filter(g=>all||countyNames.has(g.county)),countyVoteRows=cityGroups.reduce((n,g)=>n+g.candidates.length,0);
   return {county,status:conflicts.length?'conflict':'partial_verified',dataStatus:'partial',verificationStatus:conflicts.length?'conflict':'partial',sourceState:conflicts.length?'conflict':'archive_checked',rosterVerified:false,contests:cs.length,candidates:people.length,towns:townCount,townRows,countyVoteRows,legislative1989LocalResearch:{townGroups,localStats,countyGroups:cityGroups},metrics:[
    metric('coverage','已收录选区票表（应有目录待核）',cs.length,null),metric('coverage','已收录候选人（应有名录待核）',people.length,null),
    metric('core','选区内部候选人票数对账',cs.length-conflicts.length,cs.length),metric('statistics','选区四项投票统计内部对账',profiles,cs.length),
    metric('identity','候选人号次',people.filter(c=>valid(c.number)).length,people.length),metric('identity','正式推荐政党',people.filter(c=>typeof c.nomination==='string'&&c.nomination.trim()).length,people.length),
    metric('identity','候选人性别',people.filter(c=>['男','女'].includes(c.gender)).length,people.length),metric('identity','当届现任身份',people.filter(c=>typeof c.incumbent==='boolean').length,people.length),metric('identity','正式当选标记独立核实',people.filter(c=>c.initialElectedVerified===true).length,people.length),
    metric('geography','新增分乡镇候选票格（部分档案）',townRows,null),{...metric('geography','已收录县市级少数民族候选票格（部分档案）',countyVoteRows,null),auditField:'county_returns'},metric('statistics','新增地方非区域票四项统计（非全域票）',localStats.length*4,null),metric('identity','原计票清册候选与当选标记核对',verified.length,people.length)],
    verificationReports:[legislative1989Audit,legislative1989Path,...(legislative1989MarchScope(cs)?[legislative1989MarchNoticePath]:[]),...(research.source?[research.source]:[]),...townGroups.flatMap(g=>g.sourcePaths||[]),...cityGroups.flatMap(g=>g.sourcePaths||[]),...ge.filter(g=>districts.has(g.district)).map(g=>g.sourceReport)],coverageNotes:['二手票表暂存；内部对账不等于正式选务原件核验。表列政党不等于正式推荐，表列当选不等于独立确认；初次当选公告已核名单单列，未列者不推定。','职业团体不绘制地域地图；1989年金门、马祖为共同选区（原称福建省选举区），应选1席；候选人票数和席次只统计一次，不视为两场县级选举。两地各自的分地区得票仍待原表核查。',...(all?['侨选名录与适用范围仍待确认；应有场次及名录分母未知。']:[]),...conflicts.map(c=>norm(c.district)+'：候选票合计 '+sum(c)+'，表列有效票 '+c.statistics?.valid_votes+'，差 '+(sum(c)-c.statistics?.valid_votes)+'；待原件裁定。')],earlyLegislative1989:cs};
  }
  return {office:'legislative',year:1989,all:entry('全部地区',raw.contests,true),counties:[...groups].map(([k,v])=>entry(k,v))};
 }
 async function loadLegislative1989Coverage(norm=defaultNorm,fetcher=root.fetch){const res=await fetcher(legislative1989Path,{cache:'no-cache'});if(!res.ok)throw Error('1989民代档案读取失败');return legislative1989Coverage(await res.json(),norm)}

 // Derive the town view from the original audit, keeping county core scores intact.
 function townCoverage(entry,office){
  if(office==='township'||['na','error','missing'].includes(entry.status))return entry;
  const splitKeys=['town_split','town_statistics','legislative_town_profile'];
  const metrics=(entry.metrics||[]).filter(m=>splitKeys.includes(m.key)||
    !m.key&&['geography','statistics'].includes(m.group)&&/乡镇|分乡|逐乡/.test(m.label));
  const gap=entry.geographyGaps?.length||entry.townProfileGaps||metrics.some(m=>valid(m.total)&&m.complete<m.total);
  const hasRows=entry.townRows>0||metrics.some(m=>m.complete>0);
  const paired=metrics.some(m=>m.key==='town_split')&&metrics.some(m=>['town_statistics','legislative_town_profile'].includes(m.key));
  const verified=entry.byRecords?.some(r=>r.town==='verified');
  const conflict=entry.geographicCorrespondence?.status==='conflict'||metrics.some(m=>m.auditState==='conflict')||entry.byRecords?.some(r=>r.electorateConflict);
  const status=conflict?'conflict':gap?'partial':!hasRows?'unknown':
    paired&&entry.status==='recorded'?'recorded':paired||verified?'partial_verified':'unknown';
  return {...entry,status,metrics,scopeOnly:true,dataStatus:conflict?'conflict':gap?'partial':paired?'complete':'unknown',
   verificationStatus:status==='recorded'?'verified':status==='partial_verified'?'partial':conflict?'conflict':'unverified'};
 }
 const api={appendYilan2005PostElection,appendAssembly1996NanganPartial,appendPingtung1998and2002Council,appendKinmen2018Replay,levelRows,publicCoverageNote,verifyTaichung2020,verifyPenghu2020,append2020LocalOriginals,minorityVotingSummary,townCoverage,appendNantou1990TownshipYearbook,appendAssembly96AdditionalRosters,appendPenghu2024FiveBallots,appendAssembly1996RegistrationReview,legislative1989InitialWinners,legislative1989Coverage,loadLegislative1989Coverage,appendAssembly1991Bulletins,appendPenghuLaterReview,appendPenghu1990Period,appendPenghu1990Gender,appendYunlin1990FourTowns,appendEastLocal,eastGazetteChecks,appendHualien1994WinnerEvidence,appendCentralEarly,isEarlyLocalCycle,loadEarlyLocalCoverage,appendTaoyuanEarly,council1989Coverage,loadExpansionCoverage,applyExpansionStandard,provincialTaipei1989OriginalCoverage,assemblyTaipei1996OriginalCoverage,assembly1996KaohsiungOriginalCoverage,assembly1991ListTextCoverage,assembly1996PartyCountCoverage,provincialTermReview,provincialMiaoliTownReview,assembly1996ProfileCoverage,assembly2005NominationCoverage,provincialCouncil1989TaoyuanCoverage,assembly1991AggregateCoverage,assembly1991InventoryCoverage,township1990Coverage,council1990Coverage,kaohsiungCouncil1990Coverage,taipeiCouncil1990Coverage,yilanTownship1990Coverage,yilanCouncil1990Coverage,taipeiTownship1990Coverage,earlyAssemblyTaipei1991Coverage,earlyAssemblyKaohsiung1991Coverage,adjudicateYilanAssembly1996,earlyAssemblyOfficialCoverage,earlyAssemblyListOfficialCoverage,provincialCouncil1989OfficialCoverage,provincialCouncilByElectionCoverage,provincialByElectionAudit,validateYilanProvincialArchive,provincialCouncil1989Coverage,earlyLocalCoverage,specialByElectionTownRows,assemblyByElectionCoverage,earlyAssemblyCoverage,nationalAssemblyCoverage,provincialCouncilCoverage,governorCoverage,byElectionMatrix,analyze,composeLocalRoster,appendLocal2010Dimensions,appendLocal2009Sources,appendPingtungFive,appendYunlin2022CandidateReplay,appendLienchiang2022CouncilTown,appendPenghu2022CouncilTown,prepareOptions,cycleEvidence,labels,countyKey,countyLabel,countyRows,applicability,matrixEntry,explicitTownScope,canonicalTown,applyGeographicReport};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
 root.HistoryCoverage=api;
 const doc=root.document,$=id=>doc.getElementById(id);
 const button=$('historyCoverageOpen');if(!button)return;
 const dialog=$('historyCoverageDialog'),select=$('historyCoverageOffice'),host=$('historyCoverageMatrix'),detail=$('historyCoverageDetail'),status=$('historyCoverageStatus');
 const element=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const cache=new Map();let request=0,lastMatrix=null,evidencePromise=null;
 const getEvidence=()=>evidencePromise||(evidencePromise=fetch('reports/coverage-evidence-v2.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('完整度证据读取失败');return r.json()}).catch(e=>{evidencePromise=null;throw e}));
 const emblemDetails=$('historyEmblemCoverage'),emblemBody=$('historyEmblemCoverageBody');
 let emblemAudit=null,emblemLoading=false;
 async function showEmblems(){
  if(!emblemDetails?.open||emblemLoading)return;
  emblemLoading=true;emblemBody.replaceChildren(element('p','正在读取党徽审计…','data-help'));
  try{
   if(!emblemAudit){const response=await fetch('reports/coverage-audit.json',{cache:'no-cache'});if(!response.ok)throw Error('读取失败');emblemAudit=await response.json()}
   const records=emblemAudit.priority_party_inventory;if(!Array.isArray(records))throw Error('审计清单尚未更新');
   const rows=records.map(r=>{let logo='';try{logo=logoFor({id:partyMatch(r.name)?.id||'',name:r.name})||''}catch(e){}return {...r,logo}}),missing=rows.filter(r=>!r.logo);
   const title=element('p','本站已收录的曾当选或曾参选县市长的历史党名：'+rows.length+'；已匹配图档 '+(rows.length-missing.length)+'；待补齐 '+missing.length+'。','data-help');
   const filter=element('label','仅显示待补齐 '),check=element('input');check.type='checkbox';check.checked=true;filter.prepend(check);
   const table=element('table',undefined,'history-candidate-table'),thead=element('thead'),tr=element('tr'),tbody=element('tbody');
   for(const label of ['政党','当选记录','县市长参选记录','图档状态'])tr.append(element('th',label));thead.append(tr);table.append(thead,tbody);
   function draw(){tbody.replaceChildren();for(const r of check.checked?missing:rows){const tr=element('tr'),td=element('td',undefined,'history-party-inline');if(r.logo){const img=element('img');img.src=r.logo;img.alt='';img.width=20;img.height=20;td.append(img)}td.append(element('span',root.XinhuaWording?.normalize(r.name)||r.name));tr.append(td,element('td',String(r.elected??'—')),element('td',String(r.mayor_candidates??'—')),element('td',r.logo?'已匹配':'待核实'));tbody.append(tr)}if(!tbody.children.length){const tr=element('tr'),td=element('td','没有待补齐记录');td.colSpan=4;tr.append(td);tbody.append(tr)}}
   check.onchange=draw;const wrap=element('div',undefined,'discovery-table-wrap');wrap.append(table);const source=element('a','查看完整党徽来源记录');source.href='reports/official-party-logos-import.json';source.target='_blank';source.rel='noopener noreferrer';
   emblemBody.replaceChildren(title,filter,wrap,element('p','当选及参选次数仅代表已收录档案；同一政党的历史名称可能分别列出。缺徽不使用他党图样。','data-help'),source);draw()
  }catch(e){const retry=element('button','重新读取','button quiet');retry.type='button';retry.onclick=()=>{emblemAudit=null;showEmblems()};emblemBody.replaceChildren(element('p','党徽审计暂不可读：'+e.message,'data-help'),retry)}
  finally{emblemLoading=false}
 }
 emblemDetails?.addEventListener('toggle',showEmblems);
 const statusFilter=$('coverageStatusFilter'),countyFilter=$('coverageCountyFilter');
 const nature=$('historyCoverageNature');

 let byReport=null,byMatrix=null,coverageMode='regular';
 const link=(label,href)=>{const a=element('a',label);a.href=href;return a};
 function syncNature(){
  const isBy=nature?.value==='by-election';
  for(const office of ['president','governor']){const opt=select.querySelector('option[value="'+office+'"]');if(opt){opt.hidden=isBy;opt.disabled=isBy}}
  if(isBy&&['president','governor'].includes(select.value))select.value='mayor';
  const dataHelp=$('coverageMethod');
  if(dataHelp){if(!dataHelp.dataset.regularText)dataHelp.dataset.regularText=dataHelp.textContent;dataHelp.hidden=false;dataHelp.textContent=isBy?'按县市列出所选类别的所有已收录补选年份。点击单元格查看收录完整度、核验完整度、待补齐数据和各场次来源。无已确认补选场次的单元格显示“不适用”，不计入数据缺口；历史目录整体覆盖另行核查。':dataHelp.dataset.regularText;}
  const next=isBy?'by-election':'regular';
  if(coverageMode!==next){coverageMode=next;statusFilter.value=''}
  return isBy;
 }
 function drawByElection(){
   if(!byReport||!byMatrix)return;
   const {years:ys,results}=byMatrix;
   const selected=byReport.records.filter(r=>r.office===select.value);
   status.textContent=(['national-assembly','provincial-council'].includes(select.value)?'已发现 ':'已确认 ')+selected.length+' 场（所有已收录年份）；无已知场次的单元格显示“不适用”；历史目录应有总量另行核查。点击单元格查看详情。';
   detail.replaceChildren();draw(select.value,ys,results,true);
  }
  function appendByElectionDetails(entry){
   if(!entry.byRecords?.length)return;
   if(entry.assemblyArchive){
    for(const r of entry.byRecords){
     detail.append(element('h5',r.date+' · '+(r.county===null?'台湾省':defaultNorm(r.county))+' · '+r.district));
     const fmt=v=>valid(v)?v.toLocaleString('zh-CN'):'待核实';
     detail.append(element('p','应选 '+r.seats+' 席；'+(r.womenReservedSeatsEvidence?'妇女保障名额 '+r.women_reserved_seats+'（当届县市法定名额及门槛推导）；':'')+Object.entries(fields).map(([f,l])=>l+' '+fmt(r.statistics[f])).join(' · '),'data-help'));
     if(r.womenReservedSeatsEvidence){const q=r.womenReservedSeatsEvidence,src=element('p',undefined,'data-help');for(const [label,url] of [['当届条文',q.sourceRule],['原应选名额',q.officialSeatSource],['本次补选审定',q.officialResultSource]]){const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';src.append(a,'　');}detail.append(src);}
     if(r.candidates.length){const t=element('table',undefined,'history-candidate-table'),head=element('thead'),tr=element('tr'),body=element('tbody');
      for(const label of ['号次','姓名','推荐政党','性别','现任','得票数','得票率','当选'])tr.append(element('th',label));head.append(tr);t.append(head,body);
      for(const c of [...r.candidates].sort((a,b)=>(b.votes??-1)-(a.votes??-1))){const row=element('tr'),mark=element('td');if(c.elected===true){const img=element('img');img.src='assets/elected-mark.png';img.alt='当选';img.width=18;img.height=18;mark.append(img);}
       row.append(element('td',String(c.number??'—')),element('td',typeof simplify==='function'?simplify(c.name):c.name),element('td',c.party==null?'待核':typeof simplify==='function'?simplify(c.party):c.party),element('td',c.gender??'—'),element('td',c.incumbent===true?'是':c.incumbent===false?'':'—'),element('td',fmt(c.votes)),element('td',valid(c.votes)&&r.statistics.valid_votes>0?(100*c.votes/r.statistics.valid_votes).toFixed(2)+'%':'—'),mark);body.append(row);}
      const wrap=element('div',undefined,'discovery-table-wrap');wrap.append(t);detail.append(wrap);}
     else detail.append(element('p','完整候选人票表待补。','data-help'));
     if((r.townsEvidence?.report||r.scopeEvidence?.report||r.town==='verified')&&Array.isArray(r.towns)){
      const normalize=typeof simplify==='function'?simplify:defaultNorm;
      detail.append(element('p','历史选区范围：'+r.towns.map(normalize).join('、')+'。'+(r.registrationNotice?'候选人登记：'+r.registrationNotice.opens+' 至 '+r.registrationNotice.closes+'。':'')+'文字范围不等于历史测绘边界。','data-help'));
     }
     if(r.town==='verified'&&Array.isArray(r.townVotes)){
      const norm=typeof simplify==='function'?simplify:defaultNorm,p=element('details',undefined,'region-trend-disclosure'),w=element('div',undefined,'coverage-scroll'),t=element('table',undefined,'history-candidate-table'),head=element('thead'),tr=element('tr'),body=element('tbody');
      p.append(element('summary','分乡镇候选人得票（已对账）'),element('p','仅列原表候选人票，乡镇投票概况未核。','data-help'));
      for(const k of ['乡镇','号次','姓名','得票'])tr.append(element('th',k));head.append(tr);
      for(const [town,number,name,votes] of specialByElectionTownRows(r,norm)){const row=element('tr');for(const v of [town,number,name,fmt(votes)])row.append(element('td',String(v)));body.append(row)}
      t.append(head,body);w.append(t);p.append(w);detail.append(p);
     }
     if(root.HistoryEarlySeatMap?.renderByElection)root.HistoryEarlySeatMap.renderByElection(detail,r,typeof simplify==='function'?simplify:defaultNorm);
     const sources=element('p');for(const [i,url] of r.sources.entries()){if(!/^https:\/\//.test(url))continue;const a=link('来源 '+(i+1),url);a.target='_blank';a.rel='noopener noreferrer';sources.append(a,'　');}detail.append(sources);
     detail.append(element('p',entry.provincialArchive?(r.tickets==='verified'?'官方候选人及乡镇得票已核；投票概况及现任身份待核。':'会议确认两名候选人及唯一当选人、选举人数和实投；正式票表及下级统计待补。'):r.verification==='official-winner-announcement-image-rechecked; partial-candidate-returns'?'两名当选者得票已据正式公告核对；完整候选人票表及投票统计待补。':r.verification.startsWith('official-votes-and-winners')?'官方得票及当选审定文本已核；其他字段仍待核。':r.candidates.length?'候选人资格有原始依据；得票与统计为次级来源。':'场次及范围为次级来源。','data-help'));
    }return;
   }
   const table=element('table',undefined,'history-candidate-table'),head=element('thead'),tr=element('tr'),body=element('tbody');
  for(const k of ['日期','地区／选区','数据收录与核验','分乡镇明细','候选人字段待核','来源'])tr.append(element('th',k));head.append(tr);table.append(head,body);
  const stage={missing:'场次已确认，票表待补',partial:'票表已收录，投票统计待补',core:'票表及投票统计已收录'};
  for(const r of entry.byRecords){
   const row=element('tr'),reg=element('td'),source=element('td'),url=root.SiteRouting.format({mode:'history',office:r.office,year:r.year,nature:'by-election',byContest:r.id});
   reg.append(link(r.district===r.county?r.county:r.county+' · '+r.district,url));
   for(const [name,ref] of [[r.catalogSourceType==='official-index'?'官方目录':'场次来源',r.source],['票表',r.resultSource],[r.partialRoster?.winnerListVerified?'当选名单':'部分名录',r.partialRoster?.source],['投票概况',r.turnoutSource],['全市统计',r.citywideSummary?.source],['乡镇明细',r.townSource]]){
    if(typeof ref!=='string'||!/^https:\/\/(?:[^/]+\.)?(?:gov\.tw|electionsarchive\.com|zh\.wikipedia\.org|jestw\.nccu\.edu\.tw|stat\.nuk\.edu\.tw|tw\.news\.yahoo\.com|rueifang\.com)\//.test(ref))continue;
    if(source.childNodes.length)source.append(' · ');const a=link(name,ref);a.target='_blank';a.rel='noopener noreferrer';source.append(a);
   }
   const gaps=[['号次',r.number],['政党',r.party],['性别',r.gender],['现任',r.incumbent]].filter(([,v])=>v.checked<v.expected).map(([k,v])=>k+' '+(v.expected-v.checked)+'条');
   const state=element('td',(r.tickets==='pending'&&(r.partialRoster||r.partialTurnout||r.citywideSummary)?'部分资料已收录，完整票表待补':stage[r.status])+(r.partialRoster?'；已录名录 '+r.partialRoster.count+(r.partialRoster.expected!=null?'/'+r.partialRoster.expected:'')+' 人':'')+(r.citywideSummary?(r.citywideSummary.complete?'；全市四项投票数据已核':'；全市选民数及公布投票率已核'):r.partialTurnout?'；部分投票统计已收录':'')+(r.sourceReview==='pending'?'；官方原表待核':''));state.dataset.byCoverageStatus=r.tickets==='pending'&&(r.partialRoster||r.partialTurnout||r.citywideSummary)?'partial':r.status;
   row.append(element('td',r.date),reg,state,element('td',r.town==='verified'?'已对账':r.town==='na'?'不适用（本级即乡镇）':'待补'),element('td',r.tickets==='pending'?(r.partialRoster?'已录名录，完整票表待核':'票表未收录，暂不评价'):gaps.join('；')||'无缺项'),source);body.append(row);
  }
  const wrap=element('div',undefined,'discovery-table-wrap');wrap.append(table);detail.append(element('h5','补选场次及核验来源'),wrap,link('查看补选核查报告与待补清单','reports/by-election-completeness.json'));
  }
  async function refreshByElection({reload=false}={}){
  const token=++request;
  lastMatrix=null;byReport=null;byMatrix=null;host.replaceChildren();detail.replaceChildren();
  status.textContent='正在检查补选档案…';
  await loadAudit(token);if(token!==request)return;
  try{
   if(select.value==='provincial-council'){const [response,extra]=await Promise.all([fetch(yilanProvincialPath,{cache:'no-cache'}),fetch(provincial1996ByElectionPath,{cache:'no-cache'})]);if(!response.ok||!extra.ok)throw Error('省议员补选档案读取失败');const archive=provincialCouncilByElectionCoverage(await response.json(),typeof simplify==='function'?simplify:defaultNorm,await extra.json());if(token!==request)return;byReport={records:archive.records};byMatrix=archive;drawByElection();return;}
   if(select.value==='national-assembly'){const response=await fetch('sources/history-expansion/national-assembly-by-elections-staging.json',{cache:'no-cache'});if(!response.ok)throw Error('代表补选档案读取失败');const archive=assemblyByElectionCoverage(await response.json(),typeof simplify==='function'?simplify:defaultNorm);if(token!==request)return;byReport={records:archive.records};byMatrix=archive;drawByElection();return;}
   const manifest=await root.HistoryLoader.loadByElectionData({refresh:reload});if(token!==request)return;
   byManifest=manifest;byReport=root.HistoryByElectionCore.completeness(manifest);byMatrix=byElectionMatrix(byReport,manifest,select.value);
   drawByElection();
  }catch(e){if(token===request){status.textContent='补选完整度暂不可读，不记为资料缺失。';host.replaceChildren(element('p',e.message,'data-help'))}}
 }

 const matchStatus=(s,v)=>!v||v==='gaps'?(!v||['core','partial','missing','conflict','unknown','partial_verified','error'].includes(s)):s===v;
 const matrixMatches=(entry,value)=>value==='gaps'&&entry.directoryUnknown?false:matchStatus(entry.status,value)||entry.byElection&&value==='missing'&&entry.byRecords?.some(r=>r.tickets==='pending'&&!r.partialRoster&&!r.partialTurnout&&!r.citywideSummary);
 function filteredDraw(){if(!lastMatrix)return;const {office,ys,results}=lastMatrix;draw(office,ys,results);}
 const years=office=>root.HistoryElectionCatalog.coverageYears(office,root.HISTORY_2026_RESULTS_AVAILABLE===true);
 async function load(office,year){
  const key=office+'|'+year+(Number(year)===2026?'|'+(root.HISTORY_2026_RESULT_VERSION||'unpublished'):'');
  if(!cache.has(key)){
   const p=(async()=>{
    if(['governor','provincial-council','national-assembly'].includes(office))return loadExpansionCoverage(office,year,typeof simplify==='function'?simplify:defaultNorm);
    if(office==='legislative'&&year===1989)return loadLegislative1989Coverage(typeof simplify==='function'?simplify:defaultNorm);
    if(isEarlyLocalCycle(office,year))return loadEarlyLocalCoverage(office,year,typeof simplify==='function'?simplify:defaultNorm);






    const [shard,turnout]=office==='legislative'?
     await Promise.all([root.HistoryLegislative.load(year),root.HistoryLegislativeTurnout.load(year)]):
     [office==='president'?await root.HistoryPresidential.load(year):
      [2022,2026].includes(year)?await root.History2022View.trendSnapshot(year):
       await root.HistoryLocal.loadCycle(year,office),null];
    const evidence=await getEvidence();
    const options=await prepareOptions(shard,office,{turnout,evidence,local:root.HistoryLocal,party:root.HistoryLegislativeParty,fetcher:root.fetch.bind(root)});
    return analyze(shard,office,typeof simplify==='function'?simplify:defaultNorm,options);
   })();
   cache.set(key,p);p.catch(()=>{if(cache.get(key)===p)cache.delete(key)});
  }
  return cache.get(key);
 }
 function coverageStatusLabel(entry){return labels[entry.status];}
 function showArchive(entry,year,county,office){
  detail.replaceChildren(element('h4',(entry.byElection?year+'年补选':root.HistoryLocal.yearLabel(year,office))+' · '+(['governor','provincial-council'].includes(office)&&county==='全部地区'?'台湾省':countyLabel(county,year))+' · '+coverageStatusLabel(entry)));
  if(entry.conflictBreakdown&&(entry.conflictBreakdown.core||entry.conflictBreakdown.ancillary))detail.append(element('p','未裁定数据冲突 '+(entry.conflictBreakdown.core+entry.conflictBreakdown.ancillary)+' 项。原始异文及裁定证据仍保留。','data-help'));
  if(['error','na','missing','unknown'].includes(entry.status)&&!entry.contests&&!entry.countyRows&&!entry.townRows&&!entry.metrics?.length){
   detail.append(element('p',entry.status==='unknown'?(entry.reason||(entry.byElection?'目录尚未确认，不等于未举行。':'尚无对应记录或明确覆盖声明。')):entry.status==='error'?'资料读取失败，不作为缺档统计。':entry.status==='na'?(entry.reason||'当届未举行此类选举。'):'已确认应有选举结果，但当前未收录。'));return;
  }
  const sourceLabels={verified:'已核验',partial_verified:'部分数据已核验',archive_checked:'档案对账通过，外部待核',provisional:'正式资料待完整核验',conflict:'来源冲突',unverified:'尚待完整核验'};
  const dataLabels={complete:'已确认齐全',core_complete:'已收录场次核心齐全，目录待核',partial:'有数据缺项',missing:'缺档',unknown:'应有范围待核',conflict:'内部对账冲突',na:'不适用',error:'读取失败'};
  const verificationLabels={verified:'全部适用证据通过',contest_verified:'已收录场次原表已核，目录及边界另核',partial:'部分已核验',unverified:'待核验',conflict:'存在来源／名录冲突',provisional:'待完整核验',na:'不适用',error:'读取失败'};
  const axes=element('div',undefined,'coverage-v2-grid');
  for(const [label,value] of [['数据收录完整度',dataLabels[entry.dataStatus]],['数据核验完整度',verificationLabels[entry.verificationStatus]]]){
   const panel=element('section',undefined,'coverage-v2-panel');panel.append(element('h5',label),element('strong',value||'待核实'));axes.append(panel);
  }
  detail.append(axes);
  const geo=entry.geographicCorrespondence;
  if(geo){
   const panel=element('section',undefined,'coverage-v2-panel');
   const states={conflict:'存在地理对应冲突',unverified:'存在疑似异常，待核实',screened:'已纳入初筛，未列异常',not_scanned:'尚无专项扫描范围记录',unavailable:'专项报告暂不可读'};
   panel.append(element('h5','数据与实际地理位置对应关系'),element('strong',states[geo.status]||'待核实'),element('p','历届选举人数、行政区与选区范围、县乡汇总、外部候选人票数指纹。未列异常不等于已独立核验；不按人口趋势自动改值。','data-help'));
   if(geo.revision)panel.append(element('p','专项报告数据版本：'+geo.revision.slice(0,7),'data-help'));
   for(const f of geo.findings||[]){const line=element('p',[county==='全部地区'?f.county:'',f.district,f.electorate==='plains'?'平地少数民族':f.electorate==='mountain'?'山地少数民族':f.electorate==='party'?'不分区政党票':'',f.status==='conflict'?'冲突':'待核实'].filter(Boolean).join(' · ')+'：'+f.note);panel.append(line)}
   for(const c of geo.confirmations||[]){const line=element('p',(county==='全部地区'?c.county+' · ':'')+c.district+'：选举人数 '+c.profile[0].toLocaleString('zh-CN')+'，已与当届原表四项统计核实。'+(c.actualElectionYear!==c.year?'实际投票年份 '+c.actualElectionYear+'。':''));if(/^https:\/\/vote\.nccu\.edu\.tw\/cec\//.test(c.source||'')){const a=element('a','查看原表');a.href=c.source;a.target='_blank';a.rel='noopener noreferrer';line.append(' ',a)}panel.append(line)}
   const link=element('a','完整地理对应核查说明');link.href='docs/audits/geographic-correspondence-audit.md';link.target='_blank';link.rel='noopener noreferrer';panel.append(link);detail.append(panel);
  }
  if(entry.verificationSummary?.total){const v=entry.verificationSummary;detail.append(element('p','专项证据：通过 '+v.passed+' 项；冲突 '+v.conflicts+' 项；无法核对 '+v.unread+' 项。不能将专项通过率等同全量核验率。','data-help'))}
  if(entry.rosterDifferences){const keys={missingContests:'缺少选区ID',extraContests:'额外选区ID',missingCandidates:'缺少候选人ID',extraCandidates:'额外候选人ID'};for(const [k,label] of Object.entries(keys)){const a=entry.rosterDifferences[k];if(a?.length){const d=element('details');d.append(element('summary',label+'：'+a.length+' 条'),element('p',a.join('、')));detail.append(d)}}}
  for(const g of entry.geographyGaps||[])detail.append(element('p',g.district+'：乡镇明细缺少 '+g.towns.join('、'),'data-help'));
  detail.append(element('p','来源核验：'+(sourceLabels[entry.sourceState]||'待核实')+' · 名录核验：'+(entry.rosterVerified?'已核验':entry.rosterCountVerified?'人数已核实，逐人待核':'待核实'),'data-help'));
  for(const file of entry.verificationReports||[]){if(file===legislative1989MarchNoticePath&&(Number(year)!==1989||office!=='legislative'||entry.byElection||!legislative1989MarchScope(entry.earlyLegislative1989)))continue;const p=element('p'),label=file===legislative1989MarchNoticePath?'1989年3月选区划分公告原件（档案副本；25区文字，非几何边界）':file.includes('council-nccu-town')?'查看乡镇原表与逐候选人核验记录':file.includes('2004-tainan-plains')?'查看台南县地名修正及原表记录':'查看逐项核验记录与来源',a=element('a',label);a.href=file;a.target='_blank';a.rel='noopener noreferrer';p.append(a);if(file===yilan2005PostElectionPath&&entry.county==='宜兰县'&&office==='council'&&Number(year)===2006&&entry.postElectionEvents?.length===2){const source=element('a','中选会第375次会议原件（第2–4页）');source.href='https://web.cec.gov.tw/api/file/9db403a2-8f94-4ae6-8c39-3d2c3439485d.pdf#page=2';source.target='_blank';source.rel='noopener noreferrer';p.append(' · ',source)}detail.append(p)}
  detail.append(element('p','已存 '+(entry.contests||0)+(entry.byElection?' 场补选、':' 个选区或票种、')+(entry.candidates||0)+' 条候选人／政党记录；乡镇得票明细 '+(entry.townRows||0)+' 条。'));
  if(entry.earlyMayor1989&&county==='全部地区'&&root.HistoryEarlyMayorMap)root.HistoryEarlyMayorMap.render(detail,entry.earlyMayor1989,typeof simplify==='function'?simplify:defaultNorm);
  if(county==='全部地区'&&root.HistoryEarlySeatMap&&(year===1989&&['provincial-council','legislative','council'].includes(office)||year===1990&&['council','township'].includes(office)||office==='national-assembly'&&year===1991))root.HistoryEarlySeatMap.render(detail,office,year,typeof simplify==='function'?simplify:defaultNorm,{quota:entry.assemblyLegalQuota,listSummary:entry.assemblyListSummary});
  if(entry.earlyLegislative1989){
   const panel=element('details',undefined,'region-trend-disclosure'),wrap=element('div',undefined,'coverage-scroll'),t=element('table',undefined,'history-candidate-table'),head=element('thead'),hr=element('tr'),body=element('tbody'),norm=typeof simplify==='function'?simplify:defaultNorm;
   panel.append(element('summary','查看1989年已存候选人票表（待原件核验）'),element('p','保留原始表列党别和当选状态，未裁定的票数差额不修补。非地域票种不画地图。','data-help'));
   for(const k of ['选区','号次','姓名','表列政党','正式推荐','性别','现任','得票','表列当选'])hr.append(element('th',k));head.append(hr);t.append(head,body);
   for(const c of entry.earlyLegislative1989)for(const p of [...c.candidates].sort((a,b)=>b.votes-a.votes)){const tr=element('tr');for(const v of [norm(c.district),p.number??'待核',norm(p.name),p.party_as_listed?norm(p.party_as_listed):'待核',p.nomination?norm(p.nomination):'待核',p.gender??'待核',p.incumbent===true?'是':p.incumbent===false?'否':'待核',valid(p.votes)?p.votes.toLocaleString('zh-CN'):'待核',p.initialElectedVerified===true?'初次公告当选':p.elected_as_listed===true?'表列当选':p.elected_as_listed===false?'—':'待核'])tr.append(element('td',String(v)));body.append(tr)}
   wrap.append(t);panel.append(wrap);detail.append(panel);
   if(entry.county==='全部地区'){
    const seats=[["東北亞地區",2],["港澳地區",5],["亞洲其他地區",6],["北美洲地區",6],["中南美洲地區",1],["歐洲地區",2],["非洲地區",1],["大洋洲地區",1],["不分區",5]];
    const box=element('details',undefined,'region-trend-disclosure');
    box.append(element('summary','海外遴选名额 · 29 席'),element('p','按当届遴选办法附表单列，不计入区域投票或政党票。名单中两处姓名写法仍待遴选公告确认。','data-help'));
    const table=element('table',undefined,'history-candidate-table');
    for(const [area,count]of [['范围','名额'],...seats]){
     const tr=element('tr'),tag=typeof count==='number'?'td':'th';
     tr.append(element(tag,norm(area)),element(tag,String(count)));table.append(tr);
    }
    box.append(table);
    for(const [label,path]of [['遴选办法及附表','https://www.president.gov.tw/Page/294/37040'],['名单异文及核对依据','./research.html?pr=299']]){
     const a=element('a',label);a.href=path;a.target='_blank';a.rel='noopener noreferrer';box.append(a,' ');
    }
    detail.append(box);
   }
   const local=entry.legislative1989LocalResearch;
   if(local?.townGroups.length||local?.localStats.length||local?.countyGroups?.length){
    const d=element('details',undefined,'region-trend-disclosure');d.append(element('summary','查看1989年新增地方档案（部分覆盖）'),element('p','分乡票只列已取得的绝对票数；地方团体票统计不作为全域票或新增席次。','data-help'));
    const table=(headers,rows)=>{const w=element('div',undefined,'coverage-scroll'),t=element('table',undefined,'history-candidate-table'),h=element('thead'),hr=element('tr'),b=element('tbody');for(const k of headers)hr.append(element('th',k));h.append(hr);for(const values of rows){const tr=element('tr');for(const v of values)tr.append(element('td',String(v??'待核')));b.append(tr)}t.append(h,b);w.append(t);d.append(w)};
    for(const g of local.townGroups){d.append(element('p',norm(g.county)+' · '+norm(g.district),'data-help'));table(['乡镇','号次','姓名','得票'],g.towns.flatMap(t=>t.candidates.map(c=>[norm(t.town),c.number,norm(c.name),c.votes])));if(g.countyStatistics)table(['范围','选举人数','投票人数','有效票','无效票'],[[norm(g.county),g.countyStatistics.registered_voters,g.countyStatistics.ballots_cast,g.countyStatistics.valid_votes,g.countyStatistics.invalid_votes]]);}
    if(local.countyGroups?.length){d.append(element('p','县市级地方候选人票数（不计入乡镇或全域票数）','data-help'));table(['县市','票种','号次','姓名','得票'],local.countyGroups.flatMap(g=>g.candidates.map(c=>[norm(g.county),norm(g.ballot),c.number,norm(c.name),c.votes])));}
    if(local.localStats.length)table(['县市','票种','选举人数','投票人数','有效票','无效票'],local.localStats.map(s=>[norm(s.county),norm(s.ballot),s.registered_voters,s.ballots_cast,s.valid_votes,s.invalid_votes]));
    detail.append(d);
   }
  }
  if(entry.turnoutArchive){
   const {source,companion,countyTotal,groups}=entry.turnoutArchive, panel=element('details',undefined,'region-trend-disclosure');
   panel.append(element('summary','查看原台北县分选区及分乡镇投票统计'));
   panel.append(element('p','全县候选人 '+countyTotal.candidates.total+' 人（男 '+countyTotal.candidates.male+'、女 '+countyTotal.candidates.female+'），当选 '+countyTotal.elected.total+' 人（男 '+countyTotal.elected.male+'、女 '+countyTotal.elected.female+'）。原表只载汇总，没有逐人票数。','data-help'));
   const proof=link('查看续修台北县志（应选、妇女保障名额和选民范围）',companion);proof.target='_blank';proof.rel='noopener noreferrer';panel.append(proof);
   function appendProfiles(parent,items){
    const wrap=element('div',undefined,'discovery-table-wrap'),table=element('table',undefined,'history-candidate-table'),head=element('thead'),tr=element('tr'),body=element('tbody');
    for(const title of ['范围',...Object.values(fields),'原件'])tr.append(element('th',title));
    head.append(tr);table.append(head,body);wrap.append(table);parent.append(wrap);
    for(const [label,summary] of items){
     const row=element('tr'),a=link('印 '+(376+summary.pdf_page)+' 页',source+'#page='+summary.pdf_page),td=element('td');
     a.target='_blank';a.rel='noopener noreferrer';td.append(a);
     row.append(element('td',label),...Object.keys(fields).map(field=>element('td',summary.statistics[field].toLocaleString('zh-CN'))),td);body.append(row);
    }
   }
   appendProfiles(panel,[['全县',countyTotal],...groups.map(d=>['第 '+d.district+' 选区',d])]);
   for(const d of groups){
    const nested=element('details',undefined,'region-trend-disclosure');
    nested.append(element('summary','第 '+d.district+' 选区 · '+({regional:'区域',plains:'平地少数民族',mountain:'山地少数民族'})[d.electorate]+'（'+d.towns.length+' 个乡镇市）'));
    nested.append(element('p','应选 '+d.statutory_seats+' 席，其中妇女保障 '+d.women_reserved_seats+' 席。','data-help'));
    appendProfiles(nested,d.towns.map(t=>[t.town,t]));panel.append(nested);
   }
   detail.append(panel);
  }
  if(entry.penghu1990Period){
   const {districts,sources,conflicts}=entry.penghu1990Period,norm=typeof simplify==='function'?simplify:defaultNorm,panel=element('details',undefined,'region-trend-disclosure');
   panel.append(element('summary','查看澎湖1990年同期刊物完整候选人票表'),element('p','同期刊物原印票数与县志当选名录对照；非选委会认证清册。得票率按本区候选人票和计算。','data-help'));
   for(const d of districts){const refs=element('p',undefined,'data-help');for(const k of [...new Set(d.candidates.flatMap(x=>[x.registration_source,x.vote_source,x.profile_source]).filter(Boolean).concat(d.parallel_printed_total_source))]){const a=link('第'+sources[k].issue+'期印'+sources[k].printed_page+'页',sources[k].url);a.target='_blank';a.rel='noopener noreferrer';refs.append(a,' ');}panel.append(element('p',norm(d.town)+' · '+d.candidate_count+'人 · 票和 '+d.sum_candidate_votes.toLocaleString('zh-CN')),refs);
    const wrap=element('div',undefined,'coverage-scroll'),table=element('table',undefined,'history-candidate-table'),head=element('thead'),h=element('tr'),body=element('tbody');
    for(const v of ['号次','姓名','性别','原印党籍栏','正式推荐','现任','得票数','得票率','当选']){const th=element('th',v);th.scope='col';h.append(th)}head.append(h);
    for(const x of [...d.candidates].sort((a,b)=>b.votes-a.votes||a.ballot_number-b.ballot_number)){const tr=element('tr'),mark=element('td');for(const v of [x.ballot_number,norm(x.candidate_name),x.gender??'待核（男／女）',x.party_affiliation_column_as_printed===null?'待核':norm(x.party_affiliation_column_as_printed),x.party_name===null?'待核':norm(x.party_name),x.incumbent_at_election===null?'待核':x.incumbent_at_election?'是':'否',x.votes.toLocaleString('zh-CN'),x.vote_share_from_summed_candidate_votes.toFixed(2)+'%'])tr.append(element('td',String(v)));if(x.period_result_elected_mark){const img=element('img');img.src='assets/elected-mark.png';img.alt='同期刊物及县志当选';img.width=18;img.height=18;mark.append(img)}tr.append(mark);body.append(tr)}table.append(head,body);wrap.append(table);panel.append(wrap);
   }
   if(conflicts.length)panel.append(element('p',(entry.penghu1990Period.genderAdjudication?'吕春茶性别已跨源裁定为女，登记男原值留档；':'吕春茶性别异文待查；')+'县级有效票裁定42,785，县志原印24,868保留；七美2名候选人原票表闭合。','data-help'));
   detail.append(panel);
  }
  if(entry.penghu1990Council||entry.penghu1990Township){
   const c=entry.penghu1990Council,t=entry.penghu1990Township,norm=typeof simplify==='function'?simplify:defaultNorm;
   const panel=element('details',undefined,'region-trend-disclosure'),add=(label,url)=>{const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';panel.append(a,element('span',' '));};
   panel.append(element('summary',c?'查看六个议员选区及当选人':'查看六位乡市长当选人'));
   if(c){for(const p of c.source)add(p.meaning+'（印'+p.printed_page+'页）',p.url);}
   else {add('县志当选名单（印106页）',t.source.url);add('中选会投票日期',t.dateSource.source);}
   const wrap=element('div',undefined,'discovery-table-wrap'),tab=element('table',undefined,'history-candidate-table'),thead=element('thead'),head=element('tr'),body=element('tbody');
   for(const h of (c?['选区','地区','应选','选举人数','实投','有效票','无效票','当选人']:['乡市','当选人']))head.append(element('th',h));
   thead.append(head);
   for(const r of (c?c.districts:t.winners)){
    const tr=element('tr'),f=v=>v.toLocaleString('zh-CN');
    const cells=c?[String(r.number),norm(r.town),String(r.seats),f(r.returns.electorate),f(r.returns.ballots),f(r.returns.valid),f(r.returns.invalid),r.winners.map(norm).join('、')]:[norm(r.town),norm(r.name)];
    for(const v of cells)tr.append(element('td',v));
    body.append(tr);
   }
   tab.append(thead,body);wrap.append(tab);panel.append(wrap);
   if(c)panel.append(element('p',c.adjudicatedCounty?'县有效票原印24,868；六区与同期候选票均合计42,785，采用闭合值。县志男性人数原值保留；'+(entry.penghu1990Period?.genderAdjudication?'吕春茶性别已跨源裁定为女。':'吕春茶性别待核，不填无冲突的男性人数。')+'':'县有效票原印24,868；六区有效票合计42,785。县男性候选人原印24，六区合计23。两项差异保留，未填作经核县级总数。','data-help'));
   detail.append(panel);
  }
  if(entry.mayorPenghuArchive){
   const {source,election:e}=entry.mayorPenghuArchive,c=e.candidates[0],panel=element('details',undefined,'region-trend-disclosure');
   const norm=typeof simplify==='function'?simplify:defaultNorm,fmt=x=>x.toLocaleString('zh-CN');
   panel.append(element('summary','查看澎湖县长及六乡镇票表'));
   for(const idx of [0,1,3]){const a=link(['选举与当选记载','分乡镇投票概况','分乡镇候选人得票'][[0,1,3].indexOf(idx)]+'（印'+source[idx].printed_page+'页）',source[idx].url);a.target='_blank';a.rel='noopener noreferrer';panel.append(a,element('span',' '));}
   panel.append(element('p','1号 '+norm(c.name)+' · 男 · 当选 · 全县 '+fmt(c.county_votes)+' 票。原表列党籍'+norm(c.party_as_printed)+'，不等同正式推荐。','data-help'));
   const wrap=element('div',undefined,'discovery-table-wrap'),table=element('table',undefined,'history-candidate-table'),thead=element('thead'),head=element('tr'),body=element('tbody');
   for(const h of ['地区','候选人得票','选举人数','实投','有效票','无效票','原表投票率'])head.append(element('th',h));
   thead.append(head);
   const totals={name:'全县',stats_as_printed:e.county_stats_as_printed,rate_as_printed:e.county_rate_as_printed};
   for(const [i,r] of [totals,...e.towns].entries()){
    const s=r.stats_as_printed,tr=element('tr');
    for(const v of [norm(r.name),fmt(i?c.town_votes[i-1]:c.county_votes),fmt(s.registered_voters),fmt(s.ballots_cast),fmt(s.valid_votes),fmt(s.invalid_votes),r.rate_as_printed+'%'])tr.append(element('td',v));
    body.append(tr);
   }
   table.append(thead,body);wrap.append(table);panel.append(wrap);detail.append(panel);
  }
  if(entry.centralEarlySections){for(const v of entry.centralEarlySections){const p=element('details',undefined,'region-trend-disclosure'),refs=element('p',undefined,'data-help');p.append(element('summary',v.title));for(const [label,url] of v.links){const a=element('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';refs.append(a,' ')}const wrap=element('div',undefined,'coverage-scroll'),table=element('table',undefined,'history-candidate-table'),head=element('thead'),tr=element('tr'),body=element('tbody');for(const k of v.headers){const th=element('th',k);th.scope='col';tr.append(th)}head.append(tr);for(const vs of v.rows){const row=element('tr');for(const x of vs)row.append(element('td',x==null?'待核':typeof x==='number'?x.toLocaleString('zh-CN'):String(x)));body.append(row)}table.append(head,body);wrap.append(table);p.append(refs,wrap);detail.append(p)}}
  if(entry.taoyuanEarlyEvidence){
   const {office,record:r,profile:p}=entry.taoyuanEarlyEvidence,norm=typeof simplify==='function'?simplify:defaultNorm;
   const panel=element('details',undefined,'region-trend-disclosure'),table=element('table',undefined,'history-candidate-table'),head=element('thead'),h=element('tr'),body=element('tbody'),wrap=element('div',undefined,'coverage-scroll');
   const link=element('a',p?'统计年报原表':'论文印126页');link.href=p?r.sources.yearbook.url+'#page='+p.pdf_left:r.sources.thesis.url+'#page=144';link.target='_blank';link.rel='noopener noreferrer';
   const headers=p?['项目','原表数值']:['候选人',...r.provincial_percentages.towns_in_publication_order.map(norm)];
   panel.append(element('summary',p?'查看原桃园县年报投票概况':'查看原桃园县12乡镇印刷得票率'),link);
   for(const v of headers){const th=element('th',v);th.scope='col';h.append(th);}head.append(h);
   const rows=p?[['选举人数',p.registered],['投票人数',p.ballots_cast],['有效票',p.valid_votes],['无效票',p.invalid_votes],['投票率',p.turnout_pct+'%'],['候选人数',p.candidate_total],['男候选人',p.candidate_male],['女候选人',p.candidate_female],...(p.elected_count==null?[]:[['当选人数',p.elected_count]])]:Object.entries(r.provincial_percentages.candidate_percentages_as_printed).map(([n,vs])=>[norm(n),...vs.map(v=>v+'%')]);
   for(const row of rows){const tr=element('tr');for(const v of row)tr.append(element('td',typeof v==='number'?v.toLocaleString('zh-CN'):String(v)));body.append(tr);}
   table.append(head,body);wrap.append(table);panel.append(wrap,element('p',p?'县级统计；不据汇总推定逐人身份或选区。':'论文比例独立列示，不反算票数；复兴乡资料待查。','data-help'));detail.append(panel);
  }
  if(entry.miaoliEarlyEvidence){
   const {profile:p,yearbook:y,roster:r}=entry.miaoliEarlyEvidence,norm=typeof simplify==='function'?simplify:defaultNorm,fmt=x=>x.toLocaleString('zh-CN');
   const panel=element('details',undefined,'region-trend-disclosure'),title='查看苗栗县'+({mayor:'长年报投票统计',council:'议员名册与投票统计',township:'乡镇市长年报投票统计'})[entry.miaoliEarlyEvidence.office];
   const add=(parent,label,url)=>{const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';parent.append(a,' ');};
   panel.append(element('summary',title));
   const refs=element('p',undefined,'data-help');for(const page of p.pdf_pages)add(refs,'统计年报 PDF 第 '+page+' 页',y.url+'#page='+page);
   const facts='选举人数 '+fmt(p.registered_voters)+' · 实投 '+fmt(p.ballots_cast)+' · 投票率 '+p.turnout_as_printed+'%。'+(p.valid_votes==null?'有效票、无效票待查。':'有效票 '+fmt(p.valid_votes)+' · 无效票 '+fmt(p.invalid_votes)+'。');
   panel.append(refs,element('p',facts,'data-help'));
   if(r){
    const refs=element('p',undefined,'data-help');
    add(refs,'原议事录分区名单（印39页）',r.scan_prefix+r.districts_scan.scan);
    add(refs,'原分类统计（印41页）',r.scan_prefix+r.summary_scan.scan);
    add(refs,'宣誓记录（印33页）',r.scan_prefix+r.oath_scan.scan);
    panel.append(refs,element('p','八区38人。党籍是当届名册所列，不等于正式推荐；选区按原表分组，不据乡镇栏目推画选区边界。“洪木桂”为分区表原印，个人题名与宣誓记录作“洪木贵”。','data-help'));
    const byName=new Map(r.biographies.map(b=>[b.name,b])), wrap=element('div',undefined,'coverage-scroll'),table=element('table'),head=element('thead'),h=element('tr'),body=element('tbody');
    for(const label of ['原表选区','当届议员','原印性别','原印党籍（非推荐）','个人资料页']){const th=element('th',label);th.scope='col';h.append(th);}head.append(h);
    for(const g of r.districts)for(const raw of g.names_as_printed){
     const name=raw===r.comparison.printed_district_name?r.comparison.adopted_name:raw,b=byName.get(name),tr=element('tr');
     for(const value of [String(g.number),norm(name),b?.printed_sex||'待查',b?norm(b.printed_affiliation_not_nomination):'待查'])tr.append(element('td',value));
     const src=element('td');if(b)add(src,'印'+b.printed_page+'页',r.scan_prefix+b.scan);else src.textContent='待查';tr.append(src);body.append(tr);
    }
    table.append(head,body);wrap.append(table);panel.append(wrap);
   }
   detail.append(panel);
  }
  if(entry.changhuaEarlyEvidence){
   const {archive:r,source:s,office}=entry.changhuaEarlyEvidence,fmt=x=>x.toLocaleString('zh-CN'),norm=typeof simplify==='function'?simplify:defaultNorm;
   const panel=element('details',undefined,'region-trend-disclosure'),title={mayor:'彰化县长年报投票概况',council:'彰化县议员年报名册与投票概况',township:'彰化26乡镇市长投票概况'}[office];
   function external(label,url){const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';return a;}
   panel.append(element('summary','查看'+title));
   for(const page of r.pdf_pages)panel.append(external('年报 PDF 第 '+page+' 页',s.url+'#page='+page),' ');
   panel.append(element('p','县级选举人数 '+fmt(r.registered_voters)+' · 实投 '+fmt(r.ballots_cast)+' · 年报投票率 '+r.turnout_as_printed+'%。未取得有效票、无效票。','data-help'));
   if(office!=='mayor'){
    const source=element('p',undefined,'data-help');
    if(office==='council')source.append(external('县议会第十二届名册',r.term_roster_url),' · ',external('八区当选人数',r.council_history_url),'：'+r.winner_groups.join('、')+'人。原名册53人（男44、女9），姓氏另见“凃銓重／涂銓重”；名册出生地不是选区。');
    else source.append('原年报误印“北斗乡”，依',external('官方沿革',r.town_name_review.url),'记录为北斗镇。26地数值和全县合计一致；不含逐人票。');
    panel.append(source);
    const wrap=element('div',undefined,'coverage-scroll'),table=element('table'),head=element('thead'),h=element('tr'),body=element('tbody');
    const label=office==='council'?['当届议员','原印性别']:['乡镇市','选举人数','实投','参选人数'];
    for(const name of label){const th=element('th',name);th.scope='col';h.append(th);}head.append(h);
    const rows=office==='council'?r.term_roster.map(x=>[norm(x.name),x.printed_sex]):r.towns.map(x=>[norm(x.town),fmt(x.registered_voters),fmt(x.ballots_cast),fmt(x.candidate_count)]);
    for(const cells of rows){const line=element('tr');for(const value of cells)line.append(element('td',String(value)));body.append(line);}
    table.append(head,body);wrap.append(table);panel.append(wrap);
   }
   detail.append(panel);
  }
  if(entry.city1989Evidence){
   const {kind,record:r,proof}=entry.city1989Evidence,norm=typeof simplify==='function'?simplify:defaultNorm,fmt=x=>x==null?'待核':typeof x==='number'?x.toLocaleString('zh-CN'):String(x);
   const section=(title,heads,rows,refs,note)=>{
    const p=element('details',undefined,'region-trend-disclosure'),src=element('p',undefined,'data-help');p.append(element('summary',title));
    for(const [label,url] of refs){const a=element('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';src.append(a,' ');}p.append(src);
    const table=element('table',undefined,'history-candidate-table'),head=element('thead'),h=element('tr'),body=element('tbody'),wrap=element('div',undefined,'coverage-scroll');
    for(const label of heads){const th=element('th',label);th.scope='col';h.append(th);}head.append(h);
    for(const values of rows){const tr=element('tr');for(const v of values){const td=element('td');if(v===true){const img=element('img');img.src='assets/elected-mark.png';img.alt='当选';img.width=18;img.height=18;td.append(img);}else if(v!==false)td.textContent=fmt(v);tr.append(td);}body.append(tr);}
    table.append(head,body);wrap.append(table);p.append(wrap,element('p',note,'data-help'));detail.append(p);
   };
   if(kind==='kaohsiung'){
    section('查看原高雄市历史原印票表（94人）',['选区','号次','原印姓名','性别','原印党籍','原印得票','当选','原印页'],r.candidates.slice().sort((a,b)=>a.district_no-b.district_no||b.votes_as_printed-a.votes_as_printed).map(c=>[c.district_no,c.candidate_no,norm(c.name_as_printed),c.sex_as_printed,c.party_affiliation_as_printed==null?'原印空白':norm(c.party_affiliation_as_printed),c.votes_as_printed,c.elected_in_results_table,c.source_printed_page]),[['历史票表',r.sources.transcription.url],['独立议会名册',proof.source]],'原表当选姓名与议会名册相符；原印党籍不是正式推荐，原印得票仍待独立原件核验。');
    section('四处来源差异',['选区','号次','字段','原表','二手值','裁定'],r.discrepancies_pending_primary.map(x=>[x.district_no,x.candidate_no,x.field==='votes'?'得票':'姓名',x.official_hosted_historical_transcription,x.secondary_reproduced_original_claim,'待原件']),[['原印表',r.sources.transcription.url],['二手资料',r.sources.secondary_comparison.url]],'保留两种数值，未修改票数。');
   }else{
    section('查看台北市原志当选名册（51人）',['选区','当选人','性别'],r.districts.flatMap(d=>d.official_history_winner_records.map(c=>[d.district_no,norm(c.name),c.sex])),[['市志原表',r.sources.official_city_history.url]],'当选人按原志分区；号次和票数未取得正式原表。');
    section('台北市五区统计及差额',['选区','应选','妇女保障','选举人数','公布投票总量','二手实际投票','差额'],r.districts.map(d=>[d.district_no,d.statutory_seats_from_city_history,d.statutory_women_reserved_seats_from_city_history,d.city_open_data.registered,d.city_open_data.city_stat_turnout_numerator,d.secondary_comparison_only.actual_ballots_cast,d.secondary_comparison_only.official_numerator_minus_provisional_cast]),[['市主计处资料',r.sources.city_open_data.catalog]],'全市差38；原表有效与无效填零不视为真实零，不推定差额归因。');
    const b=r.subdistrict_beitou;section('北投区投票概况',['选举人数','实际投票','有效票','无效票'],[[b.registered,b.actual_ballots_cast,b.valid_votes,b.invalid_votes]],[['北投区志',r.sources.beitou_local_history.url]],'仅北投区，不是整个第一选区或全市。');
   }
  }
  if(entry.earlyResearch){
   const {kind,data:r}=entry.earlyResearch,norm=typeof simplify==='function'?simplify:defaultNorm,panel=element('details',undefined,'region-trend-disclosure'),refs=element('p',undefined,'data-help');
   const add=(parent,label,url)=>{const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';parent.append(a,' ');};
   const table=element('table',undefined,'history-candidate-table'),head=element('thead'),h=element('tr'),body=element('tbody'),wrap=element('div',undefined,'coverage-scroll');
   const header=ls=>{for(const label of ls){const th=element('th',label);th.scope='col';h.append(th);}head.append(h);};
   if(kind==='nantou'){
    panel.append(element('summary','查看南投县第12届议员原始名册'));add(refs,'当届议事录目录',r.archive.catalog_url);add(refs,'原印分区名册',r.archive.scan_prefix+r.archive.district_roll.scan);
    header(['原表选区分组','当届议员','原印性别','资料页']);
    for(const d of r.districts)for(const name of d.names_as_printed){const x=r.members.find(m=>m.name===name),tr=element('tr'),src=element('td');add(src,'印'+x.printed_page+'页',r.archive.scan_prefix+x.scan);tr.append(element('td','第'+d.number+'区'),element('td',norm(name)),element('td',x.printed_sex),src);body.append(tr);}
   }else if(kind==='yunlin'){
    panel.append(element('summary','查看云林县第12届议员原始名册'));add(refs,'当届议事录目录',r.council.archive);for(const p of r.council.pages)add(refs,'印'+p.printed_page+'页',p.url);
    header(['当届议员']);for(const name of r.council.seating_names){const tr=element('tr');tr.append(element('td',norm(name)));body.append(tr);}
   }else{
    const k=r.kouhu;panel.append(element('summary','查看口湖乡第11届乡长投票概况'));add(refs,'官方统计年报印44–45页',k.yearbook+'#page=67');
    header(['统计项目','原表数值']);for(const [label,v] of [['选举人数',k.registered_voters],['投票人数',k.ballots_cast],['有效票',k.valid_votes],['无效票',k.invalid_votes],['投票率',k.turnout_as_printed+'%'],['候选人数',k.candidate_count],['当选人',norm(k.winner)]]){const tr=element('tr');tr.append(element('td',label),element('td',typeof v==='number'?v.toLocaleString('zh-CN'):v));body.append(tr);}
   }
   table.append(head,body);wrap.append(table);panel.append(refs,wrap,element('p','本表只显示已取得的档案证据，未取得完整票表，不推定其他候选人、推荐政党、现任或地图边界。','data-help'));detail.append(panel);
  }
  if(entry.chiayiCity1990Council){
   const r=entry.chiayiCity1990Council,norm=typeof simplify==='function'?simplify:defaultNorm,panel=element('details',undefined,'region-trend-disclosure'),refs=element('p',undefined,'data-help');
   const add=(parent,label,url)=>{const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';parent.append(a,' ');};
   panel.append(element('summary','查看嘉义市第3届议员原始名册'));
   add(refs,'当届议事录目录',r.archive.catalog_url);add(refs,'议会网页名册',r.modern_roster_url);add(refs,'中选会投票日期',r.voting_day_source);
   panel.append(refs,element('p','原始名册22人，男19、女3。议会网页只列21名，印9页可核吕金山。此表不是候选人票表，也不标注未核实的推荐或分区。','data-help'));
   const wrap=element('div',undefined,'coverage-scroll'),table=element('table'),head=element('thead'),h=element('tr'),body=element('tbody');
   for(const label of ['当届议员','原印性别','个人资料页']){const th=element('th',label);th.scope='col';h.append(th);}head.append(h);
   for(const x of r.members){const tr=element('tr'),src=element('td');add(src,'印'+x.printed_page+'页',r.archive.scan_prefix+x.scan);
    tr.append(element('td',norm(x.name)),element('td',x.printed_sex),src);body.append(tr);}
   table.append(head,body);wrap.append(table);panel.append(wrap);detail.append(panel);
  }
  if(entry.hsinchuCity1990Council){
   const r=entry.hsinchuCity1990Council,fmt=x=>x.toLocaleString('zh-CN'),norm=typeof simplify==='function'?simplify:defaultNorm;
   const panel=element('details',undefined,'region-trend-disclosure'),sources=element('p',undefined,'data-help');
   panel.append(element('summary','查看新竹市第3届议员名册与投票统计'));
   for(const [label,url] of [['中选会历届投票概况',r.source.url+'#page='+r.source.pdf_page],['新竹市议会名册（选择第3届）',r.roster.url],['议会沿革',r.roster.chronicle_url],['当届议事录（印192页）','https://digital.th.gov.tw/app.php?act=getimg&file=015z-03-01/015z-03-01-0208.jpg']]){
    const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';sources.append(a,' ');
   }
   panel.append(sources,element('p','1990年1月20日 · 选举人数 '+fmt(r.registered_voters)+' · 实投 '+fmt(r.ballots_cast)+' · 投票率 '+r.turnout_as_printed+'%。','data-help'));
   const wrap=element('div',undefined,'coverage-scroll'),table=element('table'),head=element('thead'),h=element('tr'),body=element('tbody');
   const th=element('th','当届议员');th.scope='col';h.append(th);head.append(h);
   for(const name of r.roster.names_as_printed){const tr=element('tr');tr.append(element('td',name==='張淇淋彡'?name:norm(name)));body.append(tr);}
   table.append(head,body);wrap.append(table);panel.append(wrap,element('p',entry.hsinchu1990Returns?'此处为独立议会名册及原有两项市级统计；完整候选票表与新增统计见本页另列市志转录表。姓名异体保留。':'名册不是候选人票表；未列逐人得票、性别、推荐政党或当届选区。有效票、无效票仍待查。“張淇淋彡”取网页可显示写法，1990年议事录写作“張淇𬈥”（最后一字为氵加彬）。','data-help'));detail.append(panel);
  }
  if(entry.tainan1990CouncilTermRoster){
   const r=entry.tainan1990CouncilTermRoster,norm=typeof simplify==='function'?simplify:defaultNorm,panel=element('details',undefined,'region-trend-disclosure');
   function external(label,url){const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';return a;}
   panel.append(element('summary','查看原台南市当届官方议员名册（40人）'));
   const source=element('p',undefined,'data-help');
   source.append(external('议事录目录（008c-12-01）',r.source.catalog_url),' · ',external('宣誓记录第5页',r.oath.scan.url),'。名册印180–199页：35名男性、5名女性。宣誓40人，随后议长选举出席38人，两者不是同一统计。');panel.append(source);
   const wrap=element('div',undefined,'coverage-scroll'),table=element('table'),head=element('thead'),h=element('tr'),body=element('tbody');
   for(const label of ['议员姓名','原印性别','印刷页码']){const th=element('th',label);th.scope='col';h.append(th);}head.append(h);
   for(const p of r.pages)for(const m of p.members){const tr=element('tr');tr.append(element('td',norm(m.name)),element('td',m.printed_sex),element('td',String(p.printed_page)));body.append(tr);}
   table.append(head,body);wrap.append(table);panel.append(wrap,element('p','这是当届议会名册，不是选举结果册，不含逐人选举票数、选区、号次或政党推荐。','data-help'));detail.append(panel);
  }
  if(entry.tainanEarlyProfile){
   const {archive:r,source:s,office}=entry.tainanEarlyProfile,f=v=>v.toLocaleString('zh-CN'),p=r.profile,panel=element('details',undefined,'region-trend-disclosure');
   panel.append(element('summary','查看原台南市统计年报投票概况'));
   for(const pg of r.source_pages){const a=link('原年报 PDF 第 '+pg+' 页',s.url+'#page='+pg);a.target='_blank';a.rel='noopener noreferrer';panel.append(a,element('span',' '));}
   panel.append(element('p','选举人数 '+f(p.registered_voters)+' · 实投 '+f(p.ballots_cast)+' · 有效 '+f(p.valid_votes)+' · 无效 '+f(p.invalid_votes)+' · 年报投票率 '+p.published_turnout_percent+'%。','data-help'));
   panel.append(element('p',(office==='council'?'全市参选91人（男79、女12），当选40人（男35、女5）；此表不列姓名或选区。':'全市有效票与已存4位候选人票数相符；没有分乡镇票表。'),'data-help'));
   if(r.chronicle){
    const a=link('市志原文',r.chronicle.url),b=link('同届高雄县选举原册',r.cycle_corroboration_url),note=element('p',undefined,'data-help');
    for(const x of [a,b]){x.target='_blank';x.rel='noopener noreferrer';}
    note.append('年报误印2月20日，依',a,'及',b,'更正为1990年1月20日。市志另载约73.01%；不替代有分母可复核的72.67%。');panel.append(note);
   }
   detail.append(panel);
  }
  if(entry.keelungEarlyProfile){
   const {archive:r,source:s,office}=entry.keelungEarlyProfile,f=v=>v.toLocaleString('zh-CN'),p=r.profile,panel=element('details',undefined,'region-trend-disclosure');
   panel.append(element('summary','查看基隆市统计年报投票概况'));
   for(const pg of r.source_pages){const a=link('原年报 PDF 第 '+pg+' 页',s.url+'#page='+pg);a.target='_blank';a.rel='noopener noreferrer';panel.append(a,element('span',' '));}
   panel.append(element('p','选举人数 '+f(p.registered_voters)+' · 实投 '+f(p.ballots_cast)+' · 有效 '+f(p.valid_votes)+' · 无效 '+f(p.invalid_votes)+' · 公布投票率 '+p.published_turnout_percent+'%。','data-help'));
   panel.append(element('p',(office==='council'?'全市参选58人（男50、女8），当选28人（男25、女3）；此表不列当选姓名或分区结果。':'全市有效票与已存3位候选人票数相符；没有分乡镇票表。'),'data-help'));detail.append(panel);
  }
  if(entry.taitung1990Chronicle){
   const {evidence:e,office}=entry.taitung1990Chronicle,norm=typeof simplify==='function'?simplify:defaultNorm,panel=element('details',undefined,'region-trend-disclosure'),c=office==='council';
   function external(label,url){const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';return a;}
   panel.append(element('summary',c?'查看台东县史县议员当选名单（30人）':'查看台东县史乡镇市长当选记载（16地）'));
   const source=element('p',undefined,'data-help');source.append(external('台东县史 · 1990年1月20日',e.source.url),'。这不是正式票表，不补填票数、号次、性别或推荐政党。');panel.append(source);
   const wrap=element('div',undefined,'coverage-scroll'),table=element('table'),head=element('thead'),h=element('tr'),body=element('tbody');
   for(const label of [c?'县史选区':'乡镇市',c?'当选人':'当选姓名或异文']){const th=element('th',label);th.scope='col';h.append(th);}head.append(h);
   for(const g of c?e.council.groups:e.township.towns){
    const tr=element('tr'),label=norm(c?g.source_group:g.town);
    const th=element('th',label);th.scope='row';
    const display=c?g.winners.map(w=>norm(w.name)).join('、'):entry.taitung1990NewConflict&&g.town==='鹿野鄉'?'姓名待核（县史：龚有恆；乡年报：李仁生）':g.accepted_name?norm(g.accepted_name):'姓名待核（县史：谢失明；1992年任内：谢朱明）';
    tr.append(th,element('td',display));body.append(tr);
   }
   table.append(head,body);wrap.append(table);panel.append(wrap);
   if(!c){const note=element('p',undefined,'data-help');
    note.append('兰屿姓名异文保留，',external('1992年任内记录',e.corroboration.lanyu.url),'不等于1990年选举公告。绿岛“镇”按',external('官方地名沿革',e.corroboration.green_island.url),'更正为乡；另查',external('海端乡长届次',e.corroboration.haiduan.url),'。');panel.append(note);}
   detail.append(panel);
  }
  if(entry.keelungCouncilWinnerChronicle){
   const e=entry.keelungCouncilWinnerChronicle,norm=typeof simplify==='function'?simplify:defaultNorm,panel=element('details',undefined,'region-trend-disclosure');
   panel.append(element('summary','查看基隆市志当选名单（28人）'));
   const source=element('p',undefined,'data-help');
   function external(label,url){const a=link(label,url);a.target='_blank';a.rel='noopener noreferrer';return a;}
   source.append(external('基隆市志 · 1990年1月20日',e.source.url),'。名字按市志分组，仅列当选，不是完整候选人票表。');
   panel.append(source);
   const wrap=element('div',undefined,'coverage-scroll'),table=element('table'),thead=element('thead'),head=element('tr'),body=element('tbody');
   for(const name of ['市志分组','当选人']){const th=element('th',name);th.scope='col';head.append(th);}
   thead.append(head);
   for(const group of e.groups){
    const tr=element('tr'),label=group.kind==='plain_indigenous'?'平地少数民族':norm(group.source_group);
    const th=element('th',label);th.scope='row';
    tr.append(th,element('td',group.winners.map(w=>w.name==='杜卻'?'杜卻':norm(w.name)).join('、')));body.append(tr);
   }
   table.append(thead,body);wrap.append(table);panel.append(wrap);
   const notes=element('p',undefined,'data-help'),d=e.corroboration.delimiter;
   notes.append('市志将谢建政和郭民通连写，按',external('议会资料',d.chair_list),'和',external('选委会资料',d.later_candidacy),'分开。安乐区“社卻”据',external('同届官方记录',e.corroboration.name.within_term),'校为“杜卻”，保留原写。');
   panel.append(notes);detail.append(panel);
  }
  if(entry.mayorLocalWinnerEvidence){
   const panel=element('details',undefined,'region-trend-disclosure'),norm=typeof simplify==='function'?simplify:defaultNorm;
   panel.append(element('summary','查看地方当选核验资料'));
   for(const r of entry.mayorLocalWinnerEvidence){
    const row=element('p'),a=link(norm(r.source.publisher)+' · '+norm(r.source.title),r.source.url);a.target='_blank';a.rel='noopener noreferrer';
    row.append(norm(r.county)+' · '+norm(r.name)+' · ',a);
    if(r.corroboration){const b=link(norm(r.corroboration.title),r.corroboration.url);b.target='_blank';b.rel='noopener noreferrer';row.append(' · ',b);}
    if(r.published_winner_votes!=null)row.append(' · '+r.published_winner_votes.toLocaleString('zh-CN')+' 票（与旧数据相同）');
    panel.append(row);
    if(r.profile)panel.append(element('p','选举人数 198,937；投票人数 139,340；公布投票率 70.04%。有效票、无效票待核。','data-help'));
   }
   detail.append(panel);
  }
  if(entry.mayorIncumbentProof){
   const {source,incumbents}=entry.mayorIncumbentProof,panel=element('details',undefined,'region-trend-disclosure');
   const norm=typeof simplify==='function'?simplify:defaultNorm;
   panel.append(element('summary','查看寻求连任候选人及依据'));
   const cite=link('《选举研究》附录二（第 14 页）',source.url);cite.target='_blank';cite.rel='noopener noreferrer';panel.append(cite);
   for(const r of incumbents)panel.append(element('p',norm(r.county)+' · '+norm(r.name)+' · 寻求连任'));
   panel.append(element('p','未列名的候选人仍待核，不等于非现任。','data-help'));
   detail.append(panel);
  }
  if(entry.mayorWinnerProof){
   const {source,winners}=entry.mayorWinnerProof,panel=element('details',undefined,'region-trend-disclosure');
   panel.append(element('summary','查看省选委会正式当选公告（印 411 页）'));
   const norm=typeof simplify==='function'?simplify:defaultNorm;
   const a=link('查看当届正式公告',source.url+'#page='+source.pdf_page);a.target='_blank';a.rel='noopener noreferrer';
   panel.append(a);
   for(const w of winners)panel.append(element('p',norm(w.county)+' · '+norm(w.name)+' · '+w.gender+' · '+w.votes.toLocaleString('zh-CN')+' 票'));
   detail.append(panel);
  }
  if(entry.mayorYilanTownArchive||entry.mayorTaipeiTownArchive||entry.mayorPingtungTownArchive){
   const isTaipei=!!entry.mayorTaipeiTownArchive,isPingtung=!!entry.mayorPingtungTownArchive;
   const {candidates,towns,source,sources,town_partial_statistics:stats,county_statistics:countyStats}=entry.mayorTaipeiTownArchive||entry.mayorPingtungTownArchive||entry.mayorYilanTownArchive,panel=element('details',undefined,'region-trend-disclosure');
   panel.append(element('summary','查看'+(isTaipei?'原台北县长':isPingtung?'屏东县长':'宜兰县长')+'候选人及分乡镇得票'));
   const fmt=n=>n.toLocaleString('zh-CN');
   const cite=(text,url)=>{const a=link(text,url);a.target='_blank';a.rel='noopener noreferrer';return a;};
   function appendTable(labels,rows){
    const wrap=element('div',undefined,'discovery-table-wrap'),table=element('table',undefined,'history-candidate-table');
    const head=element('thead'),tr=element('tr'),body=element('tbody');
    for(const l of labels)tr.append(element('th',l));
    head.append(tr);table.append(head,body);wrap.append(table);panel.append(wrap);
    for(const cells of rows){const row=element('tr');for(const c of cells){const td=element('td');td.append(c);row.append(td);}body.append(row);}
   }
   appendTable(['号次','候选人','性别','推荐政党','全县得票','当选'],candidates.map(c=>{
    const mark=element('span');
    if(c.elected){const image=element('img');image.src='assets/elected-mark.png';image.alt='当选';image.width=18;image.height=18;mark.append(image);}
    return [String(c.number),c.name,c.gender,c.printed_nomination??'未核实',fmt(c.votes),mark];
   }));
   if(isTaipei){
    const returns=sources.town_returns,winner=sources.provincial_winner;
    appendTable(['乡镇市',...candidates.map(c=>c.name),'原件'],towns.map(t=>[t.name,...t.votes.map(fmt),cite('印 '+returns.printed_page+' 页',returns.url+'#page='+returns.pdf_page)]));
    const cols=Object.keys(fields);
    appendTable(['范围',...Object.values(fields),'原件'],[['全县',countyStats,sources.profile_page1],...towns.map(t=>[t.name,t.statistics,t.profiles_page===437?sources.profile_page1:sources.profile_page2])]
     .map(([name,s,p])=>[name,...cols.map(k=>fmt(s[k])),cite('印 '+p.printed_page+' 页',p.url+'#page='+p.pdf_page)]));
    panel.append(cite('查看正式当选公告（印 '+winner.printed_page+' 页）',winner.url+'#page='+winner.pdf_page));
   }else if(isPingtung){
    const returns=sources.town_returns,norm=typeof simplify==='function'?simplify:defaultNorm;
    const text=t=>t.name===t.name_as_printed?norm(t.name):norm(t.name)+'（表印 '+norm(t.name_as_printed)+'）';
    appendTable(['乡镇市',...candidates.map(c=>c.name),'原件'],towns.map(t=>[text(t),...t.votes.map(fmt),cite('第 1 页',returns.url+'#page=1')]));
    const cols=Object.keys(fields);
    appendTable(['范围',...Object.values(fields),'选举人数原件'],[['全县',countyStats],...towns.map(t=>[text(t),t.statistics])]
     .map(([name,s])=>[name,...cols.map(k=>fmt(s[k])),cite('第 2 页',returns.url+'#page=2')]));
    panel.append(cite('查看第十一届任职记载',sources.winner_history));
   }else{
   appendTable(['乡镇市',...candidates.map(c=>c.name),'原件'],towns.map(t=>{
    const pages=element('span');
    for(const p of new Set(t.pdf_pages)){if(pages.childNodes.length)pages.append('、');pages.append(cite('第 '+p+' 页',source.url+'#page='+p));}
    return [t.name,...t.votes.map(fmt),pages];
   }));
   panel.append(element('p','罗东镇：选举人数 '+fmt(stats.registered_voters)+'，投票人数 '+fmt(stats.ballots_cast)+'，公布投票率 '+stats.published_turnout_percent+'%；有效票与无效票未核实。','data-help'),cite('查看罗东镇志印 190 页',stats.source));
   }
   detail.append(panel);
  }
  if(entry.candidateArchive){
   const {source,companion,groups,title,companionLabel,partyLabel,rawParty,printedOffset,showNomination,winnerPrintOffset}=entry.candidateArchive, panel=element('details',undefined,'region-trend-disclosure');
   panel.append(element('summary',title||'查看宜兰县逐选区候选人结果'));
   const evidence=link(companionLabel||'查看罗东镇志（第四选区投票资料）',companion);evidence.target='_blank';evidence.rel='noopener noreferrer';
   for(const d of groups){
    const wrap=element('div',undefined,'discovery-table-wrap'),table=element('table',undefined,'history-candidate-table'),head=element('thead'),tr=element('tr'),body=element('tbody');
    const range=(d.towns_as_printed.join('、')||'原表仅列选区号')+(d.electorate_limit_as_printed==='非山地原住民'?'（非山地少数民族）':d.electorate==='mountain'?'（山地少数民族）':d.electorate==='plains'?'（平地少数民族）':'');
    panel.append(element('h5','第 '+d.number+' 选区 · '+range));
    for(const l of ['号次','候选人','性别',partyLabel||'推荐政党',...(showNomination?['公报明示推荐']:[]),'得票数','当选','原件'])tr.append(element('th',l));
    head.append(tr);table.append(head,body);wrap.append(table);panel.append(wrap);
    for(const c of d.candidates){
     const row=element('tr'),a=link((printedOffset?'印 '+(printedOffset+c.pdf_page):'第 '+c.pdf_page)+' 页',source+'#page='+c.pdf_page),ref=element('td'),mark=element('td');
     a.target='_blank';a.rel='noopener noreferrer';ref.append(a);
     if(winnerPrintOffset&&c.winner_pdf_page){const b=link('当选册印 '+(winnerPrintOffset+c.winner_pdf_page)+' 页',companion+'#page='+c.winner_pdf_page);b.target='_blank';b.rel='noopener noreferrer';ref.append(' · ',b);}
     if(c.elected){const img=element('img');img.src='assets/elected-mark.png';img.alt='当选';img.width=18;img.height=18;mark.append(img);if(c.remark_as_printed==='婦女保障'||c.remark_as_printed==='保障名額當選')mark.append(' 妇女保障');}
     if(rawParty&&c.elected===null)mark.append('待核（原表：'+(c.elected_as_printed?'是':'否')+'）');
     const partyText=rawParty?(c.party_cell_as_printed==='〃'?'同前'+(c.party_cell_resolved?'：'+c.party_cell_resolved:'（待核）'):c.party_cell_as_printed??'原印空白'):c.nomination_as_printed??'原印空白';
     const displayedName=rawParty&&!c.nameUnclear&&c.name!==c.name_as_printed?c.name+'（'+(c.name_bulletin_source?'结果册转录':'原印')+' '+c.name_as_printed+'）':c.name;
     if(c.name_bulletin_source){const b=link('姓名公报',c.name_bulletin_source+'#page=1');b.target='_blank';b.rel='noopener noreferrer';ref.append(' · ',b);}
     if(c.nomination_source&&c.nomination_source!==c.name_bulletin_source){const b=link('推荐公报',c.nomination_source+'#page=1');b.target='_blank';b.rel='noopener noreferrer';ref.append(' · ',b);}
     row.append(element('td',String(c.number)),element('td',displayedName),element('td',c.gender),element('td',partyText),...(showNomination?[element('td',c.nomination??'未核实')]:[]),element('td',c.votes.toLocaleString('zh-CN')),mark,ref);body.append(row);
    }
   }
   detail.append(evidence,panel);
  }
  if(entry.originalTownArchives){
   const norm=typeof simplify==='function'?simplify:defaultNorm,fmt=v=>v.toLocaleString('zh-CN');
   for(const a of entry.originalTownArchives){
    const panel=element('details',undefined,'region-trend-disclosure'),wrap=element('div',undefined,'discovery-table-wrap'),table=element('table',undefined,'history-candidate-table'),head=element('thead'),tr=element('tr'),body=element('tbody');
    panel.append(element('summary',a.title),element('p','当届地方得票与四项投票统计；少数民族只为原台北县内统计，不表示全选区结果或当地当选。','data-help'));
    for(const label of ['乡镇市',...a.candidates.map(c=>c.number+' '+norm(c.name)),...Object.values(fields)])tr.append(element('th',label));
    head.append(tr);table.append(head,body);
    for(const t of a.towns){const row=element('tr');for(const text of [norm(t.town),...t.votes.map(fmt),...Object.keys(fields).map(f=>fmt(t.statistics[f]))])row.append(element('td',text));body.append(row);}
    const total=element('tr'),vs=a.candidates.map((_,i)=>a.towns.reduce((n,t)=>n+t.votes[i],0));
    for(const text of ['原台北县合计',...vs.map(fmt),...Object.keys(fields).map(f=>fmt(a.statistics[f]))])total.append(element('th',text));body.append(total);wrap.append(table);panel.append(wrap);
    for(const page of a.pdfPages){const source=link('查看原件第 '+page+' 页',a.source+'#page='+page);source.target='_blank';source.rel='noopener noreferrer';panel.append(source,' ');}
    detail.append(panel);
   }
  }
  if(entry.originalWinnerArchive){
   const a=entry.originalWinnerArchive,panel=element('details',undefined,'region-trend-disclosure'),wrap=element('div',undefined,'discovery-table-wrap'),table=element('table',undefined,'history-candidate-table'),head=element('thead'),tr=element('tr'),body=element('tbody');
   panel.append(element('summary','查看原台北县1996年正式当选名册'),element('p','仅当届正式当选人；推荐原栏空白保留待核，不作为完整候选人票表。','data-help'));
   for(const text of ['选区','姓名','性别','明确推荐','得票数','当选','原件'])tr.append(element('th',text));head.append(tr);table.append(head,body);
   for(const w of a.winners){const row=element('tr'),ref=element('td'),source=link('第 '+w.pdf_page+' 页',a.source+'#page='+w.pdf_page),mark=element('td'),img=element('img');source.target='_blank';source.rel='noopener noreferrer';ref.append(source);img.src='assets/elected-mark.png';img.alt='当选';img.width=18;img.height=18;mark.append(img);
    row.append(element('td','第'+w.district+'选区'),element('td',w.name),element('td',w.gender),element('td',w.recommended_party??'原印空白／待核'),element('td',w.votes.toLocaleString('zh-CN')),mark,ref);body.append(row);}
   wrap.append(table);panel.append(wrap);detail.append(panel);
  }
  if(entry.archiveTownships){
   const panel=element('details',undefined,'region-trend-disclosure'),wrap=element('div',undefined,'discovery-table-wrap'),table=element('table',undefined,'history-candidate-table'),head=element('thead'),tr=element('tr'),body=element('tbody');
   const display=entry.archiveDisplay||{title:'查看原台北县逐选区候选人结果',secondary:'查看续修台北县志第六篇（县级统计、姓名对读）',party:'原表党籍',partyField:'affiliation_as_printed',printedOffset:394};
   panel.append(element('summary',display.title));
   for(const l of ['选区','号次','候选人','性别',display.party,'得票数','当选','原件'])tr.append(element('th',l));
   head.append(tr);table.append(head,body);wrap.append(table);panel.append(wrap);
   for(const town of entry.archiveTownships)for(const c of town.candidates){
    const row=element('tr'),a=link((display.printedOffset?'印 '+(display.printedOffset+c.pdf_page):'第 '+c.pdf_page)+' 页',entry.archiveSource+'#page='+c.pdf_page),ref=element('td'),mark=element('td');
    a.target='_blank';a.rel='noopener noreferrer';ref.append(a);
    if(c.elected){const img=element('img');img.src='assets/elected-mark.png';img.alt='当选';img.width=18;img.height=18;mark.append(img);}
    row.append(element('td',town.town),element('td',c.number==null?'待核':String(c.number)),element('td',c.name??'原件字迹待核'),element('td',c.gender??'原印空白'),element('td',c[display.partyField]??'原印空白'),element('td',c.votes.toLocaleString('zh-CN')),mark,ref);body.append(row);
   }
   const secondary=link(display.secondary,entry.archiveSecondarySource);secondary.target='_blank';secondary.rel='noopener noreferrer';
   detail.append(secondary,panel);
  }
  if(entry.partialArchives)detail.append(element('p','部分档案条目：'+entry.partialArchives+'。不计入完整选区结果。','data-help'));
  if(entry.verificationChecks?.length){
   const records=entry.verificationChecks,passed=records.filter(r=>r.passed),panel=element('details',undefined,'region-trend-disclosure');
   panel.open=records.length<=12;
   panel.append(element('summary','专项核验：'+passed.length+' / '+records.length+' 项通过'));
   const fmt=v=>v==null?'未读取':Array.isArray(v)?v.map(n=>typeof n==='boolean'?(n?'当选':'未当选'):n==null?'—':n.toLocaleString('zh-CN')).join(' / '):typeof v==='number'?v.toLocaleString('zh-CN'):String(v);
   const table=element('table',undefined,'history-candidate-table'),thead=element('thead'),tr=element('tr'),tbody=element('tbody');
   for(const title of ['核验事项','外部依据','当前数据','结论'])tr.append(element('th',title));thead.append(tr);table.append(thead,tbody);
   const shown=(r,v)=>r.kind==='council_district_notice'&&Array.isArray(v)?v.length.toLocaleString('zh-CN')+' 个选区':['candidate_incumbency_records','candidate_public_result_records','candidate_records','town_candidate_votes','council_town_candidate_votes','council_town_profiles','ballot_town_profiles'].includes(r.kind)&&Array.isArray(v)?v.length.toLocaleString('zh-CN')+(['council_town_profiles','ballot_town_profiles'].includes(r.kind)?' 份乡镇统计':' 条逐人记录'):fmt(v);
   for(const r of records){const row=element('tr'),name=element('td',(county==='全部地区'&&r.county!=='全部地区'?r.county+' · ':'')+r.label),src=element('td',shown(r,r.expected)),state=element('td',r.passed?'已核实':r.actual==null?'待核实':'待对账');
    for(const url of String(r.source||'').split('；').filter(Boolean)){const a=element('a','依据');a.href=url;a.target='_blank';a.rel='noopener noreferrer';src.append(element('span',' '),a)}
    if(r.note)name.title=r.note;state.dataset.verified=String(r.passed);row.append(name,src,element('td',shown(r,r.actual)),state);tbody.append(row)}
   const scroller=element('div',undefined,'discovery-table-wrap');scroller.append(table);panel.append(element('p','专项通过仅指所列数值或字段；未核实的候选人身份、逐党明细、名录和历史边界仍保留原状态。四项统计顺序：选举人数 / 投票人数 / 有效票 / 无效票。','data-help'),scroller);detail.append(panel);
  }
  const groups={coverage:'选举覆盖',core:'核心选举结果',statistics:'投票统计',geography:'选区范围与分区统计',identity:'候选人身份资料'};
  const wrap=element('div',undefined,'coverage-v2-grid'),gaps=[];
  for(const [key,title] of Object.entries(groups)){
   const ms=[...(entry.metrics||[]),...(entry.levelMetrics||[])].filter(m=>m.group===key);if(!ms.length)continue;
   const panel=element('section',undefined,'coverage-v2-panel');panel.append(element('h5',title));
   if(key==='geography'&&office==='council')panel.append(element('p','以下三项按已收录选区计数：选区范围为文字或地图资料；候选人得票按乡镇市区拆分并与选区总票数核对；投票统计指选举人数、投票人数、有效票和无效票。范围已收录不等于历史边界已独立核实。','data-help'));
   for(const m of ms){const row=element('div',undefined,'coverage-v2-metric'),header=element('div',undefined,'coverage-v2-metric-heading');
    const known=Number.isInteger(m.total)&&m.total>0,percent=known?Math.round(m.complete/m.total*1000)/10:null,scope=m.reference?'（参照）':key==='coverage'?'':'（已存）';
    header.append(element('span',m.label),element('span',m.complete+'/'+(m.total??'待核')+scope+(percent===null?'':' · '+percent+'%')));
    row.append(header);if(known){const p=element('progress');p.max=m.total;p.value=Math.min(m.complete,m.total);p.setAttribute('aria-label',m.label);p.dataset.complete=String(m.complete===m.total);row.append(p)}
    if(m.total===null)gaps.push(m.label+'：应有总数待核实');else if(known&&m.complete<m.total)gaps.push(m.label+'：'+(m.total-m.complete)+(m.reference?'（参照缺口）':'待补'));
    panel.append(row);
   }wrap.append(panel);
  }detail.append(wrap);
  if(gaps.length){detail.append(element('h5','待补齐数据'));const ul=element('ul',undefined,'coverage-v2-gaps');for(const s of gaps)ul.append(element('li',s));detail.append(ul)}
  for(const note of entry.coverageNotes||[]){const visible=publicCoverageNote(note);if(visible)detail.append(element('p',visible,'data-help'));}
  detail.append(element('p',entry.byElection?'字段进度以已存记录为分母；历史补选场次、名录覆盖、边界及来源需独立核实。':'字段进度以已存记录为分母；名录覆盖、历史边界及来源需独立核实。不适用的旧制票种不计缺口。','data-help'));
   if(entry.byElection)appendByElectionDetails(entry);
 }
 function coverageTable(ys,yearLabel,extra=''){
  const table=element('table',undefined,'coverage-matrix'+extra),head=table.createTHead().insertRow();
  for(const title of ['当届县市',...ys.map(yearLabel)]){
   const th=element('th',title);th.scope='col';head.append(th);
  }
  table.createTBody();return table;
 }
 const auditYearLabel=(office,by,y)=>by||office==='council'&&[1989,1990].includes(y)?String(y):root.HistoryLocal.yearLabel(y,office);
 const areaQuery=v=>defaultNorm(v).replaceAll('金门县','金门').replaceAll('连江县','马祖').replaceAll('连江','马祖');
 const yearFilter=$('villageAuditYear'),dimension=$('villageAuditDimension');
 let villageReport=null,detailRequest=0,byManifest=null;
 async function loadAudit(token){
  setLevels();if(villageReport)return;
  try{
   const res=await fetch('reports/village-evaluation.json',{cache:'no-cache'});
   if(!res.ok)throw Error();
   const v=await res.json();
   if(v.schemaVersion!==2||!Array.isArray(v.regular)||!Array.isArray(v.byElection)||!v.dimensions||!v.labels)throw Error();
   if(token!==request)return;
   villageReport=v;
  }catch{if(token===request)villageReport=null}
 }
 // A geography is a view of the same election. Never infer lower-level results from totals.
 function voteScopeState(r,k){
  const raw=r.status?.[k]||r.state||'unknown',v=r.verifiedVillageReturns;
  if(v?.partialCoverage&&['missing','unknown','partial','recorded','partial_verified'].includes(raw)&&
     (k==='votes'&&v.voteCells>0||k==='statistics'&&v.statisticsFields>0))return 'partial';
  return raw;
 }
 function levelRows(office,entry,scopes,reportReady=true){
  const ms=[...(entry.metrics||[])],by=entry.byRecords||[],out=[];
  if(entry.regionView)for(const key of ['votes','stats'])ms.push({key:'regional_district_'+key,complete:entry.regionView[key],total:entry.regionView.total});
  for(const m of entry.levelMetrics||[])ms.push(m);
  const countMetric=(keys,pattern)=>ms.filter(m=>keys.includes(m.key)||(!m.key&&pattern?.test(m.label)));
  const summarize=arr=>{
   const known=arr.filter(m=>m.total>0&&Number.isFinite(m.complete));
   if(!known.length)return 'unknown';
   return known.every(m=>m.complete===m.total)?'recorded':known.some(m=>m.complete>0)?'partial':'missing';
  };
  const measure=(key,source)=>by.length?by.map(r=>{
   if(key==='turnout'&&r.statistics)return {complete:['registered_voters','ballots_cast','valid_votes','invalid_votes'].filter(f=>Number.isSafeInteger(r.statistics[f])&&r.statistics[f]>=0).length,total:4};
   return {complete:r[key]==='verified'?1:0,total:['verified','pending'].includes(r[key])?1:null};
  }):source;
  const main=measure('tickets',countMetric(['votes','party_ballot_votes'],/^(候选人得票|政党得票|选区候选人票表|完整候选人票表|官方候选人票表|官方候选人得票|官方候选人票数|候选人得票与逐人当选标记)$/));
  const profile=measure('turnout',countMetric(['registered_voters','ballots_cast','valid_votes','invalid_votes'],/^(选举人数|投票人数|有效票|无效票|投票概况|选区投票概况|选区四项投票统计|完整投票统计)$/));
  const add=(key,name,votes,stats,note)=>{
   const code=entry.status==='error'?'error':entry.status==='na'?'na':summarize(votes);
   out.push({key,name,votes:code,stats:['na','error'].includes(code)?code:summarize(stats),note});
  };
  const district=['legislative','council'].includes(office);
  const local=office==='township';
  const countyVotes=countMetric(['county_returns','county_split'],/分县市.*得票|^县市(得票资料|名单票)$/);
  if(entry.countyVoteView)countyVotes.push(entry.countyVoteView);
  const countyStats=countMetric(['legislative_county_profile','county_statistics'],/分县市.*统计|^县市(完整)?投票(统计|概况)$/);
  if(office==='president'&&entry.countyVoteView&&!countyStats.length)countyStats.push(...profile);
  const grouped=local||office==='council';
  const same=office==='mayor'||by.length>0;
  if(grouped&&!by.length){
   if(!countyVotes.length)countyVotes.push(...main);
   if(!countyStats.length)countyStats.push(...profile);
  }
  add('county','县市',same?main:countyVotes,same?profile:countyStats,by.length?'仅本次补选范围，按场次分列':same?'本场县市结果':grouped?'县市内各场结果分列，不跨选区排名':'按县市分列，保留原选区');
  if(district&&!(office==='legislative'&&by.length&&by.every(r=>/平地|山地/.test(r.district)))){
   const direct=office==='legislative'&&!by.length;
   add('district','选区',direct?countMetric(['regional_district_votes']):main,direct?countMetric(['regional_district_stats']):profile,office==='legislative'?'仅区域民代，按当届选区':'各选区分别计算席次');
  }
  add('town','乡镇市区',local?main:measure('town',countMetric(['town_split'],/分乡.*(票表|得票|明细)|^乡镇市区(名单票|得票资料)$|^乡镇候选人得票$|^区域乡镇市区得票及投票统计$/)),local?profile:countMetric(['town_statistics','legislative_town_profile'],/分乡.*统计|^乡镇市区投票(统计|概况)$|^区域乡镇市区得票及投票统计$/),local?'本级选举结果':'选区内按乡镇市区分列');
  const status=k=>entry.status==='na'?'na':!reportReady?'error':scopes.length?scopeStatus(scopes.map(r=>({state:voteScopeState(r,k)}))):entry.status==='na'?'na':'unknown';
  const n=scopes.reduce((s,r)=>s+(r.verifiedVillageReturns?.units||r.units||0),0);
  out.push({key:'village',name:'村里',votes:status('votes'),stats:status('statistics'),note:n?n.toLocaleString('zh-CN')+' 条原表记录，合报不拆分':'按当届村里和票种核对'});
  return out;
 }
 const stateText=s=>s==='recorded'?'已收录':labels[s]||'待核实';
 function setLevels(){
  const old=dimension.value,opts=[['','整场概览'],['county','县市'],...(['legislative','council'].includes(select.value)?[['district','选区']]:[]),['town','乡镇市区'],['village','村里']];
  dimension.replaceChildren(...opts.map(([key,label])=>new Option(label,key)));
  if(opts.some(([key])=>key===old))dimension.value=old;
  const caption=dimension.parentElement?.firstChild;
  if(caption?.nodeType===3)caption.nodeValue='得票层级 ';
 }
 function levelOverview(entry,office,scopes){
  const section=element('section',undefined,'coverage-v2-grid');
  section.setAttribute('aria-label','各层级得票与投票统计');
  for(const row of levelRows(office,entry,scopes,!!villageReport)){
   const block=element('section',undefined,'coverage-v2-panel');
   if(dimension.value===row.key)block.style.borderColor='#16785a';
   block.append(element('h5',row.name));
   for(const [k,v] of [['得票明细',row.votes],['投票统计',row.stats]]){
    const line=element('div',undefined,'coverage-v2-metric-heading'),value=element('strong',stateText(v));
    value.style.color=v==='recorded'?'#146446':['missing','conflict','partial'].includes(v)?'#954615':'#48605d';
    line.append(element('span',k),value);block.append(line);
   }
   if(row.key==='village'&&scopes.some(r=>r.verifiedVillageReturns)){
    const tables=scopes.filter(r=>r.verifiedVillageReturns);
    const ready=tables.filter(r=>r.verifiedVillageReturns.mapRenderable===true).length;
    block.append(element('div','可制图 '+ready+' / '+tables.length+' 场','data-help'));
   }
   block.append(element('small',row.note));section.append(block);
  }
  return section;
 }
 function scopeIndex(office,isBy){
  const map=new Map(),add=(key,r)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(r)};
  const rows=(isBy?villageReport?.byElection:villageReport?.regular)||[];
  for(const r of rows){
   if(r.office!==office)continue;
   const key=countyKey(defaultNorm(r.county).replaceAll('義','义'),r.year===2010&&r.date&&r.date<'2010-12-25'?2009:r.year);
   add(key+'|'+r.year,r);
   if(key!=='全部地区'&&r.state!=='na')add('全部地区|'+r.year,r);
  }
  return map;
 }
 function scopeStatus(scopes){
  const states=new Set(scopes.map(r=>r.state));
  if(states.size>1)states.delete('na');
  if(states.size===1)return [...states][0];
  if(states.has('error'))return 'error';
  if(states.has('conflict'))return 'conflict';
  return states.size?'partial':'unknown';
 }
 function showDetail(entry,y,county,office,scopes=scopeIndex(office,coverageMode==='by-election').get(county+'|'+y)||[]){
  detailRequest++;
  if(!entry.singlePicker&&entry.byRecords?.length>1&&!entry.assemblyArchive&&!entry.provincialArchive&&byManifest){
   const records=entry.byRecords;
   const pick=element('select');pick.setAttribute('aria-label','补选场次');
   pick.add(new Option('本年所选范围内全部补选',''));
   for(const r of records)pick.add(new Option([r.date,defaultNorm(r.county),r.district].join(' · '),r.id));
   const render=()=>{
    const r=records.find(x=>x.id===pick.value);
    const one=r?byElectionMatrix({records:[r]},byManifest,office).results[0].all:entry;
    showDetail({...one,singlePicker:true},y,r?defaultNorm(r.county):county,office,r?scopes.filter(x=>x.id==='village:'+r.id):scopes);
    detail.firstElementChild?.after(pick);
   };
   pick.onchange=render;render();return
  }
  showArchive(entry,y,county,office);
  const overview=levelOverview(entry,office,scopes);
  detail.firstElementChild?.after(overview);
  const panel=element('details',undefined,'audit-integrated'),town=townCoverage(entry,office);
  panel.append(element('summary','查看统计范围、原始单元与核验依据'));
  if(town.scopeOnly&&town.metrics.length){
   const metrics=town.metrics.map(m=>m.label+' '+m.complete+' / '+(valid(m.total)?m.total:'应有数量待核'));
   panel.append(element('p',metrics.join(' · '),'data-help'));
  }
  if(!villageReport)panel.append(element('p','村里审计读取失败，可重新检查。未计为资料缺失。','data-help'));
  else if(scopes.length){
   const sum=k=>scopes.reduce((a,r)=>a+(r[k]||0),0).toLocaleString('zh-CN');
   const state=scopeStatus(scopes.map(r=>r.verifiedVillageReturns?.partialCoverage&&r.state==='missing'?{state:'partial'}:r));
   panel.append(element('p','村里原始记录'+' · '+villageReport.labels[state]+
    (scopes.some(r=>r.file)?' · 原始单元 '+sum('units')+' · 票格 '+sum('cells')+' · 合并单元 '+sum('combined')+(sum('unresolved')?' · 范围待核 '+sum('unresolved'):''):''),'audit-overview'));
   const choices=element('div',undefined,'audit-choices'),body=element('div');
   panel.append(choices,body);
   const order=['regional','party','plains','mountain','scope'];
   const sorted=[...scopes].sort((a,b)=>coverageMode==='by-election'?a.date.localeCompare(b.date):order.indexOf(a.ballot)-order.indexOf(b.ballot));
   if(sorted.length===1)showVillageScope(sorted[0],body,false);
   else{
    const pick=element('select');pick.setAttribute('aria-label','原始统计单元与核验依据');
    pick.add(new Option('选择地区、票种或补选场次查看原始资料',''));
    for(const r of sorted)pick.add(new Option(scopeTitle(r)+' · '+villageReport.labels[r.state],r.id));
    pick.onchange=()=>{detailRequest++;body.replaceChildren();const r=sorted.find(r=>r.id===pick.value);if(r)showVillageScope(r,body)};
    choices.append(pick);
   }
  }
  if(panel.childElementCount>1)detail.append(panel);
 }
 function draw(office,years,results,isBy=false){
  const target=yearFilter.value;
  yearFilter.replaceChildren(new Option('全部年份',''),...[...years].sort((a,b)=>b-a).map(y=>new Option(auditYearLabel(office,isBy,y),y)));
  if(years.some(y=>String(y)===target))yearFilter.value=target;
  const ys=years.filter(y=>!yearFilter.value||String(y)===yearFilter.value);
  const yearLabel=y=>auditYearLabel(office,isBy,y),q=areaQuery(countyFilter.value),dim=dimension.value;
  const index=scopeIndex(office,isBy),scopes=(county,y)=>index.get(county+'|'+y)||[];
  const entry=(i,county)=>matrixEntry(results[years.indexOf(ys[i])],county,ys[i],office);
  const matches=(county,y,i)=>{
   const cell=entry(i,county),rs=scopes(county,y),filter=statusFilter.value;
   if(dim)return matchStatus(levelRows(office,cell,rs,!!villageReport).find(x=>x.key===dim)?.votes||'na',filter);
   return matrixMatches(cell,filter)||filter==='gaps'&&rs.some(r=>matchStatus(r.state,filter));
  };
  const names=['全部地区',...countyRows(results)].filter(county=>(!q||areaQuery(county+' '+ys.map(y=>countyLabel(county,y)).join(' ')).includes(q)||
   ys.some(y=>scopes(county,y).some(r=>county!=='全部地区'&&areaQuery(displayArea(r)).includes(q))))&&ys.some((y,i)=>matches(county,y,i)));
  const table=coverageTable(ys,yearLabel),body=table.tBodies[0];
  detail.replaceChildren();detailRequest++;
  $('coverageMethod').textContent=dim?'表格显示所选层级的得票收录情况。点击查看各层级、投票统计和候选人资料。':'按当届县市和年份查看选举档案。概览反映整场基础资料，点击查看各层级得票和缺口。';
  if(!villageReport)$('coverageMethod').textContent='村里审计读取失败，已保留其他评价。请重新检查。';
  for(const county of names){
   const tr=element('tr');tr.append(element('th',countyLabel(county,ys[0])==='所有县市'?(['governor','provincial-council'].includes(office)?'台湾省':'所有县市'):isJointKinma(county)?countyLabel(county,ys[0]):county));
   ys.forEach((y,i)=>{const cell=entry(i,county),td=element('td'),rs=scopes(county,y);

    const code=dim?levelRows(office,cell,rs,!!villageReport).find(x=>x.key===dim)?.votes||'na':cell.status,caption=dim?stateText(code):coverageStatusLabel(cell),b=element('button',caption);b.type='button';b.title='收录：'+({complete:'齐全',core_complete:'已知场次核心齐全，目录待核',partial:'有缺项',missing:'缺档',unknown:'待核定',conflict:'冲突'}[cell.dataStatus]||caption)+'；核验：'+({verified:'通过',contest_verified:'已知场次原表核验通过',partial:'部分通过',unverified:'待核验',conflict:'冲突',provisional:'待完整核验'}[cell.verificationStatus]||caption);if(cell.directoryUnknown)b.title=cell.reason;b.dataset.coverageStatus=code;
    if(rs.length)b.title+=' · 村里得票 '+stateText(levelRows(office,cell,rs).at(-1).votes);
    if(dim)b.title=dimension.selectedOptions[0].textContent+' · '+caption;
    if(cell.byRecords){const missing=cell.byRecords.filter(r=>r.tickets==='pending').length;b.dataset.byMissingCount=String(missing);if(missing){b.title+='；'+missing+'场候选人票表待补';b.setAttribute('data-by-has-missing','true')}}b.setAttribute('aria-label',countyLabel(county,y)+' '+yearLabel(y)+' '+caption);b.onclick=()=>{
     host.querySelector('[aria-current]')?.removeAttribute('aria-current');b.setAttribute('aria-current','true');
     showDetail(cell,y,county,office,rs);
     detail.querySelector('h4')?.scrollIntoView({block:'nearest'});
    };td.append(b);tr.append(td)});
   body.append(tr);
  }
  host.replaceChildren(table);if(!names.length)host.append(element('p',isBy?'没有符合筛选条件的补选记录。':'没有符合筛选条件的记录。'));
 }
 async function refresh(targetYear=null,singleYear=false){
  const token=++request,office=select.value,allYears=[...years(office)],ys=singleYear&&allYears.includes(Number(targetYear))?[Number(targetYear)]:allYears,results=new Array(ys.length);
  lastMatrix=null;host.replaceChildren();detail.replaceChildren();status.textContent='正在检查 '+officeNames[office]+' 历届档案…';
  let next=0,finished=0;
  async function worker(){while(token===request&&next<ys.length){const i=next++;try{results[i]=await load(office,ys[i])}catch(e){results[i]={error:e.message}}if(token!==request)return;status.textContent='已检查 '+(++finished)+' / '+ys.length+' 届'}}
  const audit=loadAudit(token);
  const geoPromise=fetch('reports/data-completeness.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('地理审计报告读取失败');return r.json()}).catch(()=>null);
  await Promise.all(Array.from({length:Math.min(2,ys.length)},worker));
  const geoReport=await geoPromise;await audit;
  if(token!==request)return;lastMatrix={office,ys,results:results.map((r,i)=>applyGeographicReport(r,ys[i],office,geoReport))};filteredDraw();if(targetYear!==null){const i=ys.indexOf(Number(targetYear));if(i>=0)showDetail(matrixEntry(lastMatrix.results[i],'全部地区',ys[i],office),ys[i],'全部地区',office)}status.textContent='已检查 '+ys.length+' 届'+(results.some(r=>r?.error)?'，部分档案读取失败，可重新检查。':'。');
 }
 // Use the elected scope's archived source units only after someone opens the detail.
 const ballotName=b=>({regional:'区域',party:'不分区政党票',plains:'平地少数民族',mountain:'山地少数民族',scope:'按届核查'})[b]||b;
 const displayArea=r=>simplify([r.county,r.district].filter(Boolean).join(' · '));
 const scopeTitle=r=>[r.date||r.year+' 届',displayArea(r),r.ballot==='regional'&&!['legislative','council'].includes(r.office)?'':ballotName(r.ballot)].filter(Boolean).join(' · ');
 async function showVillageScope(r,detail,showCounts=true){
  const token=++detailRequest,{labels,dimensions}=villageReport;
  detail.replaceChildren(element('h5',scopeTitle(r)));
  const badges=element('div',undefined,'audit-badges');
  for(const [k,name] of Object.entries(dimensions))badges.append(element('span',name+' · '+labels[voteScopeState(r,k)]));
  detail.append(badges);
  if(r.noticeFile&&/^assets\/village-precincts\/\d{4}-(kinmen|lienchiang|penghu)-notice\.json$/.test(r.noticeFile)){
   const link=element('a','设所公告与辖区明细 · '+r.noticeStations+' 所（JSON）');
   link.href=r.noticeFile;link.download=r.noticeFile.split('/').pop();detail.append(link);
   detail.append(element('p','公告列出设所范围。各票种开票范围须分别核对。','data-help'));
  }
  if(r.reportingUnitsFile&&/^assets\/village-precincts\/2026-council-reporting-\d{5}-(plains|mountain)(?:-expanded)?\.json$/.test(r.reportingUnitsFile)){
   const link=element('a','原印统计单元 · '+r.reportingUnitRows+' 组、'+r.reportingStatisticsFields+' 项投票统计（JSON）');
   link.href=r.reportingUnitsFile;link.download=r.reportingUnitsFile.split('/').pop();detail.append(link);
   detail.append(element('p','仅为已核实原表统计范围；不等于完整村里票表、法定辖里映射或历史边界。','data-help'));
  }
  if(r.verifiedVillageReturns){
   const v=r.verifiedVillageReturns;
   detail.append(element('p',v.units+' 条村里记录 · '+v.voteCells+' 项得票 · '+v.statisticsFields+' 项投票统计 · '+(v.mapRenderable?'具备制图条件':'地图待接入')));
   return;
  }
  if(!r.file||r.state==='error'){
   detail.append(element('p',r.state==='na'?'本届该范围不适用。':r.state==='unknown'?'当届适用范围待核实，暂不认定为缺档。':r.state==='error'?'源文件读取失败，需复查。':'该范围尚无正式村里分片。核实原始票种、当届名录、统计口径及边界后方可评价。','data-help'));return;
  }
  detail.append(element('p',(showCounts?'原始单元 '+r.units+'，合并单元 '+r.combined+(r.unresolved?'，范围待核 '+r.unresolved:'')+'，票格 '+r.cells+'，':'')+'缺代码 '+r.missingCodes+'，单村里参考匹配 '+r.matched+'，整组显示 '+(r.combinedReferences??'待核')+'，已核当届边界 '+r.exactBoundaries+'，明确对应投开票所 '+r.stations+'，上级对账 '+r.checks+' 项。','data-help'));
  if(r.precinctFile&&(/^assets\/village-precincts\/\d{4}-[a-z]+-[a-z]+(?:-city|-prv)?\.json$/.test(r.precinctFile)||/^assets\/village-precincts\/2026-(mayor|township)-regional-(miaoli|changhua)\.json$/.test(r.precinctFile)||/^assets\/village-precincts\/2026-(mayor|township|council)-regional-(kinmen|yunlin)\.json$/.test(r.precinctFile)||/^assets\/village-precincts\/2026-council-(plains|mountain)-\d{5}\.json$/.test(r.precinctFile))){
   const link=element('a','下载本批投开票所明细（JSON）');
   link.href=r.precinctFile;link.download=r.precinctFile.split('/').pop();detail.append(link);
  }
  const note=element('p','正在读取原始统计单元…','data-help');detail.append(note);
  try{
   const res=await fetch(r.file,{cache:'no-cache'});if(!res.ok)throw Error();
   const shard=await res.json();if(token!==detailRequest||!note.isConnected)return;
   if(shard.electionDate!==r.date||shard.countyCode!==r.countyCode||shard.ballot!==r.ballot||shard.units?.length!==r.units||root.HistoryVillageCore.validate(shard).length)throw Error();
   note.textContent=shard.verification.decision||'证据待复核';
   const sources=element('div',undefined,'audit-badges');
   for(const [k,label] of [['nccu','政大'],['taiwanvotes','TaiwanVotes'],['cec','选务资料']]){
    const value=({not_listed:'本次目录未列',unchecked:'未查询',error:'读取失败',failed:'读取失败',record:'有记录',no_record:'确认无记录',conflict:'数据冲突'})[r.source[k]]||'待核实';
    sources.append(element('span',label+' · '+value));
   }
   const input=element('input');input.type='search';input.id='villageAuditSearch';input.placeholder='乡镇市区、村里、原表代码';input.setAttribute('aria-label',input.placeholder);
   const list=element('div',undefined,'audit-unit-list'),counter=element('p',undefined,'data-help');
   const drawUnits=()=>{
    const q=simplify(input.value.trim()),rows=shard.units.filter(u=>simplify([u.town,u.name,u.sourceCode,u.id].join(' ')).includes(q));
    list.replaceChildren();counter.textContent=rows.length+' 个统计单元。展开查看原表、票格与核验依据。';
    for(const u of rows){
     const card=element('details'),title=element('summary',u.town+' · '+u.name+' · '+(u.sourceCode||'代码待核')+(u.unitType==='combined'?' · 合并不拆分':u.scopeReason==='published_station_scope_differs'?' · 设所与票表范围不同':u.unitType==='unresolved'?' · 另有合并票，非完整村里':''));
     card.append(title);card.ontoggle=()=>{
      if(!card.open||card.childElementCount>1)return;
      const p=u.statistics;
      card.append(element('p','选举人数 '+p.registered_voters+' · 投票数 '+p.ballots_cast+' · 有效票 '+p.valid_votes+' · 无效票 '+p.invalid_votes));
      const cs=new Map(shard.candidates.map(c=>[c.id,c]));
      card.append(element('p',u.votes.map(([id,n])=>cs.get(id).name+' '+n+' 票').join('，')));
      card.append(element('p',(u.stationIds?.length?'原表明确对应投开票所 '+u.stationIds.join('、'):'未登记投开票所对应关系')+'。当届边界、跨年关系待核。原始单元 '+u.id,'data-help'));
      for(const f of shard.provenance.filter(f=>u.sourceId?f.id===u.sourceId||u.mappingEvidenceIds?.includes(f.id):u.sourceRows?f.file.includes('/chiayi/'):(!u.sourceGroup||f.file.includes('/'+u.sourceGroup+'/'))&&/elprof|elctks/.test(f.file))){
       if(/^https:\/\//.test(f.url)){const a=link(f.id||f.file.split('/').at(-1),f.url);a.target='_blank';a.rel='noopener noreferrer';card.append(a)}
      }
     };list.append(card);
    }
   };
   input.oninput=drawUnits;detail.append(sources,input,counter,list);drawUnits();
  }catch{if(token===detailRequest)note.textContent='原始单元读取失败或版本不一致，请重新检查。该情况不计为缺档。'}
 }
 function openDialog({nature:mode='regular',office=root.History2022View?.office()||'mayor',year=null,singleYear=false,village=false}={}){
  select.value=office;countyFilter.value='';statusFilter.value='';if(nature)nature.value=mode;
  dimension.value='';yearFilter.replaceChildren(new Option('全部年份',''));
  if(village&&year){yearFilter.add(new Option(year,year));yearFilter.value=String(year)}
  if(!dialog.open)dialog.showModal();
  if(syncNature())return refreshByElection();
  return refresh(village?null:year,singleYear);
 }
 api.openDialog=openDialog;
 button.onclick=()=>openDialog();
 const refreshMode=()=>{yearFilter.value='';if(syncNature())refreshByElection();else refresh()};
 if(nature)nature.onchange=refreshMode;
 select.onchange=refreshMode;
 $('historyCoverageRetry').onclick=()=>{villageReport=null;if(syncNature())refreshByElection({reload:true});else {cache.clear();evidencePromise=null;refresh()}};
 const drawMode=()=>coverageMode==='by-election'?drawByElection():filteredDraw();
 yearFilter.onchange=drawMode;
 dimension.onchange=()=>{statusFilter.value='';drawMode()};
 statusFilter.onchange=drawMode;countyFilter.oninput=drawMode;
 dialog.addEventListener('click',event=>{if(event.target.closest?.('a[href^="#/history/"]'))dialog.close()});
 dialog.addEventListener('close',()=>{request++});
})(typeof window==='undefined'?globalThis:window);

