/* Village statistics use source units, never polling-station address guesses. */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryVillageCore=api})(globalThis,function(){
'use strict';
const integer=n=>Number.isSafeInteger(n)&&n>=0;
function validate(s){
 const e=[];if(s?.schemaVersion!==1||!Number.isInteger(s.year)||!Array.isArray(s.units)||!Array.isArray(s.candidates))return ['村里资料版本不兼容'];
 const ids=new Set(s.candidates.map(c=>c.id)),units=new Set();if(ids.size!==s.candidates.length)e.push('重复候选人');
 for(const u of s.units){if(!u.id||units.has(u.id))e.push('重复或空统计单元');units.add(u.id);if(u.countyCode!==s.countyCode||!u.townCode||!u.name||!['village','combined','unresolved'].includes(u.unitType))e.push('统计单元范围无效');
  const p=u.statistics||{},vs=u.votes||[],seen=new Set();for(const [c,v] of vs){if(!ids.has(c)||seen.has(c)||!integer(v))e.push('候选人票格无效');seen.add(c)}
  if(!['valid_votes','invalid_votes','ballots_cast','registered_voters'].every(k=>integer(p[k]))||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters||vs.reduce((a,r)=>a+r[1],0)!==p.valid_votes)e.push('票数与投票统计不闭合');
 }return [...new Set(e)];
}
function result(u,candidates,{basis='candidate',candidate='',party=''}={}){
 const index=candidates instanceof Map?candidates:new Map(candidates.map(c=>[c.id,c]));
 const rows=u.votes.map(([id,votes])=>({...index.get(id),votes,share:u.statistics.valid_votes>0?votes/u.statistics.valid_votes*100:null})).sort((a,b)=>b.votes-a.votes||Number(a.number)-Number(b.number));
 const p=new Map();for(const r of rows)p.set(r.party,(p.get(r.party)||0)+r.votes);
 const parties=[...p].map(([name,votes])=>({name,party:name,votes,share:u.statistics.valid_votes>0?votes/u.statistics.valid_votes*100:null})).sort((a,b)=>b.votes-a.votes||a.name.localeCompare(b.name));
 const ranked=basis==='party'?parties:rows;
 const leaders=u.statistics.valid_votes>0?ranked.filter(r=>r.votes===ranked[0]?.votes):[];
 const chosen=candidate?rows.find(r=>r.id===candidate):party?parties.find(r=>r.party===party):leaders[0];
 return{unit:u,rows,parties,leaders,chosen,status:u.statistics.registered_voters===0?'ineligible':u.statistics.valid_votes===0?'zero-votes':leaders.length>1?'tie':'record',turnout:u.statistics.registered_voters>0?100*u.statistics.ballots_cast/u.statistics.registered_voters:null,validRate:u.statistics.ballots_cast>0?100*u.statistics.valid_votes/u.statistics.ballots_cast:null};
}
function summary(results,basis='party'){
 const stats={registered_voters:0,ballots_cast:0,valid_votes:0,invalid_votes:0},leading=new Map(),votes=new Map();let valid=0,ties=0,zero=0,ineligible=0,villages=0,combined=0,unresolved=0;
 for(const r of results){for(const k of Object.keys(stats))stats[k]+=r.unit.statistics[k];r.unit.unitType==='village'?villages++:r.unit.unitType==='combined'?combined++:unresolved++;
  for(const p of r.parties)votes.set(p.party,(votes.get(p.party)||0)+p.votes);
  if(r.status==='ineligible'){ineligible++;continue}if(r.status==='zero-votes'){zero++;continue}valid++;
  const ps=r.parties,top=ps.filter(p=>p.votes===ps[0]?.votes);if(top.length!==1){ties++;continue}
  leading.set(top[0].party,(leading.get(top[0].party)||0)+1);
 }
 return{...stats,total:results.length,villages,combined,unresolved,valid,ties,zero,ineligible,parties:[...votes].map(([party,n])=>({party,votes:n,share:stats.valid_votes?n/stats.valid_votes*100:null,leading:leading.get(party)||0,leadingShare:valid?(leading.get(party)||0)/valid*100:null})).sort((a,b)=>b.votes-a.votes)};
}
// A reference display match is NOT evidence of historical identity or comparability.
function referenceName(name){return name.replaceAll('[塭]','塭').replaceAll('[磘]','磘').replaceAll('[獇]','獇')}
// Explicit reviewed CEC/NLSC label-and-code pairs. Not a general code conversion,
// not a historical crosswalk. Scope and both original spellings must agree.
const referenceAliases=[
 [
  "100091800016",
  "10009180016",
  "萡子村",
  "[萡]子村",
  "云林县",
  "四湖乡"
 ],
 [
  "100091800021",
  "10009180021",
  "萡东村",
  "[萡]东村",
  "云林县",
  "四湖乡"
 ],
 [
  "100092000021",
  "10009200021",
  "琼埔村",
  "[𣐤]埔村",
  "云林县",
  "水林乡"
 ],
 [
  "100160100031",
  "10016010031",
  "嵵里里",
  "[嵵]里里",
  "澎湖县",
  "马公市"
 ],
 [
  "650001200027",
  "65000120027",
  "濓新里",
  "濂新里",
  "新北市",
  "瑞芳区"
 ],
 [
  "650001200028",
  "65000120028",
  "濓洞里",
  "濂洞里",
  "新北市",
  "瑞芳区"
 ],
 [
  "650002000004",
  "65000200004",
  "石𥕢里",
  "石[曹]里",
  "新北市",
  "坪林区"
 ],
 [
  "660002200004",
  "66000220004",
  "龟売里",
  "龟[壳]里",
  "台中市",
  "大安区"
 ],
 [
  "670001400004",
  "67000140004",
  "檨林里",
  "[檨]林里",
  "台南市",
  "西港区"
 ],
 [
  "670001800018",
  "67000180018",
  "𦰡拔里",
  "[那]拔里",
  "台南市",
  "新化区"
 ],
 [
  "670003000008",
  "67000300008",
  "石𥕢里",
  "石[曹]里",
  "台南市",
  "龙崎区"
 ]
];
const aliasBySource=new Map(referenceAliases.map(a=>[a[0],a]));
// Three 2026 single-station labels with an identical bracketed glyph in the
// NLSC display file. No inferred CEC village code and no cross-year link.
const stationReference=new Map([
 ['10009180:0202:萡子村','10009180016'],
 ['10009180:0203:萡东村','10009180021'],
 ['10016010:0051:嵵里里','10016010031']
]);
// Reviewed 2026 original ballot unit and station, for reference display only.
const reviewedDisplay=new Map(Object.entries({
 "2026-11-28:council:65000:12:瑞芳區:濓新里": [
  "65000120027",
  "2519"
 ],
 "2026-11-28:council:65000:10:瑞芳區:濓新里": [
  "65000120027",
  "2519"
 ],
 "2026-11-28:mayor:65000:瑞芳區:濓新里": [
  "65000120027",
  "2519"
 ],
 "2026-11-28:council:65000:10:瑞芳區:濓洞里": [
  "65000120028",
  "2518"
 ],
 "2026-11-28:mayor:65000:瑞芳區:濓洞里": [
  "65000120028",
  "2518"
 ],
 "2026-11-28:council:65000:13:坪林區:石𥕢里": [
  "65000200004",
  "2453"
 ],
 "2026-11-28:council:65000:12:坪林區:石𥕢里": [
  "65000200004",
  "2453"
 ],
 "2026-11-28:council:65000:09:坪林區:石𥕢里": [
  "65000200004",
  "2453"
 ],
 "2026-11-28:mayor:65000:坪林區:石𥕢里": [
  "65000200004",
  "2453"
 ],
 "2026-11-28:council:10009:06:水林鄉:瓊埔村": [
  "10009200021",
  "0282"
 ],
 "2026-11-28:mayor:10009:水林鄉:瓊埔村": [
  "10009200021",
  "0282"
 ],
 "2026-11-28:township:10009:10009200:水林鄉:瓊埔村": [
  "10009200021",
  "0282"
 ]
}));
function referenceAlias(u){
 if(u.sourceCode!=null)return aliasBySource.get(u.sourceCode);
 const reviewed=reviewedDisplay.get(u.id);
 if(reviewed&&u.stationIds?.length===1&&u.stationIds[0]===reviewed[1]&&u.countyCode===reviewed[0].slice(0,5)
    &&u.id.endsWith(':'+u.townOfficial+':'+u.nameOfficial)&&u.stationIds[0]===u.stationEvidence?.[0]?.id)
  return referenceAliases.find(a=>a[1]===reviewed[0]);
 if(reviewed&&u.countyCode==='10009'&&u.townCode==='10009200'&&u.stationIds?.length===1&&u.stationIds[0]===reviewed[1]&&u.nameOfficial==='瓊埔村'&&u.townOfficial==='水林鄉'&&u.sourceRows?.[0]===282)
  return referenceAliases.find(a=>a[1]===reviewed[0]);
 if(!u.id?.startsWith('2026-11-28:')||u.sourceGrain!=='explicit_station_village_mapping'||u.stationIds?.length!==1)return;
 const id=stationReference.get([u.townCode,u.stationIds[0],u.name].join(':'));
 if(id&&id.startsWith(u.countyCode))return referenceAliases.find(a=>a[1]===id);
}
function referenceMatch(u,features){
 if(u.unitType!=='village')return null;
 const a=referenceAlias(u);
 const found=features.filter(f=>f.county===u.county&&f.town===u.town&&(referenceName(f.name)===referenceName(u.name||'')||
  (a&&u.name===a[2]&&u.county===a[4]&&u.town===a[5]&&f.id===a[1]&&f.name===a[3])));
 return found.length===1?{feature:found[0],status:'reference',comparable:false}:null;
}
function referenceMatches(units,features){
 const key=(c,t,n)=>[c,t,n].join('|'),index=new Map(),ids=new Map(),counts=new Map(),matched=new Map(),used=new Map();
 for(const f of features){const k=key(f.county,f.town,referenceName(f.name));if(!index.has(k))index.set(k,[]);index.get(k).push(f);if(!ids.has(f.id))ids.set(f.id,[]);ids.get(f.id).push(f)}
 for(const u of units){const k=key(u.county,u.town,referenceName(u.name||''));counts.set(k,(counts.get(k)||0)+1)}
 for(const u of units){const k=key(u.county,u.town,referenceName(u.name||''));if(counts.get(k)!==1)continue;const a=referenceAlias(u);
  const choices=[...new Set([...(index.get(k)||[]),...(a?ids.get(a[1])||[]:[])])],m=referenceMatch(u,choices);
  if(m){matched.set(u.id,m.feature);used.set(m.feature.id,(used.get(m.feature.id)||0)+1)}
 }
 for(const [id,f] of matched)if(used.get(f.id)!==1)matched.delete(id);
 return matched;
}
// A named combined return is a single display feature. Never turn its
// members into standalone returns or include them in referenceMatches.
function combinedReferences(units,features){
 const result=new Map(),index=new Map(),claims=new Map();
 if(!units.some(u=>u.unitType==='combined'))return result;
 const key=(u,n)=>[u.county,u.town,referenceName(n)].join('|');
 for(const f of features){
  const k=key(f,f.name);
  index.set(k,index.has(k)?null:f);
 }
 for(const u of units)for(const n of u.name.split('、')){
  const k=key(u,n);claims.set(k,(claims.get(k)||0)+1);
 }
 const used=new Set(referenceMatches(units,features).values());
 for(const u of units){
  if(u.unitType!=='combined')continue;
  const names=u.name.split('、'),codes=u.memberSourceCodes||[];
  if(names.length<2||codes.length&&(codes.length!==names.length||new Set(codes).size!==codes.length||codes.some(c=>!c.startsWith(u.townCode))))continue;
  const members=names.map(n=>claims.get(key(u,n))===1&&index.get(key(u,n)));
  if(members.some(f=>!f||used.has(f)||f.townId!==u.townCode)||new Set(members.map(f=>f.id)).size!==members.length)continue;
  const box=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...members.map(f=>f.box[i])));
  result.set(u.id,{id:u.id,county:u.county,town:u.town,name:u.name,box,center:members[0].center,
   labelAnchor:members[0].labelAnchor,memberIds:members.map(f=>f.id),d:members.map(f=>f.d).join(' ')});
 }
 return result;
}
// Select only an ingested, checksummed snapshot, per actual polling date and county.
function geometrySelection(registry,date,countyCode,scope=null,scopedOnly=false){
 const iso=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 const validFile=p=>typeof p==='string'&&/^assets\/village-history\/[0-9-]+\/[0-9]{5}\.json$/.test(p);
 const inScope=v=>Object.prototype.hasOwnProperty.call(v,'electionScope')
  ? Array.isArray(v.electionScope?.[date]?.[scope?.office])&&v.electionScope[date][scope.office].includes(scope.ballot)
  : !scopedOnly;
 const candidates=(registry.versions||[]).filter(v=>v.available===true&&v.status==='historical_reference'&&inScope(v)&&iso(v.date)&&iso(date)&&v.date<=date&&
  (Date.parse(date)-Date.parse(v.date))/86400000<=366&&/^[a-f0-9]{64}$/.test(v.sha256||'')&&v.source&&validFile(v.countyFiles?.[countyCode]));
 candidates.sort((a,b)=>b.date.localeCompare(a.date)||String(a.version).localeCompare(String(b.version)));
 if(candidates.length){const v=candidates[0];return {version:v.version,date:v.date,status:'historical_reference',files:[v.countyFiles[countyCode]],source:v.source,sha256:v.sha256,...(v.displayDate?{displayDate:v.displayDate}:{}),...(v.attribution?{attribution:v.attribution}:{})}}
 if(scopedOnly)return {status:'boundary_pending',version:null,date:null,files:[]};
 const v=registry.reference||{};return {version:v.version||'unknown',date:v.date||'',status:'current_reference',files:(v.countyParts?.[countyCode]||[]).filter(n=>Number.isInteger(n)&&n>0).map(n=>'assets/map-villages-current-'+n+'.json'),source:v.source||''};
}
const tainanMountainDatedReference=Object.freeze({kind:'tn798-mountain-nlsc-single-village',units:420,unitPrefix:/^2026-11-28:council:67000:13:/,idPattern:/^67000[0-9]{6}$/});
const kaohsiungDatedReferenceScopes=Object.freeze({
 mountain:Object.freeze({kind:'kh803-mountain-nlsc-single-village',units:480,idPattern:/^64000[0-9]{6}$/,unitPrefix:/^2026-11-28:council:64000:(13|14|15):/}),
 plains:Object.freeze({kind:'kh803-plains-nlsc-single-village',units:484,idPattern:/^64000[0-9]{6}$/,unitPrefix:/^2026-11-28:council:64000:12:/})
});
const taipeiDatedReferenceScopes=Object.freeze({
 plains:Object.freeze({kind:'tp786-plains-nlsc-single-village',units:436,unitPrefix:/^council:63000:07:/,idPattern:/^63000[0-9]{6}$/}),
 mountain:Object.freeze({kind:'tp786-mountain-nlsc-single-village',units:430,unitPrefix:/^council:63000:08:/,idPattern:/^63000[0-9]{6}$/})
});
const taoyuanDatedReferenceScopes=Object.freeze({
 plains:Object.freeze({kind:'ty790-plains-nlsc-single-village',units:430,unitPrefix:/^2026-11-28:council:68000:13:/,idPattern:/^68000[0-9]{6}$/}),
 mountain:Object.freeze({kind:'ty790-mountain-nlsc-single-village',units:357,unitPrefix:/^2026-11-28:council:68000:14:/,idPattern:/^68000[0-9]{6}$/})
});
const matchedCountyMountainReference=Object.freeze({
 '10004':Object.freeze({coverage:'hc777_ten_disjoint_source_villages',kind:'hc777-mountain-nlsc-single-village',units:10,unitPrefix:/^2026-11-28:council:10004:(13|14):/,idPattern:/^10004[0-9]{6}$/}),
 '10010':Object.freeze({coverage:'cy772_31_disjoint_full_original_villages',kind:'cy772-mountain-nlsc-single-village',units:31,unitPrefix:/^2026-11-28:council:10010:07:/,idPattern:/^10010[0-9]{6}$/})
});
const keelungDatedReferenceScopes=Object.freeze({
 plains:Object.freeze({kind:'kl762-plains-nlsc-single-village',units:22,unitPrefix:/^2026-11-28:council:10017:08:/,idPattern:/^10017[0-9]{6}$/}),
 mountain:Object.freeze({kind:'kl762-mountain-nlsc-single-village',units:6,unitPrefix:/^2026-11-28:council:10017:09:/,idPattern:/^10017[0-9]{6}$/})
});
const changhuaDatedReferenceScopes=Object.freeze({
 plains:Object.freeze({kind:'ch783-plains-nlsc-single-village',units:192,unitPrefix:/^2026-11-28:council:10007:09:/,idPattern:/^10007[0-9]{6}$/}),
 mountain:Object.freeze({kind:'ch783-mountain-nlsc-single-village',units:265,unitPrefix:/^2026-11-28:council:10007:10:/,idPattern:/^10007[0-9]{6}$/})
});
const tainanPlainsDatedReference=Object.freeze({kind:'tn798-plains-nlsc-single-village',units:421,unitPrefix:/^2026-11-28:council:67000:12:/,idPattern:/^67000[0-9]{6}$/});
const taitungDatedReferenceScopes=Object.freeze({
 plains:Object.freeze({kind:'tt806-plains-nlsc-single-village',units:119,canonicalCountyGeometry:true,unitPrefix:/^2026-11-28:council:10014:(07|08|09|10|11):/,idPattern:/^10014[0-9]{6}$/}),
 mountain:Object.freeze({kind:'tt806-mountain-nlsc-single-village',units:119,canonicalCountyGeometry:true,unitPrefix:/^2026-11-28:council:10014:(12|13|14|15|16):/,idPattern:/^10014[0-9]{6}$/})
});
const yilanDatedReferenceScopes=Object.freeze({
 plains:Object.freeze({kind:'yl807-plains-nlsc-single-village',units:111,canonicalCountyGeometry:true,unitPrefix:/^2026-11-28:council:10002:11:/,idPattern:/^10002[0-9]{6}$/}),
 mountain:Object.freeze({kind:'yl807-mountain-nlsc-single-village',units:95,canonicalCountyGeometry:true,unitPrefix:/^2026-11-28:council:10002:(12|13):/,idPattern:/^10002[0-9]{6}$/})
});
const yunlinDatedReferenceScopes=Object.freeze({
 plains:Object.freeze({kind:'yl873-plains-nlsc-single-village',units:162,unitPrefix:/^2026-11-28:council:10009:07:/,idPattern:/^10009[0-9]{6}$/}),
 mountain:Object.freeze({kind:'yl873-mountain-nlsc-single-village',units:139,unitPrefix:/^2026-11-28:council:10009:08:/,idPattern:/^10009[0-9]{6}$/})
});
const hsinchu811DatedReferenceScopes=Object.freeze({
 plains:Object.freeze({kind:'hc811-plains-nlsc-single-village',units:5,idPattern:/^10004[0-9]{6}$/,unitPrefix:/^2026-11-28:council:10004:12:/}),
 mountain:Object.freeze({kind:'hc811-mountain-nlsc-single-village',units:20,idPattern:/^10004[0-9]{6}$/,unitPrefix:/^2026-11-28:council:10004:(13|14):/})
});
function datedReferenceScope(s){
 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.countyCode==='10004'&&Object.hasOwn(hsinchu811DatedReferenceScopes,s.ballot)&&s.coverageScope==='hc811_'+s.ballot+'_verified_partial_villages')return hsinchu811DatedReferenceScopes[s.ballot];
 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.countyCode==='10009'&&Object.hasOwn(yunlinDatedReferenceScopes,s.ballot)&&s.coverageScope==='yl873_'+s.ballot+'_verified_partial_villages')return yunlinDatedReferenceScopes[s.ballot];
 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.countyCode==='10002'&&Object.hasOwn(yilanDatedReferenceScopes,s.ballot)&&s.coverageScope==='yl807_'+s.ballot+'_verified_partial_villages')return yilanDatedReferenceScopes[s.ballot];
 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.countyCode==='10014'&&Object.hasOwn(taitungDatedReferenceScopes,s.ballot)&&s.coverageScope==='tt806_'+s.ballot+'_119_screened_reference')return taitungDatedReferenceScopes[s.ballot];
 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.countyCode==='67000'&&s.ballot==='plains'&&s.coverageScope==='tn798_plains_421_single_reference_only')return tainanPlainsDatedReference;

 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.countyCode==='10007'&&Object.hasOwn(changhuaDatedReferenceScopes,s.ballot)&&s.coverageScope==='ch783_'+s.ballot+'_verified_whole_villages_from_archive')return changhuaDatedReferenceScopes[s.ballot];
 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.countyCode==='10017'&&Object.hasOwn(keelungDatedReferenceScopes,s.ballot)&&s.coverageScope==='kl762_'+s.ballot+'_verified_disjoint_whole_villages')return keelungDatedReferenceScopes[s.ballot];
 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.ballot==='mountain'&&s.scopedReference&&Object.hasOwn(matchedCountyMountainReference,s.countyCode)&&s.coverageScope===matchedCountyMountainReference[s.countyCode].coverage)return matchedCountyMountainReference[s.countyCode];
 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.countyCode==='68000'&&Object.hasOwn(taoyuanDatedReferenceScopes,s.ballot)&&s.coverageScope==='ty790_'+s.ballot+'_disjoint_from_original_reporting'&&s.scopedReference)return taoyuanDatedReferenceScopes[s.ballot];
 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.countyCode==='63000'&&Object.hasOwn(taipeiDatedReferenceScopes,s.ballot))return taipeiDatedReferenceScopes[s.ballot];
 if(s?.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.countyCode==='67000'&&s.ballot==='mountain'&&s.coverageScope==='tn798_mountain_disjoint_from_original_reporting')return tainanMountainDatedReference;
 const scope=Object.hasOwn(kaohsiungDatedReferenceScopes,s?.ballot)?kaohsiungDatedReferenceScopes[s.ballot]:null;
 if(!scope||s.year!==2026||s.electionDate!=='2026-11-28'||s.office!=='council'||s.countyCode!=='64000'||s.coverageScope!=='kh803_'+s.ballot+'_disjoint_from_original_reporting')return null;
 return scope;
}
function checkedDatedReference(s,scope){
 const p=s?.scopedReference;
 return !!(scope&&s.mapRenderable===false&&p?.kind===scope.kind&&p.version==='nlsc-2026-11-26'&&p.date==='2026-11-26'&&
  p.sha256==='892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d'&&p.electionDayLegalBoundary===false&&p.unitCodes&&
  !Array.isArray(p.unitCodes)&&Object.keys(p.unitCodes).length===scope.units);
}

const central2020Reference = Object.freeze({'10005':264,'10008':237,'10014':132,'10017':157,'10018':114,'10020':84,'10007':589,'10009':386,'10010':351,'10013':434,'66000':619,'10004':189,'64000':890,'67000':646,'63000':454,'68000':501,'65000':1027});
// Fixed archive variants used for identity only. Do not rewrite original names or codes.
const party2020Reference=Object.freeze({"10004":189,"10005":264,"10007":589,"10008":237,"10009":386,"10010":351,"10013":434,"10014":132,"10017":157,"10018":114,"10020":84,"63000":454,"64000":890,"65000":1027,"66000":619,"67000":646,"68000":501});
const indigenous2020Central=Object.freeze({"10004":189,"10005":264,"10007":589,"10008":237,"10009":386,"10010":351,"10013":434,"10014":132,"10017":157,"10018":114,"63000":454,"64000":890,"65000":1027,"66000":619,"67000":646,"68000":501});
function historical2020Reference(s){
 if(s?.ballot==='regional')return central2020Reference;
 if(s?.ballot==='party')return party2020Reference;
 if(s?.ballot!=='plains'&&s?.ballot!=='mountain')return {};
 const count=s.ballot==='plains'?10:11,id='legislative:2020:'+s.ballot+':';
 return s.candidates?.length===count&&new Set(s.candidates.map(c=>c.id)).size===count&&s.candidates.every(c=>typeof c.id==='string'&&c.id.startsWith(id)&&c.listBallot!==true)?indigenous2020Central:{};
}
const central2020Aliases=Object.freeze({
 "66:000:01:220:0004": ["66000", "66000220004", "龜壳里", "龜売里"],
 "67:000:01:140:0004": ["67000", "67000140004", "檨林里", "檨林里"],
 "10:007:01:240:0011": ["10007", "10007240011", "台西村", "臺西村"],
 "10:009:01:010:0015": ["10009", "10009010015", "溝垻里", "溝埧里"],
 "10:009:01:200:0021": ["10009", "10009200021", "瓊埔村", "𣐤埔村"],
 '01:10009200:0021': ['10009','10009200021','瓊埔村','𣐤埔村'],
 '02:10009010:0015': ['10009','10009010015','溝垻里','溝埧里'],
 '03:10007240:0011': ['10007','10007240011','台西村','臺西村'],
 '02:67000140:0004': ['67000','67000140004','檨林里','檨林里'],
 '01:66000220:0004': ['66000','66000220004','龜壳里','龜売里'],
});
function central2020SameName(s,u,f,code){
 if(f.nameOfficial===u.nameOfficial)return true;
 const a=central2020Aliases[u.id];
 return Boolean(a&&a[0]===s.countyCode&&a[1]===code&&a[2]===u.nameOfficial&&a[3]===f.nameOfficial);
}

function central2020Plan(registry,s){
 const a=s.historicalReferenceScope;
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!a||s.year!==2020||s.electionDate!=='2020-01-11'||s.office!=='legislative'||!Object.hasOwn(historical2020Reference(s),s.countyCode)||
    s.mapRenderable!==false||a.version!=='atlas-108-local-2020'||a.date!=='2019-11-21'||!a.unitCodes||Array.isArray(a.unitCodes)||
    Object.keys(a.unitCodes).length!==historical2020Reference(s)[s.countyCode])return pending;
 const v=registry.versions?.find(q=>q.version===a.version&&q.date===a.date&&q.status==='historical_reference'&&q.available===true&&q.exactElectionDayBoundary===false);
 const expected='assets/village-history/2019-11-21/'+s.countyCode+'.json';
 if(!v||v.countyFiles?.[s.countyCode]!==expected||!/^[0-9a-f]{64}$/.test(v.renderSHA256ByCounty?.[s.countyCode]||''))return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[expected],source:v.source,sha256:v.renderSHA256ByCounty[s.countyCode],attribution:v.attribution,exactElectionDayBoundary:false};
}
function central2020Matches(s,features){
 const out=new Map(),index=new Map(),counts=new Map(),a=s.historicalReferenceScope;
 if(s.year!==2020||s.electionDate!=='2020-01-11'||s.office!=='legislative'||s.mapRenderable!==false||
    !Object.hasOwn(historical2020Reference(s),s.countyCode)||a.version!=='atlas-108-local-2020'||a.date!=='2019-11-21'||
    !a.unitCodes||Array.isArray(a.unitCodes)||Object.keys(a.unitCodes).length!==historical2020Reference(s)[s.countyCode])return out;
 for(const f of features)index.set(f.id,index.has(f.id)?null:f);
 for(const u of s.units){
   if(u.unitType!=='village'||!Object.hasOwn(a.unitCodes,u.id))continue;
   const code=a.unitCodes[u.id],f=index.get(code);
   if(!f||!(typeof code==='string'&&/^\d{11}$/.test(code)&&code.startsWith(u.townCode))||
     u.county!==s.county||f.county!==u.county||f.townId!==u.townCode||!central2020SameName(s,u,f,code)||!f.d)continue;
   out.set(u.id,f);counts.set(code,(counts.get(code)||0)+1);
 }
 for(const [unit,f] of out)if(counts.get(f.id)!==1)out.delete(unit);
 return out;
}
const party2016Counts=Object.freeze({"10004":191,"10005":274,"10007":589,"10008":257,"10009":388,"10010":357,"10013":438,"10014":147,"10017":156,"10018":119,"10020":84,"63000":454,"64000":891,"65000":1028,"66000":623,"67000":748,"68000":494});
const party2016Aliases=Object.freeze({"10:007:01:010:0030":["10007","10007010030","磚磘里","磚里"],"10:007:01:010:0039":["10007","10007010039","南瑤里","南瑶里"],"10:007:01:140:0010":["10007","10007140010","瓦磘村","瓦?村"],"10:008:01:040:0005":["10008","10008040005","硘磘里","??里"],"10:009:01:130:0003":["10009","10009130003","瓦磘村","瓦村"],"10:009:01:170:0018":["10009","10009170018","瓦磘村","瓦村"],"10:009:01:200:0021":["10009","10009200021","欍埔村","𣐤埔村"],"10:013:01:170:0001":["10013","10013170001","瓦磘村","瓦村"],"10:014:01:030:0005":["10014","10014030005","里里","里壠里"],"10:020:01:020:0018":["10020","10020020018","磚磘里","磚?里"],"65:000:01:030:0017":["65000","65000030017","瓦磘里","瓦?里"],"65:000:01:030:0054":["65000","65000030054","灰瑤里","灰?里"],"65:000:01:070:0007":["65000","65000070007","獇寮里","?寮里"],"65:000:01:120:0027":["65000","65000120027","濂新里","濓新里"],"65:000:01:120:0028":["65000","65000120028","濂洞里","濓洞里"],"66:000:01:220:0004":["66000","66000220004","龜壳里","龜売里"],"67:000:01:070:0004":["67000","67000070004","晉江里","晋江里"],"67:000:01:140:0004":["67000","67000140004","檨林里","檨林里"]});
const regional2016Counts=Object.freeze({"10002":233,"10004":191,"10005":274,"10007":589,"10008":257,"10009":388,"10010":357,"10013":438,"10014":147,"10015":174,"10017":156,"10018":119,"10020":84,"63000":454,"64000":891,"65000":1028,"66000":623,"67000":748,"68000":494});
const regional2016Aliases=Object.freeze({"10:007:02:010:0030":["10007","10007010030","磚磘里","磚里"],"10:007:02:010:0039":["10007","10007010039","南瑤里","南瑶里"],"10:007:03:140:0010":["10007","10007140010","瓦磘村","瓦?村"],"10:008:02:040:0005":["10008","10008040005","硘磘里","??里"],"10:009:01:130:0003":["10009","10009130003","瓦磘村","瓦村"],"10:009:01:170:0018":["10009","10009170018","瓦磘村","瓦村"],"10:009:01:200:0021":["10009","10009200021","欍埔村","𣐤埔村"],"10:013:03:170:0001":["10013","10013170001","瓦磘村","瓦村"],"10:014:01:030:0005":["10014","10014030005","里里","里壠里"],"10:020:01:020:0018":["10020","10020020018","磚磘里","磚?里"],"65:000:05:070:0007":["65000","65000070007","獇寮里","?寮里"],"65:000:08:030:0017":["65000","65000030017","瓦磘里","瓦?里"],"65:000:08:030:0054":["65000","65000030054","灰瑤里","灰?里"],"65:000:12:120:0027":["65000","65000120027","濂新里","濓新里"],"65:000:12:120:0028":["65000","65000120028","濂洞里","濓洞里"],"66:000:01:220:0004":["66000","66000220004","龜壳里","龜売里"],"67:000:02:070:0004":["67000","67000070004","晉江里","晋江里"],"67:000:02:140:0004":["67000","67000140004","檨林里","檨林里"]});
function checkedRegional2016(s){
 const a=s?.historicalReferenceScope,cs=s?.candidates;
 return s?.year===2016&&s.electionDate==='2016-01-16'&&s.office==='legislative'&&s.ballot==='regional'&&s.mapRenderable===false&&
 Object.hasOwn(regional2016Counts,s.countyCode)&&a?.version==='atlas-10412-local-2016'&&a.date==='2015-10-01'&&a.unitCodes&&!Array.isArray(a.unitCodes)&&
 Object.keys(a.unitCodes).length===regional2016Counts[s.countyCode]&&Array.isArray(cs)&&cs.length>0&&new Set(cs.map(c=>c.id)).size===cs.length&&
 cs.every(c=>/^\d{2}$/.test(c.districtCode)&&c.id===c.candidacyRef&&typeof c.id==='string'&&c.id.startsWith('legislative:2016:regional:'+s.county+':'+s.county+'第'+c.districtCode+'选区:'+c.number+':')&&c.listBallot===false);
}
const indigenous2016First=Object.freeze({"10014":147,"63000":454});
const indigenous2016Stable=Object.freeze({"plains-10002":[233,233],"plains-10005":[275,274],"plains-10013":[451,438],"mountain-10002":[233,233],"mountain-10005":[275,274],"mountain-10013":[451,438],"mountain-10017":[157,156]});
function checkedIndigenous2016(s){
 const a=s?.historicalReferenceScope,cs=s?.candidates;
 const ballot=s?.ballot,stable=indigenous2016Stable[ballot+'-'+s?.countyCode];
 if(!['plains','mountain'].includes(ballot)||s.year!==2016||s.electionDate!=='2016-01-16'||s.office!=='legislative'||s.mapRenderable!==false||
    (!Object.hasOwn(indigenous2016First,s.countyCode)&&!stable)||a?.version!=='atlas-10412-local-2016'||a.date!=='2015-10-01'||
    !a.unitCodes||Array.isArray(a.unitCodes)||Object.keys(a.unitCodes).length!==(stable?.[1]??indigenous2016First[s.countyCode])||(stable&&s.units?.length!==stable[0]))return false;
 const n=ballot==='plains'?13:10,prefix='legislative:2016:'+ballot+':全部地区（含金门、马祖）:2016年'+(ballot==='plains'?'平地':'山地')+'原住民立委选举:';
 return Array.isArray(cs)&&cs.length===n&&new Set(cs.map(a=>a.number)).size===n&&cs.every(a=>String(a.number).match(/^[0-9]+$/)&&
    Number(a.number)>=1&&Number(a.number)<=n&&a.id===a.candidacyRef&&a.id===prefix+a.number+':'+a.name&&a.listBallot===false);
}
function checkedLegislative2016Reference(s){
 return s?.ballot==='regional'?checkedRegional2016(s):s?.ballot==='party'?checkedParty2016(s):checkedIndigenous2016(s);
}
function checkedParty2016(s){
 const a=s?.historicalReferenceScope,cs=s?.candidates;
 return s?.year===2016&&s.electionDate==='2016-01-16'&&s.office==='legislative'&&s.ballot==='party'&&s.mapRenderable===false&&
  Object.hasOwn(party2016Counts,s.countyCode)&&a?.version==='atlas-10412-local-2016'&&a.date==='2015-10-01'&&
  a.unitCodes&&!Array.isArray(a.unitCodes)&&Object.keys(a.unitCodes).length===party2016Counts[s.countyCode]&&
  cs?.length===18&&new Set(cs.map(c=>c.number)).size===18&&cs.every(c=>c.id==='00:000:01:'+c.number&&c.listBallot===true&&c.officialElected===null);
}
function party2016Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedLegislative2016Reference(s))return pending;
 const a=s.historicalReferenceScope,v=registry.versions?.find(q=>q.version===a.version&&q.date===a.date&&q.status==='historical_reference'&&q.available===true&&q.exactElectionDayBoundary===false);
 const expected='assets/village-history/'+a.date+'/'+s.countyCode+'.json';
 if(!v||v.countyFiles?.[s.countyCode]!==expected||!/^[0-9a-f]{64}$/.test(v.renderSHA256ByCounty?.[s.countyCode]||''))return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[expected],source:v.source,sha256:v.renderSHA256ByCounty[s.countyCode],attribution:v.attribution,exactElectionDayBoundary:false};
}
function party2016Matches(s,features){
 const found=new Map(),byId=new Map(),counts=new Map();
 if(!checkedLegislative2016Reference(s))return found;
 for(const f of usableVillageFeatures(s,features))byId.set(f.id,byId.has(f.id)?null:f);
 const m=s.historicalReferenceScope.unitCodes;
 for(const u of s.units){
  if(u.unitType!=='village'||!Object.hasOwn(m,u.id))continue;
  const key=m[u.id],f=byId.get(key),a=(s.ballot==='regional'?regional2016Aliases:party2016Aliases)[u.id];
  if(!f||!/^[0-9]{11}$/.test(key)||!key.startsWith(u.townCode)||u.county!==s.county||f.county!==s.county||f.townId!==u.townCode||!f.d)continue;
  if(f.nameOfficial!==u.nameOfficial&&!(a?.[0]===s.countyCode&&a[1]===key&&a[2]===u.nameOfficial&&a[3]===f.nameOfficial))continue;
  found.set(u.id,f);counts.set(key,(counts.get(key)||0)+1);
 }
 for(const [id,f] of found)if(counts.get(f.id)!==1)found.delete(id);
 return found;
}
const council2022FirstCounts=Object.freeze({"regional-10002":233,"regional-10004":192,"regional-10008":263,"regional-10014":139,"regional-10015":177,"plains-10002":233,"plains-10004":192,"plains-10008":263,"plains-10014":139,"plains-10015":177,"mountain-10002":233,"mountain-10004":192,"mountain-10008":263,"mountain-10014":139,"mountain-10015":177,"regional-09007":[9,1],"regional-09020":[37,37],"regional-10005":[275,275],"regional-10007":[591,591],"regional-10009":[392,392],"regional-10010":[357,357],"regional-10013":[443,442],"regional-10016":[96,96],"regional-10017":[157,157],"regional-10018":[122,122],"regional-10020":[84,84],"regional-63000":[456,456],"regional-64000":[890,890],"regional-65000":[1032,1032],"regional-66000":[625,625],"regional-67000":[649,649],"regional-68000":[516,516],"plains-10005":[275,275],"plains-10007":[591,591],"plains-10013":[443,442],"plains-10017":[157,157],"plains-10018":[122,122],"plains-63000":[456,456],"plains-64000":[890,890],"plains-65000":[1032,1032],"plains-66000":[625,625],"plains-67000":[649,649],"plains-68000":[516,516],"mountain-10005":[275,275],"mountain-10010":[357,357],"mountain-10013":[443,442],"mountain-63000":[456,456],"mountain-64000":[890,890],"mountain-65000":[1032,1032],"mountain-66000":[625,625],"mountain-67000":[649,649],"mountain-68000":[516,516]});
const council2022FirstAliases=Object.freeze({"10:008:01:060:0012":["10008","10008060012","下村","廍下村"],"10:008:04:040:0005":["10008","10008040005","硘里","硘磘里"],"10:008:06:040:0005":["10008","10008040005","硘里","硘磘里"],"10:008:06:060:0012":["10008","10008060012","下村","廍下村"],"10:008:07:040:0005":["10008","10008040005","硘里","硘磘里"],"10:008:07:060:0012":["10008","10008060012","下村","廍下村"],"10:007:01:010:0002":["10007","10007010002","下里","下廍里"],"10:007:01:010:0030":["10007","10007010030","磚里","磚磘里"],"10:007:01:010:0059":["10007","10007010059","寶里","寶廍里"],"10:007:05:140:0003":["10007","10007140003","子村","廍子村"],"10:007:05:140:0010":["10007","10007140010","瓦村","瓦磘村"],"10:007:08:230:0013":["10007","10007230013","頂村","頂廍村"],"10:009:03:170:0018":["10009","10009170018","瓦村","瓦磘村"],"10:009:05:130:0003":["10009","10009130003","瓦村","瓦磘村"],"10:009:06:200:0021":["10009","10009200021","瓊埔村","𣐤埔村"],"10:013:02:090:0012":["10013","10013090012","三村","三廍村"],"10:013:04:030:0017":["10013","10013030017","下里","下廍里"],"10:013:04:170:0001":["10013","10013170001","瓦村","瓦磘村"],"63:000:05:070:0015":["63000","63000070015","糖里","糖廍里"],"64:000:04:030:0027":["64000","64000030027","北里","廍北里"],"64:000:04:030:0028":["64000","64000030028","南里","廍南里"],"65:000:06:030:0017":["65000","65000030017","瓦里","瓦磘里"],"65:000:06:030:0054":["65000","65000030054","灰里","灰磘里"],"65:000:07:040:0045":["65000","65000040045","新里","新廍里"],"65:000:09:200:0004":["65000","65000200004","石里","石𥕢里"],"66:000:01:210:0011":["66000","66000210011","子里","廍子里"],"66:000:01:220:0004":["66000","66000220004","龜壳里","龜売里"],"66:000:03:240:0016":["66000","66000240016","蔗里","蔗廍里"],"66:000:08:080:0013":["66000","66000080013","子里","廍子里"],"67:000:02:140:0004":["67000","67000140004","林里","檨林里"],"67:000:03:070:0015":["67000","67000070015","寮里","寮廍里"],"67:000:03:100:0008":["67000","67000100008","南里","南廍里"],"67:000:05:180:0018":["67000","67000180018","拔里","𦰡拔里"],"67:000:06:350:0003":["67000","67000350003","南里","塭南里"],"67:000:06:350:0024":["67000","67000350024","公里","公塭里"],"67:000:11:300:0008":["67000","67000300008","石里","石𥕢里"],"10:007:09:010:0002":["10007","10007010002","下里","下廍里"],"10:007:09:010:0030":["10007","10007010030","磚里","磚磘里"],"10:007:09:010:0059":["10007","10007010059","寶里","寶廍里"],"10:007:09:140:0003":["10007","10007140003","子村","廍子村"],"10:007:09:140:0010":["10007","10007140010","瓦村","瓦磘村"],"10:007:09:230:0013":["10007","10007230013","頂村","頂廍村"],"10:013:08:030:0017":["10013","10013030017","下里","下廍里"],"10:013:08:090:0012":["10013","10013090012","三村","三廍村"],"10:013:08:170:0001":["10013","10013170001","瓦村","瓦磘村"],"63:000:07:070:0015":["63000","63000070015","糖里","糖廍里"],"64:000:12:030:0027":["64000","64000030027","北里","廍北里"],"64:000:12:030:0028":["64000","64000030028","南里","廍南里"],"65:000:12:030:0017":["65000","65000030017","瓦里","瓦磘里"],"65:000:12:030:0054":["65000","65000030054","灰里","灰磘里"],"65:000:12:040:0045":["65000","65000040045","新里","新廍里"],"65:000:12:200:0004":["65000","65000200004","石里","石𥕢里"],"66:000:15:080:0013":["66000","66000080013","子里","廍子里"],"66:000:15:210:0011":["66000","66000210011","子里","廍子里"],"66:000:15:220:0004":["66000","66000220004","龜壳里","龜売里"],"66:000:15:240:0016":["66000","66000240016","蔗里","蔗廍里"],"67:000:12:070:0015":["67000","67000070015","寮里","寮廍里"],"67:000:12:100:0008":["67000","67000100008","南里","南廍里"],"67:000:12:140:0004":["67000","67000140004","林里","檨林里"],"67:000:12:180:0018":["67000","67000180018","拔里","𦰡拔里"],"67:000:12:300:0008":["67000","67000300008","石里","石𥕢里"],"67:000:12:350:0003":["67000","67000350003","南里","塭南里"],"67:000:12:350:0024":["67000","67000350024","公里","公塭里"],"10:013:09:090:0012":["10013","10013090012","三村","三廍村"],"10:013:12:170:0001":["10013","10013170001","瓦村","瓦磘村"],"10:013:13:030:0017":["10013","10013030017","下里","下廍里"],"63:000:08:070:0015":["63000","63000070015","糖里","糖廍里"],"64:000:13:030:0027":["64000","64000030027","北里","廍北里"],"64:000:13:030:0028":["64000","64000030028","南里","廍南里"],"65:000:13:030:0017":["65000","65000030017","瓦里","瓦磘里"],"65:000:13:030:0054":["65000","65000030054","灰里","灰磘里"],"65:000:13:040:0045":["65000","65000040045","新里","新廍里"],"65:000:13:200:0004":["65000","65000200004","石里","石𥕢里"],"66:000:16:210:0011":["66000","66000210011","子里","廍子里"],"66:000:16:220:0004":["66000","66000220004","龜壳里","龜売里"],"66:000:17:080:0013":["66000","66000080013","子里","廍子里"],"66:000:17:240:0016":["66000","66000240016","蔗里","蔗廍里"],"67:000:13:070:0015":["67000","67000070015","寮里","寮廍里"],"67:000:13:100:0008":["67000","67000100008","南里","南廍里"],"67:000:13:140:0004":["67000","67000140004","林里","檨林里"],"67:000:13:180:0018":["67000","67000180018","拔里","𦰡拔里"],"67:000:13:300:0008":["67000","67000300008","石里","石𥕢里"],"67:000:13:350:0003":["67000","67000350003","南里","塭南里"],"67:000:13:350:0024":["67000","67000350024","公里","公塭里"],"10:020:02:020:0018":["10020","10020020018","磚里","磚磘里"]});
function checkedCouncil2022Reference(s){
 const a=s?.historicalReferenceScope,c=s?.candidates;
 const scope=council2022FirstCounts[s?.ballot+'-'+s?.countyCode];
 const [rows,n]=Array.isArray(scope)?scope:[scope,scope];
 return s?.office==='council'&&s?.year===2022&&s.electionDate==='2022-11-26'&&s.nature==='regular'&&s.mapRenderable===false&&
  Number.isInteger(n)&&a?.version==='atlas-111-local-2022'&&a.date==='2022-11-18'&&a.unitCodes&&!Array.isArray(a.unitCodes)&&
  Object.keys(a.unitCodes).length===n&&s.units?.length===rows&&Array.isArray(c)&&c.length>0&&new Set(c.map(x=>x.id)).size===c.length&&
  c.every(x=>typeof x.id==='string'&&x.id===x.candidacyRef&&/^cand-[a-z0-9]+$/.test(x.id)&&/^2022-council:[a-z0-9]+$/.test(x.contestId)&&x.listBallot===false);
}
function council2022FirstPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedCouncil2022Reference(s))return pending;
 const a=s.historicalReferenceScope,v=registry.versions?.find(q=>q.version===a.version&&q.date===a.date&&q.status==='historical_reference'&&q.available===true&&q.exactElectionDayBoundary===false);
 const expected='assets/village-history/'+a.date+'/'+s.countyCode+'.json';
 if(!v||v.sha256!=='8d56188e62c77076356c77e7a1c3cc5aed20b19521ffed7ebc4a94468f916d02'||v.countyFiles?.[s.countyCode]!==expected||!/^[0-9a-f]{64}$/.test(v.renderSHA256ByCounty?.[s.countyCode]||''))return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[expected],source:v.source,sha256:v.renderSHA256ByCounty[s.countyCode],attribution:v.attribution,exactElectionDayBoundary:false};
}
function council2022FirstMatches(s,features){
 const out=new Map(),index=new Map(),uses=new Map();
 if(!checkedCouncil2022Reference(s))return out;
 for(const f of features)index.set(f.id,index.has(f.id)?null:f);
 for(const u of s.units){
  if(u.unitType!=='village'||u.county!==s.county||!s.candidates.some(q=>q.contestId===u.contestId&&q.districtCode===u.districtCode))continue;
  const id=s.historicalReferenceScope.unitCodes[u.id],f=index.get(id),a=council2022FirstAliases[u.id];
  if(!f||!/^[0-9]{11}$/.test(id)||!id.startsWith(u.townCode)||f.townId!==u.townCode||f.county!==s.county||!f.d||
     (f.nameOfficial!==u.nameOfficial&&!(a?.[0]===s.countyCode&&a[1]===id&&a[2]===u.nameOfficial&&a[3]===f.nameOfficial)))continue;
  out.set(u.id,f);uses.set(id,(uses.get(id)||0)+1);
 }
 for(const [id,f] of out)if(uses.get(f.id)!==1)out.delete(id);
 return out;
}
const yilan2018ReferenceHash='91e0cc6cecf43b756b3c0d8f48064bce31575461e74c169de8dd8d440e6a570f';
function checkedYilan2018Reference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes, ballot=s?.ballot;
 return s?.year===2018&&s.electionDate==='2018-11-24'&&s.nature==='regular'&&s.countyCode==='10002'&&s.county==='宜兰县'&&s.mapRenderable===false&&
  (s.office==='council'&&['regional','plains','mountain'].includes(ballot)||['mayor','township'].includes(s.office)&&ballot==='regional')&&
  a?.version==='atlas-10711-yilan-corroborated'&&a.date==='2018-11-30'&&m&&!Array.isArray(m)&&Object.keys(m).length===233&&
  new Set(Object.values(m)).size===233&&s.units?.length===233&&new Set(s.units.map(u=>u.id)).size===233&&s.units.every(u=>
   u.unitType==='village'&&u.county===s.county&&/^10002[0-9]{7}$/.test(u.sourceCode)&&
   m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode));
}
function yilan2018Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedYilan2018Reference(s))return pending;
 // The 11/30 cut is later than voting. This sole Yilan county exception is backed by both official alteration lists.
 const a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/10002.json';
 if(!v||v.countyFiles?.['10002']!==f||v.sha256!=='97efde80662435459f14c1fdeec1c9125b08e71fe72db68eebbbb0458793206a'||v.renderSHA256ByCounty?.['10002']!==yilan2018ReferenceHash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:yilan2018ReferenceHash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function yilan2018Matches(s,features){
 const out=new Map();if(!checkedYilan2018Reference(s))return out;
 const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);
 }
 return out;
}

