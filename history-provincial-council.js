'use strict';
/* 1994 provincial council: validated data and shared workspace adapter. */
(function(root){
const api=(function createAPI(root){
 const OFFICE='provincial-council', YEARS=Object.freeze([1994]), URL='assets/history-provincial-council-1994.json?v=20261205-schema2';
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'], safe=n=>Number.isSafeInteger(n)&&n>=0, sum=(a,f)=>a.reduce((n,x)=>n+f(x),0), key=(c,t)=>JSON.stringify([c,t]);
 function validate(d){
  const e=[], fail=s=>e.push(s);
  if(!d||d.schemaVersion!==2||d.office!==OFFICE||d.year!==1994)return ['省议员资料版本、类别或年份错误'];
  const {elections,contests,candidacies,rows,townProfiles}=d;
  if(![elections,contests,candidacies,rows,townProfiles].every(Array.isArray))return ['缺少必要数据表'];
  const expected={regional:[21,166,75],plains:[2,5,2],mountain:[1,5,2]};
  const em=new Map(elections.map(x=>[x.election_id,x])),cm=new Map(contests.map(x=>[x.contest_id,x])),am=new Map(candidacies.map(x=>[x.candidacy_id,x]));
  if(em.size!==3||elections.length!==3||elections.some(x=>x.office!==OFFICE||x.year!==1994||x.election_date!=='1994-12-03'||!Object.hasOwn(expected,x.electorate))||new Set(elections.map(x=>x.electorate)).size!==3)fail('选举目录错误');
  if(cm.size!==24||contests.length!==24||am.size!==176||candidacies.length!==176||rows.length!==3344||townProfiles.length!==336)fail('数据覆盖数错误');
  const checkStats=(p,k)=>{if(fields.some(f=>!safe(p[f]))||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters)fail('投票统计错误：'+k)};
  const groups=new Map(),districtRows=new Map(),townRows=new Map(),towns=new Map();
  for(const c of contests){
   const el=em.get(c.election_id);
   if(!el||el.electorate!==c.electorate||c.election_date!=='1994-12-03'||!safe(c.seats)||c.seats===0||!c.county_name||!c.district_name)fail('选区字段错误：'+c.contest_id);
   checkStats(c,c.contest_id);
  }
  for(const a of candidacies){
   const c=cm.get(a.contest_id), g=groups.get(a.contest_id)||[];
   if(!c||!a.candidate_name||!a.party_name||!a.ballot_number||!safe(a.votes)||!['男','女'].includes(a.gender)||typeof a.incumbent_at_election!=='boolean'||typeof a.elected_official!=='boolean'||!Number.isFinite(a.vote_share)||!c.valid_votes||Math.abs(a.vote_share-a.votes/c.valid_votes*100)>1e-6||g.some(b=>b.ballot_number===a.ballot_number))fail('候选人字段错误：'+a.candidacy_id);
   g.push(a);groups.set(a.contest_id,g);
  }
  for(const p of townProfiles){
   const c=cm.get(p.contest_id),k=key(p.contest_id,p.town);
   if(!c||c.electorate!=='regional'||p.electorate!=='regional'||p.office!==OFFICE||p.year!==1994||p.county!==c.county_name||p.district!==c.district_name||!p.town||towns.has(k))fail('乡镇范围错误：'+k);
   checkStats(p,k);towns.set(k,p);
  }
  for(const r of rows){
   const c=cm.get(r.contest_id),a=am.get(r.candidacy_id),k=key(r.contest_id,r.town);
   if(!c||!a||a.contest_id!==r.contest_id||r.type!==OFFICE||r.electorate!==c.electorate||r.county!==c.county_name||r.district!==c.district_name||r.number!==a.ballot_number||r.name!==a.candidate_name||r.party!==a.party_name||r.gender!==a.gender||r.incumbent!==a.incumbent_at_election||r.elected!==a.elected_official||!safe(r.votes)){fail('得票记录错误：'+r.candidacy_id);continue}
   if(r.level==='district'&&!r.town){if(districtRows.has(a.candidacy_id)||r.votes!==a.votes)fail('选区票错误：'+a.candidacy_id);districtRows.set(a.candidacy_id,r.votes)}
   else if(r.level==='town'&&towns.has(k)&&c.electorate==='regional'){const g=townRows.get(k)||new Map();if(g.has(a.candidacy_id))fail('重复乡镇票：'+k);g.set(a.candidacy_id,r.votes);townRows.set(k,g)}
   else fail('无依据的地方得票：'+k);
  }
  for(const c of contests){
   const g=groups.get(c.contest_id)||[], ps=townProfiles.filter(p=>p.contest_id===c.contest_id);
   if(sum(g,a=>a.votes)!==c.valid_votes||g.filter(a=>a.elected_official).length!==c.seats||g.some(a=>!districtRows.has(a.candidacy_id)))fail('选区有效票或席次错误：'+c.contest_id);
   if(c.electorate==='regional'){
    if(!ps.length||fields.some(f=>sum(ps,p=>p[f])!==c[f]))fail('乡镇统计未闭合：'+c.contest_id);
    for(const p of ps){const rs=townRows.get(key(c.contest_id,p.town));if(!rs||rs.size!==g.length||g.some(a=>!rs.has(a.candidacy_id))||sum([...rs.values()],v=>v)!==p.valid_votes)fail('乡镇票未闭合：'+p.town)}
    for(const a of g)if(sum(ps,p=>townRows.get(key(c.contest_id,p.town))?.get(a.candidacy_id)??-1)!==a.votes)fail('候选人逐级票未闭合：'+a.candidacy_id);
   }else if(ps.length)fail('少数民族乡镇数据未获证实');
  }
  for(const [type,[nc,na,ns]] of Object.entries(expected)){const cs=contests.filter(c=>c.electorate===type);if(cs.length!==nc||sum(cs,c=>groups.get(c.contest_id)?.length||0)!==na||sum(cs,c=>c.seats)!==ns)fail('票种覆盖错误：'+type)}
  return e;
 }

 // The original mirror stays immutable. Effective data are produced by explicit, fail-closed adjudications.
 const ADJUDICATION_URL='assets/history-provincial-council-1994-adjudications.json?v=20261227-continuity-incumbency-v1';
 function adjudicate(d,proof){
  const fail=()=>{throw Error('1994省议员原件纠错档案不符')};
  const ds=proof?.decisions,local=proof?.localReporting,cells=local?.cells,groups=local?.groups;
  if(validate(d).length||proof?.schemaVersion!==1||proof.year!==1994||proof.office!==OFFICE||ds?.length!==7||new Set(ds.map(x=>x.id+'|'+x.field)).size!==7||ds.filter(x=>x.field==='gender').length!==2||ds.filter(x=>x.field==='incumbent_at_election').length!==5||local?.county!=='新竹市'||cells?.length!==21||groups?.length!==2)fail();
  const expected=new Map([['01|007:4','gender'],['01|013:7','gender'],['01|013:2','incumbent_at_election'],['01|004:5','incumbent_at_election'],['01|011:10','incumbent_at_election'],['01|017:7','incumbent_at_election'],['01|019:7','incumbent_at_election']]);
  const changes=new Map();
  for(const x of ds){
   const a=d.candidacies.find(c=>c.candidacy_id===x.id),suffix=x.id.replace('provincial-council:1994:regional:','');
   if(!a||a.candidate_name_official!==x.name||expected.get(suffix)!==x.field||a[x.field]!==x.oldValue||x.field==='gender'&&(x.oldValue!=='男'||x.newValue!=='女')||x.field==='incumbent_at_election'&&(x.oldValue!==false||x.newValue!==true)||typeof x.observation!=='string'||!x.source.startsWith('https://bulletin.cec.gov.tw/')||!(/^[a-f0-9]{64}$/).test(x.sha256)||x.page!==1)fail();
   changes.set(x.id,x);
  }
  const candidacies=d.candidacies.map(a=>{const x=changes.get(a.candidacy_id);if(!x)return a;return {...a,[x.field]:x.newValue,...(x.field==='gender'?{gender_source_variant:x.oldValue,gender_verification:'original-bulletin-adjudicated'}:{incumbent_source_variant:x.oldValue,incumbent_verification:'original-bulletin-adjudicated'}),identity_adjudication_source:x.source};});
  const rows=d.rows.map(r=>{const x=changes.get(r.candidacy_id);if(!x)return r;return {...r,...(x.field==='gender'?{gender:x.newValue,gender_source_variant:x.oldValue,gender_verification:'original-bulletin-adjudicated'}:{incumbent:x.newValue,incumbent_source_variant:x.oldValue,incumbent_verification:'original-bulletin-adjudicated'})};});
  const regional=candidacies.filter(c=>c.contest_id.includes(':regional:'));
  if(regional.filter(c=>c.gender==='女').length!==31||regional.filter(c=>c.gender==='女'&&c.elected_official).length!==16||candidacies.filter(c=>c.incumbent_at_election===true).length!==39)fail();
  const townKey=t=>String(t).replaceAll('區','区').replaceAll('東','东'),towns=d.townProfiles.filter(p=>p.contest_id==='provincial-council:1994:regional:01|018').map(p=>townKey(p.town));
  const cellKey=x=>[x.ballot,townKey(x.town),x.number].join('|');
  if(towns.length!==3||new Set(cells.map(cellKey)).size!==21||cells.filter(x=>x.votes===0&&x.zeroStatus==='printed_zero').length!==1)fail();
  for(const [i,g] of groups.entries()){
   const code=['plains-north','mountain'][i],id='provincial-council:1994:'+['plains','mountain'][i]+':'+code,cs=candidacies.filter(c=>c.contest_id===id).sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number)),xs=cells.filter(c=>c.ballot===code);
   if(g.ballot_code!==code||g.reporting_geography!=='新竹市'||g.geography_role!=='local_reporting_not_legal_district'||g.reporting_towns?.length!==3||xs.length!==cs.length*3||g.valid_votes_derived_from_candidates!==[173,131][i]||['registered_voters','ballots_cast','invalid_votes'].some(k=>g[k]!==null))fail();
   for(const x of xs){const c=cs.find(c=>Number(c.ballot_number)===x.number),src=local.sources?.[x.sourceKey];if(!c||c.candidate_name_official!==x.name||x.county!=='新竹市'||!towns.includes(townKey(x.town))||!safe(x.votes)||x.votes>c.votes||x.page!==874||!src||!(/^[a-f0-9]{64}$/).test(src.sha256)||x.zeroStatus!==(x.votes===0?'printed_zero':'nonzero'))fail();}
   if(cs.some((c,j)=>sum(xs.filter(x=>x.number===Number(c.ballot_number)),x=>x.votes)!==g.votes_city_printed[j]||g.votes_city_printed[j]>c.votes)||sum(xs,x=>x.votes)!==g.valid_votes_derived_from_candidates)fail();
   for(const t of g.reporting_towns)if(!towns.includes(townKey(t.town))||sum(xs.filter(x=>townKey(x.town)===townKey(t.town)),x=>x.votes)!==t.valid_votes_derived||['registered_voters','ballots_cast','invalid_votes'].some(k=>t[k]!==null))fail();
  }
  const effective={...d,candidacies,rows,identityAdjudications:ds,localMinorityReporting:local};
  if(validate(effective).length)fail();return adjudicateContinuity(adjudicateRegionalNames(adjudicateNames(effective,proof.nameCorrections),proof.regionalNameCorrections),proof.continuityDecisions);
 }


 function adjudicateContinuity(d,proof){
  if(proof==null)return d;
  const fail=()=>{throw Error('1994省议员连续任职裁定档案不符')},expected=[{"id":"provincial-council:1994:regional:01|020:1","name":"黃永欽","votes":49361,"rows":3,"oldValue":false,"newValue":true,"field":"incumbent_at_election","pollingDate":"1994-12-03","source":"https://www.president.gov.tw/Page/294/33697","sha256":"58903eeeb1d315c13b039ceb50d7e4a3f0190863609d75da4e8423bdb88bdefd","bytes":30907,"sourceDate":"1999-01-20","locator":"總統府公報6255號明令褒揚：黃永欽，明載五屆連任","continuity":"第6至第10屆連任（1977選舉起，1994第五次當選）","corroboratingSource":"https://pr.ntnu.edu.tw/ntnunews/index.php?id=5045&mode=data&type_id=73","corroboratingSource2":"https://ah.lib.nccu.edu.tw/bitstream/140.119/137987/1/302.pdf#page=42","evidence":"reports/research-handoffs/20261227-provincial1994-two-continuity-adjudications.json"},{"id":"provincial-council:1994:regional:01|021:1","name":"蔡介雄","votes":68812,"rows":8,"oldValue":false,"newValue":true,"field":"incumbent_at_election","pollingDate":"1994-12-03","source":"https://news.cts.com.tw/cts/general/199707/199707100005644.html","sha256":"c045b5b6ea005d2c3d8eb089bd591ebc367de9dfaf0e5c43bbba7d132f4a325b","bytes":146789,"sourceDate":"1997-07-10","locator":"華視逝世同期新聞：七屆連任，當時任內","continuity":"第4至第10屆連續任職（省諮議會史料彙編明載任期從未間斷）","corroboratingSource":"https://taiwanebook.ncl.edu.tw/pdfjs/web/viewer.html?file=%2FebkFiles%2FGOV-9910002561%2FGOV-9910002561.PDF&r2l=false","corroboratingSource2":"https://collections.nmth.gov.tw/CollectionContent.aspx?RNO=2006.002.1478&a=132","evidence":"reports/research-handoffs/20261227-provincial1994-two-continuity-adjudications.json"}];
  if(JSON.stringify(proof)!==JSON.stringify(expected)||proof.length!==2||new Set(proof.map(x=>x.id)).size!==2)fail();
  const changes=new Map();
  for(const x of proof){const c=d.candidacies.find(a=>a.candidacy_id===x.id),rs=d.rows.filter(r=>r.candidacy_id===x.id);
   if(!c||c.candidate_name!==x.name||c.candidate_name_official!==x.name||c.ballot_number!=='1'||c.votes!==x.votes||c.incumbent_at_election!==false||c.elected_official!==true||rs.length!==x.rows||rs.some(r=>r.name!==x.name||r.number!=='1'||r.incumbent!==false||r.elected!==true))fail();
   changes.set(x.id,x);
  }
  const candidacies=d.candidacies.map(a=>{const x=changes.get(a.candidacy_id);return x?{...a,incumbent_at_election:true,incumbent_source_variant:false,incumbent_verification:'continuous-service-adjudicated',identity_adjudication_source:x.source}:a});
  const rows=d.rows.map(r=>changes.has(r.candidacy_id)?{...r,incumbent:true,incumbent_source_variant:false,incumbent_verification:'continuous-service-adjudicated'}:r);
  const effective={...d,candidacies,rows,continuityAdjudications:proof};
  if(validate(effective).length||candidacies.filter(c=>c.incumbent_at_election===true).length!==41)fail();return effective;
 }
 // Name corrections apply atomically to the effective dataset; keep raw mirror unchanged.
 function adjudicateNames(d,proof){
  const fail=()=>{throw Error('1994省议员姓名原件纠错档案不符')};
  const expected=[['6',78529,'周鍚瑋','周錫瑋'],['13',90018,'林鍚耀','林錫耀']];
  if(proof?.researchPR!==343||proof.researchHead!=='3a9081028c74eb7e972dcec5f3827f1b0899f979'||proof.noticeSha256!=='0e9b62d82b5fe48eb78ebf34ae6d508f6fbdd2f09d48a87128aff0b9bd4b470d'||proof.registrationSha256!=='6686234c1b3eca889088704ae83728392156692ca0ba914bb14bb0ad39ff6801'||proof.evidence!=='sources/history-expansion/research/1994-provincial-final-nine-rosters/atomic-name-intake.json'||proof.names?.length!==2)fail();
  const by=new Map();
  for(const [number,votes,oldName,newName] of expected){
   const id='provincial-council:1994:regional:01|001:'+number,x=proof.names.find(x=>x.id===id),c=d.candidacies.filter(c=>c.candidacy_id===id),rs=d.rows.filter(r=>r.candidacy_id===id);
   if(!x||x.ballot!==Number(number)||x.votes!==votes||x.expected!==oldName||x.value!==newName||c.length!==1||c[0].candidate_name!==oldName||c[0].candidate_name_official!==oldName||c[0].votes!==votes||c[0].ballot_number!==number||c[0].elected_official!==true||rs.length!==30||rs.filter(r=>r.level==='district').length!==1||rs.filter(r=>r.level==='town').length!==29||rs.some(r=>r.name!==oldName||r.number!==number||r.contest_id!==c[0].contest_id))fail();
   by.set(id,x);
  }
  const candidacies=d.candidacies.map(c=>{const x=by.get(c.candidacy_id);return x?{...c,candidate_name:x.value,candidate_name_official:x.value}:c});
  const rows=d.rows.map(r=>{const x=by.get(r.candidacy_id);return x?{...r,name:x.value}:r});
  const effective={...d,candidacies,rows,nameAdjudications:proof};
  if(validate(effective).length)fail();return effective;
 }
 // Preserve the older Taipei rule and the unchanged official names in the raw data.
 function adjudicateRegionalNames(d,proof){
  const fail=()=>{throw Error('1994桃园及新竹省议员姓名原件纠错档案不符')};
  const expected=[
   ["provincial-council:1994:regional:01|003:3","3",46246,"林僖模","林熺模","0894ea110b3812f0f5d6f5b2993e571905c5ae77ed0c1d49e047f87902922fa5"],
   ["provincial-council:1994:regional:01|004:1","1",1409,"李庭階","李庭堦","3c44a4839b17638759ebf79c42534e5d974fd3879005cc7bbe9cefa849abf118"]
  ];
  if(proof?.researchPR!==343||proof.researchHead!=='3a9081028c74eb7e972dcec5f3827f1b0899f979'||proof.evidence!=='reports/pr-backlog/20261219-pr343-regional-name-adjudication.json'||!Array.isArray(proof.names)||proof.names.length!==expected.length)fail();
  const names=new Map();
  for(const [id,ballot,votes,oldName,value,sha256] of expected){
   const p=proof.names.find(x=>x.id===id),cs=d.candidacies.filter(c=>c.candidacy_id===id),rows=d.rows.filter(r=>r.candidacy_id===id);
   if(!p||p.ballot!==ballot||p.votes!==votes||p.oldName!==oldName||p.value!==value||p.sha256!==sha256||p.page!==1||cs.length!==1)fail();
   const c=cs[0],district=rows.filter(r=>r.level==='district'),town=rows.filter(r=>r.level==='town');
   if(c.ballot_number!==ballot||c.votes!==votes||c.elected_official!==false||c.candidate_name!==oldName||c.candidate_name_official!==value||rows.length!==14||district.length!==1||district[0].votes!==votes||town.length!==13||sum(town,r=>r.votes)!==votes||rows.some(r=>r.number!==ballot||r.name!==oldName||r.contest_id!==c.contest_id||r.elected!==false))fail();
   names.set(id,value);
  }
  const candidacies=d.candidacies.map(c=>names.has(c.candidacy_id)?{...c,candidate_name:names.get(c.candidacy_id)}:c);
  const rows=d.rows.map(r=>names.has(r.candidacy_id)?{...r,name:names.get(r.candidacy_id)}:r);
  const effective={...d,candidacies,rows,regionalNameAdjudications:proof};
  if(validate(effective).length)fail();return effective;
 }
 let pending=null;
 async function load(year=1994,fetcher=root.fetch){
  if(Number(year)!==1994)throw Error('不支持的省议员选举年份');
  if(!pending)pending=(async()=>{const r=await fetcher(URL,{cache:'default'});if(!r.ok)throw Error('省议员资料 HTTP '+r.status);const d=await r.json();const e=validate(d);if(e.length)throw Error(e[0]);const a=await fetcher(ADJUDICATION_URL,{cache:'no-cache'});if(!a.ok)throw Error('省议员纠错档案 HTTP '+a.status);return adjudicate(d,await a.json())})().catch(e=>{pending=null;throw e});
  return pending;
 }
 function levels(electorate='regional'){return electorate==='regional'?[['district','选举区'],['county','县市'],['town','乡镇市区']]:[]}
function geometry(d,map,normalize=x=>x,mergePaths=a=>a.join(' '),shared=root.HistoryPresidential,electorate='regional'){
 if(electorate!=='regional')throw Error('少数民族选区边界尚未核实，不提供地图');
 const errors=validate(d);if(errors.length)throw Error(errors[0]);
 if(!shared?.geometry)throw Error('历史地图组件尚未载入');
 const contests=d.contests.filter(c=>c.electorate==='regional'), rows=d.rows.filter(r=>r.electorate==='regional').map(r=>({...r,county:normalize(r.county),town:normalize(r.town)}));
 const byCounty=new Map(contests.map(c=>[normalize(c.county_name),c]));
 const g=shared.geometry({...d,contests:contests.map(c=>({...c,county_name:normalize(c.county_name)})),rows},map,normalize,mergePaths);
 if(g.counties.length!==21||g.towns.length!==335||g.missing?.length||g.merges?.length!==1||new Set(g.counties.map(f=>f.county)).size!==21||g.counties.some(f=>!byCounty.has(f.county))||new Set(g.towns.map(f=>f.sourceId)).size!==335||g.towns.some(f=>!byCounty.has(f.county)))throw Error('省议员历史地图范围不完整');
 const rename=(f,level)=>({...f,id:String(f.id).replace(/^president:/,OFFICE+':'),historicalOffice:OFFICE,electorate:'regional',level,contestId:byCounty.get(f.county).contest_id});
 const counties=g.counties.map(f=>rename(f,'county')),towns=g.towns.map(f=>rename(f,'town'));
 return {...g,counties,towns,districts:counties.map(f=>({...f,id:f.id+':district',level:'district',districtName:f.county}))};
}
function townResult(d,county,town,normalize=x=>x){
 const merged=normalize(county)==='台南市'&&normalize(town)==='中区、西区（合并）';
 const names=merged?['中区','西区']:[normalize(town)];
 const c=d.contests.find(c=>c.electorate==='regional'&&normalize(c.county_name)===normalize(county));
 if(!c)return null;
 const profiles=d.townProfiles.filter(p=>p.contest_id===c.contest_id&&names.includes(normalize(p.town)));
 if(profiles.length!==names.length)return null;
 const stats=Object.fromEntries(fields.map(f=>[f,sum(profiles,p=>p[f])]));
 const votes=new Map();
 for(const r of d.rows)if(r.level==='town'&&r.contest_id===c.contest_id&&names.includes(normalize(r.town)))votes.set(r.candidacy_id,(votes.get(r.candidacy_id)||0)+r.votes);
 const candidates=d.candidacies.filter(a=>a.contest_id===c.contest_id).map(a=>({...a,contest_votes:a.votes,contest_vote_share:a.vote_share,votes:votes.get(a.candidacy_id),vote_share:stats.valid_votes?votes.get(a.candidacy_id)/stats.valid_votes*100:0})).sort((a,b)=>b.votes-a.votes||Number(a.ballot_number)-Number(b.ballot_number));
 if(candidates.some(a=>!safe(a.votes))||sum(candidates,a=>a.votes)!==stats.valid_votes)throw Error('乡镇得票不完整');
 return {county:normalize(county),town:normalize(town),contestId:c.contest_id,statistics:stats,candidates,legalSeats:c.seats,seatScope:'contest',merged,localSeatAllocation:null};
}
function coverage(d){
 const errors=validate(d);if(errors.length)throw Error(errors[0]);
 return ['regional','plains','mountain'].map(electorate=>{const cs=d.contests.filter(c=>c.electorate===electorate),ids=new Set(cs.map(c=>c.contest_id));return {electorate,contests:cs.length,candidates:d.candidacies.filter(a=>ids.has(a.contest_id)).length,seats:sum(cs,c=>c.seats),townProfiles:d.townProfiles.filter(p=>ids.has(p.contest_id)).length,validVotes:sum(cs,c=>c.valid_votes),status:electorate==='regional'?'core':'partial',missing:electorate==='regional'?[]:['分县市及乡镇得票与投票统计','当届少数民族选区边界','独立来源复核']};});
}
 const termConflictRows=[["01|001",5,"陳照郎"],["01|004",5,"邱鏡淳"],["01|011",2,"方醫良"],["01|011",9,"謝鈞惠"],["01|011",10,"謝三升"],["01|013",2,"邱茂男"],["01|013",6,"余慎"],["01|017",7,"劉文雄"],["01|019",4,"賴誠吉"],["01|019",7,"張溫鷹"],["01|020",1,"黃永欽"],["01|021",1,"蔡介雄"]];
 const termConflict=(d,r,normalize=x=>x)=>{if(['original-bulletin-adjudicated','continuous-service-adjudicated'].includes(r.incumbent_verification))return false;const c=d.contests.find(c=>c.contest_id===r.contest_id),num=Number(r.ballot_number??r.number),name=normalize(r.candidate_name??r.name);return c&&termConflictRows.some(([code,n,s])=>c.source_code===code&&n===num&&normalize(s)===name);};
function workspaceSnapshot(d,normalize=x=>x){
 const errors=validate(d);if(errors.length)throw Error(errors[0]);
 const norm=x=>normalize(String(x||'')),merged=(county,town)=>norm(county)==='台南市'&&['中区','西区'].includes(norm(town))?'中区、西区（合并）':norm(town);
 const rs=new Map();
 for(const r of d.rows){const conflict=termConflict(d,r,norm),row={...r,...(conflict?{incumbent:null,incumbent_source_variant:r.incumbent,incumbent_verification:'source-conflict'}:{}),county:norm(r.county),district:norm(r.district),town:r.level==='town'?merged(r.county,r.town):'',name:norm(r.name),party:norm(r.party)},id=JSON.stringify([row.candidacy_id,row.level,row.town]);if(rs.has(id))rs.get(id).votes+=row.votes;else rs.set(id,row);}
 const ps=new Map();for(const p of d.townProfiles){const q={...p,county:norm(p.county),district:norm(p.district),town:merged(p.county,p.town)},k=JSON.stringify([q.contest_id,q.town]);if(ps.has(k)){for(const f of fields)ps.get(k)[f]+=q[f];}else ps.set(k,q);}
 return {...d,contests:d.contests.map(c=>({...c,county_name:norm(c.county_name),district_name:norm(c.district_name)})),candidacies:d.candidacies.map(c=>({...c,...(termConflict(d,c,norm)?{incumbent_at_election:null,incumbent_source_variant:c.incumbent_at_election,incumbent_verification:'source-conflict'}:{}),candidate_name:norm(c.candidate_name),party_name:norm(c.party_name)})),rows:[...rs.values()],townProfiles:[...ps.values()],sourceConflict:'台北县选委会原表支持现有县级候选人票及投票统计；政大汇总仍差180票，不分摊差额。'};
}
function choices(d,county='',normalize=x=>x){
 const counties=d.contests.filter(c=>c.electorate==='regional').map(c=>normalize(c.county_name));
 const towns=[...new Set(d.townProfiles.filter(p=>normalize(p.county)===county).map(p=>normalize(p.town)))];
 return {counties,areas:towns.sort((a,b)=>a.localeCompare(b,'zh')).map(t=>({value:t,label:t}))};
}
function workspaceResult(indexed,selection={},normalize=x=>x,core=root.HistoryCore){
 const d=indexed?.snapshot;if(!d||d.office!==OFFICE||!core)return null;
 const scope=['all','county','town'].includes(selection.scope)?selection.scope:'all',county=selection.county||'',area=selection.area||'';
 const c=scope==='all'?null:d.contests.find(c=>c.electorate==='regional'&&normalize(c.county_name)===county);
 if(scope!=='all'&&!c)return null;
 const result=core.filter(indexed,{year:1994,office:OFFICE,electorate:'regional',countyId:c?.county_id}),base=core.overview(result),incumbency=result.candidacies.some(c=>c.incumbent_at_election===null)?{incumbentCount:null}:{};
 if(scope!=='town')return {result,overview:{...base,...incumbency,peopleNote:'仅统计区域省议员；少数民族跨县市选区另列。'+(scope==='all'||county==='台北县'?' 台北县有效票与政大汇总差180票，按现有明细显示。':'')},scope,county,area};
 const p=d.townProfiles.find(p=>p.contest_id===c.contest_id&&normalize(p.town)===area);if(!p)return null;
 const group={electorate:'regional',registeredVoters:p.registered_voters,ballotsCast:p.ballots_cast,validVotes:p.valid_votes,invalidVotes:p.invalid_votes,turnout:p.registered_voters?p.ballots_cast/p.registered_voters*100:null};
 return {result,overview:{...base,...incumbency,...group,turnoutGroups:[group],hidePeopleMetrics:true,peopleComparison:false,peopleNote:'候选人及当选席次为所属法定县市选区结果，乡镇不分配席次。'},scope,county,area,townVotesVerified:true};
}
function exportSelection(d,selection={},normalize=x=>x){
 const scope=selection.scope||'',county=selection.county||'',area=selection.area||selection.townFocus||'',level=scope==='town'||!scope&&selection.level==='town'?'town':'district';
 const rows=d.rows.filter(r=>r.level===level&&r.electorate==='regional'&&(!county||normalize(r.county)===county)&&(!area||level!=='town'||normalize(r.town)===area));
 const group=r=>[r.contest_id,r.town].join('|'),totals=new Map();for(const r of rows)totals.set(group(r),(totals.get(group(r))||0)+r.votes);
 const q=v=>'"'+String(v??'').replaceAll('"','""')+'"',out=[['年份','选举类别','县市','乡镇市区','选区类型','号次','候选人','性别','选举时现任','政党','得票数','得票率','所属法定选区当选']];
 for(const r of [...rows].sort((a,b)=>group(a).localeCompare(group(b),'zh')||b.votes-a.votes||Number(a.number)-Number(b.number)))out.push([1994,'台湾省议员',normalize(r.county),normalize(r.town),'区域',r.number,normalize(r.name),r.gender,r.incumbent===null||termConflict(d,r,normalize)?'待核':r.incumbent===true?'现任':'',normalize(r.party),r.votes,(100*r.votes/totals.get(group(r))).toFixed(4)+'%',r.elected?'是':'']);
 return '\uFEFF'+out.map(r=>r.map(q).join(',')).join('\r\n');
}
 const KH94Path='reports/history-expansion-provincial-council-1994-kaohsiung-minority-original.json';
 const KH94Source='https://web.cec.gov.tw/api/file/246c4ebe-120f-4c39-a43d-4ce7c8b563b4.pdf';
 const KH94Overview='https://web.cec.gov.tw/api/file/e9d962fc-e772-41c8-840e-6516005ecacd.pdf';
 function kaohsiung1994LocalReporting(d,archive,normalize=x=>x){
  const fail=()=>{throw Error('1994年原高雄县少数民族原表范围或汇总不符')};
  const src=archive?.sources?.countyOriginal;
  if(validate(d).length||archive.office!==OFFICE||archive.electionDate!=='1994-12-03'||archive.county!=='高雄縣'||
    src?.url!==KH94Source||src.sha256!=='cb767999939ff1a051a9feb3ea1d6072ee1360ef09c13418374d9cca0bb40633'||
    archive.minority?.length!==2)fail();
  const reg=d.contests.find(c=>c.electorate==='regional'&&normalize(c.county_name)===normalize('高雄縣'));
  const scope=new Set(d.townProfiles.filter(t=>t.contest_id===reg?.contest_id).map(r=>normalize(r.town)));
  if(scope.size!==27)fail();
  const stats=x=>Object.fromEntries(fields.map(k=>[k,x[k]]));
  const valid=x=>x&&fields.every(f=>safe(x[f]))&&x.valid_votes+x.invalid_votes===x.ballots_cast&&x.ballots_cast<=x.registered_voters;
  const groups=archive.minority.map((x,i)=>{
   const districtCode=i?'mountain':'plains-south',name=i?'山地少数民族':'平地少数民族南区',p=9+2*i;
   const contest=d.contests.find(r=>r.contest_id==='provincial-council:1994:'+(i?'mountain':'plains')+':'+districtCode);
   const official=d.candidacies.filter(r=>r.contest_id===contest?.contest_id);
   const n=i?5:3, expected=i?[22,39,209,1295,2331]:[139,40,181];
   if(!contest||x.scope!=='kaohsiung-county-only'||x.districtCode!==districtCode||x.pdfPages.join()!==[p,p+1].join()||
     official.length!==n||x.candidates.length!==n||x.towns.length!==27||!valid(x.countyStatistics)||
     fields.some(f=>x.countyStatistics[f]>contest[f]))fail();
   const candidates=x.candidates.map((c,j)=>{
    const o=official.find(r=>r.ballot_number===String(c.number));
    if(c.number!==j+1||!o||normalize(o.candidate_name)!==normalize(c.name)||c.countyVotes!==expected[j]||c.countyVotes>o.votes)fail();
    return {number:c.number,name:normalize(c.name)};
   });
   const used=new Set();
   const towns=x.towns.map((u,j)=>{
    const town=normalize(u.town);if(!scope.has(town)||used.has(town)||u.sourcePage!==p+Number(j>=13)||!valid(u.statistics)||
      u.votes?.length!==n||!u.votes.every(safe)||sum(u.votes,v=>v)!==u.statistics.valid_votes)fail();
    used.add(town);return {town,votes:u.votes.slice(),statistics:stats(u.statistics),source:KH94Source+'#page='+u.sourcePage};
   });
   if(fields.some(f=>sum(towns,t=>t.statistics[f])!==x.countyStatistics[f])||
     expected.some((v,j)=>sum(towns,t=>t.votes[j])!==v))fail();
   return {districtCode,name,candidates,towns,statistics:stats(x.countyStatistics),
     held:i?[[21,22],[40,39]].map(([countyPrint,townAggregate],k)=>({...candidates[k],countyPrint,townAggregate,source:KH94Overview+'#page=1'})):[]};
  });
  return {county:normalize('高雄縣'),date:'1994-12-03',groups};
 }
 function mountKaohsiung1994LocalReporting(anchor,raw,normalize=x=>x,fetcher=root.fetch){
  if(!anchor||!raw||anchor.parentElement?.querySelector('#historyKh94Minority'))return;
  const d=anchor.ownerDocument,E=(tag,t)=>{const n=d.createElement(tag);if(t!==undefined)n.textContent=t;return n};
  const section=E('details');section.id='historyKh94Minority';section.className='scope-explanation';
  const title=E('summary','原高雄县少数民族省议员分乡镇票表');
  const body=E('div');section.append(title,body);anchor.after(section);
  let loaded=false;
  section.addEventListener('toggle',async()=>{
   if(!section.open||loaded)return;
   loaded=true;body.textContent='正在读取已核对的乡镇原表…';
   try{
    const res=await fetcher(KH94Path,{cache:'default'});if(!res.ok)throw Error('HTTP '+res.status);
    if(!section.isConnected)return;
    const a=kaohsiung1994LocalReporting(raw,await res.json(),normalize);
    const intro=E('p','1994 年 12 月 3 日 · 原高雄县 27 乡镇。这里只显示县内报告范围，不是法定少数民族选区。历史边界未核实，不着色。');
    const ballot=E('select'),town=E('select');ballot.id='kh94Ballot';town.id='kh94Town';
    const opt=(value,text)=>{const el=E('option',text);el.value=value;return el};
    ballot.append(...a.groups.map(g=>opt(g.districtCode,g.name)));
    const lb=E('label','票种');lb.htmlFor=ballot.id;const lt=E('label','乡镇市区');lt.htmlFor=town.id;
    const toolbar=E('div');toolbar.className='history-overview-controls';toolbar.append(lb,ballot,lt,town);
    const summary=E('p'),warning=E('p'),source=E('a','分乡镇中选会原表');source.href=KH94Source;source.target='_blank';source.rel='noopener noreferrer';
    const table=E('table'),head=E('thead'),rows=E('tbody');table.className='history-table';table.append(head,rows);
    const wrap=E('div');wrap.style.overflowX='auto';wrap.append(table);
    const dl=E('button','下载当前范围 CSV');dl.type='button';dl.className='button quiet';
    toolbar.append(dl);
    const fmt=n=>n.toLocaleString('zh-CN'), labels=['选举人数','投票人数','有效票','无效票'];
    const selection=()=>{const g=a.groups.find(x=>x.districtCode===ballot.value)??a.groups[0];return {g,results:town.value?g.towns.filter(x=>x.town===town.value):g.towns}};
    const redraw=()=>{
     const {g,results}=selection();
     summary.textContent='原高雄县投票统计：';
     fields.forEach((f,i)=>summary.append(E('span',(i?' · ':'')+labels[i]+' '),E('strong',fmt(g.statistics[f]))));
     warning.replaceChildren();
     if(g.held.length){warning.append('山地票种的县汇总与分乡镇合计不同，不裁定县候选人票数：'+g.held.map(z=>z.name+' 县汇总 '+z.countyPrint+'／分乡镇 '+z.townAggregate).join('；')+'。');const s=E('a','县汇总原表');s.href=KH94Overview+'#page=1';s.target='_blank';s.rel='noopener noreferrer';warning.append(' ',s);}
     const h=E('tr');
     for(const lbl of ['乡镇市区',...g.candidates.map(c=>c.number+' '+c.name),...labels]){const x=E('th',lbl);x.scope='col';h.append(x)}
     head.replaceChildren(h);
     rows.replaceChildren(...results.map(x=>{const tr=E('tr'),name=E('th',x.town);name.scope='row';tr.append(name,...[...x.votes,...fields.map(f=>x.statistics[f])].map(v=>E('td',fmt(v))));return tr;}));
    };
    const selectGroup=()=>{const g=a.groups.find(x=>x.districtCode===ballot.value)??a.groups[0];town.replaceChildren(opt('','全部 27 乡镇'),...g.towns.map(t=>opt(t.town,t.town)));redraw()};
    ballot.addEventListener('change',selectGroup);town.addEventListener('change',redraw);
    dl.addEventListener('click',()=>{const {g,results}=selection(),
      out=[['日期','县市','乡镇市区','票种','号次','候选人','得票数',...labels,'原表']];for(const t of results)g.candidates.forEach((c,i)=>out.push([a.date,a.county,t.town,g.name,c.number,c.name,t.votes[i],...fields.map(k=>t.statistics[k]),t.source]));
      const csv='\uFEFF'+out.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'),uri=root.URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),aTag=E('a');
      aTag.href=uri;aTag.download='1994-原高雄县少数民族省议员-'+g.districtCode+'.csv';aTag.click();root.setTimeout(()=>root.URL.revokeObjectURL(uri),2000);
    });
    body.replaceChildren(intro,toolbar,summary,warning,wrap,source);selectGroup();
   }catch(err){loaded=false;if(section.isConnected)body.textContent='乡镇原表读取失败，未显示未经核实的统计。关闭后可重试。';}
  });
 }
 return {OFFICE,YEARS,validate,adjudicate,load,levels,geometry,townResult,coverage,workspaceSnapshot,choices,workspaceResult,exportSelection,kaohsiung1994LocalReporting,mountKaohsiung1994LocalReporting,clearPending:()=>{pending=null}};
})(root);
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryProvincialCouncil=api;
})(typeof globalThis!=='undefined'?globalThis:this);
