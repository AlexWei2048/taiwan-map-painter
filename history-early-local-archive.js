/* Read only the already validated local-election archives. No term-roster inference. */
(function(root){
'use strict';
const norm=v=>String(v??'').trim().replaceAll('臺','台').replaceAll('縣','县').replaceAll('黨','党').replaceAll('無','无').replaceAll('選','选').replaceAll('區','区').replaceAll('蘭','兰').replaceAll('鄉','乡').replaceAll('鎮','镇').replaceAll('義','义').replaceAll('東','东').replaceAll('門','门').replaceAll('連','连').replaceAll('園','园');
const safe=v=>Number.isSafeInteger(v)&&v>=0;
const yn=v=>typeof v==='boolean'?v:null;
const countyName=(v,n=norm)=>{const s=n(v);if(s==='新北市／台北县')return '台北县';if(s==='桃园市／桃园县')return '桃园县';return s.replace(/^原(?=高雄[县市]|台[中南北]县)/,'')};
function records(result,n=norm){
 const {office,year}=result||{};
 if(!((office==='council'&&[1989,1990].includes(year))||(office==='township'&&year===1990))||!Array.isArray(result.counties))throw Error('早期地方档案类别错误');
 const out=[];
 function add(county,district,p){
  const unknown=!p.name||p.nameUnclear===true;
  const party=n(p.recommendation||p.listed||'');
  out.push({office,year,routeYear:year,ballot:p.ballot||'regional',county:countyName(county,n),district:n(district),name:p.name?n(p.name):'姓名待核（'+p.number+'号）',nameUnclear:unknown,number:safe(p.number)?p.number:null,party,reportedParty:p.rawParty??p.listed??p.recommendation??null,listedParty:!p.recommendation&&!!party,votes:safe(p.votes)?p.votes:null,share:Number.isFinite(p.share)?p.share:null,elected:yn(p.elected),reportedElected:yn(p.reportedElected??p.elected),gender:p.gender||null,incumbent:yn(p.incumbent),sourceStatus:p.note,statistics:p.statistics||null,archiveOnly:true,...(p.initialVotesProof?{votesVerified:true,initialElectedNotice:p.initialVotesProof.notice,initialElectedEvidence:p.initialVotesProof.source}:{}),...(typeof p.incumbent==='boolean'&&p.incumbentSource?{incumbentSource:p.incumbentSource}:{}),...(p.unknownNumberEvidence?{unknownNumberEvidence:true,source:p.source,incumbentSource:p.incumbentSource}:{}),...(p.derivedSingleCandidate?{derivedSingleCandidate:true,source:p.source,registeredVoters:p.registeredVoters,ballotsCast:p.ballotsCast,validVotes:p.validVotes,invalidVotes:p.invalidVotes}: {})});
 }
 for(const e of result.counties){
  const c=e.county;
  if(year===1989&&e.city1989Evidence){
   const {kind,record:a}=e.city1989Evidence;
   if(kind==='taipei')for(const p of a.candidates_secondary_except_matched_fields){
    const incumbentProof=e.city1989Evidence.verifiedTaipeiIncumbents?.find(x=>x.district===p.district_no&&x.number===p.candidate_no_reported&&x.name===p.name_as_reported);
    const verified=e.city1989Evidence.verifiedTaipeiInitialVotes?.find(x=>x.district===p.district_no&&x.number===p.candidate_no_reported&&x.name===p.name_as_reported&&x.votes===p.votes_as_reported);
    add(c,'第'+p.district_no+'选区',{number:p.candidate_no_reported,name:p.name_as_reported,listed:p.party_as_reported,votes:p.votes_as_reported,elected:p.winner_name_matched_to_city_history===true?true:null,reportedElected:p.elected_flag_reported,gender:p.winner_sex_from_city_history??incumbentProof?.gender,incumbent:incumbentProof?true:null,incumbentSource:incumbentProof?.source,initialVotesProof:verified,note:(verified?'市志当选名单与初次当选公告得票逐人原件核验；号次、党派待原件核验':'市志当选名单与二手候选人表对照；号次、票数和党派待原件核验')+(incumbentProof?(incumbentProof.sourceId?'；官方任职履历与选日前后同届会议目录逐人核实':'；原志当届实际任职及两侧同届会议目录逐人核实'): '')});
   }else if(kind==='kaohsiung')for(const p of a.candidates){
    const proof=e.city1989Evidence.verifiedKaohsiungIncumbents?.find(x=>x.district===p.district_no&&x.number===p.candidate_no&&x.name===p.name_as_printed);
    const voteProof=e.city1989Evidence.verifiedKaohsiungInitialVotes?.find(x=>x.district===p.district_no&&x.number===p.candidate_no&&x.name===p.name_as_printed);
    add(c,'第'+p.district_no+'选区',{number:p.candidate_no,name:p.name_as_printed,listed:p.party_affiliation_as_printed,votes:voteProof?.votes??p.votes_as_printed,initialVotesProof:voteProof,elected:p.elected_in_results_table,gender:p.sex_as_printed,incumbent:proof?true:null,incumbentSource:proof?.source,note:(voteProof?'初次正式当选公告得票裁定；保留地方历史原印异值':'历史原印票表；当选名单独立核验')+(proof?'；当届议会任职名册与交接日期核实正现任':'')+(p.comparison_conflict_fields?.length?'；保留姓名或票数异文':'')});
   }
  }
  if(office==='council'&&e.candidateArchive)for(const d of e.candidateArchive.groups){
   const profile=e.turnoutArchive?.groups?.find(t=>t.district===d.number&&t.electorate===d.electorate),valid=profile?.statistics?.valid_votes;
   const closed=safe(valid)&&valid>0&&profile.candidates?.total===d.candidates.length&&d.candidates.every(p=>safe(p.votes))&&d.candidates.reduce((sum,p)=>sum+p.votes,0)===valid;
   for(const p of d.candidates){
   const rec=p.nomination||p.nomination_as_printed;
   add(c,'第'+d.number+'选区',{ballot:d.electorate||'unknown',number:p.number,name:p.name,nameUnclear:p.nameUnclear,gender:p.gender,recommendation:rec,listed:Object.hasOwn(p,'party_cell_resolved')?p.party_cell_resolved:(p.party_cell_as_printed||p.affiliation_as_printed),rawParty:p.party_cell_as_printed??p.affiliation_as_printed,votes:p.votes,share:closed?100*p.votes/valid:null,statistics:profile?.statistics||null,elected:p.elected,reportedElected:p.elected_as_printed,note:'当届原表；'+(p.elected==null?'当选状态冲突，保留原印标记；':'')+(closed?'得票率以独立选区概况有效票计算；':'')+'推荐、统计及边界依完整度核验'});
   }
  }
  if(office==='council'&&e.hsinchu1990Returns){
   const a=e.hsinchu1990Returns;
   for(const p of a.candidates){const d=a.districts.find(x=>x.district===p.district);add(c,'第'+p.district+'选区',{number:p.number,name:p.name,gender:p.gender,recommendation:p.recommended_party,listed:p.party_as_printed,votes:p.votes,share:d?.valid_votes>0?100*p.votes/d.valid_votes:null,statistics:d||null,elected:p.elected,note:'市志转录当届实录及独立名录；原件签章与历史边界待核'})}
  }
  if(office==='township'&&e.archiveTownships)for(const t of e.archiveTownships)for(const p of t.candidates){
   add(c,t.town,{number:p.number,name:p.name,gender:p.gender,recommendation:p.nomination_as_printed,listed:p.affiliation_as_printed,votes:p.votes,elected:p.elected,...(t.statisticsSource==='1990-taipei-official-overview'?{statistics:t.statistics,share:t.statistics.valid_votes>0?100*p.votes/t.statistics.valid_votes:null}:{}),...(typeof p.incumbent==='boolean'&&p.incumbentSource?{incumbent:p.incumbent,incumbentSource:p.incumbentSource}:{}),...(p.unknownNumberEvidence?{unknownNumberEvidence:true,source:p.source,incumbent:p.incumbent,incumbentSource:p.incumbentSource,statistics:p.statistics,share:p.share}:{}),note:t.statisticsSource==='1990-taipei-official-overview'?'当届原候选人票表及独立投票概况原表；现任、正式推荐及历史边界待核':p.unknownNumberEvidence?'县志逐人票表与同期刊物研究对照；号次、推荐及性别待核':(typeof p.incumbent==='boolean'&&p.incumbentSource?'当届乡镇市长原表；现任身份另据镇志任期表核验；独立有效票及边界待核':'当届乡镇市长原表；独立有效票、现任及边界待核')});
  }
  if(office==='township'&&year===1990&&e.taitung1990SingleCandidateReturns){
   const rs=e.taitung1990SingleCandidateReturns;if(countyName(c,n)!==n('臺東縣')||rs.length!==3||new Set(rs.map(x=>x.town)).size!==3||rs.some(x=>x.candidate_count!==1||x.winner_name_for_import!==x.old_county_chronicle_winner||x.winner_name_for_import!==x.winner_as_printed||!x.winner_name_for_import||!safe(x.valid_votes)||!x.valid_votes||x.votes_attributed_to_name!==x.valid_votes||x.single_candidate_votes_from_closed_tally!==x.valid_votes||x.valid_votes+x.invalid_votes!==x.ballots_cast||x.ballots_cast>x.registered_voters||x.ballot_number!==null||x.party_name!==null||x.incumbent_at_election!==null||!x.source?.startsWith('https://')))throw Error('台东单一候选人票数归属不符');
   for(const x of rs)add(c,x.town,{name:x.winner_name_for_import,gender:x.winner_gender,ballot:x.electorate,number:null,votes:x.votes_attributed_to_name,share:100,elected:true,statistics:{registered_voters:x.registered_voters,ballots_cast:x.ballots_cast,valid_votes:x.valid_votes,invalid_votes:x.invalid_votes},derivedSingleCandidate:true,source:x.source,registeredVoters:x.registered_voters,ballotsCast:x.ballots_cast,validVotes:x.valid_votes,invalidVotes:x.invalid_votes,note:'统计年报唯一候选人与县志当选姓名一致；由完整有效票闭合归属，非原印逐人票；号次、推荐和现任待核'});
  }
  if(e.penghu1990Period)for(const d of e.penghu1990Period.districts)for(const p of d.candidates){
   const control=office==='council'?e.penghu1990Council?.districts?.find(x=>x.number===p.district_number&&x.town===d.town):null;
   const t=control?.returns;
   const stats=t&&[t.electorate,t.ballots,t.valid,t.invalid].every(safe)&&t.electorate>=t.ballots&&t.valid+t.invalid===t.ballots&&t.valid===d.existing_county_chronicle_valid_votes&&d.candidates.reduce((n,x)=>n+x.votes,0)===t.valid?{registered_voters:t.electorate,ballots_cast:t.ballots,valid_votes:t.valid,invalid_votes:t.invalid}:null;
   if(office==='council'&&!stats)throw Error('1990澎湖议员分区统计与候选票不符');
   add(c,office==='council'?'第'+p.district_number+'选区':d.town,{number:p.ballot_number,name:p.candidate_name,gender:p.gender,listed:p.party_affiliation_column_as_printed,recommendation:p.party_name,incumbent:p.incumbent_at_election,incumbentSource:p.incumbent_at_election_evidence?.url,statistics:stats||(d.registered_voters===null?null:{registered_voters:d.registered_voters,ballots_cast:null,valid_votes:null,invalid_votes:null}),votes:p.votes,share:office==='council'&&d.existing_county_chronicle_valid_votes>0?100*p.votes/d.existing_county_chronicle_valid_votes:null,elected:p.period_result_elected_mark,note:'同期刊物与县志当选名录对照；明确推荐及现任按补充证据核验，其余字段待核'});
  }
 }
 const keys=new Set();
 for(const p of out){const k=JSON.stringify([p.county,p.district,p.ballot,p.number===null&&p.unknownNumberEvidence?p.name:p.number]);if(keys.has(k)||!safe(p.votes)||p.number===null&&!p.derivedSingleCandidate&&!p.unknownNumberEvidence)throw Error('早期地方档案重复或票数缺失：'+k);keys.add(k)}
 return out;
}
// Keep raw-year loading available to audits and candidate search.
function combineCouncilCycle(first,second){
 const counties=new Set(first.map(r=>r.county));
 if(first.some(r=>r.office!=='council'||r.year!==1989)||second.some(r=>r.office!=='council'||r.year!==1990||counties.has(r.county)))throw Error('1989/1990议员档案范围重叠或年份错误');
 return [...first,...second].map(r=>({...r,routeYear:1990}));
}
const api={records,countyName,combineCouncilCycle};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
root.HistoryEarlyLocalArchive=api;
const cache=new Map();
api.load=(office,year)=>{
 const key=office+'|'+year;
 if(!cache.has(key)){const n=typeof simplify==='function'?simplify:norm,p=root.HistoryCoverage.loadEarlyLocalCoverage(office,year,n).then(result=>records(result,n));cache.set(key,p);p.catch(()=>cache.delete(key))}
 return cache.get(key);
};
api.loadCycle=(office,year)=>office==='council'&&[1989,1990].includes(year)?Promise.all([api.load(office,1989),api.load(office,1990)]).then(([first,second])=>combineCouncilCycle(first,second)):api.load(office,year);
})(typeof globalThis!=='undefined'?globalThis:this);