const hsinchu2018CouncilReferenceHash='74bbd2536723e5b7b2d9b312a8617fadc535465932e9d315953a23d4deeaef6b';
function checkedHsinchu2018CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes, ballot=s?.ballot;
 return s?.year===2018&&s.electionDate==='2018-11-24'&&s.nature==='regular'&&s.countyCode==='10004'&&s.county==='新竹县'&&s.mapRenderable===false&&
  (s.office==='council'&&['regional','plains','mountain'].includes(ballot)&&a?.version==='atlas-10711-hsinchu-council-corroborated'||s.office==='township'&&ballot==='regional'&&a?.version==='atlas-10711-hsinchu-township-adjudicated')&&a.date==='2018-11-30'&&m&&!Array.isArray(m)&&Object.keys(m).length===192&&
  new Set(Object.values(m)).size===192&&s.units?.length===192&&new Set(s.units.map(u=>u.id)).size===192&&s.units.every(u=>
   u.unitType==='village'&&u.county===s.county&&u.countyCode===s.countyCode&&/^10004[0-9]{7}$/.test(u.sourceCode)&&
   m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode));
}
function hsinchu2018CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedHsinchu2018CouncilReference(s))return pending;
 // The 11/30 cut is later than voting. The Hsinchu reference match does not certify the election-day boundary.
 const a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/10004.json';
 if(!v||v.countyFiles?.['10004']!==f||v.sha256!=='59f98442f2927df47a2e3e35f9c2ad9130e20f1123abf36c72a0715540ed4543'||v.renderSHA256ByCounty?.['10004']!==hsinchu2018CouncilReferenceHash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:hsinchu2018CouncilReferenceHash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function hsinchu2018CouncilMatches(s,features){
 const out=new Map();if(!checkedHsinchu2018CouncilReference(s))return out;
 const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);
 }
 return out;
}

const hualien2018CouncilReferenceHash='edac974fef9c865e8dd768c1a9fdb1f5868a98b107ff4d71dbccb7ffaef36baf';
function checkedHualien2018CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes, ballot=s?.ballot;
 return s?.year===2018&&s.electionDate==='2018-11-24'&&s.nature==='regular'&&s.countyCode==='10015'&&s.county==='花莲县'&&s.mapRenderable===false&&
  (s.office==='council'&&['regional','plains','mountain'].includes(ballot)&&a?.version==='atlas-10711-hualien-luoshan-topology'||['township','mayor'].includes(s.office)&&ballot==='regional'&&a?.version==='atlas-10711-hualien-luoshan-topology')&&a.date==='2018-11-30'&&m&&!Array.isArray(m)&&Object.keys(m).length===176&&
  new Set(Object.values(m)).size===176&&s.units?.length===176&&new Set(s.units.map(u=>u.id)).size===176&&s.units.every(u=>
   u.unitType==='village'&&u.county===s.county&&u.countyCode===s.countyCode&&/^10015[0-9]{7}$/.test(u.sourceCode)&&
   (s.office==='mayor'?u.votes?.every(([id])=>id.startsWith('2018-mayor:'+s.county+':regional:')):u.contestId?.startsWith('2018-'+s.office+':'+s.county+':'+ballot+':'))&&m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode));
}
function hualien2018CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedHualien2018CouncilReference(s))return pending;
 // The 11/30 cut is later than voting. The Hualien reference match does not certify the election-day boundary.
 const a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/10015-luoshan-topology.json';
 if(!v||v.countyFiles?.['10015']!==f||v.sha256!=='26c9e72211f715364647a69aa03cc4c2da87355efdfe09e6b8951496c79fff86'||v.renderSHA256ByCounty?.['10015']!==hualien2018CouncilReferenceHash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:hualien2018CouncilReferenceHash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function hualien2018CouncilMatches(s,features){
 const out=new Map();if(!checkedHualien2018CouncilReference(s))return out;
 const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);
 }
 return out;
}

const kinmen2018CouncilReferenceHash='45938fc43629d8127e35e98ad85e06b70cfe6e5e93a9511b248a638042440c30';
function checkedKinmen2018CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes, ballot=s?.ballot;
 return s?.year===2018&&s.electionDate==='2018-11-24'&&s.nature==='regular'&&s.countyCode==='09020'&&s.county==='金门县'&&s.mapRenderable===false&&
  (s.office==='council'&&ballot==='regional'&&a?.version==='atlas-10711-kinmen-council-township-corroborated'||s.office==='township'&&ballot==='regional'&&a?.version==='atlas-10711-kinmen-council-township-corroborated')&&a.date==='2018-11-30'&&m&&!Array.isArray(m)&&Object.keys(m).length===37&&
  new Set(Object.values(m)).size===37&&s.units?.length===37&&new Set(s.units.map(u=>u.id)).size===37&&s.units.every(u=>
   u.unitType==='village'&&u.county===s.county&&u.countyCode===s.countyCode&&/^09020[0-9]{7}$/.test(u.sourceCode)&&
   (m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode)));
}
function kinmen2018CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedKinmen2018CouncilReference(s))return pending;
 // The 11/30 cut is later than voting. The Kinmen reference match does not certify the election-day boundary.
 const a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/09020.json';
 if(!v||v.countyFiles?.['09020']!==f||v.sha256!=='3805d3013f854cd760f6423584cf642552bdd7ea95a2aab5a37ea75b9d0b0a5a'||v.renderSHA256ByCounty?.['09020']!==kinmen2018CouncilReferenceHash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:kinmen2018CouncilReferenceHash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function kinmen2018CouncilMatches(s,features){
 const out=new Map();if(!checkedKinmen2018CouncilReference(s))return out;
 const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);
 }
 return out;
}

const chiayiCity2018CouncilReferenceHash='5243fcd5671706018023c4cb02f7a3ffb9464e7a78dfa518bb37dfd754eac80d';
function checkedChiayiCity2018CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes, ballot=s?.ballot;
 return s?.year===2018&&s.electionDate==='2018-11-24'&&s.nature==='regular'&&s.countyCode==='10020'&&s.county==='嘉义市'&&s.mapRenderable===false&&
  (s.office==='council'&&ballot==='regional'&&a?.version==='atlas-10711-chiayi-city-council-corroborated')&&a.date==='2018-11-30'&&m&&!Array.isArray(m)&&Object.keys(m).length===71&&
  new Set(Object.values(m)).size===71&&s.units?.length===84&&new Set(s.units.map(u=>u.id)).size===84&&s.units.every(u=>
   u.unitType==='village'&&u.county===s.county&&u.countyCode===s.countyCode&&/^10020[0-9]{7}$/.test(u.sourceCode)&&
   (['太平里','林森里','北榮里','保安里','北湖里','下埤里','竹村里','大溪里','垂楊里','車店里','慶安里','獅子里','紅瓦里'].includes(u.nameOfficial)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode)));
}
function chiayiCity2018CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedChiayiCity2018CouncilReference(s))return pending;
 // The 11/30 cut is later than voting. The Chiayi City reference match does not certify the election-day boundary.
 const a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/10020.json';
 if(!v||v.countyFiles?.['10020']!==f||v.sha256!=='221919d0118ec862aac7f9ed29148d28090b5df0661aacbd77ba7d80297e68e2'||v.renderSHA256ByCounty?.['10020']!==chiayiCity2018CouncilReferenceHash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:chiayiCity2018CouncilReferenceHash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function chiayiCity2018CouncilMatches(s,features){
 const out=new Map();if(!checkedChiayiCity2018CouncilReference(s))return out;
 const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);
 }
 return out;
}

const chiayiCounty2018CouncilReferenceHash='606a1e79940bb6f89e5372fcdc058064aff55587a1a3a01005c5ee6e65950b84';
function checkedChiayiCounty2018CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes, ballot=s?.ballot;
 return s?.year===2018&&s.electionDate==='2018-11-24'&&s.nature==='regular'&&s.countyCode==='10010'&&s.county==='嘉义县'&&s.mapRenderable===false&&
  ((s.office==='council'&&['regional','mountain'].includes(ballot)||['township','mayor'].includes(s.office)&&ballot==='regional')&&a?.version==='atlas-10711-chiayi-county-taixing-precision')&&a.date==='2018-11-30'&&m&&!Array.isArray(m)&&Object.keys(m).length===357&&
  new Set(Object.values(m)).size===357&&s.units?.length===357&&new Set(s.units.map(u=>u.id)).size===357&&s.units.every(u=>
   u.unitType==='village'&&u.county===s.county&&u.countyCode===s.countyCode&&/^10010[0-9]{7}$/.test(u.sourceCode)&&
   (s.office==='mayor'?u.votes?.every(([id])=>id.startsWith('2018-mayor:'+s.county+':regional:')):u.contestId?.startsWith('2018-'+s.office+':'+s.county+':'+ballot+':'))&&m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode));
}
function chiayiCounty2018CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedChiayiCounty2018CouncilReference(s))return pending;
 // The 11/30 cut is later than voting. The Chiayi County reference match does not certify the election-day boundary.
 const a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/10010-taixing-precision.json';
 if(!v||v.countyFiles?.['10010']!==f||v.sha256!=='4833450b4dfd47c56d7c0b7d4619e06994e79b78fdb74bb7d04b72f4a1929727'||v.renderSHA256ByCounty?.['10010']!==chiayiCounty2018CouncilReferenceHash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:chiayiCounty2018CouncilReferenceHash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function chiayiCounty2018CouncilMatches(s,features){
 const out=new Map();if(!checkedChiayiCounty2018CouncilReference(s))return out;
 const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);
 }
 return out;
}

const yunlin2018LocalReferenceHash='3307cd788e20328ec5a34cdea86cf85f20470b6b342e18eae57d31083395e5b2';
function checkedYunlin2018LocalReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes, ballot=s?.ballot;
 return s?.year===2018&&s.electionDate==='2018-11-24'&&s.nature==='regular'&&s.countyCode==='10009'&&s.county==='云林县'&&s.mapRenderable===false&&
  ((['council','township'].includes(s.office)&&ballot==='regional')&&a?.version==='atlas-10711-yunlin-council-township-corroborated')&&a.date==='2018-11-30'&&m&&!Array.isArray(m)&&Object.keys(m).length===375&&
  new Set(Object.values(m)).size===375&&s.units?.length===391&&new Set(s.units.map(u=>u.id)).size===391&&s.units.every(u=>
   u.unitType==='village'&&u.county===s.county&&u.countyCode===s.countyCode&&/^10009[0-9]{7}$/.test(u.sourceCode)&&
   (s.office==='mayor'?u.votes?.every(([id])=>id.startsWith('2018-mayor:'+s.county+':regional:')):u.contestId?.startsWith('2018-'+s.office+':'+s.county+':'+ballot+':'))&&(["100090100018","100090100027","100090900005","100090900014","100090700006","100090700011","100090800004","100090400017","100090400023","100091100006","100091100011","100091300002","100091600001","100091800016","100091800021","100092000021"].includes(u.sourceCode)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode)));
}
function yunlin2018LocalPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedYunlin2018LocalReference(s))return pending;
 // The 11/30 cut is later than voting. The Yunlin reference match does not certify the election-day boundary.
 const a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/10009.json';
 if(!v||v.countyFiles?.['10009']!==f||v.sha256!=='9cbda7cb89d86ba1f192388416b7f6ae2e209ce7b85bba9271da4716cac66c9e'||v.renderSHA256ByCounty?.['10009']!==yunlin2018LocalReferenceHash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:yunlin2018LocalReferenceHash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function yunlin2018LocalMatches(s,features){
 const out=new Map();if(!checkedYunlin2018LocalReference(s))return out;
 const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);
 }
 return out;
}

const pingtung2018LocalReferenceHash='95bd16883ad6a71c3f2adb48da4300f1aa044612eb0c52537678d833c01529f8';
function checkedPingtung2018LocalReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes, ballot=s?.ballot;
 return s?.year===2018&&s.electionDate==='2018-11-24'&&s.nature==='regular'&&s.countyCode==='10013'&&s.county==='屏东县'&&s.mapRenderable===false&&
  ((s.office==='council'&&['regional','plains','mountain'].includes(ballot)||s.office==='township'&&ballot==='regional')&&a?.version==='atlas-10711-pingtung-council-township-corroborated')&&a.date==='2018-11-30'&&m&&!Array.isArray(m)&&Object.keys(m).length===461&&
  new Set(Object.values(m)).size===461&&s.units?.length===463&&new Set(s.units.map(u=>u.id)).size===463&&s.units.every(u=>
   u.unitType==='village'&&u.county===s.county&&u.countyCode===s.countyCode&&/^10013[0-9]{7}$/.test(u.sourceCode)&&
   (s.office==='mayor'?u.votes?.every(([id])=>id.startsWith('2018-mayor:'+s.county+':regional:')):u.contestId?.startsWith('2018-'+s.office+':'+s.county+':'+ballot+':'))&&(["100132800005","100132800006"].includes(u.sourceCode)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode)));
}
function pingtung2018LocalPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedPingtung2018LocalReference(s))return pending;
 // The 11/30 cut is later than voting. The Pingtung reference match does not certify the election-day boundary.
 const a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/10013.json';
 if(!v||v.countyFiles?.['10013']!==f||v.sha256!=='79473833196e9d3886bc4bfca39ebbb98b3ba116de9980d1528d48b609033052'||v.renderSHA256ByCounty?.['10013']!==pingtung2018LocalReferenceHash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:pingtung2018LocalReferenceHash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function pingtung2018LocalMatches(s,features){
 const out=new Map();if(!checkedPingtung2018LocalReference(s))return out;
 const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);
 }
 return out;
}

const tainan2018LocalReferenceHash='a5a219d87bc68f014234f045e72157dfdcd54b5075059e67aa5ddcb1daa36cf8';
function checkedTainan2018LocalReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes, ballot=s?.ballot;
 return s?.year===2018&&s.electionDate==='2018-11-24'&&s.nature==='regular'&&s.countyCode==='67000'&&s.county==='台南市'&&s.mapRenderable===false&&
  ((s.office==='council'&&['regional','plains','mountain'].includes(ballot)||s.office==='mayor'&&ballot==='regional')&&a?.version==='atlas-10711-tainan-council-precision')&&a.date==='2018-11-30'&&m&&!Array.isArray(m)&&Object.keys(m).length===648&&
  new Set(Object.values(m)).size===648&&s.units?.length===649&&new Set(s.units.map(u=>u.id)).size===649&&s.units.every(u=>
   u.unitType==='village'&&u.county===s.county&&u.countyCode===s.countyCode&&/^67000[0-9]{7}$/.test(u.sourceCode)&&
   (s.office==='mayor'?u.votes?.every(([id])=>id.startsWith('2018-mayor:'+s.county+':regional:')):u.contestId?.startsWith('2018-'+s.office+':'+s.county+':'+ballot+':'))&&(["670003500014"].includes(u.sourceCode)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode)));
}
function tainan2018LocalPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedTainan2018LocalReference(s))return pending;
 // The 11/30 cut is later than voting. The Tainan reference match does not certify the election-day boundary.
 const a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/67000-reference-precision.json';
 if(!v||v.countyFiles?.['67000']!==f||v.sha256!=='f4182469090466325c041e9e482966962138cdfc92c770b72489483679f1f5da'||v.renderSHA256ByCounty?.['67000']!==tainan2018LocalReferenceHash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:tainan2018LocalReferenceHash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function tainan2018LocalMatches(s,features){
 const out=new Map();if(!checkedTainan2018LocalReference(s))return out;
 const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);
 }
 return out;
}

