/* Stable history/map joins. Display names never serve as electoral identifiers. */
(function(root){
 'use strict';
  // Apply publication wording at CSV serialization time only; archive data and IDs remain unchanged.
  const exportedWording=value=>{const text=String(value??'');return (typeof module!=='undefined'&&module.exports?require('./news-wording.js'):root.XinhuaWording)?.normalize(text)||text};
 // Stable statistical identities; preserve election-time names in original archives.
 // Official name changes: Green Party (2023-09-11), TSU (2025-05-06),
 // Taiwan Statebuilding Party (2019-04-29). Never infer identity from logos.
 // https://www.judicial.gov.tw/tw/cp-144-939841-54533-1.html
 // https://www.judicial.gov.tw/tw/cp-144-1319305-dea9d-1.html
 // https://www.cna.com.tw/news/aipl/201904300186.aspx
 // Further registry-verified name changes:
 // https://www.judicial.gov.tw/tw/cp-144-1610857-75a51-1.html
 // https://party.moi.gov.tw/PartyMainContent.aspx?n=16100&s=193&sms=13073
 // https://www.judicial.gov.tw/tw/cp-144-1189982-d91a2-1.html
 function partyIdentity(value){
  const p=String(value??'').trim().replace(/^[“"「『]+|[”"」』]+$/g,'').trim();
  const k=p.replaceAll('臺','台').replaceAll('灣','湾').replaceAll('綠','绿').replaceAll('黨','党').replaceAll('團','团').replaceAll('結','结').replaceAll('聯','联').replaceAll('進','进').replaceAll('雙','双').replaceAll('語','语').replaceAll('無','无').replaceAll('愛','爱').replaceAll('憲','宪').replaceAll('製','制').replaceAll('製','制').replaceAll('風','风');
  if(['绿党','台湾绿党','绿色本土清新党','綠色本土清新党'].includes(k))return '台湾绿党';
  if(['台湾团结联盟','台联党','台联','台湾团结联盟（台联党）','台湾团结联盟(台联党)'].includes(k))return '台湾团结联盟';
  if(['基进党','台湾基进','台湾基进党'].includes(k))return '台湾基进';
  if(['台湾双语无法党','台湾sor无法党'].includes(k.replace(/\s+/g,'').toLowerCase()))return '台湾SoR无法党';
  if(['制宪联盟','大爱宪改联盟','大爱宪改'].includes(k))return '大爱宪改';
  if(['台湾革命党','台湾照生党'].includes(k))return '台湾照生党';
  return p;
 }
 function partyElectionLabel(value,year){
  const p=partyIdentity(value);
  if(p==='台湾团结联盟'&&Number(year)>=2025)return '台联党';
  if(p==='台湾绿党'&&Number(year)<2023)return '绿党';
  if(p==='台湾基进'&&Number(year)<2019)return '基进党';
  if(p==='台湾SoR无法党'&&Number(year)<2026)return '台湾双语无法党';
  if(p==='台湾照生党'&&Number(year)<2025)return '台湾革命党';
  if(p==='大爱宪改')return Number(year)<2015?'制宪联盟':'大爱宪改联盟';
  return p;
 }
 // Null, blank, booleans and placeholders are not valid zero-vote records.
 function historicalVote(value){
  if(typeof value!=='number'&&(typeof value!=='string'||!/^\d+$/.test(value.trim())))return null;
  const n=Number(value);return Number.isSafeInteger(n)&&n>=0?n:null;
 }
 // Presentation only: preserve source cells, and never resolve ditto marks without evidence.
 function archiveParty(value,normalize=String){
  const raw=normalize(String(value??'')).trim();
  const p=raw.replaceAll('國','国').replaceAll('黨','党').replaceAll('無','无').replaceAll('進','进').replaceAll('薦','荐').replaceAll('臺','台').replaceAll('灣','湾').replaceAll('連','连').replaceAll('資','资').replaceAll('詳','详');
  if(!p||/^(?:〃|″|”|“|["']+|同上|同前|[—–-]+|未知|不详|不明|缺失|暂无资料|未提供|政党资料缺失|政党待核|待核)$/.test(p))return '';
  if(/^(?:无|无党籍|无党派|连署|未经政党推荐|无党籍及未经政党推荐|无党籍[（(]连署[）)])$/.test(p))return '无党籍';
  if(/^(?:中国国民党|国民党|KMT)(?:\s*[（(]?推荐[）)]?)?$/i.test(p))return '中国国民党';
  if(/^(?:民主进步党|民进党|DPP)(?:\s*[（(]?推荐[）)]?)?$/i.test(p))return '民主进步党';
  return p;
 }
 function historicalParty(value,normalize=String){
  const name=archiveParty(value,normalize);
  if(!name)return '政党资料缺失';
  return name;
 }
 // The legal directory, not missing candidate votes, determines non-election.
 // Boundary confidence is independent of the official candidate returns.
 function historicalBoundaryStatus(feature={}){
  if(feature.unresolvedHistorical||['county-fallback','incomplete','cross-year','town-split'].includes(feature.historicalBoundaryQuality))return 'unresolved';
  if(feature.boundaryApproximate||feature.historicalBoundaryQuality==='modern-outline'||feature.historicalBoundaryNote)return 'approximate';
  return '';
 }
 function townshipScopeStatus({snapshot,county,town='',hasVotes=false,normalize=String}={}){
  if(hasVotes)return 'recorded';
  if(!snapshot||!county)return 'unverified';
  const name=normalize(county),local=town?normalize(town):'',countyLevel=!local||local===name;
  const elections=(snapshot.elections||[]).filter(e=>e.office==='township'),ids=new Set(elections.map(e=>e.election_id));
  const contests=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)),inCounty=contests.filter(c=>normalize(c.county_name)===name);
  if(inCounty.some(c=>countyLevel||normalize(c.district_name)===local))return 'recorded';
  // City districts are administrative offices, not autonomous townships. This
  // is independent of which city mayors happened to vote in a split cycle.
  // The four-year cycles from 2014 include special mountain districts; never
  // extrapolate the pre-merger city rule to those expanded jurisdictions.
  // https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=A0040003 (arts. 57, 58, 83-2)
  // https://www.moi.gov.tw/cp.aspx?n=674 (2014 mountain district reform)
  const year=Number(snapshot.year),city=name.replace(/^原/,'').replace(/^臺/,'台');
  if(Number.isInteger(year)&&year>=1994&&(['台北市','基隆市','新竹市','嘉义市','嘉義市'].includes(city)||year<2010&&['台中市','台南市','高雄市'].includes(city)))return 'not-held';
  if(!elections.length||!contests.length||elections.some(e=>e.coverage==='partial')||snapshot.completeness==='partial')return 'unverified';
  const mayorIds=new Set((snapshot.elections||[]).filter(e=>e.office==='mayor').map(e=>e.election_id));
  const knownCounty=inCounty.length>0||(snapshot.contests||[]).some(c=>mayorIds.has(c.election_id)&&normalize(c.county_name)===name);
  return knownCounty?'not-held':'unverified';
 }
 function townshipNoElection(options={}){return townshipScopeStatus(options)==='not-held';}
 // Scope is independent of result verification. Never infer a non-election from a blank map.
 function historicalMapScopeStatus({snapshot,office,feature={},recorded=false,normalize=String}={}){
  if(historicalBoundaryStatus(feature)==='unresolved')return 'unresolved';
  if(office==='township'&&townshipScopeStatus({snapshot,county:feature.county||feature.name,town:feature.name||feature.town,hasVotes:recorded,normalize})==='not-held')return 'no-election';
  return '';
 }
 // County/ballot legal scope verified against the contemporaneous CEC directory.
 // Detailed source blob references and decisions: reports/council-category-scope-audit-20261211.json.
 // Do not infer non-election from absent candidate votes or globally mark an archive complete.
 const COUNCIL_SCOPE_VERIFIED=Object.freeze({"1994":{"台北市":["regional","indigenous"],"高雄市":["regional","indigenous"],"新竹县":["regional","mountain"],"嘉义县":["regional","mountain"],"嘉义市":["regional"],"连江县":["regional"],"金门县":["regional"],"台北县":["regional","plains","mountain"],"桃园县":["regional","plains","mountain"],"宜兰县":["regional","mountain"],"新竹市":["regional"],"澎湖县":["regional"],"彰化县":["regional"],"台南县":["regional"],"台南市":["regional"],"南投县":["regional","mountain"],"云林县":["regional"],"基隆市":["regional","plains"],"台中市":["regional"],"台中县":["regional","plains","mountain"],"花莲县":["regional","plains","mountain"],"屏东县":["regional","plains","mountain"],"台东县":["regional","plains","mountain"],"苗栗县":["regional","plains","mountain"],"高雄县":["regional","mountain"]},"1998":{"台北县":["regional","plains","mountain"],"宜兰县":["regional","mountain"],"桃园县":["regional","plains","mountain"],"新竹县":["regional","mountain"],"苗栗县":["regional","plains","mountain"],"台中县":["regional","plains","mountain"],"彰化县":["regional"],"南投县":["regional","mountain"],"云林县":["regional"],"嘉义县":["regional","mountain"],"台南县":["regional"],"高雄县":["regional","plains","mountain"],"屏东县":["regional","plains","mountain"],"台东县":["regional","plains","mountain"],"花莲县":["regional","plains","mountain"],"澎湖县":["regional"],"基隆市":["regional","plains"],"新竹市":["regional"],"台中市":["regional"],"嘉义市":["regional"],"台南市":["regional"],"金门县":["regional"],"连江县":["regional"],"台北市":["regional","indigenous"],"高雄市":["regional","indigenous"]},"2002":{"台北县":["regional","plains","mountain"],"宜兰县":["regional","mountain"],"桃园县":["regional","plains","mountain"],"新竹县":["regional","mountain"],"苗栗县":["regional","plains","mountain"],"台中县":["regional","plains","mountain"],"彰化县":["regional","plains"],"南投县":["regional","mountain"],"云林县":["regional"],"嘉义县":["regional","mountain"],"台南县":["regional"],"高雄县":["regional","plains","mountain"],"屏东县":["regional","plains","mountain"],"台东县":["regional","plains","mountain"],"花莲县":["regional","plains","mountain"],"澎湖县":["regional"],"基隆市":["regional","plains"],"新竹市":["regional"],"台中市":["regional","plains"],"嘉义市":["regional"],"台南市":["regional"],"金门县":["regional"],"连江县":["regional"],"台北市":["regional","indigenous"],"高雄市":["regional","indigenous"]},"2006":{"台北县":["regional","plains","mountain"],"宜兰县":["regional","mountain"],"桃园县":["regional","plains","mountain"],"新竹县":["regional","plains","mountain"],"苗栗县":["regional","plains","mountain"],"台中县":["regional","plains","mountain"],"彰化县":["regional","plains"],"南投县":["regional","mountain"],"云林县":["regional"],"嘉义县":["regional","mountain"],"台南县":["regional"],"高雄县":["regional","plains","mountain"],"屏东县":["regional","plains","mountain"],"台东县":["regional","plains","mountain"],"花莲县":["regional","plains","mountain"],"澎湖县":["regional"],"基隆市":["regional","plains"],"新竹市":["regional"],"台中市":["regional","plains"],"嘉义市":["regional"],"台南市":["regional"],"金门县":["regional"],"连江县":["regional"],"台北市":["regional","indigenous"],"高雄市":["regional","indigenous"]},"2010":{"宜兰县":["regional","plains","mountain"],"桃园县":["regional","plains","mountain"],"新竹县":["regional","plains","mountain"],"苗栗县":["regional","plains","mountain"],"彰化县":["regional","plains"],"南投县":["regional","mountain"],"云林县":["regional"],"嘉义县":["regional","mountain"],"屏东县":["regional","plains","mountain"],"台东县":["regional","plains","mountain"],"花莲县":["regional","plains","mountain"],"澎湖县":["regional"],"基隆市":["regional","plains"],"新竹市":["regional"],"嘉义市":["regional"],"金门县":["regional"],"连江县":["regional"],"台北市":["regional","plains","mountain"],"新北市":["regional","plains","mountain"],"台中市":["regional","plains","mountain"],"台南市":["regional","plains","mountain"],"高雄市":["regional","plains","mountain"]},"2014":{"台北市":["regional","plains","mountain"],"新北市":["regional","plains","mountain"],"桃园市":["regional","plains","mountain"],"台中市":["regional","plains","mountain"],"台南市":["regional","plains","mountain"],"高雄市":["regional","plains","mountain"],"新竹县":["regional","plains","mountain"],"苗栗县":["regional","plains","mountain"],"彰化县":["regional","plains"],"南投县":["regional","plains","mountain"],"云林县":["regional"],"嘉义县":["regional","mountain"],"屏东县":["regional","plains","mountain"],"宜兰县":["regional","plains","mountain"],"花莲县":["regional","plains","mountain"],"台东县":["regional","plains","mountain"],"澎湖县":["regional"],"基隆市":["regional","plains"],"新竹市":["regional","plains"],"嘉义市":["regional"],"金门县":["regional"],"连江县":["regional"]},"2018":{"台北市":["regional","plains","mountain"],"新北市":["regional","plains","mountain"],"桃园市":["regional","plains","mountain"],"台中市":["regional","plains","mountain"],"台南市":["regional","plains","mountain"],"高雄市":["regional","plains","mountain"],"新竹县":["regional","plains","mountain"],"苗栗县":["regional","plains","mountain"],"彰化县":["regional","plains"],"南投县":["regional","plains","mountain"],"云林县":["regional"],"嘉义县":["regional","mountain"],"屏东县":["regional","plains","mountain"],"宜兰县":["regional","plains","mountain"],"花莲县":["regional","plains","mountain"],"台东县":["regional","plains","mountain"],"澎湖县":["regional"],"基隆市":["regional","plains"],"新竹市":["regional","plains"],"嘉义市":["regional"],"金门县":["regional"],"连江县":["regional"]},"2022":{"台北市":["regional","plains","mountain"],"新北市":["regional","plains","mountain"],"桃园市":["regional","plains","mountain"],"台中市":["regional","plains","mountain"],"台南市":["regional","plains","mountain"],"高雄市":["regional","plains","mountain"],"新竹县":["regional","plains","mountain"],"苗栗县":["regional","plains","mountain"],"彰化县":["regional","plains"],"南投县":["regional","plains","mountain"],"云林县":["regional"],"嘉义县":["regional","mountain"],"屏东县":["regional","plains","mountain"],"宜兰县":["regional","plains","mountain"],"花莲县":["regional","plains","mountain"],"台东县":["regional","plains","mountain"],"澎湖县":["regional"],"基隆市":["regional","plains"],"新竹市":["regional","plains"],"嘉义市":["regional"],"金门县":["regional"],"连江县":["regional"]}});
 function councilCategoryStatus({snapshot,county,electorate='all',normalize=String}={}){
  if(!snapshot||!county)return 'unverified';
  const ids=new Set((snapshot.elections||[]).filter(e=>e.office==='council').map(e=>e.election_id));
  const elections=(snapshot.elections||[]).filter(e=>ids.has(e.election_id));
  const name=normalize(county);
  const contests=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&normalize(c.county_name)===name);
  const accepts=id=>electorate==='all'||identity(id)===electorate||electorate==='minority'&&['plains','mountain','indigenous','minority'].includes(identity(id));
  if(contests.some(c=>accepts(c.electorate)))return 'held';
  const cycle=Number(snapshot.year),verified=COUNCIL_SCOPE_VERIFIED[cycle]?.[name];
  // The lookup is only valid for the matching council cycle, not an arbitrary year or other office.
  if(verified&&elections.length&&['all','regional','plains','mountain','indigenous','minority'].includes(electorate))return verified.some(accepts)?'held':'not-held';
  if(snapshot.completeness!=='full'||cycle===1994||!elections.length||elections.some(e=>e.coverage==='partial')||!contests.length)return 'unverified';
  return 'not-held';
 }
 // Equal votes do not establish a unique local leader or alter official winners.
 function voteLeaders(rows=[]){
  const valid=rows.filter(r=>historicalVote(r.votes)!==null);
  if(!valid.length)return [];
  const highest=valid.reduce((n,r)=>Math.max(n,Number(r.votes)),0);
  return valid.filter(r=>Number(r.votes)===highest);
 }
 const identity=value=>({plainsIndigenous:'plains',mountainIndigenous:'mountain'}[value]||value||'regional');
 function districtNumber(value){
  const direct=String(value??'').trim();
  if(/^\d+$/.test(direct))return String(Number(direct));
  const match=direct.match(/第\s*0*(\d+)\s*(?:选|選)(?:举|舉)?(?:区|區)/);
  if(match)return String(Number(match[1]));
  const chinese=direct.match(/第([一二三四五六七八九十]+)(?:选(?:举)?区|選(?:舉)?區)/);
  if(chinese){
   const digit={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10},v=chinese[1];
   if(v==='十')return '10';
   if(v.startsWith('十'))return String(10+(digit[v[1]]||0));
   if(v.endsWith('十'))return String((digit[v[0]]||0)*10);
   return String(digit[v]||'');
  }
  // Before 2008, many multi-member legislative constituencies were
  // recorded simply as the county/city name (1992) or "县/市选举区"
  // (1995–2004). The geometry adapter assigns these whole-county seats
  // district number 0; keep the result-key parser in sync with it.
  if(/^(?:.+[县市])(?:选(?:举)?区)?$/.test(direct))return '0';
  return '';
 }
 const COUNTY_ORDER=['台北市','新北市','台北县','桃园市','桃园县','台中市','台中县','台南市','台南县','高雄市','高雄县','新竹县','苗栗县','彰化县','南投县','云林县','嘉义县','屏东县','宜兰县','花莲县','台东县','澎湖县','基隆市','新竹市','嘉义市','金门县','连江县'];
 const ELECTORATE_ORDER=['regional','plains','mountain','indigenous'];
 const naturalCompare=(a,b)=>String(a||'').localeCompare(String(b||''),'zh',{numeric:true});
 // Sort display choices without rewriting historical identities or result rows.
 function orderedCountyNames(names){
  const key=v=>String(v??'').replace(/^原/,'').replace(/[臺縣連門義雲蘭東蓮園灣]/g,c=>({'臺':'台','縣':'县','連':'连','門':'门','義':'义','雲':'云','蘭':'兰','東':'东','蓮':'莲','園':'园','灣':'湾'})[c]);
  const rank=v=>{const k=key(v),alias=k==='马祖'||k==='馬祖'?'连江县':k.split(/[／/、]/)[0],i=COUNTY_ORDER.indexOf(alias);return i<0?COUNTY_ORDER.length:i};
  return [...new Set(names)].sort((a,b)=>rank(a)-rank(b)||naturalCompare(a,b));
 }
 function compareResultRows(a,b,office='council'){
  const county=row=>String(row.county??row.county_name??'');
  const district=row=>String(row.district??row.district_name??row.contest_name??'');
  const ca=county(a),cb=county(b),ia=COUNTY_ORDER.indexOf(ca),ib=COUNTY_ORDER.indexOf(cb);
  const countyDiff=(ia<0?COUNTY_ORDER.length:ia)-(ib<0?COUNTY_ORDER.length:ib)||naturalCompare(ca,cb);
  if(countyDiff)return countyDiff;
  if(office==='council'){
   const ea=ELECTORATE_ORDER.indexOf(identity(a.electorate)),eb=ELECTORATE_ORDER.indexOf(identity(b.electorate));
   const electorDiff=(ea<0?ELECTORATE_ORDER.length:ea)-(eb<0?ELECTORATE_ORDER.length:eb);
   if(electorDiff)return electorDiff;
   const da=district(a),db=district(b),na=Number(districtNumber(da)),nb=Number(districtNumber(db));
   const districtDiff=(na||Number.MAX_SAFE_INTEGER)-(nb||Number.MAX_SAFE_INTEGER)||naturalCompare(da,db);
   if(districtDiff)return districtDiff;
  }else if(office==='township'||office==='mayor'){
   const town=row=>String(row.town??(office==='township'?district(row):''));
   const townDiff=naturalCompare(town(a),town(b));
   if(townDiff)return townDiff;
  }
  return Number(b.votes||0)-Number(a.votes||0)||
   naturalCompare(a.ballot_number??a.number,b.ballot_number??b.number)||
   naturalCompare(a.candidate_name??a.name,b.candidate_name??b.name);
 }
 function key(county,electorate,number,normalize=String){return[normalize(county).trim(),identity(electorate),districtNumber(number)].join('|')}
 function sameScope(historical,current,feature,towns,normalize=String){
  if(!current||identity(historical.electorate)!==identity(current.electorate))return false;
  const clean=value=>normalize(String(value||'')).replace(/\s/g,'');
  const old=[...new Set((historical.scopeTowns||[]).map(clean))].sort();
  let present=[];
  if(identity(current.electorate)!=='regional'&&feature?.townIds?.length){
   const byId=new Map(towns.map(t=>[t.id,t]));
   if(feature.townIds.some(id=>!byId.has(id)))return false;
   present=feature.townIds.map(id=>clean(byId.get(id).name));
  }else present=String(current.scope||'').split(/[、,，]/).map(clean).filter(Boolean);
  present=[...new Set(present)].sort();
  return old.length>0&&old.length===present.length&&old.every((name,i)=>name===present[i]);
 }
 // Geographic membership is separate from geometry: an old polygon can be
 // approximate even when its election-year town or village roster is known.
 const uniqueNames=values=>[...new Set((values||[]).filter(Boolean))];
 function councilScope(district,peers=[],villages=[]){
  if(!district)return '';
  const towns=uniqueNames(district.scopeTowns),label=String(district.scope||'').trim();
  const shared=new Set(towns.filter(t=>peers.some(other=>other!==district&&
   other.county===district.county&&identity(other.electorate)===identity(district.electorate)&&
   String(other.number)!==String(district.number)&&(other.scopeTowns||[]).includes(t))));
  // Preserve archive text for districts with a written scope but no structured roster.
  if(!towns.length)return label||'当届乡镇市区范围尚待核实';
  const details=uniqueNames(villages);
  const parts=towns.map(t=>{
   if(!shared.has(t))return t;
   return t+'（部分里'+(towns.length===1&&details.length?'：'+details.join('、'):'；具体里别待核')+'）';
  });
  // If a source already supplied explicit historical village/partial text, retain it.
  const explicit=label&&/部分|等\s*\d+\s*里|(?:旧|舊).+区/.test(label)&&label!==towns.join('、');
  return parts.join('、')+(explicit&&!details.length?'；原资料：'+label:'');
 }
 function legislativeScopeIndex(rows,normalize=String){
  const districts=new Map(),owners=new Map();
  for(const row of rows||[]){
   if(row.level!=='town'||identity(row.electorate)!=='regional'||!row.county||!row.town)continue;
   const county=normalize(row.county),town=normalize(row.town),n=districtNumber(row.district)||'0',id=county+'|'+n,tk=county+'|'+town;
   if(!districts.has(id))districts.set(id,new Set());
   districts.get(id).add(town);
   if(!owners.has(tk))owners.set(tk,new Set());
   owners.get(tk).add(id);
  }
  return {districts,owners};
 }
 function legislativeScope(index,county,number){
  const id=county+'|'+(districtNumber(number)||'0'),towns=[...(index?.districts.get(id)||[])];
  return towns.map(town=>town+((index.owners.get(county+'|'+town)?.size||0)>1?'（部分里）':'')).join('、');
 }
 function csv(rows){
  const cell=value=>{let text=exportedWording(value);if(/^[=+@\t\r-]/.test(text))text="'"+text;return'"'+text.replace(/"/g,'""')+'"'};
  return'\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
 }

 const queryIndexes=new WeakMap();
 function index(snapshot){
  if(!snapshot||snapshot.schemaVersion!==2)throw Error('Unsupported history snapshot');
  const electionsById=new Map(snapshot.elections.map(item=>[item.election_id,item]));
  const contestsById=new Map(snapshot.contests.map(item=>[item.contest_id,item]));
  const candidaciesByContest=new Map();
  for(const item of snapshot.candidacies){
   if(!contestsById.has(item.contest_id))throw Error('Unknown history contest '+item.contest_id);
   if(!candidaciesByContest.has(item.contest_id))candidaciesByContest.set(item.contest_id,[]);
   candidaciesByContest.get(item.contest_id).push(item);
  }
  const indexed={snapshot,electionsById,contestsById,candidaciesByContest};
  queryIndexes.set(indexed,{electionsByOffice:new Map(),contestsByElection:new Map(),summaries:new Map()});
  const queries=queryIndexes.get(indexed);
  for(const item of electionsById.values()){if(!queries.electionsByOffice.has(item.office))queries.electionsByOffice.set(item.office,[]);queries.electionsByOffice.get(item.office).push(item)}
  for(const contest of contestsById.values()){if(!queries.contestsByElection.has(contest.election_id))queries.contestsByElection.set(contest.election_id,[]);queries.contestsByElection.get(contest.election_id).push(contest)}
  return indexed;
 }

 // Formal winners and reported totals are retained independently of the vote ranking.
 function validTurnout(registered,cast){
  return Number.isSafeInteger(registered)&&registered>0&&Number.isSafeInteger(cast)&&cast>=0&&cast<=registered?cast/registered*100:null;
 }
 function contestSummary(contest,candidacies){
  const ranked=[...(candidacies||[])].sort((a,b)=>(historicalVote(b.votes)??-1)-(historicalVote(a.votes)??-1)||
   String(a.ballot_number||'').localeCompare(String(b.ballot_number||''),'zh'));
  const winners=ranked.filter(item=>item.elected_official===true);
  const reported=historicalVote(contest.valid_votes),allVotes=ranked.length>0&&ranked.every(item=>historicalVote(item.votes)!==null);
  const sum=allVotes?ranked.reduce((total,item)=>total+Number(item.votes),0):null;
  // A complete set of judicial candidate numbers is not a separately published final total.
  const unresolvedJudicialTotal=contest.contest_id==='1998-township:新竹县:regional:尖石乡'&&contest.judicial_result_pending===true&&contest.tally_basis==='judicial_final_partial';
  const validVotes=reported??(unresolvedJudicialTotal?null:sum);
  const reconciled=reported!==null&&allVotes&&sum===reported;
  const leader=reconciled&&reported>0?ranked[0]:null,runnerUp=leader?ranked[1]||null:null;
  const margin=leader?(Number(leader.votes)-Number(runnerUp?.votes??0))/reported*100:null;
  const partySeats=new Map();
  for(const item of winners)partySeats.set(item.party_name,(partySeats.get(item.party_name)||0)+1);
  return{contest,candidacies:ranked,winners,leader,runnerUp,margin,validVotes,turnout:validTurnout(contest.registered_voters,contest.ballots_cast),partySeats};
 }

 function filter(indexed,selection={}){
  const year=Number(selection.year||2022),office=selection.office||'mayor';
  const electorate=identity(selection.electorate||'regional');
  const years=indexed.snapshot.year===year&&Array.isArray(indexed.snapshot.cycleYears)?indexed.snapshot.cycleYears:[year];
  const queries=queryIndexes.get(indexed);
  const elections=queries?queries.electionsByOffice.get(office)||[]:[...indexed.electionsById.values()];
  const electionIds=new Set(elections.filter(item=>years.includes(Number(item.year))&&item.office===office).map(item=>item.election_id));
  // Keep snapshot order for multi-year batches; direct lookups avoid a full scan for one contest.
  const selectedContest=selection.contestId?indexed.contestsById.get(selection.contestId):null;
  const candidates=selection.contestId?(selectedContest?[selectedContest]:[]):queries&&electionIds.size===1?(queries.contestsByElection.get(electionIds.values().next().value)||[]):[...indexed.contestsById.values()];
  const contests=candidates.filter(item=>
   electionIds.has(item.election_id)&&
   (!selection.countyId||item.county_id===selection.countyId)&&
   (selection.electorate==='all'||electorate==='all'||identity(item.electorate)===electorate||electorate==='minority'&&['plains','mountain','indigenous'].includes(identity(item.electorate)))
  );
  const summaries=contests.map(contest=>{
   if(!queries)return contestSummary(contest,indexed.candidaciesByContest.get(contest.contest_id)||[]);
   if(!queries.summaries.has(contest.contest_id))queries.summaries.set(contest.contest_id,contestSummary(contest,indexed.candidaciesByContest.get(contest.contest_id)||[]));
   const summary=queries.summaries.get(contest.contest_id);
   // Return independent arrays/maps as before; consumers may sort or annotate them.
   return {...summary,candidacies:[...summary.candidacies],winners:[...summary.winners],partySeats:new Map(summary.partySeats)};
  });
  return{index:indexed,selection:{...selection,year,office,electorate:selection.electorate||'regional'},contests,summaries,
   candidacies:summaries.flatMap(item=>item.candidacies)};
 }

 function aggregateBallots(summaries){
  if(!summaries.length)return{registeredVoters:null,ballotsCast:null,validVotes:null,invalidVotes:null,turnout:null};
  const contests=summaries.map(item=>item.contest);
  const sum=key=>contests.every(item=>Number.isSafeInteger(item[key])&&item[key]>=0)?
   contests.reduce((total,item)=>total+item[key],0):null;
  const registeredVoters=sum('registered_voters'),ballotsCast=sum('ballots_cast');
  return{
   registeredVoters,ballotsCast,validVotes:summaries.every(item=>historicalVote(item.validVotes)!==null)?summaries.reduce((total,item)=>total+Number(item.validVotes),0):null,
   invalidVotes:sum('invalid_votes'),
   turnout:contests.every(c=>Number.isSafeInteger(c.registered_voters)&&Number.isSafeInteger(c.ballots_cast)&&c.registered_voters>=0&&c.ballots_cast>=0&&c.ballots_cast<=c.registered_voters)?validTurnout(registeredVoters,ballotsCast):null
  };
 }

 // Compare every legal contest independently. Opposite discrepancies in
 // different constituencies must never cancel out in a seat total.
 function seatCoverage(blocks=[],{requireParty=false,scopeComplete=true}={}){
  const count=v=>Number.isSafeInteger(v)&&v>=0,known=blocks.reduce((n,b)=>n+(count(b.known)?b.known:0),0);
  const expected=blocks.length&&blocks.every(b=>count(b.expected))?blocks.reduce((n,b)=>n+b.expected,0):null;
  const complete=scopeComplete&&blocks.length>0&&expected!==null&&blocks.every(b=>count(b.known)&&b.known===b.expected&&b.flagsComplete!==false&&(!requireParty||b.partyComplete!==false));
  return {known,expected,complete};
 }
 function contestSeatBlock(contest,rows=[]){
  const winners=rows.filter(r=>r.elected_official===true),ids=new Set();
  const unique=winners.every(r=>{const id=r.candidacy_id||r.candidate_id||[r.ballot_number??'',r.candidate_name??''].join('|');if(ids.has(id))return false;ids.add(id);return true});
  return {expected:contest.seats,known:winners.length,flagsComplete:rows.length>0&&rows.every(r=>typeof r.elected_official==='boolean')&&unique,partyComplete:winners.every(r=>historicalParty(r.party_name)!=='政党资料缺失')};
 }
 function overview(result){
  if(result.selection?.office==='president'){
    // A single selected county/contest uses its own verified turnout record,
    // never the national roll. This also supports drilling directly into a
    // constituency from the historical results dialog.
    const scoped=result.contests?.length===1?result.contests[0]:null;
    const national=!scoped&&!result.selection.countyId&&!result.selection.contestId?
     result.index?.snapshot?.national:null;
    const summaries=result.summaries||[];
    const validVotes=summaries.length&&summaries.every(item=>historicalVote(item.validVotes)!==null)?summaries.reduce((n,item)=>n+Number(item.validVotes),0):null;
    const uniq=new Map();
    for(const candidate of result.candidacies||[]){
      const key=String(candidate.ballot_number||'')+'|'+String(candidate.candidate_name||'');
      if(!uniq.has(key))uniq.set(key,candidate);
    }
    const candidates=[...uniq.values()];
    const count=field=>Number.isInteger(scoped?.[field])?scoped[field]:
     Number.isInteger(national?.[field])?national[field]:null;
    const registeredVoters=count('registered_voters');
    const ballotsCast=count('ballots_cast');
    const invalidVotes=count('invalid_votes');
    const group={electorate:'regional',registeredVoters,ballotsCast,validVotes,invalidVotes,
      turnout:validTurnout(registeredVoters,ballotsCast)};
    return{...group,turnoutGroups:[group],hidePeopleMetrics:!!scoped,peopleComparison:!scoped,peopleNote:scoped?'县市仅统计当地投票，正式当选依据全部地区结果。':'',candidateCount:candidates.length,
      electedCount:candidates.filter(c=>c.elected_official===true).length,
      gender:{},electedGender:{},incumbentCount:null};
  }
  const groups=new Map();
  for(const summary of result.summaries){
   const electorate=identity(summary.contest.electorate);
   if(!groups.has(electorate))groups.set(electorate,[]);
   groups.get(electorate).push(summary);
  }
  const turnoutGroups=[...groups].map(([electorate,summaries])=>({electorate,...aggregateBallots(summaries)}));
  // Totals deliberately sum all applicable electoral rolls, including distinct
  // indigenous electorates. They are counts of registration/ballot records,
  // not distinct people; grouped charts retain the separate electorate totals.
  const combined=aggregateBallots(result.summaries);
  // Use the official county roll only for a full county or all-area township selection.
  // Missing local roll counts must never be assigned to individual townships.
  const snapshot=result.index?.snapshot;
  if(combined.registeredVoters===null&&snapshot?.year===2026&&result.selection?.office==='township'&&!result.selection.contestId&&Array.isArray(snapshot.countyElectorateProfiles)&&result.summaries.length){
   const selected=new Set(result.summaries.map(s=>s.contest.contest_id));
   const all=snapshot.contests.filter(c=>c.election_id==='2026-township'&&(!result.selection.countyId||c.county_id===result.selection.countyId));
   const profiles=snapshot.countyElectorateProfiles.filter(p=>p.office==='township'&&(!result.selection.countyId||p.county_id===result.selection.countyId));
   const ids=new Set(all.map(c=>c.county_id));
   if(selected.size===all.length&&all.every(c=>selected.has(c.contest_id))&&profiles.length===ids.size&&profiles.every(p=>ids.has(p.county_id)&&Number.isSafeInteger(p.registered_voters)&&p.registered_voters>=0&&p.contest_count===all.filter(c=>c.county_id===p.county_id).length)){
    combined.registeredVoters=profiles.reduce((sum,p)=>sum+p.registered_voters,0);
    combined.turnout=validTurnout(combined.registeredVoters,combined.ballotsCast);
    if(turnoutGroups.length===1){turnoutGroups[0].registeredVoters=combined.registeredVoters;turnoutGroups[0].turnout=combined.turnout;}
   }
  }
  const elected=result.candidacies.filter(item=>item.elected_official===true);
  const office=result.selection?.office,seatApplicable=['mayor','council','township'].includes(office)||office==='legislative'&&['regional','plains','mountain','indigenous'].includes(result.selection.electorate);
  const scopeComplete=!!result.selection?.contestId||(!snapshot?.elections?.some(e=>e.office===office&&e.coverage==='partial')&&snapshot?.completeness!=='partial'&&!(office==='council'&&snapshot?.year===1994&&(!result.selection?.countyId||result.contests.some(c=>c.county_name==='金门县'))));
  const coverage=seatApplicable&&result.summaries.length?seatCoverage(result.summaries.map(x=>contestSeatBlock(x.contest,x.candidacies)),{scopeComplete}):null;
  const incompleteSeats=coverage&&!coverage.complete;
  const gender={};
  for(const item of result.candidacies)gender[item.gender||'未提供']=(gender[item.gender||'未提供']||0)+1;
  const electedGender={};
  for(const item of elected)electedGender[item.gender||'未提供']=(electedGender[item.gender||'未提供']||0)+1;
  return{
   registeredVoters:combined.registeredVoters,ballotsCast:combined.ballotsCast,
   validVotes:combined.validVotes,invalidVotes:combined.invalidVotes,
   turnout:combined.turnout,turnoutGroups,
   candidateCount:result.candidacies.length,electedCount:elected.length,
   ...(coverage?{seatCoverage:coverage}:{}),
   ...(incompleteSeats?{partial:{electedCount:'已收录正式当选 '+coverage.known+' 席'+(coverage.expected===null?'；法定名额待核':'／已知应选 '+coverage.expected+' 席')+'；范围或逐选区结果尚不完整'},peopleComparison:false}:{}),
   gender,electedGender,
   incumbentCount:result.candidacies.some(item=>typeof item.incumbent_at_election==='boolean')?
    result.candidacies.filter(item=>item.incumbent_at_election===true).length:null
  };
 }

 function councilBadges(summary){
  return[...summary.partySeats].map(([party,seats])=>({party,seats}))
   .sort((a,b)=>b.seats-a.seats||a.party.localeCompare(b.party,'zh'));
 }

 // Merge shared township/village edges into district boundary rings.
 function mergePaths(paths){
  const edges=new Map(),points=new Map();
  const add=(a,b)=>{const ka=a.join(','),kb=b.join(',');if(ka===kb)return;points.set(ka,a);points.set(kb,b);const k=ka<kb?ka+'|'+kb:kb+'|'+ka;if(edges.has(k))edges.delete(k);else edges.set(k,[ka,kb])};
  for(const d of paths)for(const part of d.split(/M/i).filter(Boolean)){
   const numbers=part.match(/-?(?:\d*\.)?\d+(?:e[+-]?\d+)?/gi)||[],ring=[];
   for(let i=0;i+1<numbers.length;i+=2)ring.push([Number(numbers[i]),Number(numbers[i+1])]);
   for(let i=0;i<ring.length;i++)add(ring[i],ring[(i+1)%ring.length]);
  }
  const adjacency=new Map();for(const [k,[a,b]]of edges){for(const v of [a,b]){if(!adjacency.has(v))adjacency.set(v,new Set());adjacency.get(v).add(k)}}
  const rings=[];
  while(edges.size){const [key,[start,next]]=edges.entries().next().value;let cursor=start,edge=key,ring=[];
   while(edge){const pair=edges.get(edge);if(!pair)break;ring.push(cursor);const end=pair[0]===cursor?pair[1]:pair[0];edges.delete(edge);adjacency.get(pair[0]).delete(edge);adjacency.get(pair[1]).delete(edge);cursor=end;if(cursor===start)break;edge=adjacency.get(cursor)?.values().next().value}
   if(ring.length>=3)rings.push('M'+ring.join('L')+'Z');
  }
  return rings.join('');
 }
 // A publication checksum detects stale/corrupt data; it is not a source signature.
 // Ordinary published results need no extra title suffix. Only an independently certified snapshot receives the certification label.
 function official2026Label(snapshot){
  if(snapshot?.year!==2026)return '';
  return snapshot.publicationStatus==='certified'?'正式公告结果':'';
 }
 function official2026WinnerNoticeSummary(snapshot,office,county){
  if(snapshot?.year!==2026||!Array.isArray(snapshot.provenance?.winnerNotices))return null;
  const officeRows=snapshot.contests.filter(c=>c.election_id==='2026-'+office&&(!county||c.county_name===county));
  const notices=snapshot.provenance.winnerNotices.filter(n=>n.office===office&&(!county||n.county===county));
  return notices.length?{notices,count:new Set(notices.flatMap(n=>n.winners.map(w=>w.contestId))).size,total:officeRows.length}:null;
 }
 function winnerNoticeName(name){
  return String(name??'').normalize('NFKC').replace(/\s/g,'').replace(/[‧.]/g,'·')
   .replace(/’/g,"'").replace(/啓/g,'啟').replace(/吴/g,'吳');
 }
 // These spellings are printed in the Changhua signed notice and differ from
 // the checked-in election-night strings. Do not accept other loose name matches.
 const winnerNoticePrintVariants={
  'township:10007:10007050:001':['黃永欽','黄永欽'],
  'township:10007:10007100:001':['涂俊任','凃俊任'],
  'township:10007:10007220:003':['許豐麟','許豊麟'],
  'council:67000:07:005':['黄肇輝','黃肇輝'],
  'council:67000:13:002':['施余興望 Tjakumay Tagaw','施余興望（Tjakumay Tagaw）'],
  'council:10005:08:002':['黃茹君 Haking Yuma’','黃茹君\nHaking Yumaʼ'],
  'council:10009:07:001':['呂佶娜 Aniu‧Wuhsin','呂佶娜'],
  'council:10015:06:002':['蔡依靜 Lamen‧Panay','蔡依靜\nLamenǸPanay'],
  'council:10014:14:001':['章正輝 Lemaljiz‧Kusaza','章正輝\nLemal jiz•Kusaza']
 };
 function winnerNoticeMatchesName(w,r){
  if(typeof w.name!=='string'||!w.name)return false;
  const opening=r.candidate_name_official||r.candidate_name;
  if(w.openingNameAsStored!==undefined){
   const v=winnerNoticePrintVariants[w.candidateId];
   if(!v||v[0]!==w.name||v[1]!==w.openingNameAsStored)return false;
   return [v[0],v[1]].includes(opening);
  }
  return winnerNoticeName(w.name)===winnerNoticeName(opening);
 }
 // A signed pre-recount roster preserves its opening vote value; court value remains the current result.
 function winnerNoticeVotes2026(contest,result,notice,provenance){
  const current=result?.votes, src=contest?.turnout_source, proof=provenance?.datongCourtRecount20261207;
  const id='township:10002:10002110', candidate=id+':002';
  const url='https://www.judicial.gov.tw/tw/cp-1888-1662615-e4bea-1.html';
  if(contest?.contest_id!==id||result?.candidate_id!==candidate||result.contest_id!==id||
   result.elected_official!==true||String(result.ballot_number)!=='2'||current!==1934||
   notice?.documentNumber!=='宜選一字第1153150231號'||notice.date!=='2026-12-04'||notice.sha256!=='d1b0d2ef49feb00eca5341cb0627cedf8c0ceec330c28a90d0b1d9361f198f02'||notice.articleUrl!=='https://web.cec.gov.tw/ilec/article/66498'||
   src?.kind!=='court_recount_with_prior_cec_overview'||src.url!==url||src.sourceDate!=='2026-12-07'||
   src.commissionRevisionPending!==true||proof?.researchPR!==377||proof.source?.url!==url||proof.source?.date!=='2026-12-07'||
   contest.valid_votes!==3866||contest.invalid_votes!==70||contest.ballots_cast!==3936||contest.registered_voters!==4796||
   src.priorValues?.valid_votes!==3870||src.priorValues?.invalid_votes!==66||
   src.priorValues?.ballots_cast!==3936||src.priorValues?.registered_voters!==4796||
   proof.recountTurnout?.valid_votes!==3866||proof.recountTurnout?.invalid_votes!==70)return current;
  const changes=proof.changes||[],win=changes.find(x=>x.id===candidate),other=changes.find(x=>x.id===id+':001');
  return changes.length===2&&win?.before===1936&&win.after===1934&&win.elected===true&&
   other?.before===1934&&other.after===1932&&other.elected===false?win.before:current;
 }
 function validateWinnerNotices2026(winnerNotices,contests,results,winners,fail,provenance){
  if(!Array.isArray(winnerNotices))fail('当选公告格式错误');
  const notes=new Set(),documents=new Map(),coveredContests=new Map(),certifiedWinners=new Set();
  for(const n of winnerNotices){
   if(!n||!['mayor','council','township'].includes(n.office)||typeof n.county!=='string'||!n.county||
     !/^2026-12-(?:0[4-9]|[12][0-9]|3[01])$/.test(n.date)||typeof n.documentNumber!=='string'||!/字第115\d+號$/.test(n.documentNumber)||
     !/^https:\/\/web\.cec\.gov\.tw\/[a-z]+\/article\/\d+$/.test(n.articleUrl)||
     !/^https:\/\/web\.cec\.gov\.tw\/api\/file\/[0-9a-f-]{36}\.pdf$/i.test(n.pdfUrl)||!/^[0-9a-f]{64}$/i.test(n.sha256)||
    ((n.noticePdfUrl!==undefined||n.noticeSha256!==undefined)&&
     (!/^https:\/\/web\.cec\.gov\.tw\/api\/file\/[0-9a-f-]{36}\.pdf$/i.test(n.noticePdfUrl)||!/^[0-9a-f]{64}$/i.test(n.noticeSha256)||n.noticePdfUrl===n.pdfUrl))||
     !Array.isArray(n.winners)||!n.winners.length)fail('当选公告来源无效');
   const scope=JSON.stringify([n.documentNumber,n.office,n.county]);
   const fingerprint=JSON.stringify([n.date,n.articleUrl,n.pdfUrl,n.sha256,n.noticePdfUrl,n.noticeSha256]);
   const earlier=documents.get(n.documentNumber);
   const central=/^https:\/\/web\.cec\.gov\.tw\/central\/article\/\d+$/.test(n.articleUrl)&&n.office!=='township';
   if(notes.has(scope)||(earlier&&(earlier.fingerprint!==fingerprint||!earlier.central||!central)))fail('当选公告来源重复或不一致');
   notes.add(scope);documents.set(n.documentNumber,{fingerprint,central});
   for(const w of n.winners){
    const c=contests.get(w?.contestId),r=results.get(w?.candidateId);
    if(!c||c.election_id!=='2026-'+n.office||c.county_name!==n.county||!r?.elected_official||r.contest_id!==c.contest_id||
      certifiedWinners.has(w.candidateId)||!Number.isSafeInteger(w.page)||w.page<1||winnerNoticeVotes2026(c,r,n,provenance)!==w.votes||
      !['男','女'].includes(w.gender)||r.gender!==w.gender||r.party_name!==w.party||
      !winnerNoticeMatchesName(w,r))fail('当选公告与候选人、票数或范围不一致');
    certifiedWinners.add(w.candidateId);coveredContests.set(c.contest_id,(coveredContests.get(c.contest_id)||0)+1);
   }
  }
  for(const [id,count] of coveredContests)if(winners.get(id)!==count)fail('当选公告未覆盖该选区全部当选人');
 }
 function attach2026WinnerNotices(snapshot,archive){
  const fail=message=>{throw Error('2026结果校验失败：'+message)};
  if(snapshot?.year!==2026||archive?.schemaVersion!==1||archive.year!==2026)fail('当选公告年份或版本错误');
  const contests=new Map(snapshot.contests.map(c=>[c.contest_id,c])),results=new Map(snapshot.candidacies.map(c=>[c.candidate_id,c])),winners=new Map();
  for(const c of snapshot.candidacies)if(c.elected_official)winners.set(c.contest_id,(winners.get(c.contest_id)||0)+1);
  validateWinnerNotices2026(archive.winnerNotices,contests,results,winners,fail,snapshot.provenance);
  return {...snapshot,provenance:{...snapshot.provenance,winnerNotices:archive.winnerNotices}};
 }
 function official2026Manifest(manifest,directory){
  return manifest?.schemaVersion===1&&manifest.year===2026&&manifest.status==='published'&&
   manifest.file==='assets/history-2026.json'&&['provisional','certified'].includes(manifest.resultStatus)&&
   /^[0-9a-f]{64}$/i.test(manifest.sha256||'')&&Array.isArray(directory?.candidates)&&Array.isArray(directory?.districts)&&
   manifest.candidateCount===directory.candidates.length&&manifest.districtCount===directory.districts.length;
 }
 function validateOfficial2026(shard,manifest,directory){
  const fail=message=>{throw Error('2026结果校验失败：'+message)};
  if(!official2026Manifest(manifest,directory))fail('发布清单无效');
  if(shard?.schemaVersion!==2||shard.year!==2026||shard.completeness!=='full'||shard.publicationStatus!==manifest.resultStatus||
   !Array.isArray(shard.contests)||shard.contests.length!==manifest.districtCount||
   !Array.isArray(shard.candidacies)||shard.candidacies.length!==manifest.candidateCount||!Array.isArray(shard.rows)||
   !Array.isArray(shard.elections)||!['mayor','council','township'].every(office=>shard.elections.some(e=>e.office===office&&e.election_id==='2026-'+office&&e.year===2026)))fail('资料格式或数量不符');
  const districts=new Map(directory.districts.map(d=>[d.id,d])),candidates=new Map(directory.candidates.map(c=>[c.id,c]));
  if(districts.size!==directory.districts.length||candidates.size!==directory.candidates.length)fail('名册稳定ID重复');
  const text=v=>String(v??''),name=c=>text(c.nameSimplified||c.name||c.nameOriginal),party=c=>text(c.party||'无党籍');
  const shortTown=d=>text(d.town||(text(d.name||d.county).startsWith(text(d.county))?text(d.name||d.county).slice(text(d.county).length):d.name||d.county));
  const contests=new Map(),results=new Map(),totals=new Map(),winners=new Map(),ballots=new Map();
  for(const c of shard.contests){
   const d=districts.get(c.contest_id);
   if(!d||contests.has(c.contest_id)||c.election_id!=='2026-'+d.type||c.seats!==(Number(d.seats)||1)||text(c.county_name)!==text(d.county)||identity(c.electorate)!==identity(d.electorate)||text(c.district_name)!==(d.type==='township'?shortTown(d):text(d.name||d.county)))fail('选区、县市或票种不符或重复');
   contests.set(c.contest_id,c);
  }
  for(const c of shard.candidacies){
   const ref=candidates.get(c.candidate_id),did=c.contest_id;
   if(!ref||results.has(c.candidate_id)||ref.districtId!==did||!contests.has(did)||String(ref.number)!==String(c.ballot_number)||!Number.isSafeInteger(Number(c.ballot_number))||Number(c.ballot_number)<=0||text(c.candidate_name)!==name(ref)||text(c.party_name)!==party(ref)||
    !Number.isSafeInteger(c.votes)||c.votes<0||typeof c.elected_official!=='boolean')fail('候选人身份、号次、得票或当选标记不符');
   const ballot=did+'|'+c.ballot_number;if(ballots.has(ballot))fail('重复号次');ballots.set(ballot,true);
   results.set(c.candidate_id,c);totals.set(did,(totals.get(did)||0)+c.votes);winners.set(did,(winners.get(did)||0)+Number(c.elected_official));
  }
  for(const [id,c] of contests){
   const total=totals.get(id);
   if(!Number.isSafeInteger(total)||winners.get(id)!==c.seats||c.valid_votes!==null&&c.valid_votes!==undefined&&c.valid_votes!==total)fail('选区票数或席次不一致');
   for(const value of [c.registered_voters,c.ballots_cast,c.invalid_votes])if(value!=null&&(!Number.isSafeInteger(value)||value<0))fail('投票统计无效');
   if(c.ballots_cast!=null&&(c.ballots_cast<total||c.registered_voters!=null&&c.ballots_cast>c.registered_voters||c.invalid_votes!=null&&c.ballots_cast!==total+c.invalid_votes))fail('投票统计未对账');
   if(c.registered_voters!=null&&total>c.registered_voters)fail('有效票超过选举人数');
  }
  if(shard.provenance?.winnerNotices!==undefined)validateWinnerNotices2026(shard.provenance.winnerNotices,contests,results,winners,fail,shard.provenance);
  if(shard.countyElectorateProfiles!==undefined){
   if(!Array.isArray(shard.countyElectorateProfiles))fail('县市选举人数格式错误');
   const seen=new Set();
   for(const p of shard.countyElectorateProfiles){
    const cs=shard.contests.filter(c=>c.election_id==='2026-'+p.office&&c.county_id===p.county_id);
    const key=p.office+'|'+p.county_id;
    const known=cs.filter(c=>Number.isInteger(c.registered_voters)),sum=known.reduce((a,c)=>a+c.registered_voters,0);
    if(!['township','council'].includes(p.office)||seen.has(key)||!cs.length||p.county!==cs[0].county_name||p.contest_count!==cs.length||![p.registered_voters,p.male,p.female].every(v=>Number.isSafeInteger(v)&&v>=0)||p.male+p.female!==p.registered_voters||sum>p.registered_voters||known.length===cs.length&&sum!==p.registered_voters)fail('县市选举人数未对账');
    seen.add(key);
   }
   for(const office of ['township','council']){
    const expected=new Set(shard.contests.filter(c=>c.election_id==='2026-'+office).map(c=>office+'|'+c.county_id));
    const supplied=[...seen].filter(k=>k.startsWith(office+'|'));
    if((office==='township'||supplied.length)&& (supplied.length!==expected.size||supplied.some(k=>!expected.has(k))))fail('县市选举人数覆盖不全');
   }
  }
  const primary=new Set(),towns=new Map();
  for(const row of shard.rows){
   const ref=candidates.get(row.candidateId),c=results.get(row.candidateId);
   if(!ref||!c||row.type!==ref.type||String(row.number)!==String(c.ballot_number)||row.elected!==c.elected_official||!Number.isSafeInteger(row.votes)||row.votes<0)fail('地图记录与候选人结果不一致');
   const district=districts.get(ref.districtId);
   if(text(row.county)!==text(district.county)||text(row.name)!==name(ref)||text(row.party)!==party(ref)||identity(row.electorate)!==identity(district.electorate)||ref.type==='council'&&text(row.district)!==text(district.name||district.county)||ref.type==='township'&&text(row.town)!==shortTown(district))fail('地图地区、姓名、政党或票种与名册不一致');
   const level={mayor:'county',council:'district',township:'town'}[ref.type];
   if(row.level===level){if(primary.has(row.candidateId)||row.votes!==c.votes)fail('选区地图记录重复或票数不同');primary.add(row.candidateId)}
   else if(row.level==='town'&&ref.type!=='township'&&row.town){
    const group=towns.get(row.candidateId)||new Map();if(group.has(row.town))fail('重复乡镇得票');group.set(row.town,row.votes);towns.set(row.candidateId,group);
   }else fail('地图层级无效');
  }
  if(primary.size!==results.size)fail('缺少选区地图记录');
  for(const [id,group] of towns){if([...group.values()].reduce((a,b)=>a+b,0)!==results.get(id).votes)fail('乡镇得票与选区总票不符')}
  for(const d of districts.values()){
   const members=d.candidateIds||[],provided=members.filter(id=>towns.has(id));
   if(provided.length&&provided.length!==members.length)fail('乡镇得票覆盖不完整');
   if(provided.length){const first=towns.get(provided[0]);if(provided.some(id=>towns.get(id).size!==first.size||[...first.keys()].some(t=>!towns.get(id).has(t))))fail('候选人乡镇范围不一致')}
  }
  const profiles=new Set();
  if(shard.townProfiles!==undefined&&!Array.isArray(shard.townProfiles))fail('乡镇投票统计格式错误');
  for(const p of shard.townProfiles||[]){
   const key=text(p.county)+'|'+text(p.town),d=[...districts.values()].find(d=>d.type==='mayor'&&text(d.county).replaceAll('臺','台')===text(p.county).replaceAll('臺','台'));
   if(!d||!p.town||p.office!=='mayor'||profiles.has(key))fail('乡镇投票统计范围错误或重复');
   profiles.add(key);
   const values=[p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes];
   if(p.profile_status==='registered_and_valid_only'){
    const reported=p.source_kind==='reported_election_commission_electorate_pending_original';
    const nonnegative=v=>Number.isSafeInteger(v)&&v>=0;
    const stationPartial=p.source_kind==='official_station_electorate_partial_transcription';
    const yilanRanges={'壮围乡':[252,275],'员山乡':[276,309],'冬山乡':[310,356],'五结乡':[357,395],'三星乡':[396,419],'大同乡':[420,429],'南澳乡':[430,436]};
    const range=yilanRanges[p.town];
    const stationOk=d.id==='mayor:10002'&&p.source_url==='https://web.cec.gov.tw/api/file/afd839fc-6d2f-492a-b69d-c88c20afbdf7.pdf'&&p.registered_voters_male===null&&p.registered_voters_female===null&&range&&p.station_first===range[0]&&p.station_last===range[1]&&p.station_count===range[1]-range[0]+1;
    const sourceOk=stationPartial?stationOk:reported?d.id==='mayor:09007'&&p.source_url==='https://www.matsu-news.gov.tw/news/article/246433'&&p.registered_voters_male===null&&p.registered_voters_female===null:nonnegative(p.registered_voters_male)&&nonnegative(p.registered_voters_female)&&p.registered_voters_male+p.registered_voters_female===p.registered_voters&&typeof p.source_url==='string'&&['https://web.cec.gov.tw/','https://w3fs.tainan.gov.tw/'].some(prefix=>p.source_url.startsWith(prefix));
    if(![p.registered_voters,p.valid_votes].every(nonnegative)||p.valid_votes>p.registered_voters||p.ballots_cast!==null||p.invalid_votes!==null||!sourceOk)fail('乡镇部分统计未对账');
    if(reported){
     const group=shard.townProfiles.filter(q=>q.county===p.county&&q.source_kind===p.source_kind);
     if(group.length!==4||group.some(q=>!nonnegative(q.registered_voters))||group.reduce((a,q)=>a+q.registered_voters,0)!==contests.get(d.id).registered_voters||group.some(q=>!towns.get(d.candidateIds[0])?.has(q.town))||towns.get(d.candidateIds[0])?.size!==4)fail('转述选举人数未与全县对账');
    }
   }else if(values.some(v=>!Number.isSafeInteger(v)||v<0)||p.ballots_cast>p.registered_voters||p.valid_votes+p.invalid_votes!==p.ballots_cast)fail('乡镇投票统计未对账');
   const votes=d.candidateIds.map(id=>towns.get(id)?.get(p.town));
   if(!votes.length||votes.some(v=>v===undefined)||votes.reduce((a,b)=>a+b,0)!==p.valid_votes)fail('乡镇有效票与候选人明细不一致');
  }
  return shard;
 }
 async function decodeOfficial2026(bytes,manifest,directory,cryptoApi){
  if(!official2026Manifest(manifest,directory))throw Error('2026发布清单无效');
  if(!cryptoApi?.subtle)throw Error('当前浏览器无法验证正式结果校验值，请使用 HTTPS');
  const hash=await cryptoApi.subtle.digest('SHA-256',bytes);
  const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  if(hex!==manifest.sha256.toLowerCase())throw Error('2026正式结果文件校验值不一致，请重新载入');
  return validateOfficial2026(JSON.parse(new TextDecoder().decode(bytes)),manifest,directory);
 }
 // Vote share is always based on votes, never the count of leading areas or seats.
 function resultLegendShare(rows,entry,{ballotLabels=null}={}){
  const groups=new Map();
  for(const r of rows||[]){
   if(!Number.isFinite(r.votes)||r.votes<0)continue;
   const key=ballotLabels?(r.electorate||''):'';
   if(!groups.has(key))groups.set(key,{total:0,votes:0,participated:false});
   const g=groups.get(key);g.total+=r.votes;
   if(r.party===entry.party&&(!entry.name||r.name===entry.name&&(entry.number==null||String(r.number)===String(entry.number)))){g.votes+=r.votes;g.participated=true;}
  }
  const parts=[...groups].filter(([,g])=>g.total>0).map(([key,g])=>(ballotLabels?(ballotLabels[key]||key)+' ':'')+(ballotLabels&&!g.participated?'—':(100*g.votes/g.total).toFixed(2)+'%'));
  return parts.length?parts.join('／'):'得票率暂无资料';
 }
 // A candidate legend is one vote denominator, not a ranking of seats or leading areas.
 function candidateLegendOrder(entries,rows){
  const voteKey=r=>JSON.stringify([r.party,r.name,String(r.number??'')]);
  const totals=new Map();
  for(const r of rows||[]){
   const key=voteKey(r),old=totals.get(key)||{votes:0,known:true};
   if(!Number.isFinite(r.votes)||r.votes<0)old.known=false;else old.votes+=r.votes;
   totals.set(key,old);
  }
  const votes=e=>{const t=totals.get(voteKey(e));return t?.known?t.votes:-1};
  const ballot=e=>e.number!=null&&String(e.number).trim()!==''&&Number.isFinite(Number(e.number))?Number(e.number):Infinity;
  return [...entries].sort((a,b)=>votes(b)-votes(a)||ballot(a)-ballot(b)||String(a.name||'').localeCompare(String(b.name||''),'zh-CN'));
 }
 // Assign each recorded valid vote once. Keep unlisted parties in the denominator.
 function voteLegendComposition(rows,entries){
  const segments=entries.map(e=>({entry:e,votes:0}));let total=0;const residual=new Map();
  for(const r of rows||[]){
   if(!Number.isFinite(r.votes)||r.votes<0)continue;
   total+=r.votes;
   const match=e=>e.party===r.party&&(!e.name||e.name===r.name&&(e.number==null||String(e.number)===String(r.number)));
   const segment=segments.find(s=>s.entry.name&&match(s.entry))||segments.find(s=>!s.entry.name&&match(s.entry));
   if(segment)segment.votes+=r.votes;else {const party=archiveParty(r.party),kind=!party?'unknown':party==='无党籍'?'independent':'other';residual.set(kind,(residual.get(kind)||0)+r.votes);}
  }
  if(!total)return [];
  for(const [kind,votes] of residual)if(votes)segments.push({entry:null,kind,votes});
  return segments.filter(s=>s.votes>0).map(s=>({...s,share:100*s.votes/total}))
   // Keep remainder categories after the ordered parties, with other parties last.
   .sort((a,b)=>Number(!a.entry)-Number(!b.entry)||(a.entry&&b.entry?(entries.every(e=>e.name)?b.votes-a.votes||entries.indexOf(a.entry)-entries.indexOf(b.entry):compareChartParties(a.entry.party,b.entry.party)||b.votes-a.votes):['independent','unknown','other'].indexOf(a.kind)-['independent','unknown','other'].indexOf(b.kind)));
 }
 function voteLegendRemainders(segments){
  return segments.filter(s=>!s.entry).map(s=>({...s,label:s.kind==='independent'?'无党籍':s.kind==='unknown'?'政党待核':'其他政党',color:s.kind==='independent'?'#000000':s.kind==='unknown'?'#87988e':'#b4bcb8',text:(s.kind==='independent'?'无党籍':s.kind==='unknown'?'政党待核':'其他政党')+'（'+s.share.toFixed(2)+'%）'}));
 }
 function resultLegendLabel(entry,share,unit=''){
  const name=entry.name?entry.name+'｜'+entry.party:entry.party;
  return name+(unit&&entry.count>0?'（'+entry.count+unit+'）':'')+'（'+share+'）';
 }
function parliamentPoints(total){
 if(!Number.isSafeInteger(total)||total<=0)return [];
 const rows=Math.max(1,Math.ceil(Math.sqrt(total/5))),inner=rows===1?1:0.36,step=(1-inner)/Math.max(1,rows-1);
 const radii=Array.from({length:rows},(_,i)=>inner+i*step);
 const weights=radii.map(r=>Math.PI*r),sum=weights.reduce((a,b)=>a+b,0);
 const ideal=weights.map(w=>w/sum*total),counts=ideal.map(Math.floor);
 let remainder=total-counts.reduce((a,b)=>a+b,0);
 for(const i of ideal.map((v,i)=>i).sort((a,b)=>(ideal[b]-counts[b])-(ideal[a]-counts[a])))if(remainder-->0)counts[i]++;
 const pts=[];
 for(let i=0;i<rows;i++)for(let j=0;j<counts[i];j++){
  const angle=counts[i]===1?Math.PI/2:Math.PI-(j+.5)/counts[i]*Math.PI,r=radii[i];
  pts.push({x:r*Math.cos(angle),y:-r*Math.sin(angle),angle,r,row:i});
 }
 return pts.sort((a,b)=>b.angle-a.angle||a.r-b.r);
}
// Shared display order for political composition charts; never changes electoral data.
function partyChartRank(value){
 const p=String(value??'').trim().replace(/[“”"'「」『』]/g,'').replaceAll('臺','台').replaceAll('灣','湾').replaceAll('國','国').replaceAll('黨','党').replaceAll('團','团').replaceAll('結','结').replaceAll('聯','联').replaceAll('親','亲').replaceAll('進','进').replaceAll('無','无').replaceAll('綠','绿').replaceAll('時','时').replaceAll('眾','众').replaceAll('會','会').replaceAll('動','动').replaceAll('獨','独').replaceAll('邊','边').replaceAll('聯','联').replaceAll('署','署').replaceAll('連','连').replaceAll('歐','欧').replaceAll('參','参').replaceAll('灣','湾').replace(/\s+/g,'').toLowerCase();
 // Display convention only, not a claim of a permanent coalition or ideology.
 const groups=[
  [0,['民主进步党','民进党','dpp','green']],
  [10,['台湾团结联盟','台联党','台联','tsu','台湾团结联盟（台联党）','台湾团结联盟(台联党)']],
  [11,['台湾基进','基进党','台湾基进党','tsp']],
  [12,['时代力量','npp','tnpp']],
  [13,['社会民主党','社民党','sdp']],
  [14,['台湾绿党','绿党','gpt','绿色本土清新党']],
  [15,['一边一国行动党','tapa','台湾独立党','tip','建国党','twip','自由台湾党','ftp']],
  [30,['无','无党籍','无党派','连署','nonp','gray','未经政党推荐','无党籍及未经政党推荐','无党籍（连署）','无党籍(连署)']],
  [40,['台湾民众党','民众党','tpp','aqua']],
  [41,['亲民党','pfp']],
  [42,['新党','np']],
  [50,['中国国民党','国民党','kmt','blue']]
 ];
 for(const [rank,aliases] of groups)if(aliases.includes(p))return rank;
 if(/^无党籍(?:（|\()/.test(p))return 30;
 return 25;
}
function compareChartParties(a,b){return partyChartRank(a)-partyChartRank(b)||String(a??'').localeCompare(String(b??''),'zh-CN')}
function parliamentOrder(parties){
 return [...parties].sort((a,b)=>compareChartParties(a[0],b[0])||b[1]-a[1]);
}

 function seatLegendOrder(entries){
  const rate=e=>typeof e.share==='string'&&/^\d+(?:\.\d+)?%$/.test(e.share)?parseFloat(e.share):-1;
  return [...entries].sort((a,b)=>b.count-a.count||rate(b)-rate(a)||String(a.party).localeCompare(String(b.party),'zh-CN')||String(a.name||'').localeCompare(String(b.name||''),'zh-CN'));
 }
 // The seat dots, captions and composition bar occupy disjoint vertical bands.
 function seatLegendGeometry({x=0,y=0,width,height,font}){
  const radius=Math.max(1,Math.min(width*.40,height-font*3.8-12)),cx=x+width/2,cy=y+radius+4;
  return {radius,cx,cy,totalY:cy+font*1.35,barX:x+width*.12,barW:width*.76,barY:y+height-font*.85,barH:font*.60,majorityY:cy+font*2.45};
 }
 function seatLegendSummary(entries,expected){
  const known=entries.reduce((n,e)=>n+(Number.isSafeInteger(e.count)&&e.count>0?e.count:0),0);
  const complete=Number.isSafeInteger(expected)&&expected>0&&known===expected;
  return {known,complete,majority:complete?Math.floor(expected/2)+1:null};
 }
const LEGISLATIVE_TOTALS={1992:161,1995:164,1998:225,2001:225,2004:225,2008:113,2012:113,2016:113,2020:113,2024:113};
function allLegislativeSeats(snapshot,listModel,normalize=String){
 const year=snapshot.year,expected=LEGISLATIVE_TOTALS[year],ids=new Set((snapshot.elections||[]).filter(e=>e.office==='legislative').map(e=>e.election_id));
 const direct=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&['regional','plains','mountain','indigenous'].includes(identity(c.electorate))),contests=new Set(direct.map(c=>c.contest_id)),rows=new Map();
 for(const c of snapshot.candidacies||[]){if(!contests.has(c.contest_id))continue;if(!rows.has(c.contest_id))rows.set(c.contest_id,[]);rows.get(c.contest_id).push(c)}
 const incomplete=reason=>({year,label:String(year),complete:false,reason,parties:{},values:{},total:null});
 if(!seatCoverage(direct.map(c=>contestSeatBlock(c,rows.get(c.contest_id)||[])),{requireParty:true}).complete)return incomplete('区域或少数民族选区的应选席次、当选状态或推荐政党未逐区核对');
 const parties=Object.create(null),add=(party,n)=>{const k=partyIdentity(historicalParty(party,normalize));parties[k]=(parties[k]||0)+n};
 const seen=new Set();
 for(const c of snapshot.candidacies||[]){if(!contests.has(c.contest_id)||c.elected_official!==true)continue;const k=c.candidacy_id||[c.contest_id,c.ballot_number,c.candidate_name].join('|');if(seen.has(k))continue;seen.add(k);add(c.party_name,1)}
 if(!listModel?.matchesOfficial||!expected)return{year,label:String(year),complete:false,reason:'不分区及侨选席次尚未通过核对',parties:{},values:{},total:null};
 for(const p of listModel.parties||[])if(Number.isInteger(p.seats)&&p.seats>0){if(historicalParty(p.party,normalize)==='政党资料缺失')return incomplete('名单当选政党待核');add(p.party,p.seats);}
 const total=Object.values(parties).reduce((n,v)=>n+v,0);
 if(total!==expected)return{year,label:String(year),complete:false,reason:'已核验席次 '+total+' / 法定总席次 '+expected+'，暂不绘制不完整构成',parties:{},values:{},total:null};
 return{year,label:String(year),complete:true,reason:'',parties,values:{},total};
}

 // Actual electoral grain, independent of the geometry used to display it.
 function leadingAreaUnit(level,split=false){
  if(level==='town')return split?'个乡镇市区分选区':'个乡镇市区';
  if(level==='district')return '个选区';
  return '个县市';
 }
 // Count electoral reporting units, never background polygons or candidates.
 function panelScopeCount(records,{level='county',electorate='',county='',normalize=String,splitJoint=false}={}){
  const keys=new Set(),clean=v=>normalize(String(v??'')).trim();
  for(const r of records||[]){
   if(electorate&&identity(r.electorate||r.ballot)!==electorate)continue;
   const name=clean(r.county??r.county_name);
   if(!name)continue;
   const names=splitJoint&&level==='county'?name.split(/[、，,]/).map(clean).filter(Boolean):[name];
   for(const c of names){
    if(county&&c!==clean(county))continue;
    const area=level==='town'?clean(r.town):level==='district'?clean(r.district??r.district_name??r.name??r.number):'';
    if(level!=='county'&&!area)continue;
    keys.add(JSON.stringify([c,area]));
   }
  }
  return keys.size;
 }
 // Stable first-occurrence ordering; never split a reporting unit across pages.
 function groupedResultPages(rows,keyFor,limit=100,weight=()=>1){
  const groups=new Map();
  for(const row of rows){const key=keyFor(row);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)}
  const pages=[];let page=[],size=0;
  for(const group of groups.values()){
   const count=group.reduce((sum,row)=>sum+Math.max(1,weight(row)),0);
   if(page.length&&size+count>limit){pages.push(page);page=[];size=0}
   for(const row of group)page.push(row);size+=count;
  }
  if(page.length)pages.push(page);
  return pages;
 }
 const api={candidateLegendOrder,groupedResultPages,councilCategoryStatus,seatCoverage,contestSeatBlock,panelScopeCount,archiveParty,seatLegendGeometry,allLegislativeSeats,LEGISLATIVE_TOTALS,leadingAreaUnit,voteLegendComposition,voteLegendRemainders,parliamentPoints,parliamentOrder,partyChartRank,compareChartParties,seatLegendOrder,seatLegendSummary,resultLegendShare,resultLegendLabel,voteLeaders,historicalVote,historicalParty,historicalBoundaryStatus,historicalMapScopeStatus,townshipScopeStatus,townshipNoElection,partyIdentity,partyElectionLabel,official2026Label,official2026WinnerNoticeSummary,winnerNoticeVotes2026,attach2026WinnerNotices,official2026Manifest,validateOfficial2026,decodeOfficial2026,identity,districtNumber,compareResultRows,orderedCountyNames,key,sameScope,councilScope,legislativeScopeIndex,legislativeScope,csv,index,filter,contestSummary,overview,councilBadges,mergePaths};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryCore=api;
})(typeof window==='undefined'?{}:window);