const threeCounty2018LocalReferences=Object.freeze({
 '10007':{county:'彰化县',rows:589,n:588,held:['100070100039'],file:'assets/village-history/2018-11-30/10007-reference-precision.json',hash:'f0ef996843f70ca0f3279b52ce9e5b2a0c910d52babd931df1cd417984527180'},
 '10005':{county:'苗栗县',rows:275,n:275,held:[],file:'assets/village-history/2018-11-30/10005.json',hash:'9609879374c238b855e3901268d54df95d532677eac698288275a318d5b11283'},
 '10008':{county:'南投县',rows:262,n:260,held:['100080100020','100080300016'],file:'assets/village-history/2018-11-30/10008.json',hash:'3e81cf9b27c5d4897ca7ab69ded18676e213b295e3e847f949cea0b5557be67c'}
});
function checkedThreeCounty2018LocalReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,b=s?.ballot,c=threeCounty2018LocalReferences[s?.countyCode];
 if(!c||s.year!==2018||s.electionDate!=='2018-11-24'||s.nature!=='regular'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10711-three-county-corroborated'||a.date!=='2018-11-30'||!m||Array.isArray(m))return false;
 if(!(s.office==='council'&&['regional','plains','mountain'].includes(b)&&!(s.countyCode==='10007'&&b==='mountain')||s.office==='township'&&b==='regional'||s.office==='mayor'&&b==='regional'&&s.countyCode==='10007'))return false;
 return Object.keys(m).length===c.n&&new Set(Object.values(m)).size===c.n&&s.units?.length===c.rows&&new Set(s.units.map(u=>u.id)).size===c.rows&&s.units.every(u=>
  u.unitType==='village'&&u.county===s.county&&u.countyCode===s.countyCode&&new RegExp('^'+s.countyCode+'[0-9]{7}$').test(u.sourceCode)&&
  (s.office==='mayor'?u.votes?.every(([id])=>id.startsWith('2018-mayor:'+s.county+':regional:')):u.contestId?.startsWith('2018-'+s.office+':'+s.county+':'+b+':'))&&
  (c.held.includes(u.sourceCode)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode)));
}
function threeCounty2018LocalPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedThreeCounty2018LocalReference(s))return pending;
 const a=s.historicalReferenceScope,c=threeCounty2018LocalReferences[s.countyCode],v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='e1468803bd90f3fb86dac2e7d73e5b882f3605d45237af5ffeb2bdb8e49e4aba'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function threeCounty2018LocalMatches(s,features){
 const out=new Map();if(!checkedThreeCounty2018LocalReference(s))return out;const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const county2009CouncilReference=Object.freeze({"10002-regional":{"county":"宜兰县","rows":235,"n":235,"held":[],"file":"assets/village-history/2011-01-01/10002-2009-mayor-reference.json","hash":"e7643c79d0d8e8323b839f59eb6d77088a3afce5bc1712eb8f42da81af352cbb"},"10003-regional":{"county":"桃园县","rows":471,"n":149,"held":["10:003:02:070:0077","10:003:02:070:0078","10:003:02:070:0079","10:003:02:070:0080","10:003:02:070:0081","10:003:02:070:0082","10:003:02:070:0083","10:003:02:070:0084","10:003:02:070:0085","10:003:02:070:0086","10:003:02:070:0087","10:003:02:070:0088","10:003:02:070:0089","10:003:02:070:0090","10:003:02:070:0091","10:003:02:070:0092","10:003:02:070:0093","10:003:02:070:0094","10:003:02:070:0095","10:003:02:070:0096","10:003:02:070:0097","10:003:02:070:0098","10:003:02:070:0099","10:003:02:070:0100","10:003:02:070:0101","10:003:02:070:0102","10:003:02:070:0103","10:003:02:070:0104","10:003:02:070:0105","10:003:02:070:0106","10:003:03:080:0107","10:003:03:080:0108","10:003:03:080:0109","10:003:03:080:0110","10:003:03:080:0111","10:003:03:080:0112","10:003:03:080:0113","10:003:03:080:0114","10:003:03:080:0115","10:003:03:080:0116","10:003:03:080:0117","10:003:03:080:0118","10:003:03:080:0119","10:003:03:080:0120","10:003:03:080:0121","10:003:03:080:0122","10:003:03:080:0123","10:003:03:080:0124","10:003:03:080:0125","10:003:03:080:0126","10:003:03:080:0127","10:003:03:080:0128","10:003:03:080:0129","10:003:03:080:0130","10:003:03:080:0131","10:003:03:080:0132","10:003:03:080:0133","10:003:03:080:0134","10:003:03:080:0135","10:003:03:080:0136","10:003:03:080:0137","10:003:03:080:0138","10:003:03:080:0139","10:003:03:080:0140","10:003:03:080:0141","10:003:03:080:0142","10:003:03:080:0143","10:003:03:080:0144","10:003:03:080:0145","10:003:03:080:0146","10:003:03:080:0147","10:003:03:080:0148","10:003:03:080:0149","10:003:03:080:0150","10:003:03:080:0151","10:003:03:080:0152","10:003:04:05A:0153","10:003:04:05A:0154","10:003:04:05A:0155","10:003:04:05A:0156","10:003:04:05A:0157","10:003:04:05A:0158","10:003:04:05A:0159","10:003:04:05A:0160","10:003:04:05A:0161","10:003:04:05A:0162","10:003:04:05A:0163","10:003:04:05A:0164","10:003:04:05A:0165","10:003:04:05A:0166","10:003:04:05A:0167","10:003:04:05A:0168","10:003:04:05A:0169","10:003:04:05A:0170","10:003:04:05A:0171","10:003:04:05A:0172","10:003:04:05A:0173","10:003:04:05A:0174","10:003:04:05A:0175","10:003:04:05A:0176","10:003:04:05A:0177","10:003:04:05A:0178","10:003:05:060:0179","10:003:05:060:0180","10:003:05:060:0181","10:003:05:060:0182","10:003:05:060:0183","10:003:05:060:0184","10:003:05:060:0185","10:003:05:060:0186","10:003:05:060:0187","10:003:05:060:0188","10:003:05:060:0189","10:003:05:060:0190","10:003:05:060:0191","10:003:05:060:0192","10:003:05:060:0193","10:003:05:060:0194","10:003:05:060:0195","10:003:05:060:0196","10:003:06:130:0224","10:003:06:130:0225","10:003:06:130:0226","10:003:06:130:0227","10:003:06:130:0228","10:003:06:130:0229","10:003:06:130:0230","10:003:06:130:0231","10:003:06:130:0232","10:003:06:130:0233","10:003:07:020:0234","10:003:07:020:0235","10:003:07:020:0236","10:003:07:020:0237","10:003:07:020:0238","10:003:07:020:0239","10:003:07:020:0240","10:003:07:020:0241","10:003:07:020:0242","10:003:07:020:0243","10:003:07:020:0244","10:003:07:020:0245","10:003:07:020:0246","10:003:07:020:0247","10:003:07:020:0248","10:003:07:020:0249","10:003:07:020:0250","10:003:07:020:0251","10:003:07:020:0252","10:003:07:020:0253","10:003:07:020:0254","10:003:07:020:0255","10:003:07:020:0256","10:003:07:020:0257","10:003:07:020:0258","10:003:07:020:0259","10:003:07:020:0260","10:003:07:020:0261","10:003:07:020:0262","10:003:07:020:0263","10:003:07:020:0264","10:003:07:020:0265","10:003:07:020:0266","10:003:07:020:0267","10:003:07:020:0268","10:003:07:020:0269","10:003:07:020:0270","10:003:07:020:0271","10:003:07:020:0272","10:003:07:020:0273","10:003:07:020:0274","10:003:07:020:0275","10:003:07:020:0276","10:003:07:020:0277","10:003:07:020:0278","10:003:07:020:0279","10:003:07:020:0280","10:003:07:020:0281","10:003:07:020:0282","10:003:07:020:0283","10:003:07:020:0284","10:003:07:020:0285","10:003:07:020:0286","10:003:07:020:0287","10:003:07:020:0288","10:003:07:020:0289","10:003:07:020:0290","10:003:07:020:0291","10:003:07:020:0292","10:003:07:020:0293","10:003:07:020:0294","10:003:07:020:0295","10:003:07:020:0296","10:003:07:020:0297","10:003:07:020:0298","10:003:07:020:0299","10:003:07:020:0300","10:003:07:020:0301","10:003:07:020:0302","10:003:07:020:0303","10:003:07:020:0304","10:003:07:020:0305","10:003:07:020:0306","10:003:07:020:0307","10:003:07:020:0308","10:003:07:020:0309","10:003:07:020:0310","10:003:07:020:0311","10:003:07:020:0312","10:003:07:020:0313","10:003:07:020:0314","10:003:09:04A:0361","10:003:09:04A:0362","10:003:09:04A:0363","10:003:09:04A:0364","10:003:09:04A:0365","10:003:09:04A:0366","10:003:09:04A:0367","10:003:09:04A:0368","10:003:09:04A:0369","10:003:09:04A:0370","10:003:09:04A:0371","10:003:09:04A:0372","10:003:09:04A:0373","10:003:09:04A:0374","10:003:09:04A:0375","10:003:09:04A:0376","10:003:09:04A:0377","10:003:09:04A:0378","10:003:09:04A:0379","10:003:09:04A:0380","10:003:09:04A:0381","10:003:09:04A:0382","10:003:09:04A:0383","10:003:09:04A:0384","10:003:09:04A:0385","10:003:09:04A:0386","10:003:09:04A:0387","10:003:09:04A:0388","10:003:09:04A:0389","10:003:09:04A:0390","10:003:09:04A:0391","10:003:09:04A:0392","10:003:09:04A:0393","10:003:09:04A:0394","10:003:09:04A:0395","10:003:10:090:0396","10:003:10:090:0397","10:003:10:090:0398","10:003:10:090:0399","10:003:10:090:0400","10:003:10:090:0401","10:003:10:090:0402","10:003:10:090:0403","10:003:10:090:0404","10:003:10:090:0405","10:003:10:090:0406","10:003:10:090:0407","10:003:10:090:0408","10:003:10:090:0409","10:003:10:090:0410","10:003:10:090:0411","10:003:10:090:0412","10:003:10:090:0413","10:003:10:090:0414","10:003:10:090:0415","10:003:10:090:0416","10:003:10:090:0417","10:003:10:090:0418","10:003:10:090:0419","10:003:10:090:0420","10:003:10:090:0421","10:003:10:090:0422","10:003:10:090:0423","10:003:10:090:0424","10:003:10:090:0425","10:003:11:110:0426","10:003:11:110:0427","10:003:11:110:0428","10:003:11:110:0429","10:003:11:110:0430","10:003:11:110:0431","10:003:11:110:0432","10:003:11:110:0433","10:003:11:110:0434","10:003:11:110:0435","10:003:11:110:0436","10:003:11:110:0437","10:003:11:110:0438","10:003:11:110:0439","10:003:11:110:0440","10:003:11:110:0441","10:003:11:110:0442","10:003:11:110:0443","10:003:11:110:0444","10:003:11:110:0445","10:003:11:110:0446","10:003:11:110:0447","10:003:11:110:0448","10:003:12:120:0449","10:003:12:120:0450","10:003:12:120:0451","10:003:12:120:0452","10:003:12:120:0453","10:003:12:120:0454","10:003:12:120:0455","10:003:12:120:0456","10:003:12:120:0457","10:003:12:120:0458","10:003:12:120:0459","10:003:12:120:0460","10:003:12:120:0461","10:003:12:120:0462","10:003:12:120:0463","10:003:12:120:0464","10:003:12:120:0465","10:003:12:120:0466","10:003:12:120:0467","10:003:12:120:0468","10:003:12:120:0469","10:003:12:120:0470","10:003:12:120:0471"],"file":"assets/village-history/2011-01-01/10003-2009-mayor-reference.json","hash":"30b1b073d0475c2e14569a2ab28ba6c90ed3b5456c717cb5cf1d94f40aad6c32"},"10004-regional":{"county":"新竹县","rows":188,"n":187,"held":["10:004:06:120:0177"],"file":"assets/village-history/2011-01-01/10004-2009-mayor-reference.json","hash":"2dd384fea44e68adfd022ef82cc613285756c7de5d9ff002b68b43c9181855b3"},"10005-regional":{"county":"苗栗县","rows":272,"n":211,"held":["10:005:01:090:0040","10:005:01:090:0041","10:005:02:130:0068","10:005:02:130:0069","10:005:03:020:0119","10:005:03:020:0126","10:005:04:040:0163","10:005:04:040:0164","10:005:04:040:0165","10:005:04:040:0166","10:005:04:040:0167","10:005:04:040:0168","10:005:04:040:0169","10:005:04:040:0170","10:005:04:040:0171","10:005:04:040:0172","10:005:04:040:0173","10:005:04:040:0174","10:005:04:040:0175","10:005:04:040:0176","10:005:04:040:0177","10:005:04:040:0178","10:005:04:040:0179","10:005:04:040:0180","10:005:04:040:0181","10:005:04:040:0182","10:005:04:040:0183","10:005:04:040:0184","10:005:04:040:0185","10:005:05:05A:0186","10:005:05:05A:0187","10:005:05:05A:0188","10:005:05:05A:0189","10:005:05:05A:0190","10:005:05:05A:0191","10:005:05:05A:0192","10:005:05:05A:0193","10:005:05:05A:0194","10:005:05:05A:0195","10:005:05:05A:0196","10:005:05:05A:0197","10:005:05:05A:0198","10:005:05:05A:0199","10:005:05:05A:0200","10:005:05:05A:0201","10:005:05:05A:0202","10:005:05:05A:0203","10:005:05:05A:0204","10:005:05:05A:0205","10:005:05:05A:0206","10:005:05:05A:0207","10:005:05:05A:0208","10:005:05:05A:0209","10:005:05:05A:0210","10:005:05:05A:0211","10:005:05:05A:0212","10:005:05:05A:0213","10:005:05:05A:0214","10:005:05:05A:0215","10:005:05:05A:0216","10:005:06:070:0263"],"file":"assets/village-history/2011-01-01/10005-2009-mayor-reference.json","hash":"0549085b5214d98019dafe27b2059f249c1d18abb0b23d0e08d8e4410f518fcc"},"10007-regional":{"county":"彰化县","rows":589,"n":541,"held":["10:007:01:010:0042","10:007:04:10A:0226","10:007:04:10A:0227","10:007:04:10A:0228","10:007:04:10A:0229","10:007:04:10A:0230","10:007:04:10A:0231","10:007:04:10A:0232","10:007:04:10A:0233","10:007:04:10A:0234","10:007:04:10A:0235","10:007:04:10A:0236","10:007:04:10A:0237","10:007:04:10A:0238","10:007:04:10A:0239","10:007:04:10A:0240","10:007:04:10A:0241","10:007:04:10A:0242","10:007:04:10A:0243","10:007:04:10A:0244","10:007:04:10A:0245","10:007:04:10A:0246","10:007:04:10A:0247","10:007:04:10A:0248","10:007:04:10A:0249","10:007:04:10A:0250","10:007:04:10A:0251","10:007:04:10A:0252","10:007:04:10A:0253","10:007:04:10A:0254","10:007:04:10A:0255","10:007:04:10A:0256","10:007:04:10A:0257","10:007:04:10A:0258","10:007:04:10A:0259","10:007:04:10A:0260","10:007:04:10A:0261","10:007:04:10A:0262","10:007:04:10A:0263","10:007:04:10A:0264","10:007:04:10A:0265","10:007:04:10A:0266","10:007:05:140:0341","10:007:05:150:0365","10:007:05:150:0366","10:007:05:150:0367","10:007:05:150:0373","10:007:08:240:0549"],"file":"assets/village-history/2011-01-01/10007-2009-mayor-reference.json","hash":"bb1054e9ade850ec244950cdcd8b4f6809ac4bd3a798d9d0daed50e8acfc9a5f"},"10008-regional":{"county":"南投县","rows":263,"n":257,"held":["10:008:03:050:0133","10:008:03:120:0244","10:008:03:120:0247","10:008:04:040:0116","10:008:04:070:0169","10:008:05:100:0207"],"file":"assets/village-history/2011-01-01/10008-2009-mayor-reference.json","hash":"1505f51faf2bf6e69d033e35c1232964d746f37a5077e29768e23838abea768f"},"10009-regional":{"county":"云林县","rows":387,"n":381,"held":["10:009:03:170:0133","10:009:05:130:0003","10:009:05:160:0013","10:009:05:180:0111","10:009:05:180:0112","10:009:06:200:0177"],"file":"assets/village-history/2011-01-01/10009-2009-mayor-reference.json","hash":"e78058c3531da96d0844f4fefa40a6f5736e2ecb827c73bc76e3b57611a544c8"},"10010-regional":{"county":"嘉义县","rows":357,"n":353,"held":["10:010:02:050:0076","10:010:03:150:0152","10:010:03:150:0161","10:010:04:020:0175"],"file":"assets/village-history/2011-01-01/10010-2009-mayor-reference.json","hash":"75fe31a7c97e34db70f2dc1a69a08c6c5bdb65da314788b95a138dbc71fdb3c9"},"10013-regional":{"county":"屏东县","rows":451,"n":436,"held":["10:013:01:010:0001","10:013:01:010:0002","10:013:01:010:0003","10:013:01:010:0005","10:013:01:010:0006","10:013:01:010:0007","10:013:01:010:0008","10:013:01:010:0009","10:013:01:010:0025","10:013:01:010:0044","10:013:01:010:0063","10:013:02:270:0446","10:013:02:280:0402","10:013:04:170:0311","10:013:06:040:0114"],"file":"assets/village-history/2011-01-01/10013-2009-mayor-reference.json","hash":"411c3d7c35fbb545ac058ce4216827e706ffc8f219579b592f9bad554a9e50a7"},"10014-regional":{"county":"台东县","rows":149,"n":146,"held":["10:014:03:020:0050","10:014:03:080:0105","10:014:04:120:0127"],"file":"assets/village-history/2011-01-01/10014-2009-mayor-reference.json","hash":"b26ce710034b56db3c724f284fe7184f881ead2c57c4c166fd3b8e78218fd3d8"},"10015-regional":{"county":"花莲县","rows":174,"n":169,"held":["10:015:01:010:0012","10:015:01:010:0013","10:015:01:010:0019","10:015:02:110:0053","10:015:02:110:0058"],"file":"assets/village-history/2011-01-01/10015-2009-mayor-reference.json","hash":"470731c3a4dbc715276a9a6b9a2db4e29c40e975b26333a95bccfc4d37902d67"},"10016-regional":{"county":"澎湖县","rows":96,"n":62,"held":["10:016:01:010:0001","10:016:01:010:0002","10:016:01:010:0003","10:016:01:010:0004","10:016:01:010:0005","10:016:01:010:0006","10:016:01:010:0007","10:016:01:010:0008","10:016:01:010:0009","10:016:01:010:0010","10:016:01:010:0011","10:016:01:010:0012","10:016:01:010:0013","10:016:01:010:0014","10:016:01:010:0015","10:016:01:010:0016","10:016:01:010:0017","10:016:01:010:0018","10:016:01:010:0019","10:016:01:010:0020","10:016:01:010:0021","10:016:01:010:0022","10:016:01:010:0023","10:016:01:010:0024","10:016:01:010:0025","10:016:01:010:0026","10:016:01:010:0027","10:016:01:010:0028","10:016:01:010:0029","10:016:01:010:0030","10:016:01:010:0031","10:016:01:010:0032","10:016:01:010:0033","10:016:02:020:0055"],"file":"assets/village-history/2011-01-01/10016-2009-mayor-reference.json","hash":"380787e11da69743cf463b7fd234b8165e1ea5efa04410022866e374a642088e"},"09007-regional":{"county":"连江县","rows":8,"n":1,"held":["09:007:01:010:0002","09:007:01:010:0003","09:007:02:020:0004","09:007:02:020:0005","09:007:03:030:0006","09:007:03:030:0007","09:007:04:040:0008"],"file":"assets/village-history/2011-01-01/09007-2009-mayor-reference.json","hash":"8d246f57231020a7548797cbfdfc4428cbe06ac167b2dc729b2d42ef3c9c3e53"},"09020-regional":{"county":"金门县","rows":37,"n":37,"held":[],"file":"assets/village-history/2011-01-01/09020-2009-mayor-reference.json","hash":"f1ef7537109920acbd82b2b7d85af8aaf630299a7a4135f24df1d7355ba0ddad"},"10017-regional":{"county":"基隆市","rows":157,"n":157,"held":[],"file":"assets/village-history/2011-01-01/10017-2009-mayor-reference.json","hash":"1b8273661261a354df53529564962fce1a9300f2eacf8f3cf458ca00cdaec24f"},"10018-regional":{"county":"新竹市","rows":119,"n":117,"held":["10:018:01:010:0001","10:018:03:020:0053"],"file":"assets/village-history/2011-01-01/10018-2009-mayor-reference.json","hash":"09bce3225b9747948dccf2c80dca365e2040c2bdce83e6de1fa6e602ca778e3f"},"10020-regional":{"county":"嘉义市","rows":108,"n":0,"held":["10:020:01:010:0001","10:020:01:010:0002","10:020:01:010:0003","10:020:01:010:0004","10:020:01:010:0005","10:020:01:010:0006","10:020:01:010:0007","10:020:01:010:0008","10:020:01:010:0009","10:020:01:010:0010","10:020:01:010:0011","10:020:01:010:0012","10:020:01:010:0013","10:020:01:010:0014","10:020:01:010:0015","10:020:01:010:0016","10:020:01:010:0017","10:020:01:010:0018","10:020:01:010:0019","10:020:01:010:0020","10:020:01:010:0021","10:020:01:010:0022","10:020:01:010:0023","10:020:01:010:0024","10:020:01:010:0025","10:020:01:010:0026","10:020:01:010:0027","10:020:01:010:0028","10:020:01:010:0029","10:020:01:010:0030","10:020:01:010:0031","10:020:01:010:0032","10:020:01:010:0033","10:020:01:010:0034","10:020:01:010:0035","10:020:01:010:0036","10:020:01:010:0037","10:020:01:010:0038","10:020:01:010:0039","10:020:01:010:0040","10:020:01:010:0041","10:020:01:010:0042","10:020:01:010:0043","10:020:01:010:0044","10:020:01:010:0045","10:020:01:010:0046","10:020:01:010:0047","10:020:01:010:0048","10:020:01:010:0049","10:020:01:010:0050","10:020:01:010:0051","10:020:01:010:0052","10:020:01:010:0053","10:020:02:020:0054","10:020:02:020:0055","10:020:02:020:0056","10:020:02:020:0057","10:020:02:020:0058","10:020:02:020:0059","10:020:02:020:0060","10:020:02:020:0061","10:020:02:020:0062","10:020:02:020:0063","10:020:02:020:0064","10:020:02:020:0065","10:020:02:020:0066","10:020:02:020:0067","10:020:02:020:0068","10:020:02:020:0069","10:020:02:020:0070","10:020:02:020:0071","10:020:02:020:0072","10:020:02:020:0073","10:020:02:020:0074","10:020:02:020:0075","10:020:02:020:0076","10:020:02:020:0077","10:020:02:020:0078","10:020:02:020:0079","10:020:02:020:0080","10:020:02:020:0081","10:020:02:020:0082","10:020:02:020:0083","10:020:02:020:0084","10:020:02:020:0085","10:020:02:020:0086","10:020:02:020:0087","10:020:02:020:0088","10:020:02:020:0089","10:020:02:020:0090","10:020:02:020:0091","10:020:02:020:0092","10:020:02:020:0093","10:020:02:020:0094","10:020:02:020:0095","10:020:02:020:0096","10:020:02:020:0097","10:020:02:020:0098","10:020:02:020:0099","10:020:02:020:0100","10:020:02:020:0101","10:020:02:020:0102","10:020:02:020:0103","10:020:02:020:0104","10:020:02:020:0105","10:020:02:020:0106","10:020:02:020:0107","10:020:02:020:0108"],"file":null,"hash":null},"10002-plains":{"county":"宜兰县","rows":235,"n":235,"held":[],"file":"assets/village-history/2011-01-01/10002-2009-mayor-reference.json","hash":"e7643c79d0d8e8323b839f59eb6d77088a3afce5bc1712eb8f42da81af352cbb"},"10003-plains":{"county":"桃园县","rows":471,"n":149,"held":["10:003:13:020:0234","10:003:13:020:0235","10:003:13:020:0236","10:003:13:020:0237","10:003:13:020:0238","10:003:13:020:0239","10:003:13:020:0240","10:003:13:020:0241","10:003:13:020:0242","10:003:13:020:0243","10:003:13:020:0244","10:003:13:020:0245","10:003:13:020:0246","10:003:13:020:0247","10:003:13:020:0248","10:003:13:020:0249","10:003:13:020:0250","10:003:13:020:0251","10:003:13:020:0252","10:003:13:020:0253","10:003:13:020:0254","10:003:13:020:0255","10:003:13:020:0256","10:003:13:020:0257","10:003:13:020:0258","10:003:13:020:0259","10:003:13:020:0260","10:003:13:020:0261","10:003:13:020:0262","10:003:13:020:0263","10:003:13:020:0264","10:003:13:020:0265","10:003:13:020:0266","10:003:13:020:0267","10:003:13:020:0268","10:003:13:020:0269","10:003:13:020:0270","10:003:13:020:0271","10:003:13:020:0272","10:003:13:020:0273","10:003:13:020:0274","10:003:13:020:0275","10:003:13:020:0276","10:003:13:020:0277","10:003:13:020:0278","10:003:13:020:0279","10:003:13:020:0280","10:003:13:020:0281","10:003:13:020:0282","10:003:13:020:0283","10:003:13:020:0284","10:003:13:020:0285","10:003:13:020:0286","10:003:13:020:0287","10:003:13:020:0288","10:003:13:020:0289","10:003:13:020:0290","10:003:13:020:0291","10:003:13:020:0292","10:003:13:020:0293","10:003:13:020:0294","10:003:13:020:0295","10:003:13:020:0296","10:003:13:020:0297","10:003:13:020:0298","10:003:13:020:0299","10:003:13:020:0300","10:003:13:020:0301","10:003:13:020:0302","10:003:13:020:0303","10:003:13:020:0304","10:003:13:020:0305","10:003:13:020:0306","10:003:13:020:0307","10:003:13:020:0308","10:003:13:020:0309","10:003:13:020:0310","10:003:13:020:0311","10:003:13:020:0312","10:003:13:020:0313","10:003:13:020:0314","10:003:13:04A:0361","10:003:13:04A:0362","10:003:13:04A:0363","10:003:13:04A:0364","10:003:13:04A:0365","10:003:13:04A:0366","10:003:13:04A:0367","10:003:13:04A:0368","10:003:13:04A:0369","10:003:13:04A:0370","10:003:13:04A:0371","10:003:13:04A:0372","10:003:13:04A:0373","10:003:13:04A:0374","10:003:13:04A:0375","10:003:13:04A:0376","10:003:13:04A:0377","10:003:13:04A:0378","10:003:13:04A:0379","10:003:13:04A:0380","10:003:13:04A:0381","10:003:13:04A:0382","10:003:13:04A:0383","10:003:13:04A:0384","10:003:13:04A:0385","10:003:13:04A:0386","10:003:13:04A:0387","10:003:13:04A:0388","10:003:13:04A:0389","10:003:13:04A:0390","10:003:13:04A:0391","10:003:13:04A:0392","10:003:13:04A:0393","10:003:13:04A:0394","10:003:13:04A:0395","10:003:13:05A:0153","10:003:13:05A:0154","10:003:13:05A:0155","10:003:13:05A:0156","10:003:13:05A:0157","10:003:13:05A:0158","10:003:13:05A:0159","10:003:13:05A:0160","10:003:13:05A:0161","10:003:13:05A:0162","10:003:13:05A:0163","10:003:13:05A:0164","10:003:13:05A:0165","10:003:13:05A:0166","10:003:13:05A:0167","10:003:13:05A:0168","10:003:13:05A:0169","10:003:13:05A:0170","10:003:13:05A:0171","10:003:13:05A:0172","10:003:13:05A:0173","10:003:13:05A:0174","10:003:13:05A:0175","10:003:13:05A:0176","10:003:13:05A:0177","10:003:13:05A:0178","10:003:13:060:0179","10:003:13:060:0180","10:003:13:060:0181","10:003:13:060:0182","10:003:13:060:0183","10:003:13:060:0184","10:003:13:060:0185","10:003:13:060:0186","10:003:13:060:0187","10:003:13:060:0188","10:003:13:060:0189","10:003:13:060:0190","10:003:13:060:0191","10:003:13:060:0192","10:003:13:060:0193","10:003:13:060:0194","10:003:13:060:0195","10:003:13:060:0196","10:003:13:070:0077","10:003:13:070:0078","10:003:13:070:0079","10:003:13:070:0080","10:003:13:070:0081","10:003:13:070:0082","10:003:13:070:0083","10:003:13:070:0084","10:003:13:070:0085","10:003:13:070:0086","10:003:13:070:0087","10:003:13:070:0088","10:003:13:070:0089","10:003:13:070:0090","10:003:13:070:0091","10:003:13:070:0092","10:003:13:070:0093","10:003:13:070:0094","10:003:13:070:0095","10:003:13:070:0096","10:003:13:070:0097","10:003:13:070:0098","10:003:13:070:0099","10:003:13:070:0100","10:003:13:070:0101","10:003:13:070:0102","10:003:13:070:0103","10:003:13:070:0104","10:003:13:070:0105","10:003:13:070:0106","10:003:13:080:0107","10:003:13:080:0108","10:003:13:080:0109","10:003:13:080:0110","10:003:13:080:0111","10:003:13:080:0112","10:003:13:080:0113","10:003:13:080:0114","10:003:13:080:0115","10:003:13:080:0116","10:003:13:080:0117","10:003:13:080:0118","10:003:13:080:0119","10:003:13:080:0120","10:003:13:080:0121","10:003:13:080:0122","10:003:13:080:0123","10:003:13:080:0124","10:003:13:080:0125","10:003:13:080:0126","10:003:13:080:0127","10:003:13:080:0128","10:003:13:080:0129","10:003:13:080:0130","10:003:13:080:0131","10:003:13:080:0132","10:003:13:080:0133","10:003:13:080:0134","10:003:13:080:0135","10:003:13:080:0136","10:003:13:080:0137","10:003:13:080:0138","10:003:13:080:0139","10:003:13:080:0140","10:003:13:080:0141","10:003:13:080:0142","10:003:13:080:0143","10:003:13:080:0144","10:003:13:080:0145","10:003:13:080:0146","10:003:13:080:0147","10:003:13:080:0148","10:003:13:080:0149","10:003:13:080:0150","10:003:13:080:0151","10:003:13:080:0152","10:003:13:090:0396","10:003:13:090:0397","10:003:13:090:0398","10:003:13:090:0399","10:003:13:090:0400","10:003:13:090:0401","10:003:13:090:0402","10:003:13:090:0403","10:003:13:090:0404","10:003:13:090:0405","10:003:13:090:0406","10:003:13:090:0407","10:003:13:090:0408","10:003:13:090:0409","10:003:13:090:0410","10:003:13:090:0411","10:003:13:090:0412","10:003:13:090:0413","10:003:13:090:0414","10:003:13:090:0415","10:003:13:090:0416","10:003:13:090:0417","10:003:13:090:0418","10:003:13:090:0419","10:003:13:090:0420","10:003:13:090:0421","10:003:13:090:0422","10:003:13:090:0423","10:003:13:090:0424","10:003:13:090:0425","10:003:13:110:0426","10:003:13:110:0427","10:003:13:110:0428","10:003:13:110:0429","10:003:13:110:0430","10:003:13:110:0431","10:003:13:110:0432","10:003:13:110:0433","10:003:13:110:0434","10:003:13:110:0435","10:003:13:110:0436","10:003:13:110:0437","10:003:13:110:0438","10:003:13:110:0439","10:003:13:110:0440","10:003:13:110:0441","10:003:13:110:0442","10:003:13:110:0443","10:003:13:110:0444","10:003:13:110:0445","10:003:13:110:0446","10:003:13:110:0447","10:003:13:110:0448","10:003:13:120:0449","10:003:13:120:0450","10:003:13:120:0451","10:003:13:120:0452","10:003:13:120:0453","10:003:13:120:0454","10:003:13:120:0455","10:003:13:120:0456","10:003:13:120:0457","10:003:13:120:0458","10:003:13:120:0459","10:003:13:120:0460","10:003:13:120:0461","10:003:13:120:0462","10:003:13:120:0463","10:003:13:120:0464","10:003:13:120:0465","10:003:13:120:0466","10:003:13:120:0467","10:003:13:120:0468","10:003:13:120:0469","10:003:13:120:0470","10:003:13:120:0471","10:003:13:130:0224","10:003:13:130:0225","10:003:13:130:0226","10:003:13:130:0227","10:003:13:130:0228","10:003:13:130:0229","10:003:13:130:0230","10:003:13:130:0231","10:003:13:130:0232","10:003:13:130:0233"],"file":"assets/village-history/2011-01-01/10003-2009-mayor-reference.json","hash":"30b1b073d0475c2e14569a2ab28ba6c90ed3b5456c717cb5cf1d94f40aad6c32"},"10004-plains":{"county":"新竹县","rows":188,"n":187,"held":["10:004:11:120:0179"],"file":"assets/village-history/2011-01-01/10004-2009-mayor-reference.json","hash":"2dd384fea44e68adfd022ef82cc613285756c7de5d9ff002b68b43c9181855b3"},"10005-plains":{"county":"苗栗县","rows":272,"n":211,"held":["10:005:07:020:0119","10:005:07:020:0126","10:005:07:040:0163","10:005:07:040:0164","10:005:07:040:0165","10:005:07:040:0166","10:005:07:040:0167","10:005:07:040:0168","10:005:07:040:0169","10:005:07:040:0170","10:005:07:040:0171","10:005:07:040:0172","10:005:07:040:0173","10:005:07:040:0174","10:005:07:040:0175","10:005:07:040:0176","10:005:07:040:0177","10:005:07:040:0178","10:005:07:040:0179","10:005:07:040:0180","10:005:07:040:0181","10:005:07:040:0182","10:005:07:040:0183","10:005:07:040:0184","10:005:07:040:0185","10:005:07:05A:0186","10:005:07:05A:0187","10:005:07:05A:0188","10:005:07:05A:0189","10:005:07:05A:0190","10:005:07:05A:0191","10:005:07:05A:0192","10:005:07:05A:0193","10:005:07:05A:0194","10:005:07:05A:0195","10:005:07:05A:0196","10:005:07:05A:0197","10:005:07:05A:0198","10:005:07:05A:0199","10:005:07:05A:0200","10:005:07:05A:0201","10:005:07:05A:0202","10:005:07:05A:0203","10:005:07:05A:0204","10:005:07:05A:0205","10:005:07:05A:0206","10:005:07:05A:0207","10:005:07:05A:0208","10:005:07:05A:0209","10:005:07:05A:0210","10:005:07:05A:0211","10:005:07:05A:0212","10:005:07:05A:0213","10:005:07:05A:0214","10:005:07:05A:0215","10:005:07:05A:0216","10:005:07:070:0263","10:005:07:090:0040","10:005:07:090:0041","10:005:07:130:0068","10:005:07:130:0069"],"file":"assets/village-history/2011-01-01/10005-2009-mayor-reference.json","hash":"0549085b5214d98019dafe27b2059f249c1d18abb0b23d0e08d8e4410f518fcc"},"10007-plains":{"county":"彰化县","rows":589,"n":541,"held":["10:007:09:010:0042","10:007:09:10A:0226","10:007:09:10A:0227","10:007:09:10A:0228","10:007:09:10A:0229","10:007:09:10A:0230","10:007:09:10A:0231","10:007:09:10A:0232","10:007:09:10A:0233","10:007:09:10A:0234","10:007:09:10A:0235","10:007:09:10A:0236","10:007:09:10A:0237","10:007:09:10A:0238","10:007:09:10A:0239","10:007:09:10A:0240","10:007:09:10A:0241","10:007:09:10A:0242","10:007:09:10A:0243","10:007:09:10A:0244","10:007:09:10A:0245","10:007:09:10A:0246","10:007:09:10A:0247","10:007:09:10A:0248","10:007:09:10A:0249","10:007:09:10A:0250","10:007:09:10A:0251","10:007:09:10A:0252","10:007:09:10A:0253","10:007:09:10A:0254","10:007:09:10A:0255","10:007:09:10A:0256","10:007:09:10A:0257","10:007:09:10A:0258","10:007:09:10A:0259","10:007:09:10A:0260","10:007:09:10A:0261","10:007:09:10A:0262","10:007:09:10A:0263","10:007:09:10A:0264","10:007:09:10A:0265","10:007:09:10A:0266","10:007:09:140:0341","10:007:09:150:0365","10:007:09:150:0366","10:007:09:150:0367","10:007:09:150:0373","10:007:09:240:0549"],"file":"assets/village-history/2011-01-01/10007-2009-mayor-reference.json","hash":"bb1054e9ade850ec244950cdcd8b4f6809ac4bd3a798d9d0daed50e8acfc9a5f"},"10013-plains":{"county":"屏东县","rows":451,"n":436,"held":["10:013:08:010:0001","10:013:08:010:0002","10:013:08:010:0003","10:013:08:010:0005","10:013:08:010:0006","10:013:08:010:0007","10:013:08:010:0008","10:013:08:010:0009","10:013:08:010:0025","10:013:08:010:0044","10:013:08:010:0063","10:013:08:040:0114","10:013:08:170:0311","10:013:08:270:0446","10:013:08:280:0402"],"file":"assets/village-history/2011-01-01/10013-2009-mayor-reference.json","hash":"411c3d7c35fbb545ac058ce4216827e706ffc8f219579b592f9bad554a9e50a7"},"10014-plains":{"county":"台东县","rows":149,"n":146,"held":["10:014:08:120:0127","10:014:09:020:0050","10:014:09:080:0105"],"file":"assets/village-history/2011-01-01/10014-2009-mayor-reference.json","hash":"b26ce710034b56db3c724f284fe7184f881ead2c57c4c166fd3b8e78218fd3d8"},"10015-plains":{"county":"花莲县","rows":174,"n":169,"held":["10:015:05:010:0012","10:015:05:010:0013","10:015:05:010:0019","10:015:05:110:0053","10:015:05:110:0058"],"file":"assets/village-history/2011-01-01/10015-2009-mayor-reference.json","hash":"470731c3a4dbc715276a9a6b9a2db4e29c40e975b26333a95bccfc4d37902d67"},"10017-plains":{"county":"基隆市","rows":157,"n":157,"held":[],"file":"assets/village-history/2011-01-01/10017-2009-mayor-reference.json","hash":"1b8273661261a354df53529564962fce1a9300f2eacf8f3cf458ca00cdaec24f"},"10002-mountain":{"county":"宜兰县","rows":235,"n":235,"held":[],"file":"assets/village-history/2011-01-01/10002-2009-mayor-reference.json","hash":"e7643c79d0d8e8323b839f59eb6d77088a3afce5bc1712eb8f42da81af352cbb"},"10003-mountain":{"county":"桃园县","rows":471,"n":149,"held":["10:003:14:020:0234","10:003:14:020:0235","10:003:14:020:0236","10:003:14:020:0237","10:003:14:020:0238","10:003:14:020:0239","10:003:14:020:0240","10:003:14:020:0241","10:003:14:020:0242","10:003:14:020:0243","10:003:14:020:0244","10:003:14:020:0245","10:003:14:020:0246","10:003:14:020:0247","10:003:14:020:0248","10:003:14:020:0249","10:003:14:020:0250","10:003:14:020:0251","10:003:14:020:0252","10:003:14:020:0253","10:003:14:020:0254","10:003:14:020:0255","10:003:14:020:0256","10:003:14:020:0257","10:003:14:020:0258","10:003:14:020:0259","10:003:14:020:0260","10:003:14:020:0261","10:003:14:020:0262","10:003:14:020:0263","10:003:14:020:0264","10:003:14:020:0265","10:003:14:020:0266","10:003:14:020:0267","10:003:14:020:0268","10:003:14:020:0269","10:003:14:020:0270","10:003:14:020:0271","10:003:14:020:0272","10:003:14:020:0273","10:003:14:020:0274","10:003:14:020:0275","10:003:14:020:0276","10:003:14:020:0277","10:003:14:020:0278","10:003:14:020:0279","10:003:14:020:0280","10:003:14:020:0281","10:003:14:020:0282","10:003:14:020:0283","10:003:14:020:0284","10:003:14:020:0285","10:003:14:020:0286","10:003:14:020:0287","10:003:14:020:0288","10:003:14:020:0289","10:003:14:020:0290","10:003:14:020:0291","10:003:14:020:0292","10:003:14:020:0293","10:003:14:020:0294","10:003:14:020:0295","10:003:14:020:0296","10:003:14:020:0297","10:003:14:020:0298","10:003:14:020:0299","10:003:14:020:0300","10:003:14:020:0301","10:003:14:020:0302","10:003:14:020:0303","10:003:14:020:0304","10:003:14:020:0305","10:003:14:020:0306","10:003:14:020:0307","10:003:14:020:0308","10:003:14:020:0309","10:003:14:020:0310","10:003:14:020:0311","10:003:14:020:0312","10:003:14:020:0313","10:003:14:020:0314","10:003:14:04A:0361","10:003:14:04A:0362","10:003:14:04A:0363","10:003:14:04A:0364","10:003:14:04A:0365","10:003:14:04A:0366","10:003:14:04A:0367","10:003:14:04A:0368","10:003:14:04A:0369","10:003:14:04A:0370","10:003:14:04A:0371","10:003:14:04A:0372","10:003:14:04A:0373","10:003:14:04A:0374","10:003:14:04A:0375","10:003:14:04A:0376","10:003:14:04A:0377","10:003:14:04A:0378","10:003:14:04A:0379","10:003:14:04A:0380","10:003:14:04A:0381","10:003:14:04A:0382","10:003:14:04A:0383","10:003:14:04A:0384","10:003:14:04A:0385","10:003:14:04A:0386","10:003:14:04A:0387","10:003:14:04A:0388","10:003:14:04A:0389","10:003:14:04A:0390","10:003:14:04A:0391","10:003:14:04A:0392","10:003:14:04A:0393","10:003:14:04A:0394","10:003:14:04A:0395","10:003:14:05A:0153","10:003:14:05A:0154","10:003:14:05A:0155","10:003:14:05A:0156","10:003:14:05A:0157","10:003:14:05A:0158","10:003:14:05A:0159","10:003:14:05A:0160","10:003:14:05A:0161","10:003:14:05A:0162","10:003:14:05A:0163","10:003:14:05A:0164","10:003:14:05A:0165","10:003:14:05A:0166","10:003:14:05A:0167","10:003:14:05A:0168","10:003:14:05A:0169","10:003:14:05A:0170","10:003:14:05A:0171","10:003:14:05A:0172","10:003:14:05A:0173","10:003:14:05A:0174","10:003:14:05A:0175","10:003:14:05A:0176","10:003:14:05A:0177","10:003:14:05A:0178","10:003:14:060:0179","10:003:14:060:0180","10:003:14:060:0181","10:003:14:060:0182","10:003:14:060:0183","10:003:14:060:0184","10:003:14:060:0185","10:003:14:060:0186","10:003:14:060:0187","10:003:14:060:0188","10:003:14:060:0189","10:003:14:060:0190","10:003:14:060:0191","10:003:14:060:0192","10:003:14:060:0193","10:003:14:060:0194","10:003:14:060:0195","10:003:14:060:0196","10:003:14:070:0077","10:003:14:070:0078","10:003:14:070:0079","10:003:14:070:0080","10:003:14:070:0081","10:003:14:070:0082","10:003:14:070:0083","10:003:14:070:0084","10:003:14:070:0085","10:003:14:070:0086","10:003:14:070:0087","10:003:14:070:0088","10:003:14:070:0089","10:003:14:070:0090","10:003:14:070:0091","10:003:14:070:0092","10:003:14:070:0093","10:003:14:070:0094","10:003:14:070:0095","10:003:14:070:0096","10:003:14:070:0097","10:003:14:070:0098","10:003:14:070:0099","10:003:14:070:0100","10:003:14:070:0101","10:003:14:070:0102","10:003:14:070:0103","10:003:14:070:0104","10:003:14:070:0105","10:003:14:070:0106","10:003:14:080:0107","10:003:14:080:0108","10:003:14:080:0109","10:003:14:080:0110","10:003:14:080:0111","10:003:14:080:0112","10:003:14:080:0113","10:003:14:080:0114","10:003:14:080:0115","10:003:14:080:0116","10:003:14:080:0117","10:003:14:080:0118","10:003:14:080:0119","10:003:14:080:0120","10:003:14:080:0121","10:003:14:080:0122","10:003:14:080:0123","10:003:14:080:0124","10:003:14:080:0125","10:003:14:080:0126","10:003:14:080:0127","10:003:14:080:0128","10:003:14:080:0129","10:003:14:080:0130","10:003:14:080:0131","10:003:14:080:0132","10:003:14:080:0133","10:003:14:080:0134","10:003:14:080:0135","10:003:14:080:0136","10:003:14:080:0137","10:003:14:080:0138","10:003:14:080:0139","10:003:14:080:0140","10:003:14:080:0141","10:003:14:080:0142","10:003:14:080:0143","10:003:14:080:0144","10:003:14:080:0145","10:003:14:080:0146","10:003:14:080:0147","10:003:14:080:0148","10:003:14:080:0149","10:003:14:080:0150","10:003:14:080:0151","10:003:14:080:0152","10:003:14:090:0396","10:003:14:090:0397","10:003:14:090:0398","10:003:14:090:0399","10:003:14:090:0400","10:003:14:090:0401","10:003:14:090:0402","10:003:14:090:0403","10:003:14:090:0404","10:003:14:090:0405","10:003:14:090:0406","10:003:14:090:0407","10:003:14:090:0408","10:003:14:090:0409","10:003:14:090:0410","10:003:14:090:0411","10:003:14:090:0412","10:003:14:090:0413","10:003:14:090:0414","10:003:14:090:0415","10:003:14:090:0416","10:003:14:090:0417","10:003:14:090:0418","10:003:14:090:0419","10:003:14:090:0420","10:003:14:090:0421","10:003:14:090:0422","10:003:14:090:0423","10:003:14:090:0424","10:003:14:090:0425","10:003:14:110:0426","10:003:14:110:0427","10:003:14:110:0428","10:003:14:110:0429","10:003:14:110:0430","10:003:14:110:0431","10:003:14:110:0432","10:003:14:110:0433","10:003:14:110:0434","10:003:14:110:0435","10:003:14:110:0436","10:003:14:110:0437","10:003:14:110:0438","10:003:14:110:0439","10:003:14:110:0440","10:003:14:110:0441","10:003:14:110:0442","10:003:14:110:0443","10:003:14:110:0444","10:003:14:110:0445","10:003:14:110:0446","10:003:14:110:0447","10:003:14:110:0448","10:003:14:120:0449","10:003:14:120:0450","10:003:14:120:0451","10:003:14:120:0452","10:003:14:120:0453","10:003:14:120:0454","10:003:14:120:0455","10:003:14:120:0456","10:003:14:120:0457","10:003:14:120:0458","10:003:14:120:0459","10:003:14:120:0460","10:003:14:120:0461","10:003:14:120:0462","10:003:14:120:0463","10:003:14:120:0464","10:003:14:120:0465","10:003:14:120:0466","10:003:14:120:0467","10:003:14:120:0468","10:003:14:120:0469","10:003:14:120:0470","10:003:14:120:0471","10:003:14:130:0224","10:003:14:130:0225","10:003:14:130:0226","10:003:14:130:0227","10:003:14:130:0228","10:003:14:130:0229","10:003:14:130:0230","10:003:14:130:0231","10:003:14:130:0232","10:003:14:130:0233"],"file":"assets/village-history/2011-01-01/10003-2009-mayor-reference.json","hash":"30b1b073d0475c2e14569a2ab28ba6c90ed3b5456c717cb5cf1d94f40aad6c32"},"10004-mountain":{"county":"新竹县","rows":188,"n":187,"held":["10:004:12:120:0179"],"file":"assets/village-history/2011-01-01/10004-2009-mayor-reference.json","hash":"2dd384fea44e68adfd022ef82cc613285756c7de5d9ff002b68b43c9181855b3"},"10005-mountain":{"county":"苗栗县","rows":272,"n":211,"held":["10:005:08:020:0119","10:005:08:020:0126","10:005:08:040:0163","10:005:08:040:0164","10:005:08:040:0165","10:005:08:040:0166","10:005:08:040:0167","10:005:08:040:0168","10:005:08:040:0169","10:005:08:040:0170","10:005:08:040:0171","10:005:08:040:0172","10:005:08:040:0173","10:005:08:040:0174","10:005:08:040:0175","10:005:08:040:0176","10:005:08:040:0177","10:005:08:040:0178","10:005:08:040:0179","10:005:08:040:0180","10:005:08:040:0181","10:005:08:040:0182","10:005:08:040:0183","10:005:08:040:0184","10:005:08:040:0185","10:005:08:05A:0186","10:005:08:05A:0187","10:005:08:05A:0188","10:005:08:05A:0189","10:005:08:05A:0190","10:005:08:05A:0191","10:005:08:05A:0192","10:005:08:05A:0193","10:005:08:05A:0194","10:005:08:05A:0195","10:005:08:05A:0196","10:005:08:05A:0197","10:005:08:05A:0198","10:005:08:05A:0199","10:005:08:05A:0200","10:005:08:05A:0201","10:005:08:05A:0202","10:005:08:05A:0203","10:005:08:05A:0204","10:005:08:05A:0205","10:005:08:05A:0206","10:005:08:05A:0207","10:005:08:05A:0208","10:005:08:05A:0209","10:005:08:05A:0210","10:005:08:05A:0211","10:005:08:05A:0212","10:005:08:05A:0213","10:005:08:05A:0214","10:005:08:05A:0215","10:005:08:05A:0216","10:005:08:070:0263","10:005:08:090:0040","10:005:08:090:0041","10:005:08:130:0068","10:005:08:130:0069"],"file":"assets/village-history/2011-01-01/10005-2009-mayor-reference.json","hash":"0549085b5214d98019dafe27b2059f249c1d18abb0b23d0e08d8e4410f518fcc"},"10008-mountain":{"county":"南投县","rows":263,"n":257,"held":["10:008:06:040:0116","10:008:06:050:0133","10:008:06:070:0169","10:008:06:120:0244","10:008:06:120:0247","10:008:07:100:0207"],"file":"assets/village-history/2011-01-01/10008-2009-mayor-reference.json","hash":"1505f51faf2bf6e69d033e35c1232964d746f37a5077e29768e23838abea768f"},"10010-mountain":{"county":"嘉义县","rows":357,"n":353,"held":["10:010:07:020:0175","10:010:07:050:0076","10:010:07:150:0152","10:010:07:150:0161"],"file":"assets/village-history/2011-01-01/10010-2009-mayor-reference.json","hash":"75fe31a7c97e34db70f2dc1a69a08c6c5bdb65da314788b95a138dbc71fdb3c9"},"10013-mountain":{"county":"屏东县","rows":451,"n":436,"held":["10:013:10:010:0001","10:013:10:010:0002","10:013:10:010:0003","10:013:10:010:0005","10:013:10:010:0006","10:013:10:010:0007","10:013:10:010:0008","10:013:10:010:0009","10:013:10:010:0025","10:013:10:010:0044","10:013:10:010:0063","10:013:10:280:0402","10:013:12:170:0311","10:013:15:040:0114","10:013:16:270:0446"],"file":"assets/village-history/2011-01-01/10013-2009-mayor-reference.json","hash":"411c3d7c35fbb545ac058ce4216827e706ffc8f219579b592f9bad554a9e50a7"},"10014-mountain":{"county":"台东县","rows":149,"n":146,"held":["10:014:10:020:0050","10:014:10:080:0105","10:014:11:120:0127"],"file":"assets/village-history/2011-01-01/10014-2009-mayor-reference.json","hash":"b26ce710034b56db3c724f284fe7184f881ead2c57c4c166fd3b8e78218fd3d8"},"10015-mountain":{"county":"花莲县","rows":174,"n":169,"held":["10:015:08:010:0012","10:015:08:010:0013","10:015:08:010:0019","10:015:08:110:0053","10:015:08:110:0058"],"file":"assets/village-history/2011-01-01/10015-2009-mayor-reference.json","hash":"470731c3a4dbc715276a9a6b9a2db4e29c40e975b26333a95bccfc4d37902d67"}});
function checkedCounty2009CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=county2009CouncilReference[s?.countyCode+'-'+s?.ballot];
 if(!c||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.office!=='council'||!['regional','plains','mountain'].includes(s.ballot)||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-segis-201101-2009-county-council-corroborated'||a.date!=='2011-01-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>{
  if(u.county!==s.county||u.countyCode!==s.countyCode||u.contestId!==('2009-council:'+s.county+':'+s.ballot+':第'+Number(u.districtCode)+'选举区')||u.unitType!=='village'||u.sourceCode!==null||!u.votes?.every(([id])=>id.startsWith(u.contestId+':'))||!(/^[0-9]{5}:[0-9]{2}:[0-9A-Z]{3}:[0-9]{4}$/.test(u.originalReportingKey)))return false;
  const [old,dc,tc,vc]=u.originalReportingKey.split(':');
  if(!/^[0-9]{5}:[0-9]{2}:[0-9A-Z]{3}:[0-9]{4}$/.test(u.archiveReportingKey)||u.id!==old.slice(0,2)+':'+old.slice(2)+':'+dc+':'+tc+':'+vc||u.districtCode!==dc||u.originalReportingCode!==vc)return false;
  return c.held.includes(u.id)?!Object.hasOwn(m,u.id)&&u.referenceMayorReportingKey===undefined:typeof m[u.id]==='string'&&m[u.id].startsWith(u.townCode)&&/^[0-9]{5}:[0-9A-Z]{3}:[0-9]{4}$/.test(u.referenceMayorReportingKey);
 });
}
function county2009CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedCounty2009CouncilReference(s))return pending;
 const c=county2009CouncilReference[s.countyCode+'-'+s.ballot],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!c.n||!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='424b8e251873cfa7c98792bbcb1ad4e3528eaf18149513d5b082816b58eb39e6'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function county2009CouncilMatches(s,features){
 const out=new Map();if(!checkedCounty2009CouncilReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.originalReportingKey===u.referenceMayorReportingKey&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const metro2010CouncilReference=Object.freeze({"63000-regional":{"county":"台北市","rows":456,"n":456,"held":[],"file":"assets/village-history/2011-01-01/63000-mayor-reference.json","hash":"bbfc2ddccd45f4ed86bb74fd9b8b14b7886f7f5b588ee00f95316f172b6bc905"},"65000-regional":{"county":"新北市","rows":1032,"n":1024,"held":["02:000:04:011:0394","02:000:05:012:0509","02:000:05:012:0547","02:000:07:014:0655","02:000:08:021:0880","02:000:09:024:0928","02:000:09:024:0929","02:000:10:028:0981"],"file":"assets/village-history/2011-01-01/65000-mayor-reference.json","hash":"5e8e79285afec6e22496a190db16dd074c08f81f59b04c92760259ca5d781f81"},"66000-regional":{"county":"台中市","rows":625,"n":622,"held":["03:000:01:002:0035","03:000:02:004:0068","03:000:10:020:0428"],"file":"assets/village-history/2011-01-01/66000-mayor-reference.json","hash":"8e9d857025cb6bc8bfbb0881f0d7d4cd8a8c1f38b9a2e0072e96ff3e116f7f02"},"67000-regional":{"county":"台南市","rows":752,"n":746,"held":["04:000:05:014:0261","04:000:05:016:0290","04:000:07:021:0369","04:000:10:028:0459","04:000:10:028:0482","04:000:16:037:0752"],"file":"assets/village-history/2011-01-01/67000-mayor-reference.json","hash":"58ff67f0d6facd585896ff329482a04ce8a0b65a88caf70e5ce2be0d815aca9e"},"64000-regional":{"county":"高雄市","rows":893,"n":889,"held":["05:000:01:006:0041","05:000:01:006:0043","05:000:01:006:0052","05:000:05:025:0369"],"file":"assets/village-history/2011-01-01/64000-mayor-reference.json","hash":"8944fe732554a2a3d810e69775925731838f5d76fffe0b3b0c3a38bf431aff54"},"63000-plains":{"county":"台北市","rows":456,"n":456,"held":[],"file":"assets/village-history/2011-01-01/63000-mayor-reference.json","hash":"bbfc2ddccd45f4ed86bb74fd9b8b14b7886f7f5b588ee00f95316f172b6bc905"},"65000-plains":{"county":"新北市","rows":1032,"n":1024,"held":["02:000:11:011:0394","02:000:11:012:0509","02:000:11:012:0547","02:000:11:014:0655","02:000:11:021:0880","02:000:11:024:0928","02:000:11:024:0929","02:000:11:028:0981"],"file":"assets/village-history/2011-01-01/65000-mayor-reference.json","hash":"5e8e79285afec6e22496a190db16dd074c08f81f59b04c92760259ca5d781f81"},"66000-plains":{"county":"台中市","rows":625,"n":622,"held":["03:000:15:002:0035","03:000:15:004:0068","03:000:15:020:0428"],"file":"assets/village-history/2011-01-01/66000-mayor-reference.json","hash":"8e9d857025cb6bc8bfbb0881f0d7d4cd8a8c1f38b9a2e0072e96ff3e116f7f02"},"67000-plains":{"county":"台南市","rows":752,"n":746,"held":["04:000:17:014:0261","04:000:17:016:0290","04:000:17:021:0369","04:000:17:028:0459","04:000:17:028:0482","04:000:17:037:0752"],"file":"assets/village-history/2011-01-01/67000-mayor-reference.json","hash":"58ff67f0d6facd585896ff329482a04ce8a0b65a88caf70e5ce2be0d815aca9e"},"64000-plains":{"county":"高雄市","rows":893,"n":889,"held":["05:000:12:006:0041","05:000:12:006:0043","05:000:12:006:0052","05:000:12:025:0369"],"file":"assets/village-history/2011-01-01/64000-mayor-reference.json","hash":"8944fe732554a2a3d810e69775925731838f5d76fffe0b3b0c3a38bf431aff54"},"63000-mountain":{"county":"台北市","rows":456,"n":456,"held":[],"file":"assets/village-history/2011-01-01/63000-mayor-reference.json","hash":"bbfc2ddccd45f4ed86bb74fd9b8b14b7886f7f5b588ee00f95316f172b6bc905"},"65000-mountain":{"county":"新北市","rows":1032,"n":1024,"held":["02:000:12:011:0394","02:000:12:012:0509","02:000:12:012:0547","02:000:12:014:0655","02:000:12:021:0880","02:000:12:024:0928","02:000:12:024:0929","02:000:12:028:0981"],"file":"assets/village-history/2011-01-01/65000-mayor-reference.json","hash":"5e8e79285afec6e22496a190db16dd074c08f81f59b04c92760259ca5d781f81"},"66000-mountain":{"county":"台中市","rows":625,"n":622,"held":["03:000:16:002:0035","03:000:16:004:0068","03:000:16:020:0428"],"file":"assets/village-history/2011-01-01/66000-mayor-reference.json","hash":"8e9d857025cb6bc8bfbb0881f0d7d4cd8a8c1f38b9a2e0072e96ff3e116f7f02"},"67000-mountain":{"county":"台南市","rows":752,"n":746,"held":["04:000:18:014:0261","04:000:18:016:0290","04:000:18:021:0369","04:000:18:028:0459","04:000:18:028:0482","04:000:18:037:0752"],"file":"assets/village-history/2011-01-01/67000-mayor-reference.json","hash":"58ff67f0d6facd585896ff329482a04ce8a0b65a88caf70e5ce2be0d815aca9e"},"64000-mountain":{"county":"高雄市","rows":893,"n":889,"held":["05:000:13:006:0041","05:000:13:006:0043","05:000:13:006:0052","05:000:15:025:0369"],"file":"assets/village-history/2011-01-01/64000-mayor-reference.json","hash":"8944fe732554a2a3d810e69775925731838f5d76fffe0b3b0c3a38bf431aff54"}});
function checkedMetro2010CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=metro2010CouncilReference[s?.countyCode+'-'+s?.ballot];
 if(!c||s.year!==2010||s.electionDate!=='2010-11-27'||s.nature!=='regular'||s.office!=='council'||!['regional','plains','mountain'].includes(s.ballot)||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-segis-201101-five-metro-council-corroborated'||a.date!=='2011-01-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>{
  if(u.county!==s.county||u.countyCode!==s.countyCode||u.contestId!==('2010-council:'+s.county+':'+s.ballot+':第'+Number(u.districtCode)+'选举区')||u.unitType!=='village'||u.sourceCode!==null||!u.votes?.every(([id])=>id.startsWith(u.contestId+':'))||!(/^[0-9]{5}:[0-9]{2}:[0-9]{3}:[0-9]{4}$/.test(u.originalReportingKey)))return false;
  const [old,dc,tc,vc]=u.originalReportingKey.split(':');
  if(u.id!==old.slice(0,2)+':'+old.slice(2)+':'+dc+':'+tc+':'+vc||u.districtCode!==dc||u.originalReportingCode!==vc)return false;
  return c.held.includes(u.id)?!Object.hasOwn(m,u.id)&&u.referenceMayorReportingKey===undefined:typeof m[u.id]==='string'&&m[u.id].startsWith(u.townCode)&&/^[0-9]{5}:[0-9]{3}:[0-9]{4}$/.test(u.referenceMayorReportingKey);
 });
}
function metro2010CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedMetro2010CouncilReference(s))return pending;
 const c=metro2010CouncilReference[s.countyCode+'-'+s.ballot],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='650e7c50c54130654e24b6c87fde513e65ffe11afc5a7f893d0063897be2d101'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function metro2010CouncilMatches(s,features){
 const out=new Map();if(!checkedMetro2010CouncilReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.originalReportingKey===u.referenceMayorReportingKey&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const county2009TownshipReference=Object.freeze({"10002":{"county":"宜兰县","rows":235,"n":235,"held":[],"file":"assets/village-history/2011-01-01/10002-2009-mayor-reference.json","hash":"e7643c79d0d8e8323b839f59eb6d77088a3afce5bc1712eb8f42da81af352cbb"},"10003":{"county":"桃园县","rows":471,"n":149,"held":["10:003:00:020:0234","10:003:00:020:0235","10:003:00:020:0236","10:003:00:020:0237","10:003:00:020:0238","10:003:00:020:0239","10:003:00:020:0240","10:003:00:020:0241","10:003:00:020:0242","10:003:00:020:0243","10:003:00:020:0244","10:003:00:020:0245","10:003:00:020:0246","10:003:00:020:0247","10:003:00:020:0248","10:003:00:020:0249","10:003:00:020:0250","10:003:00:020:0251","10:003:00:020:0252","10:003:00:020:0253","10:003:00:020:0254","10:003:00:020:0255","10:003:00:020:0256","10:003:00:020:0257","10:003:00:020:0258","10:003:00:020:0259","10:003:00:020:0260","10:003:00:020:0261","10:003:00:020:0262","10:003:00:020:0263","10:003:00:020:0264","10:003:00:020:0265","10:003:00:020:0266","10:003:00:020:0267","10:003:00:020:0268","10:003:00:020:0269","10:003:00:020:0270","10:003:00:020:0271","10:003:00:020:0272","10:003:00:020:0273","10:003:00:020:0274","10:003:00:020:0275","10:003:00:020:0276","10:003:00:020:0277","10:003:00:020:0278","10:003:00:020:0279","10:003:00:020:0280","10:003:00:020:0281","10:003:00:020:0282","10:003:00:020:0283","10:003:00:020:0284","10:003:00:020:0285","10:003:00:020:0286","10:003:00:020:0287","10:003:00:020:0288","10:003:00:020:0289","10:003:00:020:0290","10:003:00:020:0291","10:003:00:020:0292","10:003:00:020:0293","10:003:00:020:0294","10:003:00:020:0295","10:003:00:020:0296","10:003:00:020:0297","10:003:00:020:0298","10:003:00:020:0299","10:003:00:020:0300","10:003:00:020:0301","10:003:00:020:0302","10:003:00:020:0303","10:003:00:020:0304","10:003:00:020:0305","10:003:00:020:0306","10:003:00:020:0307","10:003:00:020:0308","10:003:00:020:0309","10:003:00:020:0310","10:003:00:020:0311","10:003:00:020:0312","10:003:00:020:0313","10:003:00:020:0314","10:003:00:04A:0361","10:003:00:04A:0362","10:003:00:04A:0363","10:003:00:04A:0364","10:003:00:04A:0365","10:003:00:04A:0366","10:003:00:04A:0367","10:003:00:04A:0368","10:003:00:04A:0369","10:003:00:04A:0370","10:003:00:04A:0371","10:003:00:04A:0372","10:003:00:04A:0373","10:003:00:04A:0374","10:003:00:04A:0375","10:003:00:04A:0376","10:003:00:04A:0377","10:003:00:04A:0378","10:003:00:04A:0379","10:003:00:04A:0380","10:003:00:04A:0381","10:003:00:04A:0382","10:003:00:04A:0383","10:003:00:04A:0384","10:003:00:04A:0385","10:003:00:04A:0386","10:003:00:04A:0387","10:003:00:04A:0388","10:003:00:04A:0389","10:003:00:04A:0390","10:003:00:04A:0391","10:003:00:04A:0392","10:003:00:04A:0393","10:003:00:04A:0394","10:003:00:04A:0395","10:003:00:05A:0153","10:003:00:05A:0154","10:003:00:05A:0155","10:003:00:05A:0156","10:003:00:05A:0157","10:003:00:05A:0158","10:003:00:05A:0159","10:003:00:05A:0160","10:003:00:05A:0161","10:003:00:05A:0162","10:003:00:05A:0163","10:003:00:05A:0164","10:003:00:05A:0165","10:003:00:05A:0166","10:003:00:05A:0167","10:003:00:05A:0168","10:003:00:05A:0169","10:003:00:05A:0170","10:003:00:05A:0171","10:003:00:05A:0172","10:003:00:05A:0173","10:003:00:05A:0174","10:003:00:05A:0175","10:003:00:05A:0176","10:003:00:05A:0177","10:003:00:05A:0178","10:003:00:060:0179","10:003:00:060:0180","10:003:00:060:0181","10:003:00:060:0182","10:003:00:060:0183","10:003:00:060:0184","10:003:00:060:0185","10:003:00:060:0186","10:003:00:060:0187","10:003:00:060:0188","10:003:00:060:0189","10:003:00:060:0190","10:003:00:060:0191","10:003:00:060:0192","10:003:00:060:0193","10:003:00:060:0194","10:003:00:060:0195","10:003:00:060:0196","10:003:00:070:0077","10:003:00:070:0078","10:003:00:070:0079","10:003:00:070:0080","10:003:00:070:0081","10:003:00:070:0082","10:003:00:070:0083","10:003:00:070:0084","10:003:00:070:0085","10:003:00:070:0086","10:003:00:070:0087","10:003:00:070:0088","10:003:00:070:0089","10:003:00:070:0090","10:003:00:070:0091","10:003:00:070:0092","10:003:00:070:0093","10:003:00:070:0094","10:003:00:070:0095","10:003:00:070:0096","10:003:00:070:0097","10:003:00:070:0098","10:003:00:070:0099","10:003:00:070:0100","10:003:00:070:0101","10:003:00:070:0102","10:003:00:070:0103","10:003:00:070:0104","10:003:00:070:0105","10:003:00:070:0106","10:003:00:080:0107","10:003:00:080:0108","10:003:00:080:0109","10:003:00:080:0110","10:003:00:080:0111","10:003:00:080:0112","10:003:00:080:0113","10:003:00:080:0114","10:003:00:080:0115","10:003:00:080:0116","10:003:00:080:0117","10:003:00:080:0118","10:003:00:080:0119","10:003:00:080:0120","10:003:00:080:0121","10:003:00:080:0122","10:003:00:080:0123","10:003:00:080:0124","10:003:00:080:0125","10:003:00:080:0126","10:003:00:080:0127","10:003:00:080:0128","10:003:00:080:0129","10:003:00:080:0130","10:003:00:080:0131","10:003:00:080:0132","10:003:00:080:0133","10:003:00:080:0134","10:003:00:080:0135","10:003:00:080:0136","10:003:00:080:0137","10:003:00:080:0138","10:003:00:080:0139","10:003:00:080:0140","10:003:00:080:0141","10:003:00:080:0142","10:003:00:080:0143","10:003:00:080:0144","10:003:00:080:0145","10:003:00:080:0146","10:003:00:080:0147","10:003:00:080:0148","10:003:00:080:0149","10:003:00:080:0150","10:003:00:080:0151","10:003:00:080:0152","10:003:00:090:0396","10:003:00:090:0397","10:003:00:090:0398","10:003:00:090:0399","10:003:00:090:0400","10:003:00:090:0401","10:003:00:090:0402","10:003:00:090:0403","10:003:00:090:0404","10:003:00:090:0405","10:003:00:090:0406","10:003:00:090:0407","10:003:00:090:0408","10:003:00:090:0409","10:003:00:090:0410","10:003:00:090:0411","10:003:00:090:0412","10:003:00:090:0413","10:003:00:090:0414","10:003:00:090:0415","10:003:00:090:0416","10:003:00:090:0417","10:003:00:090:0418","10:003:00:090:0419","10:003:00:090:0420","10:003:00:090:0421","10:003:00:090:0422","10:003:00:090:0423","10:003:00:090:0424","10:003:00:090:0425","10:003:00:110:0426","10:003:00:110:0427","10:003:00:110:0428","10:003:00:110:0429","10:003:00:110:0430","10:003:00:110:0431","10:003:00:110:0432","10:003:00:110:0433","10:003:00:110:0434","10:003:00:110:0435","10:003:00:110:0436","10:003:00:110:0437","10:003:00:110:0438","10:003:00:110:0439","10:003:00:110:0440","10:003:00:110:0441","10:003:00:110:0442","10:003:00:110:0443","10:003:00:110:0444","10:003:00:110:0445","10:003:00:110:0446","10:003:00:110:0447","10:003:00:110:0448","10:003:00:120:0449","10:003:00:120:0450","10:003:00:120:0451","10:003:00:120:0452","10:003:00:120:0453","10:003:00:120:0454","10:003:00:120:0455","10:003:00:120:0456","10:003:00:120:0457","10:003:00:120:0458","10:003:00:120:0459","10:003:00:120:0460","10:003:00:120:0461","10:003:00:120:0462","10:003:00:120:0463","10:003:00:120:0464","10:003:00:120:0465","10:003:00:120:0466","10:003:00:120:0467","10:003:00:120:0468","10:003:00:120:0469","10:003:00:120:0470","10:003:00:120:0471","10:003:00:130:0224","10:003:00:130:0225","10:003:00:130:0226","10:003:00:130:0227","10:003:00:130:0228","10:003:00:130:0229","10:003:00:130:0230","10:003:00:130:0231","10:003:00:130:0232","10:003:00:130:0233"],"file":"assets/village-history/2011-01-01/10003-2009-mayor-reference.json","hash":"30b1b073d0475c2e14569a2ab28ba6c90ed3b5456c717cb5cf1d94f40aad6c32"},"10004":{"county":"新竹县","rows":188,"n":187,"held":["10:004:00:120:0179"],"file":"assets/village-history/2011-01-01/10004-2009-mayor-reference.json","hash":"2dd384fea44e68adfd022ef82cc613285756c7de5d9ff002b68b43c9181855b3"},"10005":{"county":"苗栗县","rows":272,"n":211,"held":["10:005:00:020:0119","10:005:00:020:0126","10:005:00:040:0163","10:005:00:040:0164","10:005:00:040:0165","10:005:00:040:0166","10:005:00:040:0167","10:005:00:040:0168","10:005:00:040:0169","10:005:00:040:0170","10:005:00:040:0171","10:005:00:040:0172","10:005:00:040:0173","10:005:00:040:0174","10:005:00:040:0175","10:005:00:040:0176","10:005:00:040:0177","10:005:00:040:0178","10:005:00:040:0179","10:005:00:040:0180","10:005:00:040:0181","10:005:00:040:0182","10:005:00:040:0183","10:005:00:040:0184","10:005:00:040:0185","10:005:00:05A:0186","10:005:00:05A:0187","10:005:00:05A:0188","10:005:00:05A:0189","10:005:00:05A:0190","10:005:00:05A:0191","10:005:00:05A:0192","10:005:00:05A:0193","10:005:00:05A:0194","10:005:00:05A:0195","10:005:00:05A:0196","10:005:00:05A:0197","10:005:00:05A:0198","10:005:00:05A:0199","10:005:00:05A:0200","10:005:00:05A:0201","10:005:00:05A:0202","10:005:00:05A:0203","10:005:00:05A:0204","10:005:00:05A:0205","10:005:00:05A:0206","10:005:00:05A:0207","10:005:00:05A:0208","10:005:00:05A:0209","10:005:00:05A:0210","10:005:00:05A:0211","10:005:00:05A:0212","10:005:00:05A:0213","10:005:00:05A:0214","10:005:00:05A:0215","10:005:00:05A:0216","10:005:00:070:0263","10:005:00:090:0040","10:005:00:090:0041","10:005:00:130:0068","10:005:00:130:0069"],"file":"assets/village-history/2011-01-01/10005-2009-mayor-reference.json","hash":"0549085b5214d98019dafe27b2059f249c1d18abb0b23d0e08d8e4410f518fcc"},"10007":{"county":"彰化县","rows":589,"n":541,"held":["10:007:00:010:0042","10:007:00:10A:0226","10:007:00:10A:0227","10:007:00:10A:0228","10:007:00:10A:0229","10:007:00:10A:0230","10:007:00:10A:0231","10:007:00:10A:0232","10:007:00:10A:0233","10:007:00:10A:0234","10:007:00:10A:0235","10:007:00:10A:0236","10:007:00:10A:0237","10:007:00:10A:0238","10:007:00:10A:0239","10:007:00:10A:0240","10:007:00:10A:0241","10:007:00:10A:0242","10:007:00:10A:0243","10:007:00:10A:0244","10:007:00:10A:0245","10:007:00:10A:0246","10:007:00:10A:0247","10:007:00:10A:0248","10:007:00:10A:0249","10:007:00:10A:0250","10:007:00:10A:0251","10:007:00:10A:0252","10:007:00:10A:0253","10:007:00:10A:0254","10:007:00:10A:0255","10:007:00:10A:0256","10:007:00:10A:0257","10:007:00:10A:0258","10:007:00:10A:0259","10:007:00:10A:0260","10:007:00:10A:0261","10:007:00:10A:0262","10:007:00:10A:0263","10:007:00:10A:0264","10:007:00:10A:0265","10:007:00:10A:0266","10:007:00:140:0341","10:007:00:150:0365","10:007:00:150:0366","10:007:00:150:0367","10:007:00:150:0373","10:007:00:240:0549"],"file":"assets/village-history/2011-01-01/10007-2009-mayor-reference.json","hash":"bb1054e9ade850ec244950cdcd8b4f6809ac4bd3a798d9d0daed50e8acfc9a5f"},"10008":{"county":"南投县","rows":263,"n":257,"held":["10:008:00:040:0116","10:008:00:050:0133","10:008:00:070:0169","10:008:00:100:0207","10:008:00:120:0244","10:008:00:120:0247"],"file":"assets/village-history/2011-01-01/10008-2009-mayor-reference.json","hash":"1505f51faf2bf6e69d033e35c1232964d746f37a5077e29768e23838abea768f"},"10009":{"county":"云林县","rows":387,"n":381,"held":["10:009:00:130:0003","10:009:00:160:0013","10:009:00:170:0133","10:009:00:180:0111","10:009:00:180:0112","10:009:00:200:0177"],"file":"assets/village-history/2011-01-01/10009-2009-mayor-reference.json","hash":"e78058c3531da96d0844f4fefa40a6f5736e2ecb827c73bc76e3b57611a544c8"},"10010":{"county":"嘉义县","rows":357,"n":353,"held":["10:010:00:020:0175","10:010:00:050:0076","10:010:00:150:0152","10:010:00:150:0161"],"file":"assets/village-history/2011-01-01/10010-2009-mayor-reference.json","hash":"75fe31a7c97e34db70f2dc1a69a08c6c5bdb65da314788b95a138dbc71fdb3c9"},"10013":{"county":"屏东县","rows":451,"n":436,"held":["10:013:00:010:0001","10:013:00:010:0002","10:013:00:010:0003","10:013:00:010:0005","10:013:00:010:0006","10:013:00:010:0007","10:013:00:010:0008","10:013:00:010:0009","10:013:00:010:0025","10:013:00:010:0044","10:013:00:010:0063","10:013:00:040:0114","10:013:00:170:0311","10:013:00:270:0446","10:013:00:280:0402"],"file":"assets/village-history/2011-01-01/10013-2009-mayor-reference.json","hash":"411c3d7c35fbb545ac058ce4216827e706ffc8f219579b592f9bad554a9e50a7"},"10014":{"county":"台东县","rows":149,"n":146,"held":["10:014:00:020:0050","10:014:00:080:0105","10:014:00:120:0127"],"file":"assets/village-history/2011-01-01/10014-2009-mayor-reference.json","hash":"b26ce710034b56db3c724f284fe7184f881ead2c57c4c166fd3b8e78218fd3d8"},"10015":{"county":"花莲县","rows":174,"n":169,"held":["10:015:00:010:0012","10:015:00:010:0013","10:015:00:010:0019","10:015:00:110:0053","10:015:00:110:0058"],"file":"assets/village-history/2011-01-01/10015-2009-mayor-reference.json","hash":"470731c3a4dbc715276a9a6b9a2db4e29c40e975b26333a95bccfc4d37902d67"},"10016":{"county":"澎湖县","rows":96,"n":62,"held":["10:016:00:010:0001","10:016:00:010:0002","10:016:00:010:0003","10:016:00:010:0004","10:016:00:010:0005","10:016:00:010:0006","10:016:00:010:0007","10:016:00:010:0008","10:016:00:010:0009","10:016:00:010:0010","10:016:00:010:0011","10:016:00:010:0012","10:016:00:010:0013","10:016:00:010:0014","10:016:00:010:0015","10:016:00:010:0016","10:016:00:010:0017","10:016:00:010:0018","10:016:00:010:0019","10:016:00:010:0020","10:016:00:010:0021","10:016:00:010:0022","10:016:00:010:0023","10:016:00:010:0024","10:016:00:010:0025","10:016:00:010:0026","10:016:00:010:0027","10:016:00:010:0028","10:016:00:010:0029","10:016:00:010:0030","10:016:00:010:0031","10:016:00:010:0032","10:016:00:010:0033","10:016:00:020:0055"],"file":"assets/village-history/2011-01-01/10016-2009-mayor-reference.json","hash":"380787e11da69743cf463b7fd234b8165e1ea5efa04410022866e374a642088e"},"09020":{"county":"金门县","rows":37,"n":37,"held":[],"file":"assets/village-history/2011-01-01/09020-2009-mayor-reference.json","hash":"f1ef7537109920acbd82b2b7d85af8aaf630299a7a4135f24df1d7355ba0ddad"},"09007":{"county":"连江县","rows":8,"n":1,"held":["09:007:00:010:0002","09:007:00:010:0003","09:007:00:020:0004","09:007:00:020:0005","09:007:00:030:0006","09:007:00:030:0007","09:007:00:040:0008"],"file":"assets/village-history/2011-01-01/09007-2009-mayor-reference.json","hash":"8d246f57231020a7548797cbfdfc4428cbe06ac167b2dc729b2d42ef3c9c3e53"}});
function checkedCounty2009TownshipReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=county2009TownshipReference[s?.countyCode];
 if(!c||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.office!=='township'||s.ballot!=='regional'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-segis-201101-2009-township-corroborated'||a.date!=='2011-01-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>u.county===s.county&&u.countyCode===s.countyCode&&u.contestId==='2009-township:'+s.county+':regional:'+u.town&&u.unitType==='village'&&u.sourceCode===null&&u.votes?.every(([id])=>id.startsWith(u.contestId+':'))&&/^[0-9]{5}:[0-9A-Z]{3}:[0-9]{4}$/.test(u.originalReportingKey)&&u.originalReportingKey.startsWith(s.countyCode+':')&&/^[0-9]{5}:[0-9A-Z]{3}:[0-9]{4}$/.test(u.archiveReportingKey)&&u.id===u.originalReportingKey.slice(0,2)+':'+u.originalReportingKey.slice(2,5)+':00:'+u.originalReportingKey.slice(6)&&u.originalReportingCode===u.originalReportingKey.slice(-4)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):typeof m[u.id]==='string'&&m[u.id].startsWith(u.townCode)));
}
function county2009TownshipPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedCounty2009TownshipReference(s))return pending;
 const c=county2009TownshipReference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!c.n||!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='424b8e251873cfa7c98792bbcb1ad4e3528eaf18149513d5b082816b58eb39e6'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function county2009TownshipMatches(s,features){
 const out=new Map();if(!checkedCounty2009TownshipReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.originalReportingKey===u.referenceMayorReportingKey&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const county2009MayorReference=Object.freeze({"10002":{"county":"宜兰县","rows":235,"n":235,"held":[],"file":"assets/village-history/2011-01-01/10002-2009-mayor-reference.json","hash":"e7643c79d0d8e8323b839f59eb6d77088a3afce5bc1712eb8f42da81af352cbb"},"10003":{"county":"桃园县","rows":471,"n":149,"held":["10:003:00:020:0234","10:003:00:020:0235","10:003:00:020:0236","10:003:00:020:0237","10:003:00:020:0238","10:003:00:020:0239","10:003:00:020:0240","10:003:00:020:0241","10:003:00:020:0242","10:003:00:020:0243","10:003:00:020:0244","10:003:00:020:0245","10:003:00:020:0246","10:003:00:020:0247","10:003:00:020:0248","10:003:00:020:0249","10:003:00:020:0250","10:003:00:020:0251","10:003:00:020:0252","10:003:00:020:0253","10:003:00:020:0254","10:003:00:020:0255","10:003:00:020:0256","10:003:00:020:0257","10:003:00:020:0258","10:003:00:020:0259","10:003:00:020:0260","10:003:00:020:0261","10:003:00:020:0262","10:003:00:020:0263","10:003:00:020:0264","10:003:00:020:0265","10:003:00:020:0266","10:003:00:020:0267","10:003:00:020:0268","10:003:00:020:0269","10:003:00:020:0270","10:003:00:020:0271","10:003:00:020:0272","10:003:00:020:0273","10:003:00:020:0274","10:003:00:020:0275","10:003:00:020:0276","10:003:00:020:0277","10:003:00:020:0278","10:003:00:020:0279","10:003:00:020:0280","10:003:00:020:0281","10:003:00:020:0282","10:003:00:020:0283","10:003:00:020:0284","10:003:00:020:0285","10:003:00:020:0286","10:003:00:020:0287","10:003:00:020:0288","10:003:00:020:0289","10:003:00:020:0290","10:003:00:020:0291","10:003:00:020:0292","10:003:00:020:0293","10:003:00:020:0294","10:003:00:020:0295","10:003:00:020:0296","10:003:00:020:0297","10:003:00:020:0298","10:003:00:020:0299","10:003:00:020:0300","10:003:00:020:0301","10:003:00:020:0302","10:003:00:020:0303","10:003:00:020:0304","10:003:00:020:0305","10:003:00:020:0306","10:003:00:020:0307","10:003:00:020:0308","10:003:00:020:0309","10:003:00:020:0310","10:003:00:020:0311","10:003:00:020:0312","10:003:00:020:0313","10:003:00:020:0314","10:003:00:04A:0361","10:003:00:04A:0362","10:003:00:04A:0363","10:003:00:04A:0364","10:003:00:04A:0365","10:003:00:04A:0366","10:003:00:04A:0367","10:003:00:04A:0368","10:003:00:04A:0369","10:003:00:04A:0370","10:003:00:04A:0371","10:003:00:04A:0372","10:003:00:04A:0373","10:003:00:04A:0374","10:003:00:04A:0375","10:003:00:04A:0376","10:003:00:04A:0377","10:003:00:04A:0378","10:003:00:04A:0379","10:003:00:04A:0380","10:003:00:04A:0381","10:003:00:04A:0382","10:003:00:04A:0383","10:003:00:04A:0384","10:003:00:04A:0385","10:003:00:04A:0386","10:003:00:04A:0387","10:003:00:04A:0388","10:003:00:04A:0389","10:003:00:04A:0390","10:003:00:04A:0391","10:003:00:04A:0392","10:003:00:04A:0393","10:003:00:04A:0394","10:003:00:04A:0395","10:003:00:05A:0153","10:003:00:05A:0154","10:003:00:05A:0155","10:003:00:05A:0156","10:003:00:05A:0157","10:003:00:05A:0158","10:003:00:05A:0159","10:003:00:05A:0160","10:003:00:05A:0161","10:003:00:05A:0162","10:003:00:05A:0163","10:003:00:05A:0164","10:003:00:05A:0165","10:003:00:05A:0166","10:003:00:05A:0167","10:003:00:05A:0168","10:003:00:05A:0169","10:003:00:05A:0170","10:003:00:05A:0171","10:003:00:05A:0172","10:003:00:05A:0173","10:003:00:05A:0174","10:003:00:05A:0175","10:003:00:05A:0176","10:003:00:05A:0177","10:003:00:05A:0178","10:003:00:060:0179","10:003:00:060:0180","10:003:00:060:0181","10:003:00:060:0182","10:003:00:060:0183","10:003:00:060:0184","10:003:00:060:0185","10:003:00:060:0186","10:003:00:060:0187","10:003:00:060:0188","10:003:00:060:0189","10:003:00:060:0190","10:003:00:060:0191","10:003:00:060:0192","10:003:00:060:0193","10:003:00:060:0194","10:003:00:060:0195","10:003:00:060:0196","10:003:00:070:0077","10:003:00:070:0078","10:003:00:070:0079","10:003:00:070:0080","10:003:00:070:0081","10:003:00:070:0082","10:003:00:070:0083","10:003:00:070:0084","10:003:00:070:0085","10:003:00:070:0086","10:003:00:070:0087","10:003:00:070:0088","10:003:00:070:0089","10:003:00:070:0090","10:003:00:070:0091","10:003:00:070:0092","10:003:00:070:0093","10:003:00:070:0094","10:003:00:070:0095","10:003:00:070:0096","10:003:00:070:0097","10:003:00:070:0098","10:003:00:070:0099","10:003:00:070:0100","10:003:00:070:0101","10:003:00:070:0102","10:003:00:070:0103","10:003:00:070:0104","10:003:00:070:0105","10:003:00:070:0106","10:003:00:080:0107","10:003:00:080:0108","10:003:00:080:0109","10:003:00:080:0110","10:003:00:080:0111","10:003:00:080:0112","10:003:00:080:0113","10:003:00:080:0114","10:003:00:080:0115","10:003:00:080:0116","10:003:00:080:0117","10:003:00:080:0118","10:003:00:080:0119","10:003:00:080:0120","10:003:00:080:0121","10:003:00:080:0122","10:003:00:080:0123","10:003:00:080:0124","10:003:00:080:0125","10:003:00:080:0126","10:003:00:080:0127","10:003:00:080:0128","10:003:00:080:0129","10:003:00:080:0130","10:003:00:080:0131","10:003:00:080:0132","10:003:00:080:0133","10:003:00:080:0134","10:003:00:080:0135","10:003:00:080:0136","10:003:00:080:0137","10:003:00:080:0138","10:003:00:080:0139","10:003:00:080:0140","10:003:00:080:0141","10:003:00:080:0142","10:003:00:080:0143","10:003:00:080:0144","10:003:00:080:0145","10:003:00:080:0146","10:003:00:080:0147","10:003:00:080:0148","10:003:00:080:0149","10:003:00:080:0150","10:003:00:080:0151","10:003:00:080:0152","10:003:00:090:0396","10:003:00:090:0397","10:003:00:090:0398","10:003:00:090:0399","10:003:00:090:0400","10:003:00:090:0401","10:003:00:090:0402","10:003:00:090:0403","10:003:00:090:0404","10:003:00:090:0405","10:003:00:090:0406","10:003:00:090:0407","10:003:00:090:0408","10:003:00:090:0409","10:003:00:090:0410","10:003:00:090:0411","10:003:00:090:0412","10:003:00:090:0413","10:003:00:090:0414","10:003:00:090:0415","10:003:00:090:0416","10:003:00:090:0417","10:003:00:090:0418","10:003:00:090:0419","10:003:00:090:0420","10:003:00:090:0421","10:003:00:090:0422","10:003:00:090:0423","10:003:00:090:0424","10:003:00:090:0425","10:003:00:110:0426","10:003:00:110:0427","10:003:00:110:0428","10:003:00:110:0429","10:003:00:110:0430","10:003:00:110:0431","10:003:00:110:0432","10:003:00:110:0433","10:003:00:110:0434","10:003:00:110:0435","10:003:00:110:0436","10:003:00:110:0437","10:003:00:110:0438","10:003:00:110:0439","10:003:00:110:0440","10:003:00:110:0441","10:003:00:110:0442","10:003:00:110:0443","10:003:00:110:0444","10:003:00:110:0445","10:003:00:110:0446","10:003:00:110:0447","10:003:00:110:0448","10:003:00:120:0449","10:003:00:120:0450","10:003:00:120:0451","10:003:00:120:0452","10:003:00:120:0453","10:003:00:120:0454","10:003:00:120:0455","10:003:00:120:0456","10:003:00:120:0457","10:003:00:120:0458","10:003:00:120:0459","10:003:00:120:0460","10:003:00:120:0461","10:003:00:120:0462","10:003:00:120:0463","10:003:00:120:0464","10:003:00:120:0465","10:003:00:120:0466","10:003:00:120:0467","10:003:00:120:0468","10:003:00:120:0469","10:003:00:120:0470","10:003:00:120:0471","10:003:00:130:0224","10:003:00:130:0225","10:003:00:130:0226","10:003:00:130:0227","10:003:00:130:0228","10:003:00:130:0229","10:003:00:130:0230","10:003:00:130:0231","10:003:00:130:0232","10:003:00:130:0233"],"file":"assets/village-history/2011-01-01/10003-2009-mayor-reference.json","hash":"30b1b073d0475c2e14569a2ab28ba6c90ed3b5456c717cb5cf1d94f40aad6c32"},"10004":{"county":"新竹县","rows":188,"n":187,"held":["10:004:00:120:0179"],"file":"assets/village-history/2011-01-01/10004-2009-mayor-reference.json","hash":"2dd384fea44e68adfd022ef82cc613285756c7de5d9ff002b68b43c9181855b3"},"10005":{"county":"苗栗县","rows":272,"n":211,"held":["10:005:00:020:0119","10:005:00:020:0126","10:005:00:040:0163","10:005:00:040:0164","10:005:00:040:0165","10:005:00:040:0166","10:005:00:040:0167","10:005:00:040:0168","10:005:00:040:0169","10:005:00:040:0170","10:005:00:040:0171","10:005:00:040:0172","10:005:00:040:0173","10:005:00:040:0174","10:005:00:040:0175","10:005:00:040:0176","10:005:00:040:0177","10:005:00:040:0178","10:005:00:040:0179","10:005:00:040:0180","10:005:00:040:0181","10:005:00:040:0182","10:005:00:040:0183","10:005:00:040:0184","10:005:00:040:0185","10:005:00:05A:0186","10:005:00:05A:0187","10:005:00:05A:0188","10:005:00:05A:0189","10:005:00:05A:0190","10:005:00:05A:0191","10:005:00:05A:0192","10:005:00:05A:0193","10:005:00:05A:0194","10:005:00:05A:0195","10:005:00:05A:0196","10:005:00:05A:0197","10:005:00:05A:0198","10:005:00:05A:0199","10:005:00:05A:0200","10:005:00:05A:0201","10:005:00:05A:0202","10:005:00:05A:0203","10:005:00:05A:0204","10:005:00:05A:0205","10:005:00:05A:0206","10:005:00:05A:0207","10:005:00:05A:0208","10:005:00:05A:0209","10:005:00:05A:0210","10:005:00:05A:0211","10:005:00:05A:0212","10:005:00:05A:0213","10:005:00:05A:0214","10:005:00:05A:0215","10:005:00:05A:0216","10:005:00:070:0263","10:005:00:090:0040","10:005:00:090:0041","10:005:00:130:0068","10:005:00:130:0069"],"file":"assets/village-history/2011-01-01/10005-2009-mayor-reference.json","hash":"0549085b5214d98019dafe27b2059f249c1d18abb0b23d0e08d8e4410f518fcc"},"10007":{"county":"彰化县","rows":589,"n":541,"held":["10:007:00:010:0042","10:007:00:10A:0226","10:007:00:10A:0227","10:007:00:10A:0228","10:007:00:10A:0229","10:007:00:10A:0230","10:007:00:10A:0231","10:007:00:10A:0232","10:007:00:10A:0233","10:007:00:10A:0234","10:007:00:10A:0235","10:007:00:10A:0236","10:007:00:10A:0237","10:007:00:10A:0238","10:007:00:10A:0239","10:007:00:10A:0240","10:007:00:10A:0241","10:007:00:10A:0242","10:007:00:10A:0243","10:007:00:10A:0244","10:007:00:10A:0245","10:007:00:10A:0246","10:007:00:10A:0247","10:007:00:10A:0248","10:007:00:10A:0249","10:007:00:10A:0250","10:007:00:10A:0251","10:007:00:10A:0252","10:007:00:10A:0253","10:007:00:10A:0254","10:007:00:10A:0255","10:007:00:10A:0256","10:007:00:10A:0257","10:007:00:10A:0258","10:007:00:10A:0259","10:007:00:10A:0260","10:007:00:10A:0261","10:007:00:10A:0262","10:007:00:10A:0263","10:007:00:10A:0264","10:007:00:10A:0265","10:007:00:10A:0266","10:007:00:140:0341","10:007:00:150:0365","10:007:00:150:0366","10:007:00:150:0367","10:007:00:150:0373","10:007:00:240:0549"],"file":"assets/village-history/2011-01-01/10007-2009-mayor-reference.json","hash":"bb1054e9ade850ec244950cdcd8b4f6809ac4bd3a798d9d0daed50e8acfc9a5f"},"10008":{"county":"南投县","rows":263,"n":257,"held":["10:008:00:040:0116","10:008:00:050:0133","10:008:00:070:0169","10:008:00:100:0207","10:008:00:120:0244","10:008:00:120:0247"],"file":"assets/village-history/2011-01-01/10008-2009-mayor-reference.json","hash":"1505f51faf2bf6e69d033e35c1232964d746f37a5077e29768e23838abea768f"},"10009":{"county":"云林县","rows":387,"n":381,"held":["10:009:00:130:0003","10:009:00:160:0013","10:009:00:170:0133","10:009:00:180:0111","10:009:00:180:0112","10:009:00:200:0177"],"file":"assets/village-history/2011-01-01/10009-2009-mayor-reference.json","hash":"e78058c3531da96d0844f4fefa40a6f5736e2ecb827c73bc76e3b57611a544c8"},"10010":{"county":"嘉义县","rows":357,"n":353,"held":["10:010:00:020:0175","10:010:00:050:0076","10:010:00:150:0152","10:010:00:150:0161"],"file":"assets/village-history/2011-01-01/10010-2009-mayor-reference.json","hash":"75fe31a7c97e34db70f2dc1a69a08c6c5bdb65da314788b95a138dbc71fdb3c9"},"10013":{"county":"屏东县","rows":451,"n":436,"held":["10:013:00:010:0001","10:013:00:010:0002","10:013:00:010:0003","10:013:00:010:0005","10:013:00:010:0006","10:013:00:010:0007","10:013:00:010:0008","10:013:00:010:0009","10:013:00:010:0025","10:013:00:010:0044","10:013:00:010:0063","10:013:00:040:0114","10:013:00:170:0311","10:013:00:270:0446","10:013:00:280:0402"],"file":"assets/village-history/2011-01-01/10013-2009-mayor-reference.json","hash":"411c3d7c35fbb545ac058ce4216827e706ffc8f219579b592f9bad554a9e50a7"},"10014":{"county":"台东县","rows":149,"n":146,"held":["10:014:00:020:0050","10:014:00:080:0105","10:014:00:120:0127"],"file":"assets/village-history/2011-01-01/10014-2009-mayor-reference.json","hash":"b26ce710034b56db3c724f284fe7184f881ead2c57c4c166fd3b8e78218fd3d8"},"10015":{"county":"花莲县","rows":174,"n":169,"held":["10:015:00:010:0012","10:015:00:010:0013","10:015:00:010:0019","10:015:00:110:0053","10:015:00:110:0058"],"file":"assets/village-history/2011-01-01/10015-2009-mayor-reference.json","hash":"470731c3a4dbc715276a9a6b9a2db4e29c40e975b26333a95bccfc4d37902d67"},"10016":{"county":"澎湖县","rows":96,"n":62,"held":["10:016:00:010:0001","10:016:00:010:0002","10:016:00:010:0003","10:016:00:010:0004","10:016:00:010:0005","10:016:00:010:0006","10:016:00:010:0007","10:016:00:010:0008","10:016:00:010:0009","10:016:00:010:0010","10:016:00:010:0011","10:016:00:010:0012","10:016:00:010:0013","10:016:00:010:0014","10:016:00:010:0015","10:016:00:010:0016","10:016:00:010:0017","10:016:00:010:0018","10:016:00:010:0019","10:016:00:010:0020","10:016:00:010:0021","10:016:00:010:0022","10:016:00:010:0023","10:016:00:010:0024","10:016:00:010:0025","10:016:00:010:0026","10:016:00:010:0027","10:016:00:010:0028","10:016:00:010:0029","10:016:00:010:0030","10:016:00:010:0031","10:016:00:010:0032","10:016:00:010:0033","10:016:00:020:0055"],"file":"assets/village-history/2011-01-01/10016-2009-mayor-reference.json","hash":"380787e11da69743cf463b7fd234b8165e1ea5efa04410022866e374a642088e"},"09007":{"county":"连江县","rows":8,"n":1,"held":["09:007:00:010:0002","09:007:00:010:0003","09:007:00:020:0004","09:007:00:020:0005","09:007:00:030:0006","09:007:00:030:0007","09:007:00:040:0008"],"file":"assets/village-history/2011-01-01/09007-2009-mayor-reference.json","hash":"8d246f57231020a7548797cbfdfc4428cbe06ac167b2dc729b2d42ef3c9c3e53"},"09020":{"county":"金门县","rows":37,"n":37,"held":[],"file":"assets/village-history/2011-01-01/09020-2009-mayor-reference.json","hash":"f1ef7537109920acbd82b2b7d85af8aaf630299a7a4135f24df1d7355ba0ddad"},"10017":{"county":"基隆市","rows":157,"n":157,"held":[],"file":"assets/village-history/2011-01-01/10017-2009-mayor-reference.json","hash":"1b8273661261a354df53529564962fce1a9300f2eacf8f3cf458ca00cdaec24f"},"10018":{"county":"新竹市","rows":119,"n":117,"held":["10:018:00:010:0001","10:018:00:020:0053"],"file":"assets/village-history/2011-01-01/10018-2009-mayor-reference.json","hash":"09bce3225b9747948dccf2c80dca365e2040c2bdce83e6de1fa6e602ca778e3f"},"10020":{"county":"嘉义市","rows":108,"n":0,"held":["10:020:00:010:0001","10:020:00:010:0002","10:020:00:010:0003","10:020:00:010:0004","10:020:00:010:0005","10:020:00:010:0006","10:020:00:010:0007","10:020:00:010:0008","10:020:00:010:0009","10:020:00:010:0010","10:020:00:010:0011","10:020:00:010:0012","10:020:00:010:0013","10:020:00:010:0014","10:020:00:010:0015","10:020:00:010:0016","10:020:00:010:0017","10:020:00:010:0018","10:020:00:010:0019","10:020:00:010:0020","10:020:00:010:0021","10:020:00:010:0022","10:020:00:010:0023","10:020:00:010:0024","10:020:00:010:0025","10:020:00:010:0026","10:020:00:010:0027","10:020:00:010:0028","10:020:00:010:0029","10:020:00:010:0030","10:020:00:010:0031","10:020:00:010:0032","10:020:00:010:0033","10:020:00:010:0034","10:020:00:010:0035","10:020:00:010:0036","10:020:00:010:0037","10:020:00:010:0038","10:020:00:010:0039","10:020:00:010:0040","10:020:00:010:0041","10:020:00:010:0042","10:020:00:010:0043","10:020:00:010:0044","10:020:00:010:0045","10:020:00:010:0046","10:020:00:010:0047","10:020:00:010:0048","10:020:00:010:0049","10:020:00:010:0050","10:020:00:010:0051","10:020:00:010:0052","10:020:00:010:0053","10:020:00:020:0054","10:020:00:020:0055","10:020:00:020:0056","10:020:00:020:0057","10:020:00:020:0058","10:020:00:020:0059","10:020:00:020:0060","10:020:00:020:0061","10:020:00:020:0062","10:020:00:020:0063","10:020:00:020:0064","10:020:00:020:0065","10:020:00:020:0066","10:020:00:020:0067","10:020:00:020:0068","10:020:00:020:0069","10:020:00:020:0070","10:020:00:020:0071","10:020:00:020:0072","10:020:00:020:0073","10:020:00:020:0074","10:020:00:020:0075","10:020:00:020:0076","10:020:00:020:0077","10:020:00:020:0078","10:020:00:020:0079","10:020:00:020:0080","10:020:00:020:0081","10:020:00:020:0082","10:020:00:020:0083","10:020:00:020:0084","10:020:00:020:0085","10:020:00:020:0086","10:020:00:020:0087","10:020:00:020:0088","10:020:00:020:0089","10:020:00:020:0090","10:020:00:020:0091","10:020:00:020:0092","10:020:00:020:0093","10:020:00:020:0094","10:020:00:020:0095","10:020:00:020:0096","10:020:00:020:0097","10:020:00:020:0098","10:020:00:020:0099","10:020:00:020:0100","10:020:00:020:0101","10:020:00:020:0102","10:020:00:020:0103","10:020:00:020:0104","10:020:00:020:0105","10:020:00:020:0106","10:020:00:020:0107","10:020:00:020:0108"],"file":null,"hash":null}});
function checkedCounty2009MayorReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=county2009MayorReference[s?.countyCode];
 if(!c||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.office!=='mayor'||s.ballot!=='regional'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-segis-201101-2009-county-mayor-corroborated'||a.date!=='2011-01-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>u.county===s.county&&u.countyCode===s.countyCode&&u.contestId==='2009-mayor:'+s.county+':regional:'+s.county&&u.unitType==='village'&&u.sourceCode===null&&u.votes?.every(([id])=>id.startsWith(u.contestId+':'))&&/^[0-9]{5}:[0-9A-Z]{3}:[0-9]{4}$/.test(u.originalReportingKey)&&u.originalReportingKey.startsWith(s.countyCode+':')&&/^[0-9]{5}:[0-9A-Z]{3}:[0-9]{4}$/.test(u.archiveReportingKey)&&u.id===u.originalReportingKey.slice(0,2)+':'+u.originalReportingKey.slice(2,5)+':00:'+u.originalReportingKey.slice(6)&&u.originalReportingCode===u.originalReportingKey.slice(-4)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):typeof m[u.id]==='string'&&m[u.id].startsWith(u.townCode)));
}
function county2009MayorPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedCounty2009MayorReference(s))return pending;
 const c=county2009MayorReference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!c.n||!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='424b8e251873cfa7c98792bbcb1ad4e3528eaf18149513d5b082816b58eb39e6'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function county2009MayorMatches(s,features){
 const out=new Map();if(!checkedCounty2009MayorReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.originalReportingKey===u.originalReportingKey&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const metro2010MayorReference=Object.freeze({"63000":{"county":"台北市","rows":456,"n":456,"held":[],"file":"assets/village-history/2011-01-01/63000-mayor-reference.json","hash":"bbfc2ddccd45f4ed86bb74fd9b8b14b7886f7f5b588ee00f95316f172b6bc905"},"65000":{"county":"新北市","rows":1032,"n":1024,"held":["02:000:00:011:0394","02:000:00:012:0509","02:000:00:012:0547","02:000:00:014:0655","02:000:00:021:0880","02:000:00:024:0928","02:000:00:024:0929","02:000:00:028:0981"],"file":"assets/village-history/2011-01-01/65000-mayor-reference.json","hash":"5e8e79285afec6e22496a190db16dd074c08f81f59b04c92760259ca5d781f81"},"66000":{"county":"台中市","rows":625,"n":622,"held":["03:000:00:002:0035","03:000:00:004:0068","03:000:00:020:0428"],"file":"assets/village-history/2011-01-01/66000-mayor-reference.json","hash":"8e9d857025cb6bc8bfbb0881f0d7d4cd8a8c1f38b9a2e0072e96ff3e116f7f02"},"67000":{"county":"台南市","rows":752,"n":746,"held":["04:000:00:014:0261","04:000:00:016:0290","04:000:00:021:0369","04:000:00:028:0459","04:000:00:028:0482","04:000:00:037:0752"],"file":"assets/village-history/2011-01-01/67000-mayor-reference.json","hash":"58ff67f0d6facd585896ff329482a04ce8a0b65a88caf70e5ce2be0d815aca9e"},"64000":{"county":"高雄市","rows":893,"n":889,"held":["05:000:00:006:0041","05:000:00:006:0043","05:000:00:006:0052","05:000:00:025:0369"],"file":"assets/village-history/2011-01-01/64000-mayor-reference.json","hash":"8944fe732554a2a3d810e69775925731838f5d76fffe0b3b0c3a38bf431aff54"}});
function checkedMetro2010MayorReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=metro2010MayorReference[s?.countyCode];
 if(!c||s.year!==2010||s.electionDate!=='2010-11-27'||s.nature!=='regular'||s.office!=='mayor'||s.ballot!=='regional'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-segis-201101-five-metro-mayor-corroborated'||a.date!=='2011-01-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>u.county===s.county&&u.countyCode===s.countyCode&&u.contestId==='2010-mayor:'+s.county+':regional:'+s.county&&u.unitType==='village'&&u.sourceCode===null&&u.votes?.every(([id])=>id.startsWith(u.contestId+':'))&&/^[0-9]{5}:[0-9]{3}:[0-9]{4}$/.test(u.originalReportingKey)&&u.id===u.originalReportingKey.slice(0,2)+':'+u.originalReportingKey.slice(2,5)+':00:'+u.originalReportingKey.slice(6)&&u.originalReportingCode===u.originalReportingKey.slice(-4)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):typeof m[u.id]==='string'&&m[u.id].startsWith(u.townCode)));
}
function metro2010MayorPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedMetro2010MayorReference(s))return pending;
 const c=metro2010MayorReference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='650e7c50c54130654e24b6c87fde513e65ffe11afc5a7f893d0063897be2d101'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function metro2010MayorMatches(s,features){
 const out=new Map();if(!checkedMetro2010MayorReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.originalReportingKey===u.originalReportingKey&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const metro2014MayorReference=Object.freeze({"63000":{"county":"台北市","rows":456,"n":453,"held":["63:000:00:070:0015","63:000:00:100:0029","63:000:00:100:0039"],"file":"assets/village-history/2014-07-01/63000-metro-reference.json","hash":"b46b1463ae12c1524f5f751385e253012f32453559070ec54ec325e7b178a1df"},"65000":{"county":"新北市","rows":1032,"n":1023,"held":["65:000:00:030:0017","65:000:00:030:0054","65:000:00:040:0045","65:000:00:070:0007","65:000:00:090:0027","65:000:00:090:0028","65:000:00:110:0012","65:000:00:110:0050","65:000:00:200:0004"],"file":"assets/village-history/2014-07-01/65000-metro-reference.json","hash":"1941a37e8f5c58b15e5cf87740bd381fab52b17af23e7087366e518a5b6e7ead"},"68000":{"county":"桃园市","rows":495,"n":493,"held":["68:000:00:090:0027","68:000:00:110:0020"],"file":"assets/village-history/2014-07-01/68000-metro-reference.json","hash":"8cd216246560476e100ba30b80cc2d9447064639a381478b5072439f7c553736"},"66000":{"county":"台中市","rows":626,"n":615,"held":["66:000:00:030:0005","66:000:00:060:9999","66:000:00:080:0013","66:000:00:120:0016","66:000:00:180:0009","66:000:00:180:0014","66:000:00:210:0011","66:000:00:220:0004","66:000:00:240:0016","66:000:00:280:0005","66:000:00:280:0022"],"file":"assets/village-history/2014-07-01/66000-metro-reference.json","hash":"f406866b968107916821bd1277dfcd0f41d6efa6f899b3b6d7dad1450d414275"},"67000":{"county":"台南市","rows":752,"n":738,"held":["67:000:00:010:0022","67:000:00:050:0016","67:000:00:070:0015","67:000:00:100:0008","67:000:00:120:0014","67:000:00:140:0004","67:000:00:150:0007","67:000:00:150:0020","67:000:00:160:0018","67:000:00:180:0018","67:000:00:300:0008","67:000:00:350:0003","67:000:00:350:0019","67:000:00:350:0024"],"file":"assets/village-history/2014-07-01/67000-metro-reference.json","hash":"b4decba0ead0cd9c38feaaf3e07bae255973dbc67530cae07ccb511418661c85"},"64000":{"county":"高雄市","rows":891,"n":889,"held":["64:000:00:030:0027","64:000:00:030:0028"],"file":"assets/village-history/2014-07-01/64000-metro-reference.json","hash":"5727d9ddac9450c54c32ab66b8478df0f47369cc41ae99003a32aed22af2b9d4"}});

function checkedMetro2014MayorReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=metro2014MayorReference[s?.countyCode];
 if(!c||s.year!==2014||s.electionDate!=='2014-11-29'||s.nature!=='regular'||s.office!=='mayor'||s.ballot!=='regional'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10309-six-metro-mayor-corroborated'||a.date!=='2014-07-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>{
  if(u.county!==s.county||u.countyCode!==s.countyCode||u.contestId!=='2014-mayor:'+s.county+':regional:'+s.county||!u.votes?.every(([id])=>id.startsWith(u.contestId+':')))return false;
  if(u.unitType==='combined')return s.countyCode==='66000'&&u.id==='66:000:00:060:9999'&&u.nameOfficial==='福恩里、協和里'&&u.sourceCode===null&&!Object.hasOwn(m,u.id);
  return u.unitType==='village'&&new RegExp('^'+s.countyCode+'[0-9]{7}$').test(u.sourceCode)&&u.id===s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':00:'+u.townCode.slice(-3)+':'+u.sourceCode.slice(-4)&&u.sourceCode.startsWith(u.townCode)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3));
 });
}
function metro2014MayorPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedMetro2014MayorReference(s))return pending;
 const c=metro2014MayorReference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='5cd6f2988af63386033fb0612daac110caab043e1bead80d76f9939d96903db6'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function metro2014MayorMatches(s,features){
 const out=new Map();if(!checkedMetro2014MayorReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const county2014CouncilReference=Object.freeze({"10002-regional":{"county":"宜兰县","rows":233,"n":233,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10002-county-reference.json","hash":"896cab5a838f290f3e37a2c7458611544f890085dbbe000ee0313f14c3809c39"},"10004-regional":{"county":"新竹县","rows":191,"n":191,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10004-county-reference.json","hash":"c3072b032faffe9bc3dc0b40a4514ac0db0dd0ee63c3e1e2137ff53babc47a10"},"10005-regional":{"county":"苗栗县","rows":275,"n":274,"held":["10:005:06:070:9999"],"combined":{"10:005:06:070:9999":["西坪里、坪林里","10005070"]},"file":"assets/village-history/2014-07-01/10005-county-reference.json","hash":"4812d5b148f008fd6d99b659acc072b03c6b9a3c08395d535b2ccd4d35011ff3"},"10007-regional":{"county":"彰化县","rows":589,"n":582,"held":["10:007:01:010:0002","10:007:01:010:0030","10:007:01:010:0039","10:007:01:010:0059","10:007:05:140:0003","10:007:05:140:0010","10:007:08:230:0013"],"combined":{},"file":"assets/village-history/2014-07-01/10007-county-reference.json","hash":"7f5c09df489b1282910f8efaf427d21a70963b14ed9ed59e689a54aabf5fa69d"},"10008-regional":{"county":"南投县","rows":262,"n":255,"held":["10:008:01:060:0012","10:008:03:050:0003","10:008:03:050:0007","10:008:03:050:0009","10:008:03:050:0010","10:008:04:040:0002","10:008:04:040:0005"],"combined":{},"file":"assets/village-history/2014-07-01/10008-county-reference.json","hash":"c526694b06ab6ecfd5f1def249d9e9d60b383c94b94d7e840d5373da7372d158"},"10009-regional":{"county":"云林县","rows":388,"n":383,"held":["10:009:01:010:0018","10:009:03:170:0018","10:009:05:130:0003","10:009:05:160:0001","10:009:06:200:0021"],"combined":{},"file":"assets/village-history/2014-07-01/10009-county-reference.json","hash":"154f0de284103de4d699731f6c2eaf05d761137ff7404967c58f168bd3e09166"},"10010-regional":{"county":"嘉义县","rows":357,"n":357,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10010-county-reference.json","hash":"af0ee94346f46e0fe56987e554a20024ad894d0c56297685188e2c96e5747bdf"},"10013-regional":{"county":"屏东县","rows":464,"n":458,"held":["10:013:02:090:0012","10:013:02:280:0006","10:013:04:030:0017","10:013:04:050:0012","10:013:04:050:0013","10:013:04:170:0001"],"combined":{},"file":"assets/village-history/2014-07-01/10013-county-reference.json","hash":"bb637b8c31638b80a736c1379e9a6e75e835b3a98eab48f41eb228ec5fef589b"},"10014-regional":{"county":"台东县","rows":148,"n":147,"held":["10:014:03:080:9999"],"combined":{"10:014:03:080:9999":["三間村、樟原村","10014080"]},"file":"assets/village-history/2014-07-01/10014-county-reference.json","hash":"720d56a060d7df96aeffee923e969b695df96aaef4573489459c4367d1ab2dce"},"10015-regional":{"county":"花莲县","rows":177,"n":176,"held":["10:015:03:020:0012"],"combined":{},"file":"assets/village-history/2014-07-01/10015.json","hash":"a4fc10491e9e86ddaedb4fe64e1467681e27255051fcbd52b200b87923d1ae6a"},"10016-regional":{"county":"澎湖县","rows":96,"n":93,"held":["10:016:01:010:0031","10:016:04:040:0001","10:016:04:040:0003"],"combined":{},"file":"assets/village-history/2014-07-01/10016-county-reference.json","hash":"43f723d6efcc9395392a9c7ccb80a00077568392651c61357a9d7ea081cdde43"},"10017-regional":{"county":"基隆市","rows":157,"n":156,"held":["10:017:05:060:0017"],"combined":{},"file":"assets/village-history/2014-07-01/10017-county-reference.json","hash":"ed3f961d6013f4b63d2df5a5fd32ea204be227743642816629d7fcb106e0e719"},"10018-regional":{"county":"新竹市","rows":122,"n":122,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10018-county-reference.json","hash":"386a6a5dbfb68089e542945017a14e6e51d45a34628d838ba8d83f044eb1263e"},"10020-regional":{"county":"嘉义市","rows":84,"n":83,"held":["10:020:02:020:0018"],"combined":{},"file":"assets/village-history/2014-07-01/10020-county-reference.json","hash":"eb07731d4b5766bf147fe109563a30d27cd796fa7dcca68a7b9d9cdab7ffecae"},"09020-regional":{"county":"金门县","rows":37,"n":37,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/09020-county-reference.json","hash":"f8eb528501d553ae27dcd64fd1a7f7d98d34e58a5dc4f07d4d701875de784f24"},"09007-regional":{"county":"连江县","rows":8,"n":1,"held":["09:007:01:010:0002","09:007:01:010:0004","09:007:02:020:0001","09:007:02:020:0004","09:007:03:030:0001","09:007:03:030:0005","09:007:04:040:0001"],"combined":{"09:007:01:010:0002":["復興村、福沃村","09007010"],"09:007:01:010:0004":["清水村、仁愛村、津沙村、馬祖村、珠螺村、四維村","09007010"],"09:007:02:020:0001":["塘岐村、后沃村、橋仔村","09007020"],"09:007:02:020:0004":["芹壁村、坂里村、白沙村","09007020"],"09:007:03:030:0001":["青帆村、田沃村、西坵村","09007030"],"09:007:03:030:0005":["大坪村、福正村","09007030"],"09:007:04:040:0001":["中柳村、樂華村","09007040"]},"file":"assets/village-history/2014-07-01/09007-county-reference.json","hash":"91bd1860be9b90638b0b3fff94e0a1ef3b64a70bf006a3b3388d18ba26a67a04"},"10002-plains":{"county":"宜兰县","rows":233,"n":233,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10002-county-reference.json","hash":"896cab5a838f290f3e37a2c7458611544f890085dbbe000ee0313f14c3809c39"},"10004-plains":{"county":"新竹县","rows":191,"n":191,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10004-county-reference.json","hash":"c3072b032faffe9bc3dc0b40a4514ac0db0dd0ee63c3e1e2137ff53babc47a10"},"10005-plains":{"county":"苗栗县","rows":275,"n":274,"held":["10:005:07:070:9999"],"combined":{"10:005:07:070:9999":["西坪里、坪林里","10005070"]},"file":"assets/village-history/2014-07-01/10005-county-reference.json","hash":"4812d5b148f008fd6d99b659acc072b03c6b9a3c08395d535b2ccd4d35011ff3"},"10007-plains":{"county":"彰化县","rows":589,"n":582,"held":["10:007:09:010:0002","10:007:09:010:0030","10:007:09:010:0039","10:007:09:010:0059","10:007:09:140:0003","10:007:09:140:0010","10:007:09:230:0013"],"combined":{},"file":"assets/village-history/2014-07-01/10007-county-reference.json","hash":"7f5c09df489b1282910f8efaf427d21a70963b14ed9ed59e689a54aabf5fa69d"},"10008-plains":{"county":"南投县","rows":262,"n":255,"held":["10:008:06:040:0002","10:008:06:040:0005","10:008:06:050:0003","10:008:06:050:0007","10:008:06:050:0009","10:008:06:050:0010","10:008:06:060:0012"],"combined":{},"file":"assets/village-history/2014-07-01/10008-county-reference.json","hash":"c526694b06ab6ecfd5f1def249d9e9d60b383c94b94d7e840d5373da7372d158"},"10013-plains":{"county":"屏东县","rows":464,"n":458,"held":["10:013:08:030:0017","10:013:08:050:0012","10:013:08:050:0013","10:013:08:090:0012","10:013:08:170:0001","10:013:08:280:0006"],"combined":{},"file":"assets/village-history/2014-07-01/10013-county-reference.json","hash":"bb637b8c31638b80a736c1379e9a6e75e835b3a98eab48f41eb228ec5fef589b"},"10014-plains":{"county":"台东县","rows":148,"n":147,"held":["10:014:10:080:9999"],"combined":{"10:014:10:080:9999":["三間村、樟原村","10014080"]},"file":"assets/village-history/2014-07-01/10014-county-reference.json","hash":"720d56a060d7df96aeffee923e969b695df96aaef4573489459c4367d1ab2dce"},"10015-plains":{"county":"花莲县","rows":177,"n":176,"held":["10:015:06:020:0012"],"combined":{},"file":"assets/village-history/2014-07-01/10015.json","hash":"a4fc10491e9e86ddaedb4fe64e1467681e27255051fcbd52b200b87923d1ae6a"},"10017-plains":{"county":"基隆市","rows":157,"n":156,"held":["10:017:08:060:0017"],"combined":{},"file":"assets/village-history/2014-07-01/10017-county-reference.json","hash":"ed3f961d6013f4b63d2df5a5fd32ea204be227743642816629d7fcb106e0e719"},"10018-plains":{"county":"新竹市","rows":122,"n":122,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10018-county-reference.json","hash":"386a6a5dbfb68089e542945017a14e6e51d45a34628d838ba8d83f044eb1263e"},"10002-mountain":{"county":"宜兰县","rows":233,"n":233,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10002-county-reference.json","hash":"896cab5a838f290f3e37a2c7458611544f890085dbbe000ee0313f14c3809c39"},"10004-mountain":{"county":"新竹县","rows":191,"n":191,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10004-county-reference.json","hash":"c3072b032faffe9bc3dc0b40a4514ac0db0dd0ee63c3e1e2137ff53babc47a10"},"10005-mountain":{"county":"苗栗县","rows":275,"n":274,"held":["10:005:08:070:9999"],"combined":{"10:005:08:070:9999":["西坪里、坪林里","10005070"]},"file":"assets/village-history/2014-07-01/10005-county-reference.json","hash":"4812d5b148f008fd6d99b659acc072b03c6b9a3c08395d535b2ccd4d35011ff3"},"10008-mountain":{"county":"南投县","rows":262,"n":255,"held":["10:008:07:040:0002","10:008:07:040:0005","10:008:07:050:0003","10:008:07:050:0007","10:008:07:050:0009","10:008:07:050:0010","10:008:07:060:0012"],"combined":{},"file":"assets/village-history/2014-07-01/10008-county-reference.json","hash":"c526694b06ab6ecfd5f1def249d9e9d60b383c94b94d7e840d5373da7372d158"},"10010-mountain":{"county":"嘉义县","rows":357,"n":357,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10010-county-reference.json","hash":"af0ee94346f46e0fe56987e554a20024ad894d0c56297685188e2c96e5747bdf"},"10013-mountain":{"county":"屏东县","rows":464,"n":458,"held":["10:013:09:090:0012","10:013:10:280:0006","10:013:11:050:0012","10:013:11:050:0013","10:013:12:170:0001","10:013:13:030:0017"],"combined":{},"file":"assets/village-history/2014-07-01/10013-county-reference.json","hash":"bb637b8c31638b80a736c1379e9a6e75e835b3a98eab48f41eb228ec5fef589b"},"10014-mountain":{"county":"台东县","rows":148,"n":147,"held":["10:014:11:080:9999"],"combined":{"10:014:11:080:9999":["三間村、樟原村","10014080"]},"file":"assets/village-history/2014-07-01/10014-county-reference.json","hash":"720d56a060d7df96aeffee923e969b695df96aaef4573489459c4367d1ab2dce"},"10015-mountain":{"county":"花莲县","rows":177,"n":176,"held":["10:015:09:020:0012"],"combined":{},"file":"assets/village-history/2014-07-01/10015.json","hash":"a4fc10491e9e86ddaedb4fe64e1467681e27255051fcbd52b200b87923d1ae6a"}});

function checkedCounty2014CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=county2014CouncilReference[s?.countyCode+'-'+s?.ballot];
 if(!c||s.year!==2014||s.electionDate!=='2014-11-29'||s.nature!=='regular'||s.office!=='council'||!['regional','plains','mountain'].includes(s.ballot)||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10309-county-council-corroborated'||a.date!=='2014-07-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>{
  if(u.county!==s.county||u.countyCode!==s.countyCode||u.contestId!=='2014-council:'+s.county+':'+s.ballot+':第'+Number(u.districtCode)+'选举区'||!u.votes?.every(([id])=>id.startsWith(u.contestId+':')&&s.candidates.some(x=>x.id===id&&x.contestId===u.contestId)))return false;
  if(u.unitType==='combined')return c.combined[u.id]?.[0]===u.nameOfficial&&c.combined[u.id]?.[1]===u.townCode&&u.sourceCode===null&&!Object.hasOwn(m,u.id);
  return u.unitType==='village'&&new RegExp('^'+s.countyCode+'[0-9]{7}$').test(u.sourceCode)&&u.id===s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':'+u.districtCode+':'+u.townCode.slice(-3)+':'+u.sourceCode.slice(-4)&&u.sourceCode.startsWith(u.townCode)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3));
 });
}
function county2014CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedCounty2014CouncilReference(s))return pending;
 const a=s.historicalReferenceScope,c=county2014CouncilReference[s.countyCode+'-'+s.ballot],v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='b3119cc0576825a24ff7936876178de92497c80ece7c3d16321e1a214e452978'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function county2014CouncilMatches(s,features){
 const out=new Map();if(!checkedCounty2014CouncilReference(s))return out;features=usableVillageFeatures(s,features);
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const metro2014CouncilReference=Object.freeze({"63000-regional":{"county":"台北市","rows":456,"n":453,"held":["63:000:02:100:0029","63:000:02:100:0039","63:000:05:070:0015"],"combined":{},"file":"assets/village-history/2014-07-01/63000-metro-reference.json","hash":"b46b1463ae12c1524f5f751385e253012f32453559070ec54ec325e7b178a1df"},"65000-regional":{"county":"新北市","rows":1032,"n":1023,"held":["65:000:05:030:0017","65:000:05:030:0054","65:000:06:040:0045","65:000:07:070:0007","65:000:07:090:0027","65:000:07:090:0028","65:000:08:200:0004","65:000:10:110:0012","65:000:10:110:0050"],"combined":{},"file":"assets/village-history/2014-07-01/65000-metro-reference.json","hash":"1941a37e8f5c58b15e5cf87740bd381fab52b17af23e7087366e518a5b6e7ead"},"68000-regional":{"county":"桃园市","rows":495,"n":493,"held":["68:000:10:090:0027","68:000:11:110:0020"],"combined":{},"file":"assets/village-history/2014-07-01/68000-metro-reference.json","hash":"8cd216246560476e100ba30b80cc2d9447064639a381478b5072439f7c553736"},"66000-regional":{"county":"台中市","rows":626,"n":615,"held":["66:000:01:210:0011","66:000:01:220:0004","66:000:02:120:0016","66:000:03:240:0016","66:000:05:180:0009","66:000:05:180:0014","66:000:06:060:9999","66:000:08:080:0013","66:000:11:030:0005","66:000:13:280:0005","66:000:13:280:0022"],"combined":{"66:000:06:060:9999":["福恩里、協和里","66000060"]},"file":"assets/village-history/2014-07-01/66000-metro-reference.json","hash":"f406866b968107916821bd1277dfcd0f41d6efa6f899b3b6d7dad1450d414275"},"67000-regional":{"county":"台南市","rows":752,"n":738,"held":["67:000:01:050:0016","67:000:02:010:0022","67:000:03:160:0018","67:000:04:070:0015","67:000:04:100:0008","67:000:05:120:0014","67:000:05:140:0004","67:000:05:150:0007","67:000:05:150:0020","67:000:07:180:0018","67:000:10:350:0003","67:000:10:350:0019","67:000:10:350:0024","67:000:16:300:0008"],"combined":{},"file":"assets/village-history/2014-07-01/67000-metro-reference.json","hash":"b4decba0ead0cd9c38feaaf3e07bae255973dbc67530cae07ccb511418661c85"},"64000-regional":{"county":"高雄市","rows":891,"n":889,"held":["64:000:04:030:0027","64:000:04:030:0028"],"combined":{},"file":"assets/village-history/2014-07-01/64000-metro-reference.json","hash":"5727d9ddac9450c54c32ab66b8478df0f47369cc41ae99003a32aed22af2b9d4"},"63000-plains":{"county":"台北市","rows":456,"n":453,"held":["63:000:07:070:0015","63:000:07:100:0029","63:000:07:100:0039"],"combined":{},"file":"assets/village-history/2014-07-01/63000-metro-reference.json","hash":"b46b1463ae12c1524f5f751385e253012f32453559070ec54ec325e7b178a1df"},"65000-plains":{"county":"新北市","rows":1032,"n":1023,"held":["65:000:11:030:0017","65:000:11:030:0054","65:000:11:040:0045","65:000:11:070:0007","65:000:11:090:0027","65:000:11:090:0028","65:000:11:110:0012","65:000:11:110:0050","65:000:11:200:0004"],"combined":{},"file":"assets/village-history/2014-07-01/65000-metro-reference.json","hash":"1941a37e8f5c58b15e5cf87740bd381fab52b17af23e7087366e518a5b6e7ead"},"68000-plains":{"county":"桃园市","rows":495,"n":493,"held":["68:000:13:090:0027","68:000:13:110:0020"],"combined":{},"file":"assets/village-history/2014-07-01/68000-metro-reference.json","hash":"8cd216246560476e100ba30b80cc2d9447064639a381478b5072439f7c553736"},"66000-plains":{"county":"台中市","rows":626,"n":615,"held":["66:000:15:030:0005","66:000:15:060:9999","66:000:15:080:0013","66:000:15:120:0016","66:000:15:180:0009","66:000:15:180:0014","66:000:15:210:0011","66:000:15:220:0004","66:000:15:240:0016","66:000:15:280:0005","66:000:15:280:0022"],"combined":{"66:000:15:060:9999":["福恩里、協和里","66000060"]},"file":"assets/village-history/2014-07-01/66000-metro-reference.json","hash":"f406866b968107916821bd1277dfcd0f41d6efa6f899b3b6d7dad1450d414275"},"67000-plains":{"county":"台南市","rows":752,"n":738,"held":["67:000:17:010:0022","67:000:17:050:0016","67:000:17:070:0015","67:000:17:100:0008","67:000:17:120:0014","67:000:17:140:0004","67:000:17:150:0007","67:000:17:150:0020","67:000:17:160:0018","67:000:17:180:0018","67:000:17:300:0008","67:000:17:350:0003","67:000:17:350:0019","67:000:17:350:0024"],"combined":{},"file":"assets/village-history/2014-07-01/67000-metro-reference.json","hash":"b4decba0ead0cd9c38feaaf3e07bae255973dbc67530cae07ccb511418661c85"},"64000-plains":{"county":"高雄市","rows":891,"n":889,"held":["64:000:12:030:0027","64:000:12:030:0028"],"combined":{},"file":"assets/village-history/2014-07-01/64000-metro-reference.json","hash":"5727d9ddac9450c54c32ab66b8478df0f47369cc41ae99003a32aed22af2b9d4"},"63000-mountain":{"county":"台北市","rows":456,"n":453,"held":["63:000:08:070:0015","63:000:08:100:0029","63:000:08:100:0039"],"combined":{},"file":"assets/village-history/2014-07-01/63000-metro-reference.json","hash":"b46b1463ae12c1524f5f751385e253012f32453559070ec54ec325e7b178a1df"},"65000-mountain":{"county":"新北市","rows":1032,"n":1023,"held":["65:000:12:030:0017","65:000:12:030:0054","65:000:12:040:0045","65:000:12:070:0007","65:000:12:090:0027","65:000:12:090:0028","65:000:12:110:0012","65:000:12:110:0050","65:000:12:200:0004"],"combined":{},"file":"assets/village-history/2014-07-01/65000-metro-reference.json","hash":"1941a37e8f5c58b15e5cf87740bd381fab52b17af23e7087366e518a5b6e7ead"},"68000-mountain":{"county":"桃园市","rows":495,"n":493,"held":["68:000:14:090:0027","68:000:14:110:0020"],"combined":{},"file":"assets/village-history/2014-07-01/68000-metro-reference.json","hash":"8cd216246560476e100ba30b80cc2d9447064639a381478b5072439f7c553736"},"66000-mountain":{"county":"台中市","rows":626,"n":615,"held":["66:000:16:030:0005","66:000:16:060:9999","66:000:16:080:0013","66:000:16:120:0016","66:000:16:180:0009","66:000:16:180:0014","66:000:16:210:0011","66:000:16:220:0004","66:000:16:240:0016","66:000:16:280:0005","66:000:16:280:0022"],"combined":{"66:000:16:060:9999":["福恩里、協和里","66000060"]},"file":"assets/village-history/2014-07-01/66000-metro-reference.json","hash":"f406866b968107916821bd1277dfcd0f41d6efa6f899b3b6d7dad1450d414275"},"67000-mountain":{"county":"台南市","rows":752,"n":738,"held":["67:000:18:010:0022","67:000:18:050:0016","67:000:18:070:0015","67:000:18:100:0008","67:000:18:120:0014","67:000:18:140:0004","67:000:18:150:0007","67:000:18:150:0020","67:000:18:160:0018","67:000:18:180:0018","67:000:18:300:0008","67:000:18:350:0003","67:000:18:350:0019","67:000:18:350:0024"],"combined":{},"file":"assets/village-history/2014-07-01/67000-metro-reference.json","hash":"b4decba0ead0cd9c38feaaf3e07bae255973dbc67530cae07ccb511418661c85"},"64000-mountain":{"county":"高雄市","rows":891,"n":889,"held":["64:000:13:030:0027","64:000:13:030:0028"],"combined":{},"file":"assets/village-history/2014-07-01/64000-metro-reference.json","hash":"5727d9ddac9450c54c32ab66b8478df0f47369cc41ae99003a32aed22af2b9d4"}});

function checkedMetro2014CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=metro2014CouncilReference[s?.countyCode+'-'+s?.ballot];
 if(!c||s.year!==2014||s.electionDate!=='2014-11-29'||s.nature!=='regular'||s.office!=='council'||!['regional','plains','mountain'].includes(s.ballot)||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10309-metro-council-corroborated'||a.date!=='2014-07-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>{
  if(u.county!==s.county||u.countyCode!==s.countyCode||u.contestId!=='2014-council:'+s.county+':'+s.ballot+':第'+Number(u.districtCode)+'选举区'||!u.votes?.every(([id])=>id.startsWith(u.contestId+':')&&s.candidates.some(x=>x.id===id&&x.contestId===u.contestId)))return false;
  if(u.unitType==='combined')return c.combined[u.id]?.[0]===u.nameOfficial&&c.combined[u.id]?.[1]===u.townCode&&u.sourceCode===null&&!Object.hasOwn(m,u.id);
  return u.unitType==='village'&&new RegExp('^'+s.countyCode+'[0-9]{7}$').test(u.sourceCode)&&u.id===s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':'+u.districtCode+':'+u.townCode.slice(-3)+':'+u.sourceCode.slice(-4)&&u.sourceCode.startsWith(u.townCode)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3));
 });
}
function metro2014CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedMetro2014CouncilReference(s))return pending;
 const a=s.historicalReferenceScope,c=metro2014CouncilReference[s.countyCode+'-'+s.ballot],v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='5cd6f2988af63386033fb0612daac110caab043e1bead80d76f9939d96903db6'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function metro2014CouncilMatches(s,features){
 const out=new Map();if(!checkedMetro2014CouncilReference(s))return out;features=usableVillageFeatures(s,features);
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const township2014Reference=Object.freeze({"10002":{"county":"宜兰县","rows":233,"n":233,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10002-county-reference.json","hash":"896cab5a838f290f3e37a2c7458611544f890085dbbe000ee0313f14c3809c39"},"10004":{"county":"新竹县","rows":191,"n":191,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10004-county-reference.json","hash":"c3072b032faffe9bc3dc0b40a4514ac0db0dd0ee63c3e1e2137ff53babc47a10"},"10005":{"county":"苗栗县","rows":275,"n":274,"held":["10:005:00:070:9999"],"combined":{"10:005:00:070:9999":["西坪里、坪林里","10005070"]},"file":"assets/village-history/2014-07-01/10005-county-reference.json","hash":"4812d5b148f008fd6d99b659acc072b03c6b9a3c08395d535b2ccd4d35011ff3"},"10007":{"county":"彰化县","rows":589,"n":582,"held":["10:007:00:010:0002","10:007:00:010:0030","10:007:00:010:0039","10:007:00:010:0059","10:007:00:140:0003","10:007:00:140:0010","10:007:00:230:0013"],"combined":{},"file":"assets/village-history/2014-07-01/10007-county-reference.json","hash":"7f5c09df489b1282910f8efaf427d21a70963b14ed9ed59e689a54aabf5fa69d"},"10008":{"county":"南投县","rows":262,"n":255,"held":["10:008:00:040:0002","10:008:00:040:0005","10:008:00:050:0003","10:008:00:050:0007","10:008:00:050:0009","10:008:00:050:0010","10:008:00:060:0012"],"combined":{},"file":"assets/village-history/2014-07-01/10008-county-reference.json","hash":"c526694b06ab6ecfd5f1def249d9e9d60b383c94b94d7e840d5373da7372d158"},"10009":{"county":"云林县","rows":388,"n":383,"held":["10:009:00:010:0018","10:009:00:130:0003","10:009:00:160:0001","10:009:00:170:0018","10:009:00:200:0021"],"combined":{},"file":"assets/village-history/2014-07-01/10009-county-reference.json","hash":"154f0de284103de4d699731f6c2eaf05d761137ff7404967c58f168bd3e09166"},"10010":{"county":"嘉义县","rows":357,"n":357,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10010-county-reference.json","hash":"af0ee94346f46e0fe56987e554a20024ad894d0c56297685188e2c96e5747bdf"},"10013":{"county":"屏东县","rows":464,"n":458,"held":["10:013:00:030:0017","10:013:00:050:0012","10:013:00:050:0013","10:013:00:090:0012","10:013:00:170:0001","10:013:00:280:0006"],"combined":{},"file":"assets/village-history/2014-07-01/10013-county-reference.json","hash":"bb637b8c31638b80a736c1379e9a6e75e835b3a98eab48f41eb228ec5fef589b"},"10014":{"county":"台东县","rows":148,"n":147,"held":["10:014:00:080:9999"],"combined":{"10:014:00:080:9999":["三間村、樟原村","10014080"]},"file":"assets/village-history/2014-07-01/10014-county-reference.json","hash":"720d56a060d7df96aeffee923e969b695df96aaef4573489459c4367d1ab2dce"},"10015":{"county":"花莲县","rows":177,"n":176,"held":["10:015:00:020:0012"],"combined":{},"file":"assets/village-history/2014-07-01/10015.json","hash":"a4fc10491e9e86ddaedb4fe64e1467681e27255051fcbd52b200b87923d1ae6a"},"10016":{"county":"澎湖县","rows":96,"n":93,"held":["10:016:00:010:0031","10:016:00:040:0001","10:016:00:040:0003"],"combined":{},"file":"assets/village-history/2014-07-01/10016-county-reference.json","hash":"43f723d6efcc9395392a9c7ccb80a00077568392651c61357a9d7ea081cdde43"},"09020":{"county":"金门县","rows":37,"n":37,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/09020-county-reference.json","hash":"f8eb528501d553ae27dcd64fd1a7f7d98d34e58a5dc4f07d4d701875de784f24"},"09007":{"county":"连江县","rows":8,"n":1,"held":["09:007:00:010:0002","09:007:00:010:0004","09:007:00:020:0001","09:007:00:020:0004","09:007:00:030:0001","09:007:00:030:0005","09:007:00:040:0001"],"combined":{"09:007:00:010:0002":["復興村、福沃村","09007010"],"09:007:00:010:0004":["清水村、仁愛村、津沙村、馬祖村、珠螺村、四維村","09007010"],"09:007:00:020:0001":["塘岐村、后沃村、橋仔村","09007020"],"09:007:00:020:0004":["芹壁村、坂里村、白沙村","09007020"],"09:007:00:030:0001":["青帆村、田沃村、西坵村","09007030"],"09:007:00:030:0005":["大坪村、福正村","09007030"],"09:007:00:040:0001":["中柳村、樂華村","09007040"]},"file":"assets/village-history/2014-07-01/09007-county-reference.json","hash":"91bd1860be9b90638b0b3fff94e0a1ef3b64a70bf006a3b3388d18ba26a67a04"}});

function checkedTownship2014Reference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=township2014Reference[s?.countyCode];
 if(!c||s.year!==2014||s.electionDate!=='2014-11-29'||s.nature!=='regular'||s.office!=='township'||s.ballot!=='regional'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10309-township-corroborated'||a.date!=='2014-07-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>{
  if(u.county!==s.county||u.countyCode!==s.countyCode||u.contestId!=='2014-township:'+s.county+':regional:'+u.town||!u.votes?.every(([id])=>id.startsWith(u.contestId+':')&&s.candidates.some(x=>x.id===id&&x.contestId===u.contestId)))return false;
  if(u.unitType==='combined')return c.combined[u.id]?.[0]===u.nameOfficial&&c.combined[u.id]?.[1]===u.townCode&&u.sourceCode===null&&!Object.hasOwn(m,u.id);
  return u.unitType==='village'&&new RegExp('^'+s.countyCode+'[0-9]{7}$').test(u.sourceCode)&&u.id===s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':00:'+u.townCode.slice(-3)+':'+u.sourceCode.slice(-4)&&u.sourceCode.startsWith(u.townCode)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3));
 });
}
function township2014Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedTownship2014Reference(s))return pending;
 const a=s.historicalReferenceScope,c=township2014Reference[s.countyCode],v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='21d98ae0fa9c849b651fd2c431c7b400ac20b78bd799c4cf0f2daf95d74bbf26'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function township2014Matches(s,features){
 const out=new Map();if(!checkedTownship2014Reference(s))return out;
 features=usableVillageFeatures(s,features);
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const county2014MayorReference=Object.freeze({"10004":{"county":"新竹县","rows":191,"n":191,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10004-county-reference.json","hash":"c3072b032faffe9bc3dc0b40a4514ac0db0dd0ee63c3e1e2137ff53babc47a10"},"10005":{"county":"苗栗县","rows":275,"n":274,"held":["10:005:00:070:9999"],"combined":{"10:005:00:070:9999":["西坪里、坪林里","10005070"]},"file":"assets/village-history/2014-07-01/10005-county-reference.json","hash":"4812d5b148f008fd6d99b659acc072b03c6b9a3c08395d535b2ccd4d35011ff3"},"10007":{"county":"彰化县","rows":589,"n":582,"held":["10:007:00:010:0002","10:007:00:010:0030","10:007:00:010:0039","10:007:00:010:0059","10:007:00:140:0003","10:007:00:140:0010","10:007:00:230:0013"],"combined":{},"file":"assets/village-history/2014-07-01/10007-county-reference.json","hash":"7f5c09df489b1282910f8efaf427d21a70963b14ed9ed59e689a54aabf5fa69d"},"10008":{"county":"南投县","rows":262,"n":255,"held":["10:008:00:040:0002","10:008:00:040:0005","10:008:00:050:0003","10:008:00:050:0007","10:008:00:050:0010","10:008:00:060:0012","10:008:00:050:0009"],"combined":{},"file":"assets/village-history/2014-07-01/10008-county-reference.json","hash":"c526694b06ab6ecfd5f1def249d9e9d60b383c94b94d7e840d5373da7372d158"},"10009":{"county":"云林县","rows":388,"n":383,"held":["10:009:00:010:0018","10:009:00:130:0003","10:009:00:160:0001","10:009:00:170:0018","10:009:00:200:0021"],"combined":{},"file":"assets/village-history/2014-07-01/10009-county-reference.json","hash":"154f0de284103de4d699731f6c2eaf05d761137ff7404967c58f168bd3e09166"},"10010":{"county":"嘉义县","rows":357,"n":357,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10010-county-reference.json","hash":"af0ee94346f46e0fe56987e554a20024ad894d0c56297685188e2c96e5747bdf"},"10013":{"county":"屏东县","rows":464,"n":458,"held":["10:013:00:030:0017","10:013:00:050:0012","10:013:00:050:0013","10:013:00:090:0012","10:013:00:170:0001","10:013:00:280:0006"],"combined":{},"file":"assets/village-history/2014-07-01/10013-county-reference.json","hash":"bb637b8c31638b80a736c1379e9a6e75e835b3a98eab48f41eb228ec5fef589b"},"10002":{"county":"宜兰县","rows":233,"n":233,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10002-county-reference.json","hash":"896cab5a838f290f3e37a2c7458611544f890085dbbe000ee0313f14c3809c39"},"10014":{"county":"台东县","rows":148,"n":147,"held":["10:014:00:080:9999"],"combined":{"10:014:00:080:9999":["三間村、樟原村","10014080"]},"file":"assets/village-history/2014-07-01/10014-county-reference.json","hash":"720d56a060d7df96aeffee923e969b695df96aaef4573489459c4367d1ab2dce"},"10016":{"county":"澎湖县","rows":96,"n":93,"held":["10:016:00:010:0031","10:016:00:040:0001","10:016:00:040:0003"],"combined":{},"file":"assets/village-history/2014-07-01/10016-county-reference.json","hash":"43f723d6efcc9395392a9c7ccb80a00077568392651c61357a9d7ea081cdde43"},"10017":{"county":"基隆市","rows":157,"n":156,"held":["10:017:00:060:0017"],"combined":{},"file":"assets/village-history/2014-07-01/10017-county-reference.json","hash":"ed3f961d6013f4b63d2df5a5fd32ea204be227743642816629d7fcb106e0e719"},"10018":{"county":"新竹市","rows":122,"n":122,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/10018-county-reference.json","hash":"386a6a5dbfb68089e542945017a14e6e51d45a34628d838ba8d83f044eb1263e"},"10020":{"county":"嘉义市","rows":84,"n":83,"held":["10:020:00:020:0018"],"combined":{},"file":"assets/village-history/2014-07-01/10020-county-reference.json","hash":"eb07731d4b5766bf147fe109563a30d27cd796fa7dcca68a7b9d9cdab7ffecae"},"09020":{"county":"金门县","rows":37,"n":37,"held":[],"combined":{},"file":"assets/village-history/2014-07-01/09020-county-reference.json","hash":"f8eb528501d553ae27dcd64fd1a7f7d98d34e58a5dc4f07d4d701875de784f24"},"09007":{"county":"连江县","rows":8,"n":1,"held":["09:007:00:010:0002","09:007:00:010:0004","09:007:00:020:0001","09:007:00:020:0004","09:007:00:030:0001","09:007:00:030:0005","09:007:00:040:0001"],"combined":{"09:007:00:010:0002":["復興村、福沃村","09007010"],"09:007:00:010:0004":["清水村、仁愛村、津沙村、馬祖村、珠螺村、四維村","09007010"],"09:007:00:020:0001":["塘岐村、后沃村、橋仔村","09007020"],"09:007:00:020:0004":["芹壁村、坂里村、白沙村","09007020"],"09:007:00:030:0001":["青帆村、田沃村、西坵村","09007030"],"09:007:00:030:0005":["大坪村、福正村","09007030"],"09:007:00:040:0001":["中柳村、樂華村","09007040"]},"file":"assets/village-history/2014-07-01/09007-county-reference.json","hash":"91bd1860be9b90638b0b3fff94e0a1ef3b64a70bf006a3b3388d18ba26a67a04"}});
function checkedCounty2014MayorReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=county2014MayorReference[s?.countyCode];
 if(!c||s.year!==2014||s.electionDate!=='2014-11-29'||s.nature!=='regular'||s.office!=='mayor'||s.ballot!=='regional'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10309-fifteen-county-mayor-corroborated'||a.date!=='2014-07-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>{
  if(u.county!==s.county||u.countyCode!==s.countyCode||u.contestId!=='2014-mayor:'+s.county+':regional:'+s.county||!u.votes?.every(([id])=>id.startsWith(u.contestId+':')))return false;
  if(u.unitType==='combined')return c.combined[u.id]?.[0]===u.nameOfficial&&c.combined[u.id]?.[1]===u.townCode&&u.sourceCode===null&&!Object.hasOwn(m,u.id);
  return u.unitType==='village'&&new RegExp('^'+s.countyCode+'[0-9]{7}$').test(u.sourceCode)&&u.id===s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':00:'+u.townCode.slice(-3)+':'+u.sourceCode.slice(-4)&&u.sourceCode.startsWith(u.townCode)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3));
 });
}
function county2014MayorPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedCounty2014MayorReference(s))return pending;
 const c=county2014MayorReference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='78a0189a809c423455cb898cb04700ff4af6bcd2c28dff432f820c3d8a4ca934'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function county2014MayorMatches(s,features){
 const out=new Map();if(!checkedCounty2014MayorReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}


const nextMountainChiefReferences=Object.freeze({"2014-65000":{"rows":{"65:000:00:290:0001":["烏來里","65000290","2014-township:新北市:mountain:乌来区","65000290001"],"65:000:00:290:0002":["忠治里","65000290","2014-township:新北市:mountain:乌来区","65000290002"],"65:000:00:290:0003":["福山里","65000290","2014-township:新北市:mountain:乌来区","65000290003"],"65:000:00:290:0004":["信賢里","65000290","2014-township:新北市:mountain:乌来区","65000290004"],"65:000:00:290:0005":["孝義里","65000290","2014-township:新北市:mountain:乌来区","65000290005"]},"version":"atlas-10309-mountain-chief-corroborated","date":"2014-07-01","hash":"1941a37e8f5c58b15e5cf87740bd381fab52b17af23e7087366e518a5b6e7ead","file":"assets/village-history/2014-07-01/65000-metro-reference.json","combinedHash":"670a7cef314f0ed7c09a9832ae6a888181e9ec42b0c6f92ea775bfab92a488ad","electionDate":"2014-11-29"},"2014-68000":{"rows":{"68:000:00:130:0001":["三民里","68000130","2014-township:桃园市:mountain:复兴区","68000130001"],"68:000:00:130:0002":["澤仁里","68000130","2014-township:桃园市:mountain:复兴区","68000130002"],"68:000:00:130:0003":["義盛里","68000130","2014-township:桃园市:mountain:复兴区","68000130003"],"68:000:00:130:0004":["霞雲里","68000130","2014-township:桃园市:mountain:复兴区","68000130004"],"68:000:00:130:0005":["長興里","68000130","2014-township:桃园市:mountain:复兴区","68000130005"],"68:000:00:130:0006":["三光里","68000130","2014-township:桃园市:mountain:复兴区","68000130006"],"68:000:00:130:0007":["奎輝里","68000130","2014-township:桃园市:mountain:复兴区","68000130007"],"68:000:00:130:0008":["華陵里","68000130","2014-township:桃园市:mountain:复兴区","68000130008"],"68:000:00:130:0009":["羅浮里","68000130","2014-township:桃园市:mountain:复兴区","68000130009"],"68:000:00:130:0010":["高義里","68000130","2014-township:桃园市:mountain:复兴区","68000130010"]},"version":"atlas-10309-mountain-chief-corroborated","date":"2014-07-01","hash":"8cd216246560476e100ba30b80cc2d9447064639a381478b5072439f7c553736","file":"assets/village-history/2014-07-01/68000-metro-reference.json","combinedHash":"670a7cef314f0ed7c09a9832ae6a888181e9ec42b0c6f92ea775bfab92a488ad","electionDate":"2014-11-29"},"2014-66000":{"rows":{"66:000:00:290:0001":["南勢里","66000290","2014-township:台中市:mountain:和平区","66000290001"],"66:000:00:290:0002":["天輪里","66000290","2014-township:台中市:mountain:和平区","66000290002"],"66:000:00:290:0003":["博愛里","66000290","2014-township:台中市:mountain:和平区","66000290003"],"66:000:00:290:0004":["中坑里","66000290","2014-township:台中市:mountain:和平区","66000290004"],"66:000:00:290:0005":["自由里","66000290","2014-township:台中市:mountain:和平区","66000290005"],"66:000:00:290:0006":["達觀里","66000290","2014-township:台中市:mountain:和平区","66000290006"],"66:000:00:290:0007":["梨山里","66000290","2014-township:台中市:mountain:和平区","66000290007"],"66:000:00:290:0008":["平等里","66000290","2014-township:台中市:mountain:和平区","66000290008"]},"version":"atlas-10309-mountain-chief-corroborated","date":"2014-07-01","hash":"f406866b968107916821bd1277dfcd0f41d6efa6f899b3b6d7dad1450d414275","file":"assets/village-history/2014-07-01/66000-metro-reference.json","combinedHash":"670a7cef314f0ed7c09a9832ae6a888181e9ec42b0c6f92ea775bfab92a488ad","electionDate":"2014-11-29"},"2014-64000":{"rows":{"64:000:00:360:0001":["茂林里","64000360","2014-township:高雄市:mountain:茂林区","64000360001"],"64:000:00:360:0002":["萬山里","64000360","2014-township:高雄市:mountain:茂林区","64000360002"],"64:000:00:360:0003":["多納里","64000360","2014-township:高雄市:mountain:茂林区","64000360003"],"64:000:00:370:0001":["桃源里","64000370","2014-township:高雄市:mountain:桃源区","64000370001"],"64:000:00:370:0002":["寶山里","64000370","2014-township:高雄市:mountain:桃源区","64000370002"],"64:000:00:370:0003":["建山里","64000370","2014-township:高雄市:mountain:桃源区","64000370003"],"64:000:00:370:0004":["高中里","64000370","2014-township:高雄市:mountain:桃源区","64000370004"],"64:000:00:370:0005":["勤和里","64000370","2014-township:高雄市:mountain:桃源区","64000370005"],"64:000:00:370:0006":["復興里","64000370","2014-township:高雄市:mountain:桃源区","64000370006"],"64:000:00:370:0007":["拉芙蘭里","64000370","2014-township:高雄市:mountain:桃源区","64000370007"],"64:000:00:370:0008":["梅山里","64000370","2014-township:高雄市:mountain:桃源区","64000370008"],"64:000:00:380:0001":["達卡努瓦里","64000380","2014-township:高雄市:mountain:那玛夏区","64000380001"],"64:000:00:380:0002":["瑪雅里","64000380","2014-township:高雄市:mountain:那玛夏区","64000380002"],"64:000:00:380:0003":["南沙魯里","64000380","2014-township:高雄市:mountain:那玛夏区","64000380003"]},"version":"atlas-10309-mountain-chief-corroborated","date":"2014-07-01","hash":"5727d9ddac9450c54c32ab66b8478df0f47369cc41ae99003a32aed22af2b9d4","file":"assets/village-history/2014-07-01/64000-metro-reference.json","combinedHash":"670a7cef314f0ed7c09a9832ae6a888181e9ec42b0c6f92ea775bfab92a488ad","electionDate":"2014-11-29"},"2022-65000":{"rows":{"65:000:00:290:0001":["烏來里","65000290","2022-township:mountain:65000290","65000290001"],"65:000:00:290:0002":["忠治里","65000290","2022-township:mountain:65000290","65000290002"],"65:000:00:290:0003":["福山里","65000290","2022-township:mountain:65000290","65000290003"],"65:000:00:290:0004":["信賢里","65000290","2022-township:mountain:65000290","65000290004"],"65:000:00:290:0005":["孝義里","65000290","2022-township:mountain:65000290","65000290005"]},"version":"atlas-111-mountain-chief-corroborated","date":"2022-11-18","hash":"60d6f8932a0f3052b1d0352a7ff2655f9f1edaa9bd2e699b78b1a3d9c8c89811","file":"assets/village-history/2022-11-18/65000.json","combinedHash":"53eb2b6da921580b967cd77d9d2a040d96cf5b835baf1e5baee9a50330cfc3bf","electionDate":"2022-11-26"},"2022-68000":{"rows":{"68:000:00:130:0001":["三民里","68000130","2022-township:mountain:68000130","68000130001"],"68:000:00:130:0002":["澤仁里","68000130","2022-township:mountain:68000130","68000130002"],"68:000:00:130:0003":["義盛里","68000130","2022-township:mountain:68000130","68000130003"],"68:000:00:130:0004":["霞雲里","68000130","2022-township:mountain:68000130","68000130004"],"68:000:00:130:0005":["長興里","68000130","2022-township:mountain:68000130","68000130005"],"68:000:00:130:0006":["三光里","68000130","2022-township:mountain:68000130","68000130006"],"68:000:00:130:0007":["奎輝里","68000130","2022-township:mountain:68000130","68000130007"],"68:000:00:130:0008":["華陵里","68000130","2022-township:mountain:68000130","68000130008"],"68:000:00:130:0009":["羅浮里","68000130","2022-township:mountain:68000130","68000130009"],"68:000:00:130:0010":["高義里","68000130","2022-township:mountain:68000130","68000130010"]},"version":"atlas-111-mountain-chief-corroborated","date":"2022-11-18","hash":"04b64e10a129e42818760e5a76e5baee649c0ccb884cf23328c685e1889332c6","file":"assets/village-history/2022-11-18/68000.json","combinedHash":"53eb2b6da921580b967cd77d9d2a040d96cf5b835baf1e5baee9a50330cfc3bf","electionDate":"2022-11-26"},"2022-66000":{"rows":{"66:000:00:290:0001":["南勢里","66000290","2022-township:mountain:66000290","66000290001"],"66:000:00:290:0002":["天輪里","66000290","2022-township:mountain:66000290","66000290002"],"66:000:00:290:0003":["博愛里","66000290","2022-township:mountain:66000290","66000290003"],"66:000:00:290:0004":["中坑里","66000290","2022-township:mountain:66000290","66000290004"],"66:000:00:290:0005":["自由里","66000290","2022-township:mountain:66000290","66000290005"],"66:000:00:290:0006":["達觀里","66000290","2022-township:mountain:66000290","66000290006"],"66:000:00:290:0007":["梨山里","66000290","2022-township:mountain:66000290","66000290007"],"66:000:00:290:0008":["平等里","66000290","2022-township:mountain:66000290","66000290008"]},"version":"atlas-111-mountain-chief-corroborated","date":"2022-11-18","hash":"919b178eb25a5883bf8c7c0287b09e73668c748b09da4661f0a37437b7862325","file":"assets/village-history/2022-11-18/66000.json","combinedHash":"53eb2b6da921580b967cd77d9d2a040d96cf5b835baf1e5baee9a50330cfc3bf","electionDate":"2022-11-26"},"2022-64000":{"rows":{"64:000:00:360:0001":["茂林里","64000360","2022-township:mountain:64000360","64000360001"],"64:000:00:360:0002":["萬山里","64000360","2022-township:mountain:64000360","64000360002"],"64:000:00:360:0003":["多納里","64000360","2022-township:mountain:64000360","64000360003"],"64:000:00:370:0001":["桃源里","64000370","2022-township:mountain:64000370","64000370001"],"64:000:00:370:0002":["寶山里","64000370","2022-township:mountain:64000370","64000370002"],"64:000:00:370:0003":["建山里","64000370","2022-township:mountain:64000370","64000370003"],"64:000:00:370:0004":["高中里","64000370","2022-township:mountain:64000370","64000370004"],"64:000:00:370:0005":["勤和里","64000370","2022-township:mountain:64000370","64000370005"],"64:000:00:370:0006":["復興里","64000370","2022-township:mountain:64000370","64000370006"],"64:000:00:370:0007":["拉芙蘭里","64000370","2022-township:mountain:64000370","64000370007"],"64:000:00:370:0008":["梅山里","64000370","2022-township:mountain:64000370","64000370008"],"64:000:00:380:0001":["達卡努瓦里","64000380","2022-township:mountain:64000380","64000380001"],"64:000:00:380:0002":["瑪雅里","64000380","2022-township:mountain:64000380","64000380002"],"64:000:00:380:0003":["南沙魯里","64000380","2022-township:mountain:64000380","64000380003"]},"version":"atlas-111-mountain-chief-corroborated","date":"2022-11-18","hash":"1b9600c28b1a38e840d83126f6e019dca7c646e159f6b73df62acc18f7b609ac","file":"assets/village-history/2022-11-18/64000.json","combinedHash":"53eb2b6da921580b967cd77d9d2a040d96cf5b835baf1e5baee9a50330cfc3bf","electionDate":"2022-11-26"},"2026-65000":{"rows":{"2026-11-28:township:65000:65000290:烏來區:烏來里":["烏來里","65000290","township:65000:65000290","65000290001"],"2026-11-28:township:65000:65000290:烏來區:忠治里":["忠治里","65000290","township:65000:65000290","65000290002"],"2026-11-28:township:65000:65000290:烏來區:福山里":["福山里","65000290","township:65000:65000290","65000290003"],"2026-11-28:township:65000:65000290:烏來區:信賢里":["信賢里","65000290","township:65000:65000290","65000290004"],"2026-11-28:township:65000:65000290:烏來區:孝義里":["孝義里","65000290","township:65000:65000290","65000290005"]},"version":"nlsc-2026-mountain-chief-corroborated","date":"2026-11-26","hash":"a53c99ee1c67b45781ee63ecbbc1145cc16adf04f189bc3813e251311936e21d","file":"assets/village-history/2026-11-26-mountain-chief/65000.json","combinedHash":"e0fa156984942fa7f84553dc0ea2480abaa983a800e7f29dae8eb8e96077f7f1","electionDate":"2026-11-28"},"2026-68000":{"rows":{"2026-11-28:township:68000:68000130:復興區:三民里":["三民里","68000130","township:68000:68000130","68000130001"],"2026-11-28:township:68000:68000130:復興區:澤仁里":["澤仁里","68000130","township:68000:68000130","68000130002"],"2026-11-28:township:68000:68000130:復興區:義盛里":["義盛里","68000130","township:68000:68000130","68000130003"],"2026-11-28:township:68000:68000130:復興區:霞雲里":["霞雲里","68000130","township:68000:68000130","68000130004"],"2026-11-28:township:68000:68000130:復興區:長興里":["長興里","68000130","township:68000:68000130","68000130005"],"2026-11-28:township:68000:68000130:復興區:三光里":["三光里","68000130","township:68000:68000130","68000130006"],"2026-11-28:township:68000:68000130:復興區:奎輝里":["奎輝里","68000130","township:68000:68000130","68000130007"],"2026-11-28:township:68000:68000130:復興區:華陵里":["華陵里","68000130","township:68000:68000130","68000130008"],"2026-11-28:township:68000:68000130:復興區:羅浮里":["羅浮里","68000130","township:68000:68000130","68000130009"],"2026-11-28:township:68000:68000130:復興區:高義里":["高義里","68000130","township:68000:68000130","68000130010"]},"version":"nlsc-2026-mountain-chief-corroborated","date":"2026-11-26","hash":"a820e1e78aee06e70f9dd24593f9f119dc0911c960dbdc0b24d26e19cccb667a","file":"assets/village-history/2026-11-26-mountain-chief/68000.json","combinedHash":"e0fa156984942fa7f84553dc0ea2480abaa983a800e7f29dae8eb8e96077f7f1","electionDate":"2026-11-28"},"2026-66000":{"rows":{"2026-11-28:township:66000:66000290:和平區:南勢里":["南勢里","66000290","township:66000:66000290","66000290001"],"2026-11-28:township:66000:66000290:和平區:天輪里":["天輪里","66000290","township:66000:66000290","66000290002"],"2026-11-28:township:66000:66000290:和平區:博愛里":["博愛里","66000290","township:66000:66000290","66000290003"],"2026-11-28:township:66000:66000290:和平區:中坑里":["中坑里","66000290","township:66000:66000290","66000290004"],"2026-11-28:township:66000:66000290:和平區:自由里":["自由里","66000290","township:66000:66000290","66000290005"],"2026-11-28:township:66000:66000290:和平區:達觀里":["達觀里","66000290","township:66000:66000290","66000290006"],"2026-11-28:township:66000:66000290:和平區:梨山里":["梨山里","66000290","township:66000:66000290","66000290007"],"2026-11-28:township:66000:66000290:和平區:平等里":["平等里","66000290","township:66000:66000290","66000290008"]},"version":"nlsc-2026-mountain-chief-corroborated","date":"2026-11-26","hash":"e574d89ee9c9ae9ff53af1d0d170b85e392096b5df4ef6ae3a6fe429d210737b","file":"assets/village-history/2026-11-26-mountain-chief/66000.json","combinedHash":"e0fa156984942fa7f84553dc0ea2480abaa983a800e7f29dae8eb8e96077f7f1","electionDate":"2026-11-28"},"2026-64000":{"rows":{"2026-11-28:township:64000:64000360:茂林區:茂林里":["茂林里","64000360","township:64000:64000360","64000360001"],"2026-11-28:township:64000:64000360:茂林區:萬山里":["萬山里","64000360","township:64000:64000360","64000360002"],"2026-11-28:township:64000:64000360:茂林區:多納里":["多納里","64000360","township:64000:64000360","64000360003"],"2026-11-28:township:64000:64000370:桃源區:桃源里":["桃源里","64000370","township:64000:64000370","64000370001"],"2026-11-28:township:64000:64000370:桃源區:寶山里":["寶山里","64000370","township:64000:64000370","64000370002"],"2026-11-28:township:64000:64000370:桃源區:建山里":["建山里","64000370","township:64000:64000370","64000370003"],"2026-11-28:township:64000:64000370:桃源區:高中里":["高中里","64000370","township:64000:64000370","64000370004"],"2026-11-28:township:64000:64000370:桃源區:勤和里":["勤和里","64000370","township:64000:64000370","64000370005"],"2026-11-28:township:64000:64000370:桃源區:復興里":["復興里","64000370","township:64000:64000370","64000370006"],"2026-11-28:township:64000:64000370:桃源區:拉芙蘭里":["拉芙蘭里","64000370","township:64000:64000370","64000370007"],"2026-11-28:township:64000:64000370:桃源區:梅山里":["梅山里","64000370","township:64000:64000370","64000370008"],"2026-11-28:township:64000:64000380:那瑪夏區:達卡努瓦里":["達卡努瓦里","64000380","township:64000:64000380","64000380001"],"2026-11-28:township:64000:64000380:那瑪夏區:瑪雅里":["瑪雅里","64000380","township:64000:64000380","64000380002"],"2026-11-28:township:64000:64000380:那瑪夏區:南沙魯里":["南沙魯里","64000380","township:64000:64000380","64000380003"],"2026-11-28:township:64000:64000380:那瑪夏區:瑪星哈蘭里":["瑪星哈蘭里","64000380","township:64000:64000380","64000380004"]},"version":"nlsc-2026-mountain-chief-corroborated","date":"2026-11-26","hash":"e303665eb19260ab7f9e363224c57a268c9634caad205e7cefcd5a628ff7bc13","file":"assets/village-history/2026-11-26-mountain-chief/64000.json","combinedHash":"e0fa156984942fa7f84553dc0ea2480abaa983a800e7f29dae8eb8e96077f7f1","electionDate":"2026-11-28"}});

function checkedNextMountainChiefReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=nextMountainChiefReferences[s?.year+'-'+s?.countyCode];
 if(!c||s.electionDate!==c.electionDate||s.nature!=='regular'||s.office!=='township'||s.ballot!=='mountain'||s.mapRenderable!==false||a?.version!==c.version||a.date!==c.date||!m||Array.isArray(m))return false;
 const n=Object.keys(c.rows).length;
 return s.units?.length===n&&new Set(s.units.map(u=>u.id)).size===n&&Object.keys(m).length===n&&new Set(Object.values(m)).size===n&&s.units.every(u=>{
  const r=c.rows[u.id];
  return r&&u.unitType==='village'&&u.countyCode===s.countyCode&&u.county===s.county&&u.nameOfficial===r[0]&&u.townCode===r[1]&&u.contestId===r[2]&&m[u.id]===r[3]&&u.sourceCode?.slice(0,8)+u.sourceCode?.slice(-3)===r[3]&&u.votes.every(([id])=>s.candidates.some(a=>a.id===id&&a.contestId===r[2]));
 });
}
function nextMountainChiefPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedNextMountainChiefReference(s))return pending;
 const c=nextMountainChiefReferences[s.year+'-'+s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!==c.combinedHash||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function nextMountainChiefMatches(s,features){
 const out=new Map();if(!checkedNextMountainChiefReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const mountainChief2018Reference=Object.freeze({"65000":{"rows":{"65:000:00:290:0001":["烏來里","65000290","2018-township:新北市:mountain:乌来区","65000290001"],"65:000:00:290:0002":["忠治里","65000290","2018-township:新北市:mountain:乌来区","65000290002"],"65:000:00:290:0003":["福山里","65000290","2018-township:新北市:mountain:乌来区","65000290003"],"65:000:00:290:0004":["信賢里","65000290","2018-township:新北市:mountain:乌来区","65000290004"],"65:000:00:290:0005":["孝義里","65000290","2018-township:新北市:mountain:乌来区","65000290005"]},"file":"assets/village-history/2018-11-30/65000.json","hash":"f5a91e0b33feff3a3185cd1d650af20cfa35c8eca58e7fc7dd8a6593da4bb199"},"68000":{"rows":{"68:000:00:130:0001":["三民里","68000130","2018-township:桃园市:mountain:复兴区","68000130001"],"68:000:00:130:0002":["澤仁里","68000130","2018-township:桃园市:mountain:复兴区","68000130002"],"68:000:00:130:0003":["義盛里","68000130","2018-township:桃园市:mountain:复兴区","68000130003"],"68:000:00:130:0004":["霞雲里","68000130","2018-township:桃园市:mountain:复兴区","68000130004"],"68:000:00:130:0005":["長興里","68000130","2018-township:桃园市:mountain:复兴区","68000130005"],"68:000:00:130:0006":["三光里","68000130","2018-township:桃园市:mountain:复兴区","68000130006"],"68:000:00:130:0007":["奎輝里","68000130","2018-township:桃园市:mountain:复兴区","68000130007"],"68:000:00:130:0008":["華陵里","68000130","2018-township:桃园市:mountain:复兴区","68000130008"],"68:000:00:130:0009":["羅浮里","68000130","2018-township:桃园市:mountain:复兴区","68000130009"],"68:000:00:130:0010":["高義里","68000130","2018-township:桃园市:mountain:复兴区","68000130010"]},"file":"assets/village-history/2018-11-30/68000-reference-precision.json","hash":"878975418b5149fdfbdcd4573ca5555f36bd4d46c7d5cb9397ba455cddae77a8"},"66000":{"rows":{"66:000:00:290:0001":["南勢里","66000290","2018-township:台中市:mountain:和平区","66000290001"],"66:000:00:290:0002":["天輪里","66000290","2018-township:台中市:mountain:和平区","66000290002"],"66:000:00:290:0003":["博愛里","66000290","2018-township:台中市:mountain:和平区","66000290003"],"66:000:00:290:0004":["中坑里","66000290","2018-township:台中市:mountain:和平区","66000290004"],"66:000:00:290:0005":["自由里","66000290","2018-township:台中市:mountain:和平区","66000290005"],"66:000:00:290:0006":["達觀里","66000290","2018-township:台中市:mountain:和平区","66000290006"],"66:000:00:290:0007":["梨山里","66000290","2018-township:台中市:mountain:和平区","66000290007"],"66:000:00:290:0008":["平等里","66000290","2018-township:台中市:mountain:和平区","66000290008"]},"file":"assets/village-history/2018-11-30/66000-reference-precision.json","hash":"fbe1fdbb1ba85ec4942c8a46cfb8a0b2bc694fff9d1e22fce271439e12ff1007"},"64000":{"rows":{"64:000:00:360:0001":["茂林里","64000360","2018-township:高雄市:mountain:茂林区","64000360001"],"64:000:00:360:0002":["萬山里","64000360","2018-township:高雄市:mountain:茂林区","64000360002"],"64:000:00:360:0003":["多納里","64000360","2018-township:高雄市:mountain:茂林区","64000360003"],"64:000:00:370:0001":["桃源里","64000370","2018-township:高雄市:mountain:桃源区","64000370001"],"64:000:00:370:0002":["寶山里","64000370","2018-township:高雄市:mountain:桃源区","64000370002"],"64:000:00:370:0003":["建山里","64000370","2018-township:高雄市:mountain:桃源区","64000370003"],"64:000:00:370:0004":["高中里","64000370","2018-township:高雄市:mountain:桃源区","64000370004"],"64:000:00:370:0005":["勤和里","64000370","2018-township:高雄市:mountain:桃源区","64000370005"],"64:000:00:370:0006":["復興里","64000370","2018-township:高雄市:mountain:桃源区","64000370006"],"64:000:00:370:0007":["拉芙蘭里","64000370","2018-township:高雄市:mountain:桃源区","64000370007"],"64:000:00:370:0008":["梅山里","64000370","2018-township:高雄市:mountain:桃源区","64000370008"],"64:000:00:380:0001":["達卡努瓦里","64000380","2018-township:高雄市:mountain:那玛夏区","64000380001"],"64:000:00:380:0002":["瑪雅里","64000380","2018-township:高雄市:mountain:那玛夏区","64000380002"],"64:000:00:380:0003":["南沙魯里","64000380","2018-township:高雄市:mountain:那玛夏区","64000380003"]},"file":"assets/village-history/2018-11-30/64000-reference-precision.json","hash":"1b041256a0bf19008756b4788bb0535dacd2c7c5752f6650ab5ce234da304056"}});

function checkedMountainChief2018Reference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=mountainChief2018Reference[s?.countyCode];
 if(!c||s.year!==2018||s.electionDate!=='2018-11-24'||s.nature!=='regular'||s.office!=='township'||s.ballot!=='mountain'||s.mapRenderable!==false||a?.version!=='atlas-10711-mountain-chief-corroborated'||a.date!=='2018-11-30'||!m||Array.isArray(m))return false;
 const n=Object.keys(c.rows).length;
 return s.units?.length===n&&new Set(s.units.map(u=>u.id)).size===n&&Object.keys(m).length===n&&new Set(Object.values(m)).size===n&&s.units.every(u=>{
  const r=c.rows[u.id];
  return r&&u.unitType==='village'&&u.countyCode===s.countyCode&&u.county===s.county&&u.nameOfficial===r[0]&&u.townCode===r[1]&&u.contestId===r[2]&&m[u.id]===r[3]&&u.sourceCode?.slice(0,8)+u.sourceCode?.slice(-3)===r[3]&&u.votes.every(([id])=>id.startsWith(r[2]+':'));
 });
}
function mountainChief2018Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedMountainChief2018Reference(s))return pending;
 const c=mountainChief2018Reference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='4de6058ac11ea01a4db2bcbdf3bef1e3d69cde3ac219a605f55bed4ada8d3ae1'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function mountainChief2018Matches(s,features){
 const out=new Map();if(!checkedMountainChief2018Reference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const finalFour2018References=Object.freeze({"10014":{"county":"台东县","rows":147,"n":146,"held":["100141500003"],"file":"assets/village-history/2018-11-30/10014.json","hash":"31254d4098c3759637433b9c5f7d8f39c2f5a421f9c583d066c90a653db68fa6"},"10017":{"county":"基隆市","rows":157,"n":157,"held":[],"file":"assets/village-history/2018-11-30/10017.json","hash":"d0f3e05bb364538c98b7411fa633af3b88b513d6174ac1aa14037a7e11ce02c9"},"10018":{"county":"新竹市","rows":122,"n":122,"held":[],"file":"assets/village-history/2018-11-30/10018-reference-precision.json","hash":"82b0820b66e578be09ea224c763dcca12313b92ef4cc3d9cd1936a194a404413"},"09007":{"county":"连江县","rows":9,"n":1,"held":[],"file":"assets/village-history/2018-11-30/09007-group-reference.json","hash":"202104558f4105aba8fc871a64f6e535f85b72dab9bb4b1c8d3d0e3ee52df3e4"}});
const matsu2018Groups=Object.freeze({"福沃村、復興村":["09007010",["09007010003","09007010002"]],"清水村、珠螺村":["09007010",["09007010004","09007010008"]],"馬祖村、津沙村、四維村、仁愛村":["09007010",["09007010007","09007010006","09007010009","09007010005"]],"后沃村、橋仔村、塘岐村":["09007020",["09007020002","09007020003","09007020001"]],"坂里村、白沙村、芹壁村":["09007020",["09007020005","09007020006","09007020004"]],"田沃村、西坵村、青帆村":["09007030",["09007030002","09007030003","09007030001"]],"大坪村、福正村":["09007030",["09007030005","09007030004"]],"樂華村、中柳村":["09007040",["09007040002","09007040001"]]});

function checkedFinalFour2018Reference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,b=s?.ballot,c=finalFour2018References[s?.countyCode],g=a?.combinedCodes||{};
 if(!c||s.year!==2018||s.electionDate!=='2018-11-24'||s.nature!=='regular'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10711-final-four-corroborated'||a.date!=='2018-11-30'||!m||Array.isArray(m))return false;
 const co=s.countyCode,allowed=s.office==='council'&&(b==='regional'||b==='plains'&&co!=='09007'||b==='mountain'&&co==='10014')||s.office==='township'&&b==='regional'&&['10014','09007'].includes(co)||s.office==='mayor'&&b==='regional'&&['10018','09007'].includes(co);
 if(!allowed||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n||s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(g).length!==(co==='09007'?8:0))return false;
 return s.units.every(u=>{
 if(u.county!==s.county||u.countyCode!==co||!u.votes?.every(([id])=>id.startsWith('2018-'+s.office+':'+s.county+':'+b+':')))return false;
 if(u.unitType==='combined'){
  const w=matsu2018Groups[u.nameOfficial];
  return co==='09007'&&u.sourceCode===null&&w?.[0]===u.townCode&&JSON.stringify(w[1])===JSON.stringify(g[u.id])&&!Object.hasOwn(m,u.id);
 }
 return u.unitType==='village'&&new RegExp('^'+co+'[0-9]{7}$').test(u.sourceCode)&&!Object.hasOwn(g,u.id)&&(c.held.includes(u.sourceCode)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode));
 });
}
function finalFour2018Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedFinalFour2018Reference(s))return pending;
 const a=s.historicalReferenceScope,c=finalFour2018References[s.countyCode],v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='e78741055b723356f1ec6e16870624cfcf2998b159e2a4655c62a5f56adaf2c6'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function finalFour2018Matches(s,features){
 const out=new Map();if(!checkedFinalFour2018Reference(s))return out;const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
function matsu2018Combined(s,features){
 const out=new Map();if(s?.countyCode!=='09007'||!checkedFinalFour2018Reference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units.filter(u=>u.unitType==='combined')){
  const ids=s.historicalReferenceScope.combinedCodes[u.id],names=u.nameOfficial.split('、'),members=ids.map(id=>byId.get(id));
  if(members.some((f,i)=>!f||!f.d||f.county!==s.county||f.townId!==u.townCode||f.nameOfficial!==names[i]))continue;
  const box=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...members.map(f=>f.box[i])));
  out.set(u.id,{id:u.id,county:u.county,town:u.town,name:u.name,box,center:members[0].center,labelAnchor:members[0].labelAnchor,memberIds:ids,d:members.map(f=>f.d).join(' ')});
 }
 return out;
}

const threeMunicipal2018References=Object.freeze({
 '68000':{county:'桃园市',rows:504,n:456,held:['680000900023'],heldTowns:['68000110','68000120'],file:'assets/village-history/2018-11-30/68000-reference-precision.json',hash:'878975418b5149fdfbdcd4573ca5555f36bd4d46c7d5cb9397ba455cddae77a8'},
 '66000':{county:'台中市',rows:625,n:625,held:[],heldTowns:[],file:'assets/village-history/2018-11-30/66000-reference-precision.json',hash:'fbe1fdbb1ba85ec4942c8a46cfb8a0b2bc694fff9d1e22fce271439e12ff1007'},
 '64000':{county:'高雄市',rows:891,n:735,held:['640003300003'],heldTowns:['64000050','64000080'],file:'assets/village-history/2018-11-30/64000-reference-precision.json',hash:'1b041256a0bf19008756b4788bb0535dacd2c7c5752f6650ab5ce234da304056'}
});
function checkedThreeMunicipal2018Reference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,b=s?.ballot,c=threeMunicipal2018References[s?.countyCode];
 if(!c||s.year!==2018||s.electionDate!=='2018-11-24'||s.nature!=='regular'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10711-three-municipal-corroborated'||a.date!=='2018-11-30'||!m||Array.isArray(m))return false;
 if(!(s.office==='council'&&['regional','plains','mountain'].includes(b)||s.office==='mayor'&&b==='regional'))return false;
 return Object.keys(m).length===c.n&&new Set(Object.values(m)).size===c.n&&s.units?.length===c.rows&&new Set(s.units.map(u=>u.id)).size===c.rows&&s.units.every(u=>
  u.unitType==='village'&&u.county===s.county&&u.countyCode===s.countyCode&&new RegExp('^'+s.countyCode+'[0-9]{7}$').test(u.sourceCode)&&
  (s.office==='mayor'?u.votes?.every(([id])=>id.startsWith('2018-mayor:'+s.county+':regional:')):u.contestId?.startsWith('2018-'+s.office+':'+s.county+':'+b+':'))&&
  (c.held.includes(u.sourceCode)||c.heldTowns.includes(u.townCode)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode)));
}
function threeMunicipal2018Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedThreeMunicipal2018Reference(s))return pending;
 const a=s.historicalReferenceScope,c=threeMunicipal2018References[s.countyCode],v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='9352f1881395c155c4f69811dcb911aa4bfbeba67b3e96a4cd211d65d8d8206f'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function threeMunicipal2018Matches(s,features){
 const out=new Map();if(!checkedThreeMunicipal2018Reference(s))return out;const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}

const mayor2018Counts=Object.freeze({"09007":[9,1],"09020":[37,37],"10004":[192,192],"10005":[275,275],"10007":[589,586],"10008":[262,260],"10009":[391,375],"10010":[357,356],"10013":[463,461],"10014":[147,146],"10015":[176,175],"10017":[157,157],"10018":[122,120],"63000":[456,454],"65000":[1032,1027],"66000":[625,624],"67000":[649,646]});
const mayor2018Version='atlas-10711-mayor-corroborated';
function checkedMayor2018Reference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes;
 if(s?.year!==2018||s.electionDate!=='2018-11-24'||s.nature!=='regular'||s.office!=='mayor'||s.ballot!=='regional'||s.mapRenderable!==false||
    a?.version!==mayor2018Version||a.date!=='2018-11-30'||!m||Array.isArray(m)||!Object.hasOwn(mayor2018Counts,s.countyCode))return false;
 const [rows,n]=mayor2018Counts[s.countyCode],ids=Object.values(m);
 return s.units?.length===rows&&ids.length===n&&new Set(ids).size===n&&s.units.filter(u=>Object.hasOwn(m,u.id)&&
     u.countyCode===s.countyCode&&u.county===s.county&&u.unitType==='village'&&/^[0-9]{11}$/.test(m[u.id])&&m[u.id].startsWith(u.townCode)&&
     (u.sourceCode===m[u.id]||u.sourceCode===m[u.id].slice(0,8)+'0'+m[u.id].slice(8))).length===n;
}
function mayor2018Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedMayor2018Reference(s))return pending;
 const a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/'+s.countyCode+'.json';
 const hash=v?.renderSHA256ByCounty?.[s.countyCode];
 if(!v||v.sha256!=='a27100b081a79d4dbc29bfb246043dff0741b765d4e2fb0a2032f64971aee2eb'||v.countyFiles?.[s.countyCode]!==f||!/^[a-f0-9]{64}$/.test(hash||''))return pending;
 return {status:v.status,version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function mayor2018Matches(s,features){
 const out=new Map();if(!checkedMayor2018Reference(s))return out;
 const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(x&&u.unitType==='village'&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&typeof x.d==='string'&&x.d)out.set(u.id,x);
 }
 return out;
}

const city2018CouncilVersion='atlas-10711-two-city-council-corroborated';
const city2018CouncilReferences=Object.freeze({
 '63000': ['台北市',456,454,['regional','plains','mountain'],'893505d5b74301eca3473be3b7183d1224aa72ff67479ded57702af0f6cb6d7a'],
 '65000': ['新北市',1032,1027,['regional','plains','mountain'],'f5a91e0b33feff3a3185cd1d650af20cfa35c8eca58e7fc7dd8a6593da4bb199'],
});
function checkedCity2018CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,q=city2018CouncilReferences[s?.countyCode];
 if(!q||s.year!==2018||s.electionDate!=='2018-11-24'||s.nature!=='regular'||s.office!=='council'||s.county!==q[0]||!q[3].includes(s.ballot)||
 s.mapRenderable!==false||a?.version!==city2018CouncilVersion||a.date!=='2018-11-30'||!m||Array.isArray(m))return false;
 const pins=Object.values(m),u=s.units;
 return u?.length===q[1]&&new Set(u.map(x=>x.id)).size===q[1]&&pins.length===q[2]&&new Set(pins).size===q[2]&&
 u.filter(x=>Object.hasOwn(m,x.id)&&x.unitType==='village'&&x.countyCode===s.countyCode&&x.county===s.county&&
 /^[0-9]{11}$/.test(m[x.id])&&/^[0-9]{12}$/.test(x.sourceCode)&&m[x.id].startsWith(x.townCode)&&
 m[x.id]===x.sourceCode.slice(0,8)+x.sourceCode.slice(-3)).length===q[2];
}
function city2018CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedCity2018CouncilReference(s))return pending;
 const a=s.historicalReferenceScope,pin=city2018CouncilReferences[s.countyCode][4];
 const v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 const f='assets/village-history/2018-11-30/'+s.countyCode+'.json';
 if(!v||v.sha256!=='bab47252f964c2167e0500010dadcb2d684f6da661654ca9d3cf4dc822bcb689'||v.countyFiles?.[s.countyCode]!==f||v.renderSHA256ByCounty?.[s.countyCode]!==pin)return pending;
 return {status:v.status,version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:pin,attribution:v.attribution,exactElectionDayBoundary:false};
}
function city2018CouncilMatches(s,features){
 const out=new Map();if(!checkedCity2018CouncilReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){
  if(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id))continue;
  const f=byId.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(f&&f.county===s.county&&f.townId===u.townCode&&f.nameOfficial===u.nameOfficial&&typeof f.d==='string'&&f.d)out.set(u.id,f);
 }
 return out;
}

const four2018MayorVersion='atlas-10711-four-held-corroborated', penghu2018LocalVersion='atlas-10711-penghu-council-township-corroborated';
const four2018Pins=Object.freeze({
 '10016':['澎湖县',96,84,'a14ec8fc4464be14a609bac88fb860a2581f2da8036de45d34b13ac45576b596'],
 '10020':['嘉义市',84,71,'5243fcd5671706018023c4cb02f7a3ffb9464e7a78dfa518bb37dfd754eac80d'],
 '64000':['高雄市',891,734,'4046475ec4d69e38083957fbaed18ab67252138cd415a9b91cccb954e7d730e3'],
 '68000':['桃园市',504,455,'37f040764fc1b65270be28e12707ed17c65e29c7b8528031355807de4f52320d']
});
const four2018HeldTown=new Set(['10016040','64000050','64000080','68000110','68000120']);
const four2018HeldChiayi=new Set(['下埤里','保安里','北榮里','北湖里','垂楊里','大溪里','太平里','慶安里','林森里','獅子里','竹村里','紅瓦里','車店里']);
function checkedFour2018(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,q=four2018Pins[s?.countyCode],mayor=s?.office==='mayor';
 if(!q||s.year!==2018||s.electionDate!=='2018-11-24'||s.nature!=='regular'||s.ballot!=='regional'||s.county!==q[0]||s.mapRenderable!==false||
   (mayor?a?.version!==four2018MayorVersion:(!['council','township'].includes(s.office)||s.countyCode!=='10016'||a?.version!==penghu2018LocalVersion))||a.date!=='2018-11-30'||!m||Array.isArray(m))return false;
 const ids=Object.values(m),u=s.units;
 return u?.length===q[1]&&new Set(u.map(x=>x.id)).size===q[1]&&ids.length===q[2]&&new Set(ids).size===q[2]&&u.filter(x=>Object.hasOwn(m,x.id)&&x.unitType==='village'&&x.county===s.county&&x.countyCode===s.countyCode&&
 !four2018HeldTown.has(x.townCode)&&!(s.countyCode==='10020'&&four2018HeldChiayi.has(x.nameOfficial))&&/^[0-9]{11}$/.test(m[x.id])&&m[x.id].startsWith(x.townCode)&&
 (x.sourceCode===m[x.id]||x.sourceCode===m[x.id].slice(0,8)+'0'+m[x.id].slice(8))).length===q[2];
}
function four2018Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedFour2018(s))return pending;
 const a=s.historicalReferenceScope,pin=four2018Pins[s.countyCode][3],v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false),f='assets/village-history/2018-11-30/'+s.countyCode+'.json';
 const overall=s.office==='mayor'?'2e0bb560cf14c534e9105e73aa2d22a10fa757e32df2cec715d19ca63cde077d':'e121386ad60be9b7907937316d0b10b5c8cf5e3b453a7e931e8a09556ad648f5';
 if(!v||v.sha256!==overall||v.countyFiles?.[s.countyCode]!==f||v.renderSHA256ByCounty?.[s.countyCode]!==pin)return pending;
 return {status:v.status,version:v.version,date:v.date,displayDate:v.displayDate,files:[f],source:v.source,sha256:pin,attribution:v.attribution,exactElectionDayBoundary:false};
}
function four2018Matches(s,features){
 const out=new Map();if(!checkedFour2018(s))return out;
 const index=new Map();for(const f of features)index.set(f.id,index.has(f.id)?null:f);
 for(const u of s.units){
  if(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id))continue;
  const f=index.get(s.historicalReferenceScope.unitCodes[u.id]);
  if(f&&f.county===s.county&&f.townId===u.townCode&&f.nameOfficial===u.nameOfficial&&typeof f.d==='string'&&f.d)out.set(u.id,f);
 }
 return out;
}

const national2012Reference=Object.freeze({"president-regional-09007":{"county":"连江县","rows":8,"n":1,"file":"assets/village-history/2011-01-01/09007-2012-reference.json","hash":"a1acd9f0b685699adbf295e2949627723f01ee940e3be126c40698e5d5739cbc"},"president-regional-09020":{"county":"金门县","rows":37,"n":37,"file":"assets/village-history/2011-01-01/09020-2012-reference.json","hash":"a329415dc5b974147fe10b117ff84561d862ecdb4c762a8579427671a66bee1e"},"president-regional-10002":{"county":"宜兰县","rows":235,"n":235,"file":"assets/village-history/2011-01-01/10002-2012-reference.json","hash":"2081f11bdee257926e8e1b74d3e38b5c32a75fc5eed646d8985ca553b9a50da0"},"president-regional-10003":{"county":"桃园县","rows":483,"n":321,"file":"assets/village-history/2011-01-01/10003-2012-reference.json","hash":"790f62abac2488f5400f620ab542ceb7b8cc7e4d6a12aa2178eb3474e54a9a2f"},"president-regional-10004":{"county":"新竹县","rows":187,"n":187,"file":"assets/village-history/2011-01-01/10004-2012-reference.json","hash":"9870eab9ec4083eceee688bf0a522b8d78c60ea06b82455b3ca04738ab0a104a"},"president-regional-10005":{"county":"苗栗县","rows":274,"n":242,"file":"assets/village-history/2011-01-01/10005-2012-reference.json","hash":"9c1d65227d384cd6c356c92a83bcf917f6d060d7999a9ab001c8e26ae5c1bae5"},"president-regional-10007":{"county":"彰化县","rows":589,"n":546,"file":"assets/village-history/2011-01-01/10007-2012-reference.json","hash":"7b4cb0543bf663bf4eb8f2ca2f5658d3834ca1d60e47c596205f6a49e7299a7e"},"president-regional-10008":{"county":"南投县","rows":264,"n":257,"file":"assets/village-history/2011-01-01/10008-2012-reference.json","hash":"fb885ca87264cc65ceb7869ed7fb80f616a35c2c409368bd97f4d9f9a2d6b673"},"president-regional-10009":{"county":"云林县","rows":387,"n":382,"file":"assets/village-history/2011-01-01/10009-2012-reference.json","hash":"184659d0963ad540b307c33b357ae5bcd3770be6e1b034a5fee40a9c53b43522"},"president-regional-10010":{"county":"嘉义县","rows":357,"n":353,"file":"assets/village-history/2011-01-01/10010-2012-reference.json","hash":"bb3b682ef6f84bd489b2e3ce1f7abe02accdbb45e3a82ba76da3a30cbc98c943"},"president-regional-10013":{"county":"屏东县","rows":450,"n":434,"file":"assets/village-history/2011-01-01/10013-2012-reference.json","hash":"4d83604fa84e696f7b932cfd288b5a60539c74f342afd353335bfe4b5c850c5b"},"president-regional-10014":{"county":"台东县","rows":148,"n":146,"file":"assets/village-history/2011-01-01/10014-2012-reference.json","hash":"e5456906782cecc052d7c585cb3096060b4b65ab77e77e0bfb3e66a8c86e24ee"},"president-regional-10015":{"county":"花莲县","rows":175,"n":169,"file":"assets/village-history/2011-01-01/10015-2012-reference.json","hash":"bca03cf4e8b15fb9758939ab03ff5df66931fe910829f334165c38f29586e301"},"president-regional-10016":{"county":"澎湖县","rows":96,"n":95,"file":"assets/village-history/2011-01-01/10016-2012-reference.json","hash":"17b00e86c15bbe231cbf367bf2a0d6cb2d32ec1bec7bd0185babd5dea77fb1c2"},"president-regional-10017":{"county":"基隆市","rows":157,"n":157,"file":"assets/village-history/2011-01-01/10017-2012-reference.json","hash":"791c7bee0f49cb36dda4074a467d5ba287bfe12024f078efc07abbe0096ac8ae"},"president-regional-10018":{"county":"新竹市","rows":119,"n":117,"file":"assets/village-history/2011-01-01/10018-2012-reference.json","hash":"0dd5091271eea6ba0a023d0f121d9c88dbc1f12dd5db643228fe4515e1d3cdb1"},"president-regional-10020":{"county":"嘉义市","rows":84,"n":83,"file":"assets/village-history/2011-01-01/10020-2012-reference.json","hash":"7a3278380509d02958bfa0580533237384a489355de93ae03ca9faef11afcfc7"},"president-regional-63000":{"county":"台北市","rows":456,"n":456,"file":"assets/village-history/2011-01-01/63000-2012-reference.json","hash":"8e02d635cf95c51716da77641a3e3335009bbc61e76b31f960c212ba0301c553"},"president-regional-64000":{"county":"高雄市","rows":893,"n":887,"file":"assets/village-history/2011-01-01/64000-2012-reference.json","hash":"abdc55cedb9e8febccef2bc9c0b71798ad003192510225b67ceb41033e490717"},"president-regional-65000":{"county":"新北市","rows":1032,"n":1024,"file":"assets/village-history/2011-01-01/65000-2012-reference.json","hash":"b64e87b84be7520f9e27a85b48e1214fa5326582c39611925c85d3c7fe8bdc4e"},"president-regional-66000":{"county":"台中市","rows":625,"n":622,"file":"assets/village-history/2011-01-01/66000-2012-reference.json","hash":"8325bb2dfeeffc5408ca4ec66ee4272debede19806d688dfa40a421fdcc37ccd"},"president-regional-67000":{"county":"台南市","rows":751,"n":747,"file":"assets/village-history/2011-01-01/67000-2012-reference.json","hash":"0629ecff887e3ae5d4fbdabe5af25d58635e2bdd92c87d1692425166bbcfb9a2"},"legislative-regional-09007":{"county":"连江县","rows":8,"n":1,"file":"assets/village-history/2011-01-01/09007-2012-reference.json","hash":"a1acd9f0b685699adbf295e2949627723f01ee940e3be126c40698e5d5739cbc"},"legislative-regional-09020":{"county":"金门县","rows":37,"n":37,"file":"assets/village-history/2011-01-01/09020-2012-reference.json","hash":"a329415dc5b974147fe10b117ff84561d862ecdb4c762a8579427671a66bee1e"},"legislative-regional-10002":{"county":"宜兰县","rows":235,"n":235,"file":"assets/village-history/2011-01-01/10002-2012-reference.json","hash":"2081f11bdee257926e8e1b74d3e38b5c32a75fc5eed646d8985ca553b9a50da0"},"legislative-regional-10003":{"county":"桃园县","rows":483,"n":321,"file":"assets/village-history/2011-01-01/10003-2012-reference.json","hash":"790f62abac2488f5400f620ab542ceb7b8cc7e4d6a12aa2178eb3474e54a9a2f"},"legislative-regional-10004":{"county":"新竹县","rows":187,"n":187,"file":"assets/village-history/2011-01-01/10004-2012-reference.json","hash":"9870eab9ec4083eceee688bf0a522b8d78c60ea06b82455b3ca04738ab0a104a"},"legislative-regional-10005":{"county":"苗栗县","rows":274,"n":242,"file":"assets/village-history/2011-01-01/10005-2012-reference.json","hash":"9c1d65227d384cd6c356c92a83bcf917f6d060d7999a9ab001c8e26ae5c1bae5"},"legislative-regional-10007":{"county":"彰化县","rows":589,"n":546,"file":"assets/village-history/2011-01-01/10007-2012-reference.json","hash":"7b4cb0543bf663bf4eb8f2ca2f5658d3834ca1d60e47c596205f6a49e7299a7e"},"legislative-regional-10008":{"county":"南投县","rows":264,"n":257,"file":"assets/village-history/2011-01-01/10008-2012-reference.json","hash":"fb885ca87264cc65ceb7869ed7fb80f616a35c2c409368bd97f4d9f9a2d6b673"},"legislative-regional-10009":{"county":"云林县","rows":387,"n":382,"file":"assets/village-history/2011-01-01/10009-2012-reference.json","hash":"184659d0963ad540b307c33b357ae5bcd3770be6e1b034a5fee40a9c53b43522"},"legislative-regional-10010":{"county":"嘉义县","rows":357,"n":353,"file":"assets/village-history/2011-01-01/10010-2012-reference.json","hash":"bb3b682ef6f84bd489b2e3ce1f7abe02accdbb45e3a82ba76da3a30cbc98c943"},"legislative-regional-10013":{"county":"屏东县","rows":450,"n":434,"file":"assets/village-history/2011-01-01/10013-2012-reference.json","hash":"4d83604fa84e696f7b932cfd288b5a60539c74f342afd353335bfe4b5c850c5b"},"legislative-regional-10014":{"county":"台东县","rows":148,"n":146,"file":"assets/village-history/2011-01-01/10014-2012-reference.json","hash":"e5456906782cecc052d7c585cb3096060b4b65ab77e77e0bfb3e66a8c86e24ee"},"legislative-regional-10015":{"county":"花莲县","rows":175,"n":169,"file":"assets/village-history/2011-01-01/10015-2012-reference.json","hash":"bca03cf4e8b15fb9758939ab03ff5df66931fe910829f334165c38f29586e301"},"legislative-regional-10016":{"county":"澎湖县","rows":96,"n":95,"file":"assets/village-history/2011-01-01/10016-2012-reference.json","hash":"17b00e86c15bbe231cbf367bf2a0d6cb2d32ec1bec7bd0185babd5dea77fb1c2"},"legislative-regional-10017":{"county":"基隆市","rows":157,"n":157,"file":"assets/village-history/2011-01-01/10017-2012-reference.json","hash":"791c7bee0f49cb36dda4074a467d5ba287bfe12024f078efc07abbe0096ac8ae"},"legislative-regional-10018":{"county":"新竹市","rows":119,"n":117,"file":"assets/village-history/2011-01-01/10018-2012-reference.json","hash":"0dd5091271eea6ba0a023d0f121d9c88dbc1f12dd5db643228fe4515e1d3cdb1"},"legislative-regional-10020":{"county":"嘉义市","rows":84,"n":83,"file":"assets/village-history/2011-01-01/10020-2012-reference.json","hash":"7a3278380509d02958bfa0580533237384a489355de93ae03ca9faef11afcfc7"},"legislative-regional-63000":{"county":"台北市","rows":456,"n":456,"file":"assets/village-history/2011-01-01/63000-2012-reference.json","hash":"8e02d635cf95c51716da77641a3e3335009bbc61e76b31f960c212ba0301c553"},"legislative-regional-64000":{"county":"高雄市","rows":893,"n":887,"file":"assets/village-history/2011-01-01/64000-2012-reference.json","hash":"abdc55cedb9e8febccef2bc9c0b71798ad003192510225b67ceb41033e490717"},"legislative-regional-65000":{"county":"新北市","rows":1032,"n":1024,"file":"assets/village-history/2011-01-01/65000-2012-reference.json","hash":"b64e87b84be7520f9e27a85b48e1214fa5326582c39611925c85d3c7fe8bdc4e"},"legislative-regional-66000":{"county":"台中市","rows":625,"n":622,"file":"assets/village-history/2011-01-01/66000-2012-reference.json","hash":"8325bb2dfeeffc5408ca4ec66ee4272debede19806d688dfa40a421fdcc37ccd"},"legislative-regional-67000":{"county":"台南市","rows":751,"n":747,"file":"assets/village-history/2011-01-01/67000-2012-reference.json","hash":"0629ecff887e3ae5d4fbdabe5af25d58635e2bdd92c87d1692425166bbcfb9a2"},"legislative-party-09007":{"county":"连江县","rows":8,"n":1,"file":"assets/village-history/2011-01-01/09007-2012-reference.json","hash":"a1acd9f0b685699adbf295e2949627723f01ee940e3be126c40698e5d5739cbc"},"legislative-party-09020":{"county":"金门县","rows":37,"n":37,"file":"assets/village-history/2011-01-01/09020-2012-reference.json","hash":"a329415dc5b974147fe10b117ff84561d862ecdb4c762a8579427671a66bee1e"},"legislative-party-10002":{"county":"宜兰县","rows":235,"n":235,"file":"assets/village-history/2011-01-01/10002-2012-reference.json","hash":"2081f11bdee257926e8e1b74d3e38b5c32a75fc5eed646d8985ca553b9a50da0"},"legislative-party-10003":{"county":"桃园县","rows":483,"n":321,"file":"assets/village-history/2011-01-01/10003-2012-reference.json","hash":"790f62abac2488f5400f620ab542ceb7b8cc7e4d6a12aa2178eb3474e54a9a2f"},"legislative-party-10004":{"county":"新竹县","rows":187,"n":187,"file":"assets/village-history/2011-01-01/10004-2012-reference.json","hash":"9870eab9ec4083eceee688bf0a522b8d78c60ea06b82455b3ca04738ab0a104a"},"legislative-party-10005":{"county":"苗栗县","rows":274,"n":242,"file":"assets/village-history/2011-01-01/10005-2012-reference.json","hash":"9c1d65227d384cd6c356c92a83bcf917f6d060d7999a9ab001c8e26ae5c1bae5"},"legislative-party-10007":{"county":"彰化县","rows":589,"n":546,"file":"assets/village-history/2011-01-01/10007-2012-reference.json","hash":"7b4cb0543bf663bf4eb8f2ca2f5658d3834ca1d60e47c596205f6a49e7299a7e"},"legislative-party-10008":{"county":"南投县","rows":264,"n":257,"file":"assets/village-history/2011-01-01/10008-2012-reference.json","hash":"fb885ca87264cc65ceb7869ed7fb80f616a35c2c409368bd97f4d9f9a2d6b673"},"legislative-party-10009":{"county":"云林县","rows":387,"n":382,"file":"assets/village-history/2011-01-01/10009-2012-reference.json","hash":"184659d0963ad540b307c33b357ae5bcd3770be6e1b034a5fee40a9c53b43522"},"legislative-party-10010":{"county":"嘉义县","rows":357,"n":353,"file":"assets/village-history/2011-01-01/10010-2012-reference.json","hash":"bb3b682ef6f84bd489b2e3ce1f7abe02accdbb45e3a82ba76da3a30cbc98c943"},"legislative-party-10013":{"county":"屏东县","rows":450,"n":434,"file":"assets/village-history/2011-01-01/10013-2012-reference.json","hash":"4d83604fa84e696f7b932cfd288b5a60539c74f342afd353335bfe4b5c850c5b"},"legislative-party-10014":{"county":"台东县","rows":148,"n":146,"file":"assets/village-history/2011-01-01/10014-2012-reference.json","hash":"e5456906782cecc052d7c585cb3096060b4b65ab77e77e0bfb3e66a8c86e24ee"},"legislative-party-10015":{"county":"花莲县","rows":175,"n":169,"file":"assets/village-history/2011-01-01/10015-2012-reference.json","hash":"bca03cf4e8b15fb9758939ab03ff5df66931fe910829f334165c38f29586e301"},"legislative-party-10016":{"county":"澎湖县","rows":96,"n":95,"file":"assets/village-history/2011-01-01/10016-2012-reference.json","hash":"17b00e86c15bbe231cbf367bf2a0d6cb2d32ec1bec7bd0185babd5dea77fb1c2"},"legislative-party-10017":{"county":"基隆市","rows":157,"n":157,"file":"assets/village-history/2011-01-01/10017-2012-reference.json","hash":"791c7bee0f49cb36dda4074a467d5ba287bfe12024f078efc07abbe0096ac8ae"},"legislative-party-10018":{"county":"新竹市","rows":119,"n":117,"file":"assets/village-history/2011-01-01/10018-2012-reference.json","hash":"0dd5091271eea6ba0a023d0f121d9c88dbc1f12dd5db643228fe4515e1d3cdb1"},"legislative-party-10020":{"county":"嘉义市","rows":84,"n":83,"file":"assets/village-history/2011-01-01/10020-2012-reference.json","hash":"7a3278380509d02958bfa0580533237384a489355de93ae03ca9faef11afcfc7"},"legislative-party-63000":{"county":"台北市","rows":456,"n":456,"file":"assets/village-history/2011-01-01/63000-2012-reference.json","hash":"8e02d635cf95c51716da77641a3e3335009bbc61e76b31f960c212ba0301c553"},"legislative-party-64000":{"county":"高雄市","rows":893,"n":887,"file":"assets/village-history/2011-01-01/64000-2012-reference.json","hash":"abdc55cedb9e8febccef2bc9c0b71798ad003192510225b67ceb41033e490717"},"legislative-party-65000":{"county":"新北市","rows":1032,"n":1024,"file":"assets/village-history/2011-01-01/65000-2012-reference.json","hash":"b64e87b84be7520f9e27a85b48e1214fa5326582c39611925c85d3c7fe8bdc4e"},"legislative-party-66000":{"county":"台中市","rows":625,"n":622,"file":"assets/village-history/2011-01-01/66000-2012-reference.json","hash":"8325bb2dfeeffc5408ca4ec66ee4272debede19806d688dfa40a421fdcc37ccd"},"legislative-party-67000":{"county":"台南市","rows":751,"n":747,"file":"assets/village-history/2011-01-01/67000-2012-reference.json","hash":"0629ecff887e3ae5d4fbdabe5af25d58635e2bdd92c87d1692425166bbcfb9a2"},"legislative-plains-09007":{"county":"连江县","rows":8,"n":1,"file":"assets/village-history/2011-01-01/09007-2012-reference.json","hash":"a1acd9f0b685699adbf295e2949627723f01ee940e3be126c40698e5d5739cbc"},"legislative-plains-09020":{"county":"金门县","rows":37,"n":37,"file":"assets/village-history/2011-01-01/09020-2012-reference.json","hash":"a329415dc5b974147fe10b117ff84561d862ecdb4c762a8579427671a66bee1e"},"legislative-plains-10002":{"county":"宜兰县","rows":235,"n":235,"file":"assets/village-history/2011-01-01/10002-2012-reference.json","hash":"2081f11bdee257926e8e1b74d3e38b5c32a75fc5eed646d8985ca553b9a50da0"},"legislative-plains-10003":{"county":"桃园县","rows":483,"n":321,"file":"assets/village-history/2011-01-01/10003-2012-reference.json","hash":"790f62abac2488f5400f620ab542ceb7b8cc7e4d6a12aa2178eb3474e54a9a2f"},"legislative-plains-10004":{"county":"新竹县","rows":187,"n":187,"file":"assets/village-history/2011-01-01/10004-2012-reference.json","hash":"9870eab9ec4083eceee688bf0a522b8d78c60ea06b82455b3ca04738ab0a104a"},"legislative-plains-10005":{"county":"苗栗县","rows":274,"n":242,"file":"assets/village-history/2011-01-01/10005-2012-reference.json","hash":"9c1d65227d384cd6c356c92a83bcf917f6d060d7999a9ab001c8e26ae5c1bae5"},"legislative-plains-10007":{"county":"彰化县","rows":589,"n":546,"file":"assets/village-history/2011-01-01/10007-2012-reference.json","hash":"7b4cb0543bf663bf4eb8f2ca2f5658d3834ca1d60e47c596205f6a49e7299a7e"},"legislative-plains-10008":{"county":"南投县","rows":264,"n":257,"file":"assets/village-history/2011-01-01/10008-2012-reference.json","hash":"fb885ca87264cc65ceb7869ed7fb80f616a35c2c409368bd97f4d9f9a2d6b673"},"legislative-plains-10009":{"county":"云林县","rows":387,"n":382,"file":"assets/village-history/2011-01-01/10009-2012-reference.json","hash":"184659d0963ad540b307c33b357ae5bcd3770be6e1b034a5fee40a9c53b43522"},"legislative-plains-10010":{"county":"嘉义县","rows":357,"n":353,"file":"assets/village-history/2011-01-01/10010-2012-reference.json","hash":"bb3b682ef6f84bd489b2e3ce1f7abe02accdbb45e3a82ba76da3a30cbc98c943"},"legislative-plains-10013":{"county":"屏东县","rows":450,"n":434,"file":"assets/village-history/2011-01-01/10013-2012-reference.json","hash":"4d83604fa84e696f7b932cfd288b5a60539c74f342afd353335bfe4b5c850c5b"},"legislative-plains-10014":{"county":"台东县","rows":148,"n":146,"file":"assets/village-history/2011-01-01/10014-2012-reference.json","hash":"e5456906782cecc052d7c585cb3096060b4b65ab77e77e0bfb3e66a8c86e24ee"},"legislative-plains-10015":{"county":"花莲县","rows":175,"n":169,"file":"assets/village-history/2011-01-01/10015-2012-reference.json","hash":"bca03cf4e8b15fb9758939ab03ff5df66931fe910829f334165c38f29586e301"},"legislative-plains-10016":{"county":"澎湖县","rows":96,"n":95,"file":"assets/village-history/2011-01-01/10016-2012-reference.json","hash":"17b00e86c15bbe231cbf367bf2a0d6cb2d32ec1bec7bd0185babd5dea77fb1c2"},"legislative-plains-10017":{"county":"基隆市","rows":157,"n":157,"file":"assets/village-history/2011-01-01/10017-2012-reference.json","hash":"791c7bee0f49cb36dda4074a467d5ba287bfe12024f078efc07abbe0096ac8ae"},"legislative-plains-10018":{"county":"新竹市","rows":119,"n":117,"file":"assets/village-history/2011-01-01/10018-2012-reference.json","hash":"0dd5091271eea6ba0a023d0f121d9c88dbc1f12dd5db643228fe4515e1d3cdb1"},"legislative-plains-10020":{"county":"嘉义市","rows":84,"n":83,"file":"assets/village-history/2011-01-01/10020-2012-reference.json","hash":"7a3278380509d02958bfa0580533237384a489355de93ae03ca9faef11afcfc7"},"legislative-plains-63000":{"county":"台北市","rows":456,"n":456,"file":"assets/village-history/2011-01-01/63000-2012-reference.json","hash":"8e02d635cf95c51716da77641a3e3335009bbc61e76b31f960c212ba0301c553"},"legislative-plains-64000":{"county":"高雄市","rows":893,"n":887,"file":"assets/village-history/2011-01-01/64000-2012-reference.json","hash":"abdc55cedb9e8febccef2bc9c0b71798ad003192510225b67ceb41033e490717"},"legislative-plains-65000":{"county":"新北市","rows":1032,"n":1024,"file":"assets/village-history/2011-01-01/65000-2012-reference.json","hash":"b64e87b84be7520f9e27a85b48e1214fa5326582c39611925c85d3c7fe8bdc4e"},"legislative-plains-66000":{"county":"台中市","rows":625,"n":622,"file":"assets/village-history/2011-01-01/66000-2012-reference.json","hash":"8325bb2dfeeffc5408ca4ec66ee4272debede19806d688dfa40a421fdcc37ccd"},"legislative-plains-67000":{"county":"台南市","rows":751,"n":747,"file":"assets/village-history/2011-01-01/67000-2012-reference.json","hash":"0629ecff887e3ae5d4fbdabe5af25d58635e2bdd92c87d1692425166bbcfb9a2"},"legislative-mountain-09007":{"county":"连江县","rows":8,"n":1,"file":"assets/village-history/2011-01-01/09007-2012-reference.json","hash":"a1acd9f0b685699adbf295e2949627723f01ee940e3be126c40698e5d5739cbc"},"legislative-mountain-09020":{"county":"金门县","rows":37,"n":37,"file":"assets/village-history/2011-01-01/09020-2012-reference.json","hash":"a329415dc5b974147fe10b117ff84561d862ecdb4c762a8579427671a66bee1e"},"legislative-mountain-10002":{"county":"宜兰县","rows":235,"n":235,"file":"assets/village-history/2011-01-01/10002-2012-reference.json","hash":"2081f11bdee257926e8e1b74d3e38b5c32a75fc5eed646d8985ca553b9a50da0"},"legislative-mountain-10003":{"county":"桃园县","rows":483,"n":321,"file":"assets/village-history/2011-01-01/10003-2012-reference.json","hash":"790f62abac2488f5400f620ab542ceb7b8cc7e4d6a12aa2178eb3474e54a9a2f"},"legislative-mountain-10004":{"county":"新竹县","rows":187,"n":187,"file":"assets/village-history/2011-01-01/10004-2012-reference.json","hash":"9870eab9ec4083eceee688bf0a522b8d78c60ea06b82455b3ca04738ab0a104a"},"legislative-mountain-10005":{"county":"苗栗县","rows":274,"n":242,"file":"assets/village-history/2011-01-01/10005-2012-reference.json","hash":"9c1d65227d384cd6c356c92a83bcf917f6d060d7999a9ab001c8e26ae5c1bae5"},"legislative-mountain-10007":{"county":"彰化县","rows":589,"n":546,"file":"assets/village-history/2011-01-01/10007-2012-reference.json","hash":"7b4cb0543bf663bf4eb8f2ca2f5658d3834ca1d60e47c596205f6a49e7299a7e"},"legislative-mountain-10008":{"county":"南投县","rows":264,"n":257,"file":"assets/village-history/2011-01-01/10008-2012-reference.json","hash":"fb885ca87264cc65ceb7869ed7fb80f616a35c2c409368bd97f4d9f9a2d6b673"},"legislative-mountain-10009":{"county":"云林县","rows":387,"n":382,"file":"assets/village-history/2011-01-01/10009-2012-reference.json","hash":"184659d0963ad540b307c33b357ae5bcd3770be6e1b034a5fee40a9c53b43522"},"legislative-mountain-10010":{"county":"嘉义县","rows":357,"n":353,"file":"assets/village-history/2011-01-01/10010-2012-reference.json","hash":"bb3b682ef6f84bd489b2e3ce1f7abe02accdbb45e3a82ba76da3a30cbc98c943"},"legislative-mountain-10013":{"county":"屏东县","rows":450,"n":434,"file":"assets/village-history/2011-01-01/10013-2012-reference.json","hash":"4d83604fa84e696f7b932cfd288b5a60539c74f342afd353335bfe4b5c850c5b"},"legislative-mountain-10014":{"county":"台东县","rows":148,"n":146,"file":"assets/village-history/2011-01-01/10014-2012-reference.json","hash":"e5456906782cecc052d7c585cb3096060b4b65ab77e77e0bfb3e66a8c86e24ee"},"legislative-mountain-10015":{"county":"花莲县","rows":175,"n":169,"file":"assets/village-history/2011-01-01/10015-2012-reference.json","hash":"bca03cf4e8b15fb9758939ab03ff5df66931fe910829f334165c38f29586e301"},"legislative-mountain-10016":{"county":"澎湖县","rows":96,"n":95,"file":"assets/village-history/2011-01-01/10016-2012-reference.json","hash":"17b00e86c15bbe231cbf367bf2a0d6cb2d32ec1bec7bd0185babd5dea77fb1c2"},"legislative-mountain-10017":{"county":"基隆市","rows":157,"n":157,"file":"assets/village-history/2011-01-01/10017-2012-reference.json","hash":"791c7bee0f49cb36dda4074a467d5ba287bfe12024f078efc07abbe0096ac8ae"},"legislative-mountain-10018":{"county":"新竹市","rows":119,"n":117,"file":"assets/village-history/2011-01-01/10018-2012-reference.json","hash":"0dd5091271eea6ba0a023d0f121d9c88dbc1f12dd5db643228fe4515e1d3cdb1"},"legislative-mountain-10020":{"county":"嘉义市","rows":84,"n":83,"file":"assets/village-history/2011-01-01/10020-2012-reference.json","hash":"7a3278380509d02958bfa0580533237384a489355de93ae03ca9faef11afcfc7"},"legislative-mountain-63000":{"county":"台北市","rows":456,"n":456,"file":"assets/village-history/2011-01-01/63000-2012-reference.json","hash":"8e02d635cf95c51716da77641a3e3335009bbc61e76b31f960c212ba0301c553"},"legislative-mountain-64000":{"county":"高雄市","rows":893,"n":887,"file":"assets/village-history/2011-01-01/64000-2012-reference.json","hash":"abdc55cedb9e8febccef2bc9c0b71798ad003192510225b67ceb41033e490717"},"legislative-mountain-65000":{"county":"新北市","rows":1032,"n":1024,"file":"assets/village-history/2011-01-01/65000-2012-reference.json","hash":"b64e87b84be7520f9e27a85b48e1214fa5326582c39611925c85d3c7fe8bdc4e"},"legislative-mountain-66000":{"county":"台中市","rows":625,"n":622,"file":"assets/village-history/2011-01-01/66000-2012-reference.json","hash":"8325bb2dfeeffc5408ca4ec66ee4272debede19806d688dfa40a421fdcc37ccd"},"legislative-mountain-67000":{"county":"台南市","rows":751,"n":747,"file":"assets/village-history/2011-01-01/67000-2012-reference.json","hash":"0629ecff887e3ae5d4fbdabe5af25d58635e2bdd92c87d1692425166bbcfb9a2"}});
const national2012Version='atlas-segis-201101-2012-national-corroborated';
function checkedNational2012(s){
 const a=s?.historicalReferenceScope,c=national2012Reference[s?.office+'-'+s?.ballot+'-'+s?.countyCode],m=a?.unitCodes;
 if(!c||s.year!==2012||s.electionDate!=='2012-01-14'||s.nature!=='regular'||s.county!==c.county||s.mapRenderable!==false||a?.version!==national2012Version||a.date!=='2011-01-01'||s.units?.length!==c.rows||!m||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>u.county===s.county&&u.countyCode===s.countyCode&&u.sourceCode===null&&u.referenceReportingKey===u.id.split(':').map((x,i)=>i===2?'00':x).join(':')&&(!Object.hasOwn(m,u.id)||u.unitType==='village'));
}
function national2012Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedNational2012(s))return pending;
 const c=national2012Reference[s.office+'-'+s.ballot+'-'+s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(q=>q.version===a.version&&q.date===a.date&&q.available===true&&q.status==='historical_reference'&&q.exactElectionDayBoundary===false);
 if(!v||v.sha256!=='6571a56bfdd0a75832e89b92fa84f557a921baa1898475fbcad8aca917580b05'||v.countyFiles?.[s.countyCode]!==c.file||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function national2012Matches(s,features){
 const out=new Map();if(!checkedNational2012(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(u.unitType==='village'&&x&&x.county===s.county&&x.townId===u.townCode&&x.town===u.town&&x.sourceReportingKey===u.referenceReportingKey&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
function shardGeometrySelection(registry,s){
 if(s?.historicalReferenceScope?.version===national2012Version)return national2012Plan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10309-county-council-corroborated')return county2014CouncilPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10309-metro-council-corroborated')return metro2014CouncilPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10309-township-corroborated')return township2014Plan(registry,s);
 if(['atlas-10309-mountain-chief-corroborated','atlas-111-mountain-chief-corroborated','nlsc-2026-mountain-chief-corroborated'].includes(s?.historicalReferenceScope?.version))return nextMountainChiefPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10309-fifteen-county-mayor-corroborated')return county2014MayorPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-segis-201101-2009-county-council-corroborated')return county2009CouncilPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-council-corroborated')return metro2010CouncilPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-segis-201101-2009-township-corroborated')return county2009TownshipPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-segis-201101-2009-county-mayor-corroborated')return county2009MayorPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-mayor-corroborated')return metro2010MayorPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10309-six-metro-mayor-corroborated')return metro2014MayorPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-mountain-chief-corroborated')return mountainChief2018Plan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated')return finalFour2018Plan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-three-municipal-corroborated')return threeMunicipal2018Plan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-three-county-corroborated')return threeCounty2018LocalPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-tainan-council-precision')return tainan2018LocalPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-pingtung-council-township-corroborated')return pingtung2018LocalPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-yunlin-council-township-corroborated')return yunlin2018LocalPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-chiayi-county-taixing-precision')return chiayiCounty2018CouncilPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-chiayi-city-council-corroborated')return chiayiCity2018CouncilPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-kinmen-council-township-corroborated')return kinmen2018CouncilPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-hualien-luoshan-topology')return hualien2018CouncilPlan(registry,s);
 if(s?.historicalReferenceScope?.version==='atlas-10711-hsinchu-township-adjudicated')return hsinchu2018CouncilPlan(registry,s);
 if([four2018MayorVersion,penghu2018LocalVersion].includes(s?.historicalReferenceScope?.version))return four2018Plan(registry,s);
 if(s?.historicalReferenceScope)return s.year===2016?party2016Plan(registry,s):s.year===2018?(s.countyCode==='10002'?yilan2018Plan(registry,s):s.office==='council'?(s.countyCode==='10004'?hsinchu2018CouncilPlan(registry,s):city2018CouncilPlan(registry,s)):mayor2018Plan(registry,s)):s.year===2022?council2022FirstPlan(registry,s):central2020Plan(registry,s);
 const scope=datedReferenceScope(s);
 if(!scope)return geometrySelection(registry,s.electionDate,s.countyCode,s,s.mapRenderable===false);
 const v=registry.reference,p=s.scopedReference, parts=v?.countyParts?.[s.countyCode];
 if(!checkedDatedReference(s,scope)||v?.version!==p.version||v.date!==p.date||!Array.isArray(parts)||!parts.length||parts.some(n=>!Number.isInteger(n)||n<=0))return {status:'boundary_pending',version:null,date:null,files:[]};
 const files=scope.canonicalCountyGeometry?['assets/village-history/2026-11-26-council-canonical/'+s.countyCode+'.json']:parts.map(n=>'assets/map-villages-current-'+n+'.json');
 return {status:'current_reference',version:p.version,date:p.date,files,source:v.source,sha256:p.sha256,exactElectionDayBoundary:false};
}
// Only the reviewed source names, codes and dates can use these label pairs.
const datedGlyphs=[
 ['2016-01-16','650000300054','灰瑶里','65000030054','灰?里'],
 ['2016-01-16','670000700004','晉江里','67000070004','晋江里'],
 ['2020-01-11','100090100015','沟坝里','10009010015','沟埧里'],
 ...['2016-01-16','2020-01-11','2022-11-26'].flatMap(day=>[
  [day,'660002200004','龟壳里','66000220004','龟売里'],
  [day,'670001400004','檨林里','67000140004','檨林里']
 ])
];
function datedDisplayUnits(s,features){
 if(s.office==='legislative'&&['2016-01-16','2020-01-11'].includes(s.electionDate)){
  if(s.countyCode==='10016')return s.units.map(u=>u.sourceCode==='100160100031'&&u.town==='马公市'&&u.name==='[嵵]里里'?{...u,name:'嵵里里'}:u);
  if(s.countyCode==='09007')return s.units.map(u=>{
   if(u.unitType!=='combined'||!u.nameOfficial)return u;
   const name=u.name.replace('复興村','复兴村').replace('橋仔村','桥仔村');
   const original=u.nameOfficial.split('、'),parts=name.split('、');
   if(parts.length!==original.length||!parts.every((n,i)=>features.some(f=>f.name===n&&f.nameOfficial===original[i]&&f.townId===u.townCode)))return u;
   return {...u,name};
  });
 }
 if(s.ballot!=='regional'||!['president','mayor'].includes(s.office))return s.units;
 const pairs=datedGlyphs.filter(([day,code])=>day===s.electionDate&&code.startsWith(s.countyCode));
 if(!pairs.length)return s.units;
 return s.units.map(u=>{
  const pair=pairs.find(([,code,label,id,name])=>u.unitType==='village'&&u.name===label&&u.sourceCode===code&&features.some(f=>f.id===id&&f.townId===u.townCode&&f.town===u.town&&f.county===u.county&&f.name===name));
  return pair?{...u,name:pair[4]}:u;
 });
}
// Same-name/code geometries with <10% intersection over union across
// the 2016 and 2018 reference layers. Do not transfer the newer shape to older returns.
const disputedLegacyIds=new Set(["10008040002", "10008050003", "10008050007", "10008050009", "10008050010", "10015020012", "10016040001", "10016040003", "10017060017", "63000100029", "63000100039", "65000090027", "65000090028", "65000110012", "65000110050", "66000180009", "66000180014", "67000150007", "67000160018", "68000090027"]);
function usableVillageFeatures(s,features){
 if(!['2014-11-29','2016-01-16'].includes(s.electionDate))return features;
 return features.filter(f=>!disputedLegacyIds.has(f.id));
}
const canonicalCouncilReferenceAdds=Object.freeze({"10002-plains":{"2026-11-28:council:10002:11:大同鄉:南山村":["10002110009","南山村"],"2026-11-28:council:10002:11:大同鄉:太平村":["10002110007","太平村"],"2026-11-28:council:10002:11:大同鄉:崙埤村":["10002110002","仑埤村"],"2026-11-28:council:10002:11:大同鄉:松羅村":["10002110003","松罗村"],"2026-11-28:council:10002:11:大同鄉:英士村":["10002110005","英士村"],"2026-11-28:council:10002:11:大同鄉:茂安村":["10002110010","茂安村"],"2026-11-28:council:10002:11:頭城鎮:二城里":["10002040023","二城里"],"2026-11-28:council:10002:11:頭城鎮:外澳里":["10002040006","外澳里"],"2026-11-28:council:10002:11:頭城鎮:大溪里":["10002040003","大溪里"],"2026-11-28:council:10002:11:頭城鎮:大里里":["10002040002","大里里"],"2026-11-28:council:10002:11:頭城鎮:更新里":["10002040005","更新里"],"2026-11-28:council:10002:11:員山鄉:中華村":["10002070008","中华村"]},"10002-mountain":{"2026-11-28:council:10002:12:大同鄉:南山村":["10002110009","南山村"],"2026-11-28:council:10002:12:大同鄉:太平村":["10002110007","太平村"],"2026-11-28:council:10002:12:大同鄉:崙埤村":["10002110002","仑埤村"],"2026-11-28:council:10002:12:大同鄉:松羅村":["10002110003","松罗村"],"2026-11-28:council:10002:12:大同鄉:英士村":["10002110005","英士村"],"2026-11-28:council:10002:12:大同鄉:茂安村":["10002110010","茂安村"],"2026-11-28:council:10002:12:礁溪鄉:二結村":["10002050018","二结村"],"2026-11-28:council:10002:12:礁溪鄉:匏崙村":["10002050017","匏仑村"],"2026-11-28:council:10002:12:礁溪鄉:林美村":["10002050011","林美村"],"2026-11-28:council:10002:12:頭城鎮:二城里":["10002040023","二城里"],"2026-11-28:council:10002:12:頭城鎮:外澳里":["10002040006","外澳里"],"2026-11-28:council:10002:12:頭城鎮:大溪里":["10002040003","大溪里"],"2026-11-28:council:10002:12:頭城鎮:大里里":["10002040002","大里里"],"2026-11-28:council:10002:12:頭城鎮:更新里":["10002040005","更新里"]},"10014-plains":{"2026-11-28:council:10014:10:延平鄉:紅葉村":["10014130003","红叶村"],"2026-11-28:council:10014:11:成功鎮:三仙里":["10014020003","三仙里"],"2026-11-28:council:10014:11:成功鎮:三民里":["10014020004","三民里"],"2026-11-28:council:10014:11:成功鎮:博愛里":["10014020001","博爱里"],"2026-11-28:council:10014:11:成功鎮:忠孝里":["10014020002","忠孝里"],"2026-11-28:council:10014:11:長濱鄉:三間村":["10014080002","三间村"],"2026-11-28:council:10014:11:長濱鄉:樟原村":["10014080001","樟原村"],"2026-11-28:council:10014:11:長濱鄉:竹湖村":["10014080005","竹湖村"],"2026-11-28:council:10014:10:池上鄉:大坡村":["10014060003","大坡村"],"2026-11-28:council:10014:10:池上鄉:慶豐村":["10014060002","庆丰村"],"2026-11-28:council:10014:10:海端鄉:利稻村":["10014120003","利稻村"],"2026-11-28:council:10014:10:海端鄉:加拿村":["10014120006","加拿村"],"2026-11-28:council:10014:10:海端鄉:霧鹿村":["10014120002","雾鹿村"],"2026-11-28:council:10014:09:太麻里鄉:三和村":["10014090002","三和村"],"2026-11-28:council:10014:09:太麻里鄉:北里村":["10014090004","北里村"],"2026-11-28:council:10014:09:太麻里鄉:華源村":["10014090003","华源村"],"2026-11-28:council:10014:09:金峰鄉:嘉蘭村":["10014140003","嘉兰村"],"2026-11-28:council:10014:09:金峰鄉:新興村":["10014140001","新兴村"]},"10014-mountain":{"2026-11-28:council:10014:12:延平鄉:紅葉村":["10014130003","红叶村"],"2026-11-28:council:10014:12:成功鎮:三仙里":["10014020003","三仙里"],"2026-11-28:council:10014:12:成功鎮:三民里":["10014020004","三民里"],"2026-11-28:council:10014:12:成功鎮:博愛里":["10014020001","博爱里"],"2026-11-28:council:10014:12:成功鎮:忠孝里":["10014020002","忠孝里"],"2026-11-28:council:10014:12:長濱鄉:三間村":["10014080002","三间村"],"2026-11-28:council:10014:12:長濱鄉:樟原村":["10014080001","樟原村"],"2026-11-28:council:10014:12:長濱鄉:竹湖村":["10014080005","竹湖村"],"2026-11-28:council:10014:13:池上鄉:大坡村":["10014060003","大坡村"],"2026-11-28:council:10014:13:池上鄉:慶豐村":["10014060002","庆丰村"],"2026-11-28:council:10014:13:海端鄉:利稻村":["10014120003","利稻村"],"2026-11-28:council:10014:13:海端鄉:加拿村":["10014120006","加拿村"],"2026-11-28:council:10014:13:海端鄉:霧鹿村":["10014120002","雾鹿村"],"2026-11-28:council:10014:14:太麻里鄉:三和村":["10014090002","三和村"],"2026-11-28:council:10014:14:太麻里鄉:北里村":["10014090004","北里村"],"2026-11-28:council:10014:14:太麻里鄉:華源村":["10014090003","华源村"],"2026-11-28:council:10014:14:金峰鄉:嘉蘭村":["10014140003","嘉兰村"],"2026-11-28:council:10014:14:金峰鄉:新興村":["10014140001","新兴村"]}});
// Both villages are documented in the same final vote and station-scope originals; map reference only.
const taitungVillageScopeAdds=Object.freeze({"10014-plains":{"2026-11-28:council:10014:08:卑南鄉:美農村":["10014040007","美农村"],"2026-11-28:council:10014:11:東河鄉:北源村":["10014070001","北源村"]},"10014-mountain":{"2026-11-28:council:10014:12:卑南鄉:美農村":["10014040007","美农村"],"2026-11-28:council:10014:12:東河鄉:北源村":["10014070001","北源村"]}});
function shardReferenceMatches(s,features){
 if(s?.historicalReferenceScope?.version===national2012Version)return national2012Matches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10309-county-council-corroborated')return county2014CouncilMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10309-metro-council-corroborated')return metro2014CouncilMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10309-township-corroborated')return township2014Matches(s,features);
 if(['atlas-10309-mountain-chief-corroborated','atlas-111-mountain-chief-corroborated','nlsc-2026-mountain-chief-corroborated'].includes(s?.historicalReferenceScope?.version))return nextMountainChiefMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10309-fifteen-county-mayor-corroborated')return county2014MayorMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-segis-201101-2009-county-council-corroborated')return county2009CouncilMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-council-corroborated')return metro2010CouncilMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-segis-201101-2009-township-corroborated')return county2009TownshipMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-segis-201101-2009-county-mayor-corroborated')return county2009MayorMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-mayor-corroborated')return metro2010MayorMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10309-six-metro-mayor-corroborated')return metro2014MayorMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-mountain-chief-corroborated')return mountainChief2018Matches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated')return finalFour2018Matches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-three-municipal-corroborated')return threeMunicipal2018Matches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-three-county-corroborated')return threeCounty2018LocalMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-tainan-council-precision')return tainan2018LocalMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-pingtung-council-township-corroborated')return pingtung2018LocalMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-yunlin-council-township-corroborated')return yunlin2018LocalMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-chiayi-county-taixing-precision')return chiayiCounty2018CouncilMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-chiayi-city-council-corroborated')return chiayiCity2018CouncilMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-kinmen-council-township-corroborated')return kinmen2018CouncilMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-hualien-luoshan-topology')return hualien2018CouncilMatches(s,features);
 if(s?.historicalReferenceScope?.version==='atlas-10711-hsinchu-township-adjudicated')return hsinchu2018CouncilMatches(s,features);
 if([four2018MayorVersion,penghu2018LocalVersion].includes(s?.historicalReferenceScope?.version))return four2018Matches(s,features);
 if(s?.historicalReferenceScope)return s.year===2016?party2016Matches(s,features):s.year===2018?(s.countyCode==='10002'?yilan2018Matches(s,features):s.office==='council'?(s.countyCode==='10004'?hsinchu2018CouncilMatches(s,features):city2018CouncilMatches(s,features)):mayor2018Matches(s,features)):s.year===2022?council2022FirstMatches(s,features):central2020Matches(s,features);
 features=usableVillageFeatures(s,features);
 const scope=datedReferenceScope(s);
 if(!scope)return referenceMatches(datedDisplayUnits(s,features),features);
 const matches=new Map(),byCode=new Map(),claims=new Map();
 if(!checkedDatedReference(s,scope))return matches;
 for(const f of features)byCode.set(f.id,byCode.has(f.id)?null:f);
 const k=s.countyCode+'-'+s.ballot;
 const adds=scope.canonicalCountyGeometry?{...canonicalCouncilReferenceAdds[k],...taitungVillageScopeAdds[k]}:null;
 for(const u of s.units){
  const add=adds&&Object.hasOwn(adds,u.id)?adds[u.id]:null;
  const m=s.scopedReference.unitCodes[u.id]??(add&&byCode.get(add[0])?.canonicalSource==='nlsc-2026-11-26-unsimplified'?add:null);
  if(u.unitType!=='village'||typeof u.id!=='string'||!scope.unitPrefix.test(u.id)||u.sourceCode!==null||
     !Array.isArray(m)||m.length!==2||typeof m[0]!=='string'||!scope.idPattern.test(m[0]))continue;
  const [code,label]=m,g=byCode.get(code);
  if(!g||g.county!==u.county||g.town!==u.town||g.name!==label||typeof g.d!=='string'||!g.d)continue;
  matches.set(u.id,g);claims.set(code,(claims.get(code)||0)+1);
 }
 for(const [id,g] of matches)if(claims.get(g.id)>1)matches.delete(id);
 return matches;
}
function shardCombinedReferences(s,features){if(s?.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated')return matsu2018Combined(s,features);if(s?.historicalReferenceScope)return new Map();features=usableVillageFeatures(s,features);return datedReferenceScope(s)?new Map():combinedReferences(datedDisplayUnits(s,features),features)}

function geometryLabel(g){return !g||g.status==='boundary_pending'?'当届边界待核':g.status==='read_failure'?'图资读取失败（'+g.date+'）':g.status==='historical_reference'?'历史参考边界 '+(g.displayDate||g.date):'现行参考边界 '+g.date}
function divisionChanges(registry,u){
 if(u.unitType!=='village')return [];
 return (registry.administrativeEvents||[]).filter(e=>(e.townCode===u.townCode||(Array.isArray(e.townCodes)&&e.townCodes.includes(u.townCode)))&&e.county===u.county&&
  e.changes?.some(([town,from,to])=>town===u.town&&([...from,...to].includes(u.name)||e.partialTransfers?.some(pair=>pair.includes(u.name)))));
}
function comparable(a,b,relations=[]){if(!a||!b||a.year===b.year)return false;return relations.some(r=>r.verified===true&&['unchanged','rename','verified_common_area'].includes(r.kind)&&r.evidence?.length&&r.from===a.id&&r.fromYear===a.year&&r.to===b.id&&r.toYear===b.year)}
function rateParties(snapshots){const out=new Set();for(const s of snapshots)for(const p of s.parties||[])if(p.share>1)out.add(p.party);return out}
// Navigate by geography, not by the browser's previous screen.
function parentScope({county='',town='',unit=''}={}){
 if(!county)return null;
 if(unit&&town)return{county,town,unit:''};
 if(town)return{county,town:'',unit:''};
 return{county:'',town:'',unit:''};
}
// Keep ties distinct from zero-vote and ineligible units, preserving the active ranking basis.
function tieParties(r){
 if(r?.status!=='tie'||r.leaders?.length<2)return[];
 return [...new Set(r.leaders.map(x=>x.party||'政党资料缺失'))].sort((a,b)=>a.localeCompare(b,'zh'));
}
// One map/legend contract. Participation metrics depend on their own denominator, not on valid votes.
function mapMetric(r,metric){
 const c=r.chosen,participation=metric==='turnout'||metric==='validRate',value=metric==='turnout'?r.turnout:metric==='validRate'?r.validRate:metric==='votes'?c?.votes:c?.share;
 if(r.status==='ineligible')return{status:'ineligible'};
 if(metric==='party')return r.status==='zero-votes'?{status:'zero-votes'}:{party:c?.party,ties:tieParties(r)};
 if(participation)return Number.isFinite(value)?{value,party:null}:{status:'undefined-rate'};
 if(r.status==='zero-votes'&&metric==='share')return{status:'zero-votes'};
 if(Number.isFinite(value))return{value,party:c?.party};
 return{status:r.status==='zero-votes'?'zero-votes':'not-applicable'};
}
// Formal election status belongs to the original constituency, not the village.
// A list ballot has no candidate-level election status; absent status is not defeat.
function electionStatus(c){return c?.listBallot===true?'not-applicable':c?.officialElected===true?'elected':c?.officialElected===false?'not-elected':'unverified'}
function trendPoints(history,party){return history.flatMap((r,i)=>{const p=r.parties.find(x=>x.party===party);return Number.isFinite(p?.share)?[{index:i,year:r.year,share:p.share}]:[]})}
// Shares use all recorded votes within the selected range, not only painted villages.
// Regional legislative contests use candidate identities only inside one actual constituency.
// District numbers alone repeat across counties; missing identities cannot imply a single contest.
function legislativeVillageCandidateScope(units){
 if(!units.length||units.some(u=>!u.countyCode||!u.districtCode))return false;
 return new Set(units.map(u=>u.countyCode+'|'+u.districtCode)).size===1;
}
function legendVoteTotals(results,basis,keyFor){
 const totals=new Map();let total=0;
 for(const r of results){total+=r.unit.statistics.valid_votes;for(const c of basis==='party'?r.parties:r.rows){const key=keyFor(r,c);if(key)totals.set(key,(totals.get(key)||0)+c.votes)}}
 return {total,votes:totals,share:key=>total>0?100*(totals.get(key)||0)/total:null};
}
// The current canvas already positions offshore geometry. Keep those coordinates;
// expand a frame only when real reference geometry extends beyond it.
// Fit to measured glyph bounds, leaving room for the outline and frame margin.
function fitCaptionFont(font,width,height,availableWidth,availableHeight){return Math.min(font,width>0?font*availableWidth/width:font,height>0?font*availableHeight/height:font);}
function canvasInsetBox(frame,actual,pad=5){return [Math.min(frame[0],actual[0]-pad),Math.min(frame[1],actual[1]-pad),Math.max(frame[2],actual[2]+pad),Math.max(frame[3],actual[3]+pad)];}
function courtVersionScope(unit){
 if(unit?.contestId!=='township:10002:10002110'||!String(unit.id||'').startsWith('2026-11-28:township:10002:10002110:'))return null;
 return {label:'初次开票',notice:'宜兰县大同乡的村里数据保留初次开票；法院重计只公布全乡汇总，未公布逐所结果。'};
}
function overviewMetrics(rs){
 const s=summary(rs),singles=rs.filter(r=>r.unit.unitType==='village'),combined=rs.filter(r=>r.unit.unitType==='combined').length;
 return {...s,singles:singles.length,combined,unresolved:rs.length-singles.length-combined,turnout:s.registered_voters>0?100*s.ballots_cast/s.registered_voters:null,validRate:s.ballots_cast>0?100*s.valid_votes/s.ballots_cast:null};
}
return{usableVillageFeatures,integer,validate,result,summary,courtVersionScope,referenceName,referenceMatch,referenceMatches,combinedReferences,shardCombinedReferences,shardReferenceMatches,geometrySelection,shardGeometrySelection,geometryLabel,divisionChanges,comparable,rateParties,parentScope,tieParties,mapMetric,overviewMetrics,electionStatus,trendPoints,legislativeVillageCandidateScope,legendVoteTotals,canvasInsetBox,fitCaptionFont};
});
