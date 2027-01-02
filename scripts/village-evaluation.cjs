'use strict';
const {reconcile}=require('./village-reconciliation.cjs');
const dimensions={
 votes:'候选人／政党票',statistics:'投票四项',roster:'当届名录与代码',boundary:'当届边界',
 mapping:'投开票所映射',history:'历史区划',parents:'上级对账',sources:'来源核验',conflicts:'冲突核查',comparison:'跨年可比性'
};
const labels={recorded:'已完整',partial:'部分缺失',partial_verified:'部分已核实',unknown:'待核实',conflict:'数据冲突',missing:'完全缺失',na:'不适用',error:'读取失败'};
const all=state=>Object.fromEntries(Object.keys(dimensions).map(k=>[k,state]));
const counts=rows=>rows.reduce((a,r)=>{a[r.state]=(a[r.state]||0)+1;return a},{});
// Only an independently reviewed, dated roster may supply a denominator.
// Reviewed records must identify the exact ballot and unit IDs, including changes of code.
function reviewedStatus(s,review,status){
 if(!review||review.date!==s.electionDate||!review.rosterEvidence?.length||review.accepted!==true||
  !Array.isArray(review.unitIds)||!review.unitIds.length||new Set(review.unitIds).size!==review.unitIds.length)return null;
 const units=new Map(s.units.filter(u=>u.unitType==='village').map(u=>[u.id,u]));
 for(const [key,proof] of Object.entries(review.dimensions||{})){
  if(!Object.hasOwn(status,key)||status[key]==='conflict'||!proof.evidence?.length)continue;
  if(proof.state==='na'){
   if(proof.reason&&key==='mapping'&&s.units.every(u=>u.sourceGrain!=='explicit_station_village_mapping'&&!u.stationIds?.length))status[key]='na';
   continue;
  }
  if(proof.state==='conflict'){status[key]='conflict';continue}
  if(!Array.isArray(proof.verifiedIds)||!['partial_verified','recorded'].includes(proof.state))continue;
  const checked=new Set(proof.verifiedIds);
  const n=review.unitIds.filter(id=>checked.has(id)&&units.has(id)).length;
  if(proof.state==='recorded'&&n===review.unitIds.length&&s.units.length===n&&
    !(['parents','sources','mapping'].includes(key)&&status[key]!=='partial_verified')&&
    !(key==='roster'&&s.units.some(u=>!u.sourceCode))&&
    !(key==='boundary'&&s.units.some(u=>!['original','reconstructed'].includes(u.boundaryStatus)))&&
    !(key==='comparison'&&s.units.some(u=>u.comparability!=='verified'))&&
    !(key==='mapping'&&s.units.some(u=>!u.stationIds?.length)))status[key]='recorded';
  else if(n&&status[key]!=='unknown')status[key]='partial_verified';
 }
 return review.unitIds.length;
}
function evaluate(s,total,tasks,errors,review){
 const parent=reconcile(s);
 const applicable=s.units.filter(u=>u.sourceGrain==='explicit_station_village_mapping'||u.stationMappingPRs);
 const stations=applicable.flatMap(u=>u.stationIds||[]);
 const issues=total.issues.filter(i=>i.county===s.county);
 const conflict=parent.issues.some(i=>i.state==='conflict')||s.units.some(u=>u.verification==='conflict')||
  Object.values(s.verification||{}).some(o=>o?.status==='conflict');
 const validation=errors.some(e=>e.file===s.file);
 const pending=parent.issues.length>0;
 const n=s.units.length,combined=s.units.filter(u=>u.unitType==='combined').length,unresolved=s.units.filter(u=>u.unitType==='unresolved').length;
 const missingCodes=s.units.filter(u=>!u.sourceCode).length;
 let state=validation||conflict?'conflict':!n?'missing':combined||unresolved||missingCodes?'partial':'partial_verified';
 const status=all('unknown');
 const source=Object.fromEntries(['nccu','taiwanvotes','cec'].map(k=>[k,s.verification?.[k]?.status||'unchecked']));
 // These legacy shards store archive members in provenance and the derived
 // comparison in a separate ledger. Expose only source access, never upgrade
 // coverage, independence, geometry or task state.
 if(s.year===2022&&s.electionDate==='2022-11-26'&&s.office==='council'&&s.nature==='regular'&&
    s.verification?.status==='source_and_official_town_and_district_reconciled'){
  const family={regional:'T1',plains:'T2',mountain:'T3'}[s.ballot];
  const branch=['63000','64000','65000','66000','67000','68000'].includes(s.countyCode)?'prv':'city';
  const prefix='votedata/votedata/voteData/2022-111年地方公職人員選舉/'+family+'/'+branch+'/';
  const hash=x=>/^[a-f0-9]{64}$/.test(x||'');
  const archiveMemberPins={"T1/prv":{"elbase":"8320dd2af356191191e3eff5c27bceb7219b8432ef439d33e8215ec01f1b56ec","elcand":"af38d1e0ca691d9e353fcfb3e154f0cbe1f178d6e796ce7441ef7cb52d02f1b9","elprof":"e6e22a1aa435b4ee6f31b0704693da6e97177e655a74fd2b7f7f6f6227ce6f64","elctks":"134e4feb6da9d66dab56c3cec2c6b810352f56a65c46bb2aceb06c5d86b1ac94"},"T1/city":{"elbase":"59c702f5384e839a5665c15eaf029efd660ade19924d09f9d4d57b7d917c1eef","elcand":"424fe34e9450796a3a2235ea75f0ff245104a6fa2f586a6bdd269c0e14ba6104","elprof":"47b8eb6371c9c31ecc5a5160482a2a68d57336264e75d9da0b708a96cad04fb4","elctks":"50029fa565af70f40cacd0f7b26ef6e08520c97f50749670d83a84f7f6d4c9a1"},"T2/prv":{"elbase":"23ff2c352fcdfd7024f0c3eeda56d6da2c98cb3027fba460ca547c8ac37254e1","elcand":"d5dc7b0ad7c5bb2b9457e1169c8afbf9c04383bbd7dd3eb771cb73062165c93e","elprof":"bd77dda81fdd9ff0b084c56a4032c26a69156ab8059ba03e9800f5d0bdd70123","elctks":"983f66681e48f30e1d44278f322f674ba0d39d3a47b72b6e160469eba4a1943c"},"T2/city":{"elbase":"fd87beb45b9406deab03446e7b4b2a079c1dc31ee310f384272faefa9a2674f0","elcand":"42cedd03d0943b4340eb69f85747c988be042eeb0321418a932c2d92d6340517","elprof":"887917f6167a20147f8e5fcb05ba8dcdbaad28592dd96951edc92e74fc5a1728","elctks":"d8c508efa808ecb2f79529ea0b34612f11919a1d65f0a0eb11eb5061967ea11c"},"T3/prv":{"elbase":"ca4d0b75424876a61dee226cf94d3d2277e5af22cdde20390369d0fc7e1de4b1","elcand":"231579c3e82e80876f97ca48c9dba024f83691dd0e93f48c06cdc7875fe68a3e","elprof":"7fe6c25428130c1359844b11e326870594eb303d3a1df3fb11e231f7f27b1ba5","elctks":"f24a85e8808a23a4ea2836613b52e6794dafb74d5f428b6d980e1b99932660cb"},"T3/city":{"elbase":"163487ae4d04748de0d00ebe6e5b79f982852d8312f13447a8d2a13724b037bb","elcand":"b323d6713df428b57161e3b1b6799ebf25d679ef9948e8fe4fbb3fa0d7cfbc73","elprof":"d1c45a7ca76da213aa174b33524dc8f789e896dabc22bd1f2333eeb8a608313a","elctks":"a892e9394857c9f8616299da58125b9c3a19a9374971449dbda70323202b0727"}};
  if(family&&!s.verification.cec&&s.provenance?.some(p=>p.delivery==='official_structured_village_as_published'&&
     p.access==='record'&&p.sha256==='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a'&&
     p.url==='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip'&&
     ['elbase','elcand','elprof','elctks'].every(k=>p.members?.some(m=>m.path===prefix+k+'.csv'&&m.sha256===archiveMemberPins[family+'/'+branch]?.[k]))))source.cec='record';
  if(s.verification.nccu==='independent_village_original_unavailable_in_this_run')source.nccu='unavailable';
  if(s.verification.taiwanvotes==='same_cec_derivative_crosscheck'&&
     s.verification.taiwanvotesEvidence==='reports/research-handoffs/20261222-2022-council-aliases-next/council22-taiwanvotes-evidence.json'){
   const evidence=require('../reports/research-handoffs/20261222-2022-council-aliases-next/council22-taiwanvotes-evidence.json');
   const row=evidence.files[s.ballot+'-'+s.countyCode];
   if(row&&hash(row.sha256)&&row.url?.startsWith('https://www.taiwanvotes.tw/data/csv/')&&evidence.numericDifferences===0&&
      row.literal+row.matchesAfterVillageGlyphTranscription===s.units.reduce((n,u)=>n+u.votes.length,0))
    source.taiwanvotes='same_cec_derivative_crosscheck';
  }
 }

 const hasEvidence=s.provenance?.some(f=>f.url&&(f.sha256||f.file));
 status.votes=status.statistics=validation?'conflict':!n?'missing':combined||unresolved?'partial':'partial_verified';
 const partialStatistics=s.units.filter(u=>u.statisticsCoverage==='partial_original');
 if(partialStatistics.length&&!validation)status.statistics='partial';

 status.roster=missingCodes||combined||unresolved?'partial':'unknown';
 status.parents=conflict?'conflict':pending||!parent.checks?'unknown':'partial_verified';
 status.mapping=stations.length?parent.issues.some(i=>i.field==='duplicate_station')?'conflict':
  parent.issues.some(i=>i.field==='station_mapping_evidence')?'unknown':'partial_verified':'unknown';
 status.sources=conflict?'conflict':hasEvidence?'partial_verified':'unknown';
 status.conflicts=validation||conflict?'conflict':'unknown';
 const expectedVillages=reviewedStatus(s,review,status);
 if(partialStatistics.length&&status.statistics!=='conflict')status.statistics='partial';
 if(Object.values(status).includes('conflict'))state='conflict';
 else if(expectedVillages&&Object.values(status).every(v=>v==='recorded'||v==='na'))state='recorded';
 else if(expectedVillages&&expectedVillages!==n)state='partial';
 if(s.coverage?.status==='partial'&&/^(?:yl873|hc811)_(plains|mountain)_verified_partial_villages$/.test(s.coverageScope||'')&&state!=='conflict'){
  state='partial';
  status.votes=status.statistics='partial_verified';
  status.roster='partial';
  status.mapping='partial_verified';
  for(const t of tasks)if(!t.fields.includes('remaining_village_scope'))t.fields.push('remaining_village_scope');
 }
 if(validation||conflict)errors.push({file:s.file,issues:parent.issues,reason:'data conflict'});
 // The newly admitted Changhua whole groups can share the printed town name
 // with an older source-coded parent. A gap belongs to its original unit's
 // exact townCode, never every parent with that display name.
 const exactChanghuaParents=s.year===2026&&s.electionDate==='2026-11-28'&&s.office==='council'&&s.nature==='regular'&&s.countyCode==='10007'&&['plains','mountain'].includes(s.ballot)&&s.acceptance?.fifteenWholeGroupEvidence==='reports/research-handoffs/20270101-changhua-783-fifteen-whole-groups/proof.json';
 const townByUnit=exactChanghuaParents?new Map(s.units.map(u=>[u.id,u.townCode])):null;
 if(townByUnit){const taskCodes=new Set(tasks.map(t=>t.townCode));if(townByUnit.size!==s.units.length||issues.some(i=>!townByUnit.has(i.unitId)||!taskCodes.has(townByUnit.get(i.unitId))))throw Error('Changhua exact village-gap parent identity mismatch');}
 for(const t of tasks){
  if(!t.fields.includes('election_date_roster'))t.fields.push('election_date_roster','historical_divisions','station_mapping_review');
  if(t.townCode.startsWith('source:'))t.fields.push('official_town_code');
  const local=issues.filter(i=>townByUnit?townByUnit.get(i.unitId)===t.townCode:i.town===t.town);
  if(local.length)t.unitGaps=local.map(i=>[i.unitId,i.name,i.fields]);
  const missing=[...new Set(s.units.filter(u=>u.townCode===t.townCode&&u.statisticsCoverage==='partial_original').flatMap(u=>u.missingStatisticsFields))];
  for(const k of missing)t.fields.push('village_statistics:'+k);
  if(pending)t.fields.push('parent_reconciliation');
  if(conflict||validation)t.fields.push('conflict_review');
 }
 return {date:s.electionDate,county:s.county,countyCode:s.countyCode,file:s.file,state,status,source,
  units:n,combined,unresolved,cells:s.units.reduce((a,u)=>a+u.votes.length,0),missingCodes,
  matched:n-issues.filter(i=>!i.fields.includes('official_village_code')&&!i.fields.some(k=>k.startsWith('village_statistics:'))).length,
  ...(partialStatistics.length?{partialStatisticsUnits:partialStatistics.length,missingStatisticsCells:partialStatistics.reduce((n,u)=>n+u.missingStatisticsFields.length,0),knownStatisticsCells:s.units.reduce((n,u)=>n+Object.values(u.statistics).filter(Number.isSafeInteger).length,0)}:{}),
  stations:stations.length,checks:parent.checks,parentIssues:parent.issues,
  ...(parent.versions?.length?{parentReconciliationVersions:parent.versions}:{}),
  expectedVillages,exactBoundaries:status.boundary==='recorded'?n:0,comparable:status.comparison==='recorded'?n:0};
}
function catalog(matrix,by,recorded){
 const regular=[],special=[],discovery=[],seen=new Set();
 for(const [office,group] of Object.entries(matrix.offices)){
  for(const row of group.rows)for(const cell of row.years){
   const year=cell.year;
   // Matrix aliases are cycle labels, not proof of a village's historical identity.
   const region=row.county;
   const options=region.split('／');
   const preMerge2008={'10019':'原台中市','10006':'原台中县','10021':'原台南市','10011':'原台南县','64000':'原高雄市','10012':'原高雄县'};
   // Match pre-merger data to historical matrix geography; this does not change the election-day record.
   const matrixCounty=r=>r.year<2010&&preMerge2008[r.countyCode]?preMerge2008[r.countyCode]:r.county;
   const matches=recorded.filter(r=>r.office===office&&(r.year===year||office==='mayor'&&year===1994&&r.year===1993&&r.date==='1993-11-27'&&r.ballot==='regional'||office==='mayor'&&[1998,2002].includes(year)&&r.year===year-1||['mayor','council'].includes(office)&&year===2006&&r.year===2005&&r.date==='2005-12-03'||['mayor','council'].includes(office)&&year===2010&&r.year===2009&&r.date==='2009-12-05')&&options.includes(matrixCounty(r)));
   if(matches.length){
    for(const m of matches){regular.push(m.year===year?m:{...m,cycle:year});seen.add(m.id)}
    continue;
   }
   const state=cell.status==='na'?'na':cell.status==='error'?'error':cell.status==='unknown'?'unknown':'missing';
   const id=['village-scope',office,year,region].join(':');
   const scope={id,year,office,county:region,ballot:'scope',state,status:all(state==='missing'?'unknown':state),expectedVillages:null};
   if(state==='missing')scope.status.votes=scope.status.statistics='missing';
   regular.push(scope);
   if(state!=='na')discovery.push({id,office,cycle:year,countyScope:region,state,fields:['polling_date','applicable_ballots','election_date_roster','original_returns','statistics','boundary','mapping']});
  }
 }
 for(const r of recorded)if(!seen.has(r.id))throw Error('未匹配核心场次 '+r.id);
 for(const c of by.contests){
  if(c.date<'1987-07-15')continue;
  const id='village:'+c.id;
  special.push({id,office:c.office,year:Number(c.date.slice(0,4)),date:c.date,county:c.county,district:c.district,
   ballot:c.electorate||'scope',state:'missing',status:{...all('unknown'),votes:'missing',statistics:'missing'},expectedVillages:null});
 }
 if(new Set([...regular,...special].map(r=>r.id)).size!==regular.length+special.length)throw Error('重复场次');
 return {regular,special,discovery};
}
function admittedEarlyRegionalScope(s){
 if(s.coverageScope==='early_legislative_official_checked_towns')return true;
 if(s.coverageScope==='matsu1995_1998_official_station_scope_corrected'){
  if(![1995,1998].includes(s.year)||s.electionDate!==({1995:'1995-12-02',1998:'1998-12-05'})[s.year]||s.office!=='legislative'||s.ballot!=='regional'||s.nature!=='regular'||s.countyCode!=='09007'||s.county!=='连江县')return false;
  const verified=reconcile(s);return verified.checks===({1995:155,1998:151})[s.year]&&verified.issues.length===0;
 }
 if(s.coverageScope!=='matsu2001_official_station_scope_corrected'||s.year!==2001||s.electionDate!=='2001-12-01'||s.office!=='legislative'||s.ballot!=='regional'||s.nature!=='regular'||s.countyCode!=='09007'||s.county!=='连江县')return false;
 const verified=reconcile(s);
 return verified.checks===214&&verified.issues.length===0;
}
function publish(read,save,report,tasks,recorded,summary){
 const by=read('assets/history-by-elections.json');
 for(const file of ['reports/provincial-council-by-election-completeness.json','sources/history-expansion/national-assembly-by-elections-staging.json']){
  const archive=read(file);
  for(const c of archive.records)by.contests.push({...c,office:archive.office,id:[archive.office,c.date,c.county,c.district].join(':'),county:c.county||'跨县市',electorate:c.district==='平地少数民族南区'?'plains':'scope'});
 }
 const {regular,special,discovery}=catalog(read('reports/data-completeness.matrix.json'),by,recorded);
 // The pre-2008 legislature used no separate party ballot; both indigenous ballots retain village gaps.
 for(const r of recorded.filter(r=>r.year===2004&&r.office==='legislative'&&r.ballot==='regional')){
  for(const ballot of ['plains','mountain']){
   if(recorded.some(x=>x.year===2004&&x.office==='legislative'&&x.countyCode===r.countyCode&&x.ballot===ballot))continue;
   const id='2004-legislative-'+ballot+':'+r.countyCode;
   regular.push({id,year:2004,date:'2004-12-11',office:'legislative',county:r.county,countyCode:r.countyCode,ballot,state:'missing',expectedVillages:null,status:{...all('unknown'),votes:'missing',statistics:'missing'}});
   tasks.push({id:'village:'+id,year:2004,office:'legislative',ballot,county:r.county,state:'pending',fields:['original_returns','village_statistics','election_date_roster','boundary','mapping']});
  }
  if(r.countyCode==='10002'){
   const shard=read(r.file);
   if(shard.coverageScope!=='yl2004_regional_five_towns_verified_partial'||shard.coverage?.excludedOriginalUnits!==144||shard.coverage?.remainingTowns?.length!==7)throw Error('宜兰2004部分原票表范围不符');
   r.state='partial';r.status.votes=r.status.statistics='partial_verified';
   for(const town of shard.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+town,year:2004,office:'legislative',ballot:'regional',county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
 }

 // Regional 1996 assembly rows must not erase discovery for national indigenous ballots.
 for(const r of recorded.filter(r=>r.year===1996&&r.office==='national-assembly'&&r.ballot==='regional')){
  for(const ballot of ['plains','mountain']){
   if(recorded.some(x=>x.year===1996&&x.office==='national-assembly'&&x.countyCode===r.countyCode&&x.ballot===ballot))continue;
   const id='1996-national-assembly-'+ballot+':'+r.countyCode;
   regular.push({id,year:1996,date:r.date,office:r.office,county:r.county,countyCode:r.countyCode,ballot,state:'unknown',expectedVillages:null,status:all('unknown')});
   tasks.push({id:'village:'+id,year:1996,office:r.office,ballot,county:r.county,state:'pending',fields:['applicable_ballot_scope','original_returns','village_statistics','election_date_roster','boundary']});
  }
 }
 for(const r of recorded.filter(x=>x.year===2004&&x.office==='legislative'&&['plains','mountain'].includes(x.ballot)&&['10013','10010'].includes(x.countyCode))){
  const s=read(r.file);if(s.coverageScope!==(r.countyCode==='10013'?'pingtung':'chiayi')+'2004_indigenous_checked_printed_towns')throw Error('2004少数民族民代村里来源范围错误');
  r.state='partial';r.status.votes=r.status.statistics='partial_verified';
  for(const town of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
 }
 for(const r of recorded.filter(r=>r.year===1994&&r.office==='township'&&r.ballot==='regional')){
  const s=read(r.file),reviewed=reconcile(s);if(s.coverageScope!=='lanyu1994_contemporary_printed_village_returns'||s.countyCode!=='10014'||s.electionDate!=='1994-01-29'||reviewed.checks!==25||reviewed.issues.length||s.coverage?.status!=='partial'||s.coverage.remainingTowns.length!==15)throw Error('1994兰屿乡长原报范围错误');
  r.state='partial';r.status.votes=r.status.statistics='partial_verified';
  for(const town of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
 }
 for(const r of recorded.filter(r=>r.year===1994&&r.office==='council'&&r.ballot==='mountain'&&r.countyCode==='10014')){
  const s=read(r.file),reviewed=reconcile(s);if(s.coverageScope!=='lanyu1994_council_d14_contemporary_partial_villages'||reviewed.checks!==27||reviewed.issues.length||s.coverage?.status!=='partial')throw Error('1994兰屿山地议员原报范围错误');
  r.state='partial';r.status.votes=r.status.statistics=r.status.parents='partial_verified';
  for(const town of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:14:'+town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  for(const district of s.coverage.remainingDistricts)tasks.push({id:'village:'+r.id+':remaining-district:'+district,year:r.year,office:r.office,ballot:r.ballot,county:r.county,district:String(district),state:'pending',fields:['original_returns','village_statistics','election_date_roster','boundary','mapping'],dataFile:r.file});
  for(const ballot of s.coverage.remainingBallots){
   if(recorded.some(x=>x.year===1994&&x.office==='council'&&x.countyCode==='10014'&&x.ballot===ballot))continue;
   const id='1994-council-'+ballot+':10014';
   regular.push({id,year:r.year,date:r.date,office:r.office,county:r.county,countyCode:r.countyCode,ballot,state:'missing',expectedVillages:null,status:{...all('unknown'),votes:'missing',statistics:'missing'}});
   tasks.push({id:'village:'+id,year:r.year,office:r.office,ballot,county:r.county,state:'pending',fields:['original_returns','village_statistics','election_date_roster','boundary','mapping']});
  }
 }
 for(const r of recorded.filter(r=>r.year===1998&&r.office==='township'&&r.ballot==='regional')){
  const s=read(r.file);if(s.coverageScope!=='township1998_nccu_checked_towns'){
   if(s.coverageScope!=='matsu1998_nccu_official_station_scope'||s.year!==1998||s.electionDate!=='1998-01-24'||s.office!=='township'||s.ballot!=='regional'||s.nature!=='regular'||s.countyCode!=='09007'||s.county!=='连江县')throw Error('1998乡镇市长原表范围错误');
   const reviewed=reconcile(s);if(reviewed.checks!==93||reviewed.issues.length||s.coverage.status!=='partial'||JSON.stringify(s.coverage.remainingTowns)!==JSON.stringify(['北竿乡','莒光乡']))throw Error('1998马祖乡长原表范围错误');
  }
  if(s.coverage.status==='partial'){
   r.state='partial';r.status.votes=r.status.statistics='partial_verified';
   for(const town of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
 }
 for(const r of recorded.filter(r=>[2002,2005].includes(r.year)&&r.office==='township'&&r.ballot==='regional')){
  const s=read(r.file);if(s.coverageScope!=='early_township_official_checked_towns'&&!(s.coverageScope==='matsu2002_official_station_scope_corrected'&&s.year===2002&&s.countyCode==='09007'&&s.electionDate==='2002-01-26'&&reconcile(s).checks===179&&reconcile(s).issues.length===0))throw Error('早期乡镇市长村里来源范围错误');
  if(s.coverage.status==='partial'){
   r.state='partial';r.status.votes=r.status.statistics='partial_verified';
   for(const town of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
 }
 for(const r of recorded.filter(r=>r.year===1998&&r.office==='council')){
  const s=read(r.file);if(s.electionDate!=='1998-01-24'||s.coverageScope!=='council1998_nccu_checked_towns')continue;
  if(s.coverage.status==='partial'){
   r.state='partial';r.status.votes='partial_verified';r.status.statistics=r.partialStatisticsUnits?'partial':'partial_verified';
   for(const t of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+t.district+':'+t.town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town:t.town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
 }
 for(const r of recorded.filter(x=>x.year===1998&&x.office==='council'&&x.ballot==='regional'&&x.date==='1998-01-24')){
  const c=read('assets/history-local-1998.json').contests;
  for(const ballot of ['plains','mountain']){
   if(!c.some(x=>x.election_id==='1998-council'&&x.election_date==='1998-01-24'&&x.county_name===r.county&&x.electorate===ballot)||recorded.some(x=>x.year===1998&&x.office==='council'&&x.countyCode===r.countyCode&&x.ballot===ballot))continue;
   const id='1998-council-'+ballot+':'+r.countyCode;
   regular.push({id,year:1998,date:r.date,office:r.office,county:r.county,countyCode:r.countyCode,ballot,state:'missing',expectedVillages:null,status:{...all('unknown'),votes:'missing',statistics:'missing'}});
   tasks.push({id:'village:'+id,year:1998,office:r.office,ballot,county:r.county,state:'pending',fields:['original_returns','village_statistics','election_date_roster','boundary','mapping']});
  }
 }
 for(const r of recorded.filter(r=>r.year===2002&&r.office==='council')){
  const s=read(r.file);if(s.electionDate!=='2002-01-26'||s.coverageScope!=='council2002_checked_towns')continue;
  if(s.coverage.status==='partial'){
   r.state='partial';r.status.votes='partial_verified';r.status.statistics=r.partialStatisticsUnits?'partial':'partial_verified';
   for(const t of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+t.district+':'+t.town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town:t.town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
 }
 const c2002=read('assets/history-local-2002.json').contests.filter(x=>x.election_id==='2002-council'&&x.election_date==='2002-01-26');
 const county2002=Object.fromEntries(recorded.filter(x=>x.year===2002&&x.office==='council'&&x.date==='2002-01-26').map(x=>[x.county,x.countyCode]));county2002['连江县']='09007';
 for(const q of c2002){
  const ballot=q.electorate,co=county2002[q.county_name];if(!co||!['regional','plains','mountain'].includes(ballot))throw Error('2002正式县市或票种范围无法识别');
  const id='2002-council-'+ballot+':'+co;
  if(regular.some(x=>x.id===id)||recorded.some(x=>x.id===id))continue;
  regular.push({id,year:2002,date:'2002-01-26',office:'council',county:q.county_name,countyCode:co,ballot,state:'missing',expectedVillages:null,status:{...all('unknown'),votes:'missing',statistics:'missing'}});
  tasks.push({id:'village:'+id,year:2002,office:'council',ballot,county:q.county_name,state:'pending',fields:['original_returns','village_statistics','election_date_roster','boundary','mapping']});
 }
 for(const r of recorded.filter(r=>r.year===2005&&r.office==='council')){
  const s=read(r.file);if(s.electionDate!=='2005-12-03'||!['council2005_official_checked_towns','council2005_indigenous_nccu_checked_towns'].includes(s.coverageScope))continue;
  if(s.coverage.status==='partial'){
   r.state='partial';r.status.votes='partial_verified';r.status.statistics=r.partialStatisticsUnits?'partial':'partial_verified';
   for(const t of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+t.district+':'+t.town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town:t.town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
 }
 for(const r of recorded.filter(x=>x.year===2005&&x.office==='council'&&x.ballot==='regional'&&x.date==='2005-12-03')){
  const c=read('assets/history-local-2005.json').contests;
  for(const ballot of ['plains','mountain']){
   if(!c.some(x=>x.election_id==='2005-council'&&x.election_date==='2005-12-03'&&x.county_name===r.county&&x.electorate===ballot)||recorded.some(x=>x.year===2005&&x.office==='council'&&x.countyCode===r.countyCode&&x.ballot===ballot))continue;
   const id='2005-council-'+ballot+':'+r.countyCode;
   regular.push({id,year:2005,date:r.date,office:r.office,county:r.county,countyCode:r.countyCode,ballot,state:'missing',expectedVillages:null,status:{...all('unknown'),votes:'missing',statistics:'missing'}});
   tasks.push({id:'village:'+id,year:2005,office:r.office,ballot,county:r.county,state:'pending',fields:['original_returns','village_statistics','election_date_roster','boundary','mapping']});
  }
 }
 for(const r of recorded.filter(r=>r.year===1992&&r.office==='legislative'&&r.ballot==='regional')){
  const s=read(r.file);
  if(s.coverageScope==='matsu1992_contemporary_village_group_returns'){
   const verified=reconcile(s),scope=read('reports/research-handoffs/20261225-matsu1992-village-returns.json').sourceReplay;
   if(s.countyCode!=='09007'||s.county!=='连江县'||s.electionDate!=='1992-12-19'||s.nature!=='regular'||s.units.length!==13||r.partialStatisticsUnits!==13||r.missingStatisticsCells!==39||verified.checks!==54||verified.issues.some(i=>i.state!=='unknown')||JSON.stringify(scope.countyMixedBallots.mountain)!=='[3,2,2,0]')throw Error('1992马祖同期原组范围核验不符');
   r.state='partial';r.status.votes='partial_verified';r.status.statistics='partial';r.status.parents='partial_verified';
   // Whole-island or whole-township reporting scopes remain intact; keep village-scope followup on the two affected town rows.
   for(const t of tasks.filter(x=>x.dataFile===r.file&&['莒光乡','东引乡'].includes(x.town)))if(!t.fields.includes('remaining_village_scope'))t.fields.push('remaining_village_scope');
   // Mountain ballot exists; plains village applicability is not established. Never label an unproved ballot missing or split the regional totals.
   for(const ballot of ['plains','mountain']){
     const id=r.year+'-legislative-'+ballot+':'+r.countyCode;if(regular.some(x=>x.id===id)||recorded.some(x=>x.id===id))continue;
     const state=ballot==='mountain'?'missing':'unknown';
     regular.push({id,year:r.year,date:r.date,office:r.office,county:r.county,countyCode:r.countyCode,ballot,state,expectedVillages:null,status:ballot==='mountain'?{...all('unknown'),votes:'missing',statistics:'missing'}:all('unknown')});
     tasks.push({id:'village:'+id,year:r.year,office:r.office,ballot,county:r.county,state:'pending',fields:ballot==='mountain'?['original_returns','village_statistics','election_date_roster','boundary','mapping']:['applicable_ballot_scope']});
   }
   continue;
  }
  if(s.coverageScope!=='legislative1992_tv_nccu_checked_towns')throw Error('1992区域民代原表范围错误');
  if(s.coverage.status==='partial'){
   r.state='partial';r.status.votes='partial_verified';
   for(const t of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+t.district+':'+t.town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town:t.town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
  for(const ballot of ['plains','mountain']){
   if(recorded.some(x=>x.year===r.year&&x.office==='legislative'&&x.countyCode===r.countyCode&&x.ballot===ballot))continue;
   const id=r.year+'-legislative-'+ballot+':'+r.countyCode;
   regular.push({id,year:r.year,date:r.date,office:r.office,county:r.county,countyCode:r.countyCode,ballot,state:'missing',expectedVillages:null,status:{...all('unknown'),votes:'missing',statistics:'missing'}});
   tasks.push({id:'village:'+id,year:r.year,office:r.office,ballot,county:r.county,state:'pending',fields:['original_returns','village_statistics','election_date_roster','boundary','mapping']});
  }
 }
 for(const r of recorded.filter(r=>[1995,1998,2001].includes(r.year)&&r.office==='legislative'&&r.ballot==='regional')){
  const s=read(r.file);if(!admittedEarlyRegionalScope(s))throw Error('早期区域民代村里来源范围错误');
  if(s.coverage.status==='partial'){
   r.state='partial';r.status.votes=r.status.statistics='partial_verified';
   for(const town of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
  for(const ballot of ['plains','mountain']){
   if(recorded.some(x=>x.year===r.year&&x.office==='legislative'&&x.countyCode===r.countyCode&&x.ballot===ballot))continue;
   const id=r.year+'-legislative-'+ballot+':'+r.countyCode;
   regular.push({id,year:r.year,date:r.date,office:'legislative',county:r.county,countyCode:r.countyCode,ballot,state:'missing',expectedVillages:null,status:{...all('unknown'),votes:'missing',statistics:'missing'}});
   tasks.push({id:'village:'+id,year:r.year,office:'legislative',ballot,county:r.county,state:'pending',fields:['original_returns','village_statistics','election_date_roster','boundary','mapping']});
  }
 }
 for(const r of recorded.filter(r=>[1994,1998,2002,2006].includes(r.year)&&r.office==='mayor')){
  const s=read(r.file);if(s.coverageScope!=='early_city_mayor_official_checked_towns'&&!(s.year===2006&&s.countyCode==='64000'&&s.coverageScope==='kaohsiung2006_initial_printed_village_return'&&s.coverage.status==='partial'&&s.coverage.heldOriginalUnits===2&&reconcile(s).issues.length===0))throw Error('早期直辖市长范围口径错误');
  if(s.coverage.status==='partial'){
   r.state='partial';r.status.votes=r.status.statistics='partial_verified';
   for(const town of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
 }
 for(const r of recorded.filter(r=>r.year===1993&&r.office==='mayor'&&r.countyCode!=='09007')){
  const s=read(r.file);if(s.coverageScope!=='mayor1993_nccu_direct_checked_towns'||reconcile(s).issues.length)throw Error('1993县市长原表范围校验失败');
  if(s.coverage.status==='partial'){
   r.state='partial';r.status.votes=r.status.statistics='partial_verified';
   for(const town of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
 }
 for(const r of recorded.filter(r=>[1997,2001].includes(r.year)&&r.office==='mayor')){
  const s=read(r.file);if(s.coverageScope!=='early_mayor_nccu_checked_towns'&&!(s.coverageScope==='matsu1997_2001_mayor_station_scope_corrected'&&s.countyCode==='09007'&&reconcile(s).issues.length===0))throw Error('早期县市长范围口径错误');
  if(s.coverage.status==='partial'){
   r.state='partial';r.status.votes=r.status.statistics='partial_verified';
   for(const town of s.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+town,year:r.year,office:r.office,ballot:r.ballot,county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
 }
 for(const r of recorded.filter(r=>r.year===1996&&r.office==='president'&&r.countyCode==='10011')){
  const s=read(r.file);if(s.coverageScope!=='tn1996_one_original_unit_conflict'||s.coverage?.excludedOriginalUnits!==1)throw Error('1996台南原件冲突隔离范围不符');
  r.state='partial';r.status.votes=r.status.statistics='partial_verified';
  tasks.push({id:'village:'+r.id+':held-xingan-0011',year:1996,office:'president',ballot:'regional',county:r.county,town:'新营市',state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
 }

 const notices=[
  [2012,'连江县','lienchiang',8],[2024,'连江县','lienchiang',10],
  [2024,'金门县','kinmen',95],[2024,'澎湖县','penghu',120]
 ];
 for(const [year,county,name,size] of notices){
  const file='assets/village-precincts/'+year+'-'+name+'-notice.json',notice=read(file);
  if(notice.rows.length!==size||!notice.date.startsWith(year+'-'))throw Error('设所资料年份或数量不符 '+file);
  for(const r of regular.filter(r=>r.year===year&&r.county===county&&['president','legislative'].includes(r.office))){
   if(r.date&&r.date!==notice.date)throw Error('投票日不符 '+r.id);
   r.noticeFile=file;r.noticeStations=size;
   if(!r.file&&r.state==='missing'){
    r.date=notice.date;r.state='partial';r.status.mapping='partial_verified';
    const pending=discovery.find(t=>t.id===r.id);
    if(pending){
     pending.noticeFile=file;pending.state=r.state;pending.date=notice.date;
     pending.fields=pending.fields.filter(f=>f!=='polling_date'&&f!=='mapping');
     pending.fields.push('ballot_specific_station_mapping');
    }
   }
  }
  for(const task of tasks)if(task.county===county&&task.year===year&&['president','legislative'].includes(task.office))task.noticeFile=file;
 }
 require('./by-election-printed-village-audit.cjs').applyAll(read,by,special);
 require('./by-election-database-village-audit.cjs').applyAll(read,by,special);
 require('./by-election-chiayi-2006-workbook-audit.cjs').apply(read,by,special);
 require("./by-election-lanyu-village-audit.cjs").apply(read,by,special);
 require('./by-election-fuxing-2023-village-audit.cjs').apply(read,by,special);
 require('./by-election-kaohsiung-2020-village-audit.cjs').apply(read,by,special);
 require('./by-election-wuqiu-heping-scope.cjs').apply(read,by,special);
 require("./by-election-dawu-village-audit.cjs").apply(read,by,special);
 require("./by-election-hengchun-village-audit.cjs").apply(read,by,special);
 require("./by-election-kanding-village-audit.cjs").apply(read,by,special);
 require("./by-election-baisha-2020-village-audit.cjs").apply(read,by,special);
 require("./by-election-four-village-audit.cjs").apply(read,by,special);
 require("./by-election-yilan-hsinchu-village-audit.cjs").apply(read,by,special);
 require("./by-election-taichung-mailiao-caotun-audit.cjs").apply(read,by,special);
 require("./by-election-beidou-fuli-xinpi-audit.cjs").apply(read,by,special);
 require("./by-election-taichung-d5-2019-audit.cjs").apply(read,by,special);
 require('./by-election-zhongli-2010-village-audit.cjs').apply(read,by,special);
 require('./by-election-jan2010-village-audit.cjs').apply(read,by,special);
 require('./by-election-taitung-2010-village-audit.cjs').apply(read,by,special);
 require('./by-election-daan-2009-village-audit.cjs').apply(read,by,special);
 require('./by-election-village-scope-audit.cjs').apply(read,by,special);
 require('./by-election-village-scope-audit.cjs').applyTaipei2019(read,by,special);
 require('./by-election-march-2011-scope-audit.cjs').apply(read,by,special);
 require('./by-election-tainan-2011-roster-audit.cjs').apply(read,special);
 const byTasks=special.map(({status,...s})=>{
  const satisfied=[...(s.verifiedVillageReturns?.fields||[]),...(s.verifiedActualScope?.fields||[]),...(s.verifiedElectionRoster?.fields||[])];
  return {...s,fields:['actual_scope','election_date_roster','original_returns','statistics','boundary','mapping'].filter(f=>!satisfied.includes(f))};
 });
 const sum=k=>recorded.reduce((n,r)=>n+(r[k]??0),0);
 // A regional council shard cannot cover either reserved electorate.
 const council=read('assets/history-2026.json').contests.filter(c=>c.election_id==='2026-council');
 const regional=recorded.filter(r=>r.office==='council'&&r.year===2026&&r.ballot==='regional');
 for(const r of regional){
  const ballots=new Set(council.filter(c=>c.county_name===r.county).map(c=>c.electorate));
  for(const ballot of ballots){
   if(recorded.some(x=>x.office===r.office&&x.year===r.year&&x.county===r.county&&x.ballot===ballot))continue;
   const id='2026-council-'+ballot+':'+r.countyCode;
   regular.push({id,year:r.year,date:r.date,office:r.office,county:r.county,countyCode:r.countyCode,
    ballot,state:'missing',expectedVillages:null,status:{...all('unknown'),votes:'missing',statistics:'missing'}});
   tasks.push({id:'village:'+id,year:r.year,office:r.office,ballot,county:r.county,state:'pending',
    fields:['ballot_specific_station_mapping','combined_units','village_returns','village_statistics','historical_divisions','boundary']});
  }
 }
 // Station-grain archives are supplemental: links do not mark village returns or mapping complete.
 const stationIntake=require('./council-precinct-intake-audit.cjs').audit(read);
 for(const r of regular){
  if(r.year!==2026||r.office!=='council')continue;
  const g=stationIntake.groups[r.countyCode+':'+r.ballot];
  if(!g)continue;
  r.precinctFile=g.file;r.precinctStationRows=g.stationRows;r.precinctVoteCells=g.voteCells;
  r.precinctCoverage=g.coverage;r.precinctGrain='station_ballot_not_village';
 }
 report.councilPrecinctIntake=stationIntake;
 const indigenousIntake=require('./indigenous-station-intake.cjs').audit(read);
 for(const r of regular){
  if(r.year!==2026||r.office!=='council'||!['plains','mountain'].includes(r.ballot))continue;
  const g=indigenousIntake.groups[r.countyCode+':'+r.ballot];if(!g)continue;
  if(r.precinctFile)throw Error('少数民族逐所资料重复接线 '+r.id);
  r.precinctFile=g.file;r.precinctStationRows=g.stationRows;r.precinctVoteCells=g.voteCells;
  r.precinctCoverage=g.coverage;r.precinctGrain='station_ballot_not_village';
 }
 report.indigenousStationIntake=indigenousIntake;
 summary.push('','## 2026五县市少数民族议员逐所原始票表','','逐所票格 '+indigenousIntake.voteCells+'，所×票种 '+indigenousIntake.stationRows+'，四项统计 '+indigenousIntake.statisticsFields+'；11选区，228条跨村里原印所行不分配。与原印合报层分开，未新增村里票、映射或准确边界。','','[逐所验收清单](../'+indigenousIntake.file+')');
 const mayorIntake=require('./mayor-five-city-precinct-audit.cjs').audit(read);
 for(const r of regular){
  if(r.year!==2026||r.office!=='mayor'||r.ballot!=='regional')continue;
  const g=mayorIntake.groups[r.countyCode];if(!g)continue;
  r.precinctFile=g.file;r.precinctStationRows=g.stationRows;r.precinctVoteCells=g.voteCells;
  r.precinctCoverage=g.coverage;r.precinctGrain='station_ballot_not_village';
 }
 report.mayorPrecinctIntake=mayorIntake;
 const miaoliExecutive=require('./miaoli-executive-precinct-audit.cjs').audit(read);
 for(const r of regular){
  if(r.year!==2026||r.ballot!=='regional'||r.countyCode!=='10005')continue;
  const g=miaoliExecutive.groups[r.office];if(!g)continue;
  if(r.precinctFile)throw Error('苗栗逐所资料重复接线 '+r.id);
  r.precinctFile=g.file;r.precinctStationRows=g.stationRows;r.precinctVoteCells=g.voteCells;
  r.precinctCoverage='all_stations_in_county_ballot';r.precinctGrain='station_ballot_not_village';
 }
 report.miaoliExecutivePrecinctIntake=miaoliExecutive;
 summary.push('','## 2026苗栗县长及乡镇市长逐所原始票表','',
  '逐所候选票格 '+miaoliExecutive.voteCells+'，所×票种 '+miaoliExecutive.stationRows+'，四项统计 '+miaoliExecutive.statisticsFields+'；与现有村里票表对账，不改变村里映射或准确边界。','',
  '[逐所验收清单](../'+miaoliExecutive.file+')');
 const kinmen=require('./kinmen-precinct-audit.cjs').audit(read);
 for(const r of regular){
  if(r.year!==2026||r.ballot!=='regional'||r.countyCode!=='09020')continue;
  const g=kinmen.groups[r.office];if(!g)continue;
  if(r.precinctFile)throw Error('金门逐所资料重复接线 '+r.id);
  r.precinctFile=g.file;r.precinctStationRows=g.stationRows;r.precinctVoteCells=g.voteCells;
  r.precinctCoverage='all_stations_in_county_ballot';r.precinctGrain='station_ballot_not_village';
 }
 report.kinmenLocalPrecinctIntake=kinmen;
 summary.push('','## 2026金门三类地方选举逐所原始票表','','逐所票格 '+kinmen.voteCells+'，所×票种 '+kinmen.stationRows+'，四项统计 '+kinmen.statisticsFields+'；不改变村里票表、法定映射或准确边界。','','[逐所验收清单](../'+kinmen.file+')');
 const changhua=require('./changhua-executive-precinct-audit.cjs').audit(read);
 for(const r of regular){
  if(r.year!==2026||r.ballot!=='regional'||r.countyCode!=='10007')continue;
  const g=changhua.groups[r.office];if(!g)continue;
  if(r.precinctFile)throw Error('彰化逐所资料重复接线 '+r.id);
  r.precinctFile=g.file;r.precinctStationRows=g.stationRows;r.precinctVoteCells=g.voteCells;
  r.precinctCoverage='all_stations_in_county_ballot';r.precinctGrain='station_ballot_not_village';
 }
 report.changhuaExecutivePrecinctIntake=changhua;
 summary.push('','## 2026彰化县长及乡镇市长逐所原始票表','','逐所票格 '+changhua.voteCells+'，所×票种 '+changhua.stationRows+'，四项统计 '+changhua.statisticsFields+'；716所的两票种选举人数不同，分别保存。不改变村里票表、法定映射或准确边界。','','[逐所验收清单](../'+changhua.file+')');
 const yunlinRegional=require('./yunlin-precinct-audit.cjs').audit(read);
 for(const r of regular){
  if(r.year!==2026||r.ballot!=='regional'||r.countyCode!=='10009')continue;
  const g=yunlinRegional.groups[r.office];if(!g)continue;
  if(r.precinctFile)throw Error('云林逐所资料重复接线 '+r.id);
  r.precinctFile=g.file;r.precinctStationRows=g.stationRows;r.precinctVoteCells=g.voteCells;
  r.precinctCoverage='all_stations_in_county_ballot';r.precinctGrain='station_ballot_not_village';
 }
 report.yunlinRegionalPrecinctIntake=yunlinRegional;
 summary.push('','## 2026云林县长、乡镇市长及区域议员逐所原始票表','','逐所票格 '+yunlinRegional.voteCells+'，所×票种 '+yunlinRegional.stationRows+'，四项统计 '+yunlinRegional.statisticsFields+'；335所县长与乡镇市长分母不同，按票种保存。议员第7/8区另以少数民族逐所档案发布，原印合报不重导，不新增村里票、映射或准确边界。','','[逐所验收清单](../'+yunlinRegional.file+')');
 const originalPrinted=require('./council-reporting-unit-audit.cjs').audit(read);
 const extension=require('./council-reporting-extension-audit.cjs').audit(read,originalPrinted);
 const priorPrinted={...originalPrinted,groups:{...originalPrinted.groups,...extension.groups},extensionFile:extension.file,extensionHeldMappedOverlap:extension.heldMappedOverlap,extensionControlStationRows:extension.controlStationRows};
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial','samePriorPartial','heldRows'])priorPrinted[k]=originalPrinted[k]+extension[k];
 const multi=require('./council-reporting-multicontest-audit.cjs').audit(read,priorPrinted);
 const printed={...priorPrinted,groups:{...priorPrinted.groups,...multi.groups},multiFile:multi.file,multiControlStationRows:multi.controlStationRows,priorYilanResearchGroups:multi.priorYilanResearchGroups,priorHsinchuResearchGroups:multi.priorHsinchuResearchGroups,priorYilanDifferencesHeld:multi.priorYilanDifferencesHeld,priorYilanWorkbookOnlyHeld:multi.priorYilanWorkbookOnlyHeld};
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial','samePriorPartial','heldRows'])printed[k]=priorPrinted[k]+multi[k];
 const supplement=require('./council-reporting-supplement-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,supplement.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=supplement[k];
 printed.supplementFile=supplement.file;printed.supplementDifferentPriorPartial=supplement.differentPriorPartial;
 const taipei=require('./council-reporting-taipei-831-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,taipei.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=taipei[k];
 printed.taipeiFile=taipei.file;
 const taipeiPositive=require('./council-reporting-taipei-831-positive-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,taipeiPositive.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=taipeiPositive[k];
 printed.taipeiPositiveFile=taipeiPositive.file;
 const taipeiWorkbook=require('./council-reporting-taipei-786-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,taipeiWorkbook.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=taipeiWorkbook[k];
 printed.taipeiWorkbookFile=taipeiWorkbook.file;
 const yunlin873=require('./council-reporting-yunlin-873-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,yunlin873.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=yunlin873[k];
 printed.yunlinOriginal873File=yunlin873.file;
 const glyph=require('./council-reporting-glyph-871-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,glyph.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=glyph[k];
 printed.glyphFile=glyph.file;
 const changhua783=require('./council-reporting-changhua-783-positive-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,changhua783.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=changhua783[k];
 printed.changhua783File=changhua783.file;
 const changhuaGlyphs=require('./council-reporting-changhua-783-glyph-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,changhuaGlyphs.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=changhuaGlyphs[k];
 printed.changhuaGlyphFile=changhuaGlyphs.file;
 const xigang=require('./council-reporting-xigang-828-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,xigang.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=xigang[k];
 printed.xigangFile=xigang.file;
 const tainanPositive=require('./council-reporting-tainan-828-positive-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,tainanPositive.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=tainanPositive[k];
 printed.tainanPositiveFile=tainanPositive.file;
 const yilan820=require('./council-reporting-yilan-820-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,yilan820.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=yilan820[k];
 printed.yilanOriginal820File=yilan820.file;
 const yilan807=require('./council-reporting-yilan-807-audit.cjs').audit(read,printed);
 Object.assign(printed.groups,yilan807.groups);
 for(const k of ['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'])printed[k]+=yilan807[k];
 printed.yilanOriginal807File=yilan807.file;

 for(const r of regular){
  if(r.year!==2026||r.office!=='council')continue;
  const k=r.countyCode+':'+r.ballot,g=printed.groups[k];if(!g)continue;
  const isExtension=Object.hasOwn(extension.groups,k),isMulti=Object.hasOwn(multi.groups,k);
  r.reportingUnitsFile=g.file;r.reportingUnitRows=g.rows;r.reportingStatisticsFields=g.statisticsFields;r.reportingGrain=printed.grain;
  if(r.file){
   // The extension audit proved these original printed scopes disjoint from formal mapped rows.
   // Preserve the existing formal shard's status and denominator.
   if(r.countyCode==='10018'&&['plains','mountain'].includes(r.ballot)){
    require('./hsinchu-city-indigenous-village-761-audit.cjs').auditBallot(read,r.ballot,g.file);
    const shard=read(r.file);
    if(shard.acceptance?.directExtensionUnits){if(shard.acceptance.directExtensionUnits!==g.rows)throw Error('新竹市真零正式原印范围不符 '+r.id);r.reportingArchiveRowsIncludedInFormal=g.rows;r.reportingArchiveOnlyRows=0;r.reportingArchiveStatisticsAlreadyPublished=g.rows*4;}
   }
   else if(r.countyCode==='63000'&&['plains','mountain'].includes(r.ballot)){
    const overlap=require('./council-reporting-taipei-table-intake-audit.cjs').audit(read,r.ballot,g.file);
    r.reportingArchiveRowsIncludedInFormal=overlap.linked;
    r.reportingArchiveOnlyRows=overlap.archiveOnly;
    r.reportingArchiveStatisticsAlreadyPublished=overlap.statisticsAlreadyPublished;
   }
   else if(r.countyCode==='10002'&&['plains','mountain'].includes(r.ballot)){
    const spec=require('./council-reporting-yilan-807-intake-audit.cjs');
    if(r.file!==spec.dataFile(r.ballot))throw Error('宜兰正式村里分片不符');
    const allFormal=read(r.file),archive=read(g.file),adopted=require('./council-reporting-changhua-yilan-20270101-whole-groups.cjs').check(read,allFormal),formal=adopted.base;
    const keys=new Set(archive.units.map(u=>u.reportingKey));
    const linked=formal.units.filter(u=>keys.has(u.sourceReportingKey)).length;
    // Direct source extension is independently reconciled to the original workbook, not adopted from reporting archive.
    const direct=formal.units.filter(u=>u.sourceId==='807-direct-20261223');
    const directProof=read('reports/research-handoffs/20261223-yilan-807-extension/proof.json').candidate.filter(u=>u.ballot===r.ballot);
    const directIds=new Set(directProof.map(u=>u.id));
    if(direct.length!==directProof.length||directIds.size!==direct.length||
       direct.length!==formal.acceptance.directExtensionUnits||direct.some(u=>u.sourceReportingKey||!directIds.has(u.id))||
       linked+direct.length!==formal.units.length||keys.size!==g.rows||formal.acceptance.partialCoverage!==true)
      throw Error('宜兰原印统计链与直接原表扩展不符 '+r.id);
    r.reportingArchiveRowsIncludedInFormal=linked+adopted.archiveRows;
    r.reportingArchiveOnlyRows=g.rows-linked-adopted.archiveRows;
    r.reportingArchiveStatisticsAlreadyPublished=linked*4+adopted.rows.length*4;
    if(adopted.rows.length){r.archivedAdditionalWholeGroupsPromoted=adopted.rows.length;r.archivedAdditionalWholeGroupsUnderlyingArchiveRows=adopted.archiveRows;r.archivedAdditionalWholeGroupSource='reports/research-handoffs/20270101-yilan-807-three-whole-groups/proof.json';}
    r.state='partial';r.status.votes=r.status.statistics='partial_verified';
    tasks.push({id:'village:'+r.id+':remaining-print-scope',year:r.year,office:r.office,ballot:r.ballot,county:r.county,state:'pending',
      fields:['remaining_village_returns','remaining_village_statistics','combined_units','ballot_specific_station_mapping'],dataFile:r.file});
   }
   else if(isMulti&&r.countyCode==='10014'&&['plains','mountain'].includes(r.ballot)){
    if(g.adoptedIntoVillage!==139||g.rows!==139||r.file!=='assets/village-elections/2026-council-'+r.ballot+'/10014.json')throw Error('台东逐村里已接入的原印统计链不符 '+r.id);
    r.reportingArchiveRowsIncludedInFormal=g.adoptedIntoVillage;
    r.reportingArchiveOnlyRows=0;
    r.reportingArchiveStatisticsAlreadyPublished=g.adoptedIntoVillage*4;
   }
   else if(r.countyCode==='67000'&&r.ballot==='plains'){
    const overlap=require('./council-reporting-tainan-plains-table-intake-audit.cjs').audit(read,g.file,true);
    r.reportingArchiveRowsIncludedInFormal=overlap.linked;
    r.reportingArchiveOnlyRows=overlap.allGroups-overlap.linked;
    r.reportingArchiveStatisticsAlreadyPublished=overlap.statisticsAlreadyPublished;
   }
   else if(r.countyCode==='64000'&&r.ballot==='mountain'){
    const spec=require('./council-reporting-kaohsiung-803-mountain-audit.cjs');
    if(g.file!==spec.oldFile||g.rows!==294)throw Error('高雄山地既有原印分片变化');
    const direct=read(r.file).units.filter(u=>u.sourceId==='829-direct-20261224');
    if(direct.length!==106||read(r.file).acceptance.directExtensionUnits!==106)throw Error('高雄原印严格辖里接入数量不符 '+r.id);
    r.reportingArchiveRowsIncludedInFormal=106;
    r.reportingArchiveOnlyRows=188;
    r.reportingArchiveStatisticsAlreadyPublished=424;
   }
   else if(r.countyCode==='64000'&&r.ballot==='plains'){
    const spec=require('./council-reporting-kaohsiung-803-plains-audit.cjs');
    if(g.file!==spec.oldFile||g.rows!==296)throw Error('高雄平地既有原印分片变化');
    const direct=read(r.file).units.filter(u=>u.sourceId==='829-direct-20261224');
    if(direct.length!==151||read(r.file).acceptance.directExtensionUnits!==151)throw Error('高雄原印严格辖里接入数量不符 '+r.id);
    r.reportingArchiveRowsIncludedInFormal=151;
    r.reportingArchiveOnlyRows=145;
    r.reportingArchiveStatisticsAlreadyPublished=604;
   }
   else if(r.countyCode==='67000'&&r.ballot==='mountain'){
    const spec=require('./council-reporting-tainan-798-mountain-audit.cjs');
    if(g.file!==spec.oldFile)throw Error('台南山地既有原印分片变化');
    const direct=read(r.file).units.filter(u=>u.sourceId==='828-830-direct-20261224');
    if(direct.length!==2||read(r.file).acceptance.directExtensionUnits!==2||g.rows!==125)throw Error('台南原印严格辖里接入数量不符 '+r.id);
    r.reportingArchiveRowsIncludedInFormal=2;
    r.reportingArchiveOnlyRows=123;
    r.reportingArchiveStatisticsAlreadyPublished=8;
   }
   else if(r.countyCode==='68000'&&['plains','mountain'].includes(r.ballot)){
    const spec=require('./council-reporting-taoyuan-790-audit.cjs');
    if(g.file!==spec.oldFile(r.ballot))throw Error('桃园既有原印分片变化');
    const n=r.ballot==='plains'?7:21,expected=r.ballot==='plains'?99:170,direct=read(r.file).units.filter(u=>u.sourceId==='828-830-direct-20261224');
    if(direct.length!==n||read(r.file).acceptance.directExtensionUnits!==n||g.rows!==expected)throw Error('桃园原印严格辖里接入数量不符 '+r.id);
    r.reportingArchiveRowsIncludedInFormal=n;
    r.reportingArchiveOnlyRows=g.rows-n;
    r.reportingArchiveStatisticsAlreadyPublished=n*4;
   }
   else if(r.countyCode==='10004'&&['plains','mountain'].includes(r.ballot)&&read(r.file).coverageScope==='hc811_'+r.ballot+'_verified_partial_villages'){
    const spec=require('./council-reporting-hsinchu-811-amendment-intake.cjs');
    const checked=spec.activeArchive(read,read(r.file),g.file);
    r.reportingArchiveRowsIncludedInFormal=checked.linked;
    r.reportingArchiveOnlyRows=checked.archiveOnly;
    r.reportingArchiveStatisticsAlreadyPublished=checked.linked*4;
    r.archivedStandaloneRowsPromoted=r.ballot==='plains'?5:10;
    if(r.ballot==='mountain'&&read(r.file).acceptance?.fiveRemainingScopeEvidence==='reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json'){
     if(checked.linked!==165||checked.archiveOnly!==7)throw Error('新竹县山地#777三个旧档正式采用范围不符 '+r.id);
     r.archivedAdditionalStandaloneRowsPromoted=3;
     r.archivedAdditionalStandaloneRowsSource='reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json';
    }
    if(r.ballot==='mountain'&&read(r.file).hsinchu777BaoshanGroup){r.archivedAdditionalWholeGroupsPromoted=1;r.archivedAdditionalWholeGroupSource='assets/village-precincts/2026-council-reporting-10004-mountain-777-original.json';}
    r.state='partial';r.status.votes=r.status.statistics='partial_verified';
    tasks.push({id:'village:'+r.id+':remaining-print-scope',year:r.year,office:r.office,ballot:r.ballot,county:r.county,state:'pending',
      fields:['remaining_village_returns','remaining_village_statistics','combined_units','ballot_specific_station_mapping'],dataFile:r.file});
   }
   else if(r.countyCode==='10004'&&r.ballot==='mountain'){
    const spec=require('./council-reporting-hsinchu-777-intake-audit.cjs');
    if(r.file!==spec.dataFile)throw Error('新竹县山地正式分片不符');
    r.reportingArchiveRowsIncludedInFormal=0;
    r.reportingArchiveOnlyRows=g.rows;
    r.reportingArchiveStatisticsAlreadyPublished=0;
   }
   else if(r.countyCode==='10010'&&r.ballot==='mountain'){
    const spec=require('./council-reporting-chiayi-772-intake-audit.cjs');
    if(r.file!==spec.dataFile)throw Error('嘉义县山地正式分片不符');
    const shard=read(r.file),proof=read('reports/research-handoffs/20261223-chiayi-823-direct/proof.json').groups,archive=read(g.file).units,ids=new Set();
    for(const q of proof){const a=archive.find(x=>x.reportingKey===q.reportingKey),u=shard.units.find(x=>x.sourceId==='823-direct-20261223'&&x.contestId===q.contestId&&x.townOfficial===q.town&&x.nameOfficial===q.name);if(!a||!u||ids.has(u.id)||a.originalMembers.length!==1||a.originalMembers[0]!==q.name||u.stationIds.length!==a.stationEvidence.length||!u.stationIds.every(st=>a.stationEvidence.some(e=>e.station===st))||Object.keys(u.statistics).some(k=>u.statistics[k]!==a.statisticsAfter[k]))throw Error('嘉义县山地原印链不符 '+r.id);ids.add(u.id);}
    if(ids.size!==shard.acceptance.directExtensionUnits)throw Error('嘉义县山地直接入库数量不符 '+r.id);
    r.reportingArchiveRowsIncludedInFormal=ids.size;
    r.reportingArchiveOnlyRows=g.rows-ids.size;
    r.reportingArchiveStatisticsAlreadyPublished=ids.size*4;
    if(shard.chiayi64Extension){const n=require('./council-reporting-chiayi-772-64-exact.cjs').source(read,shard,read('assets/history-2026.json'));r.archivedStandaloneRowsPromoted=n.archiveOverlap;r.archivedStandaloneRowsRemaining=n.archiveOnly;r.archivedStandaloneReportingUnitsFile='assets/village-precincts/2026-council-reporting-10010-mountain-762-772-original.json';r.archivedStandaloneStatisticsAlreadyPublished=n.archiveOverlap*4;}
   }
   else if(r.countyCode==='10007'&&['plains','mountain'].includes(r.ballot)){
    const spec=require('./council-reporting-changhua-783-intake-audit.cjs');
    if(r.file!==spec.dataFile(r.ballot))throw Error('彰化正式村里分片不符');
    const overlap=spec.archiveOverlap(read,read(r.file),g.file);
    r.reportingArchiveRowsIncludedInFormal=overlap.linked;
    r.reportingArchiveOnlyRows=overlap.archiveOnly;
    r.reportingArchiveStatisticsAlreadyPublished=overlap.statisticsAlreadyPublished;
    if(overlap.newFormalOriginalRows){r.newlyPromotedOriginalArchiveRows=overlap.newlyPromotedArchiveRows;r.newIndependentOriginalRows=overlap.newIndependentOriginalRows;r.newFormalOriginalRows=overlap.newFormalOriginalRows;}
   }
   else if(r.countyCode==='10017'&&['plains','mountain'].includes(r.ballot)){
    const spec=require('./council-reporting-keelung-762-intake-audit.cjs');
    if(r.file!==spec.dataFile(r.ballot))throw Error('基隆原住民议员分片不符');
    const overlap=spec.archiveOverlap(read,read(r.file),g.file);
    r.reportingArchiveRowsIncludedInFormal=overlap.linked;
    r.reportingArchiveOnlyRows=overlap.archiveOnly;
    r.reportingArchiveStatisticsAlreadyPublished=overlap.statisticsAlreadyPublished;
   }
   else if(r.countyCode==='10009'&&['plains','mountain'].includes(r.ballot)){
    const spec=require('./council-reporting-yunlin-873-village-intake.cjs');
    if(r.file!=='assets/village-elections/2026-council-'+r.ballot+'/10009.json')throw Error('云林原住民议员分片不符 '+r.id);
    const checked=spec.auditArchive(read,read(r.file),g.file);
    r.reportingArchiveRowsIncludedInFormal=checked.linked;
    r.reportingArchiveOnlyRows=checked.archiveOnly;
    r.reportingArchiveStatisticsAlreadyPublished=checked.linked*4;
    r.state='partial';r.status.votes=r.status.statistics='partial_verified';
    tasks.push({id:'village:'+r.id+':remaining-print-scope',year:r.year,office:r.office,ballot:r.ballot,county:r.county,state:'pending',
      fields:['remaining_village_returns','remaining_village_statistics','combined_units','ballot_specific_station_mapping'],dataFile:r.file});
   }
   else if(isExtension&&r.countyCode==='10005'&&read(r.file).acceptance?.directExtensionUnits){
    const shard=read(r.file),source=read(g.file).units,proof=read('reports/research-handoffs/20261223-miaoli-833-zero/proof.json').groups.filter(q=>q.ballot===r.ballot);
    if(proof.length!==g.rows||shard.acceptance.directExtensionUnits!==g.rows)throw Error('苗栗真零正式原印链数量不符 '+r.id);
    const ids=new Set();for(const a of source){const q=proof.find(x=>x.archiveExactKeys.includes(a.reportingKey)),v=q&&shard.units.find(x=>x.id===q.id);if(!q||!v||ids.has(v.id)||v.sourceId!=='833-direct-zero-20261223'||v.nameOfficial!==a.originalMembers[0]||a.originalMembers.length!==1||v.townOfficial!==a.townOfficial||JSON.stringify(v.statistics)!==JSON.stringify(q.stats)||Object.keys(v.statistics).some(k=>v.statistics[k]!==a.statisticsAfter[k])||v.stationIds.length!==a.stationEvidence.length||!v.stationIds.every(st=>a.stationEvidence.some(e=>e.station===st)))throw Error('苗栗真零原印链不符 '+r.id);ids.add(v.id);}
    r.reportingArchiveRowsIncludedInFormal=ids.size;r.reportingArchiveOnlyRows=0;r.reportingArchiveStatisticsAlreadyPublished=ids.size*4;
   }
   else if(isMulti&&r.countyCode==='10008'&&read(r.file).acceptance?.directZeroExtensionUnits){
    const shard=read(r.file),rows=read(g.file).units,proof=read('reports/research-handoffs/20261223-nantou-824-direct-zero/proof.json').groups.filter(q=>q.ballot===r.ballot);
    const linked=new Set();for(const q of proof){const a=rows.find(x=>x.reportingKey===q.reportingKey),u=shard.units.find(x=>x.sourceId==='824-direct-zero-20261223'&&x.contestId===q.contestId&&x.nameOfficial===q.name&&x.townOfficial===q.town);if(!a||!u||linked.has(u.id)||a.originalMembers.length!==1||a.originalMembers[0]!==q.name||a.townOfficial!==q.town||Object.keys(u.statistics).some(k=>u.statistics[k]!==a.statisticsAfter[k])||u.stationIds.length!==a.stationEvidence.length||!u.stationIds.every(st=>a.stationEvidence.some(v=>v.station===st)))throw Error('南投真零原印链不符 '+r.id);linked.add(u.id);}
    if(linked.size!==shard.acceptance.directZeroExtensionUnits)throw Error('南投真零正式原印数量不符 '+r.id);
    r.reportingArchiveRowsIncludedInFormal=linked.size;r.reportingArchiveOnlyRows=g.rows-linked.size;r.reportingArchiveStatisticsAlreadyPublished=linked.size*4;
   }
   else if(!(isExtension&&r.countyCode==='10005')&&!(isMulti&&r.countyCode==='10008')&&!(Object.hasOwn(glyph.groups,k)&&r.countyCode==='66000'))throw Error('复核原印统计与正式村里分片重叠 '+r.id);
   for(const t of tasks.filter(t=>t.dataFile===r.file))t.supplementalReportingUnitsFile=g.file;
  }else{
   if(r.state!=='missing')throw Error('原印统计状态异常 '+r.id);
   r.status.statistics='partial_verified';r.state='partial';
   const task=tasks.find(t=>t.id==='village:'+r.id);if(!task||!task.fields.includes('village_statistics'))throw Error('原印统计任务键不符 '+r.id);
   task.reportingUnitsFile=g.file;task.reportingUnitRows=g.rows;task.reportingStatisticsFields=g.statisticsFields;
  }
 }
 report.councilPrintedReportingUnits=printed;
 summary.push('','## 2026少数民族议员原印统计单元','',
  '原印统计组 '+printed.rows+'，四项统计 '+printed.statisticsFields+'；其中原无部分统计 '+printed.noPriorPartial+' 组，旧部分统计同值 '+printed.samePriorPartial+' 组，另有 '+originalPrinted.scopeResolvedRows+' 组原印与旧部分统计口径差异已裁定（双值及旧隔离档案保留）。保留44组此前冲突、高雄221组未接入，以及苗栗1组正式映射重叠；南投既有差异及宜兰另外29个零组继续隔离；宜兰已验收6组/24项，三组跨村不拆；新竹县23组、宜兰193组既有研究不重复计量。补充原印101组、404字段（92组原印零、9组保留旧部分范围）；台北另补8组原印零32项及21组原印正值84项（19个跨里合报不拆），另由第7、8区中选会工作簿核验864组、3,456项原印统计；台北正式票表与原印档案的相同统计按同一成果追踪，不重复计新增；云林另补两组原印合报8项；造字核对后补7组原印28项，另有两组同值仅存来源，不计新增。彰化另验收573组、2,292项原列统计，116组原合报不拆，芬园0247及8组异字仍单列。台南西港两里合报1组四项以外，另补台南原印10组40项；不拆票。逐所控制层不计新增选票。不分配村里，不改变票数、正式映射及当届准确边界。','',
  '[既有原印统计验收清单](../'+printed.file+')；[扩展原印统计验收清单](../'+extension.file+')；[多选区扩展验收清单](../'+multi.file+')；[补充原印统计验收清单](../'+supplement.file+')；[台北原印统计验收清单](../'+taipei.file+')；[台北21组原印正值清单](../'+taipeiPositive.file+')；[台北864组原印统计清单](../'+taipeiWorkbook.file+')；[云林两组原印合报清单](../'+yunlin873.file+')；[宜兰149组原印统计清单](../'+yilan807.file+')；[造字统计验收清单](../'+glyph.file+')；[台南西港原印合报](../'+xigang.file+')；[台南十组原印统计](../'+tainanPositive.file+')；[宜兰六组原印统计](../'+yilan820.file+')');
 summary.push('','## 2026五市市长逐所原始票表','',
 '逐所候选票格 '+mayorIntake.voteCells+'，所别记录 '+mayorIntake.stationRows+'；既有村里和区市合计保持不变，台北0929原始异文及既有裁定双存。','',
 '[逐所验收清单](../'+mayorIntake.file+')');
 summary.push('','## 2026十县市议员逐所原始票表','',
  '逐所候选票格 '+stationIntake.voteCells+'，分票种所别记录 '+stationIntake.stationRows+'；不重复计为村里票格或新增映射。台中第4区 '+stationIntake.heldVoteCells+' 格、'+stationIntake.heldStationRows+' 所因重计版本差异暂隔离，少数民族票不分配村里。','',
  '[逐所验收清单](../'+stationIntake.file+')');
 const CByReference=require('../history-by-election-core.js');
 const byElectionReferenceMaps=CByReference.villageReferenceIds().map(id=>{
  const m=CByReference.villageReference(id),c=by.contests.find(x=>x.id===id),data=read(m.returns),mapped=CByReference.villageReferenceRows(data,read(m.file));
  if(!c||c.date!==m.date||!mapped||mapped.length!==m.count)throw Error('补选历史参考图与场次或票表不符 '+id);
  return {contestId:id,date:m.date,file:m.file,dataFile:m.returns,version:m.version,referenceUnits:mapped.length,exactElectionDayBoundary:false,...(m.tableOnlyVillages?{coverage:'partial',formalReturnUnits:data.units.length,tableOnlyVillages:m.tableOnlyVillages,uncoloredVillageCount:m.tableOnlyVillages.length}:m.partialCoverage&&m.office==='mayor'?{coverage:'partial',formalReturnUnits:data.units.length}:m.withheldSourceRows?{coverage:'partial',formalReturnUnits:data.units.length,uncoloredVillageCount:m.unmappedReferenceCount,withheldSourceRows:m.withheldSourceRows}:m.uncoloredTowns?{coverage:'partial',formalReturnUnits:data.units.length,uncoloredTowns:m.uncoloredTowns,uncoloredVillageCount:m.uncoloredVillageCount}:m.withheldTown?{coverage:'partial',formalReturnUnits:data.units.length,withheldTown:m.withheldTown,withheldUnits:data.units.length-mapped.length}:m.withheldVillages?{coverage:'partial',formalReturnUnits:data.units.length,withheldVillages:m.withheldVillages,uncoloredVillageCount:m.withheldVillages.length}:m.combinedOnlyTown?{coverage:'partial',formalReturnUnits:data.units.length,combinedOnlyTown:m.combinedOnlyTown,combinedOnlyVillages:m.combinedOnlyVillages,uncoloredVillageCount:m.combinedOnlyVillages.length}:{})};
 });
 const byElectionReferenceUnits=byElectionReferenceMaps.reduce((n,x)=>n+x.referenceUnits,0);
 const byElectionCombinedVillageReturns=require('./by-election-combined-village-audit.cjs').audit(read,by);
 const combinedVoteTotal=byElectionCombinedVillageReturns.reduce((n,x)=>n+x.voteCells,0);
 const combinedStatsTotal=byElectionCombinedVillageReturns.reduce((n,x)=>n+x.statisticsFields,0);
 const combinedUnitTotal=byElectionCombinedVillageReturns.reduce((n,x)=>n+x.units,0);

 const index={schemaVersion:2,dimensions,labels,policy:'evidence_based',parentCoreUnchanged:true,
  summary:{regular:counts(regular),byElection:counts(special),byElectionReferenceMaps:byElectionReferenceMaps.length,byElectionReferenceUnits,byElectionCombinedVillageUnits:combinedUnitTotal,byElectionCombinedVillageVoteCells:combinedVoteTotal,byElectionCombinedVillageStatisticsFields:combinedStatsTotal,byElectionPreviouslyPublishedLegacyGroups:byElectionCombinedVillageReturns.reduce((n,x)=>n+(x.alreadyPublishedOriginalReturns?x.units:0),0),byElectionPreviouslyPublishedLegacyVoteCells:byElectionCombinedVillageReturns.reduce((n,x)=>n+(x.alreadyPublishedOriginalReturns?x.voteCells:0),0),byElectionPreviouslyPublishedLegacyStatisticsFields:byElectionCombinedVillageReturns.reduce((n,x)=>n+(x.alreadyPublishedOriginalReturns?x.statisticsFields:0),0),byElectionDerivedWholeGroupReturns:byElectionCombinedVillageReturns.reduce((n,x)=>n+(x.derivedWholeGroupReturns||0),0),byElectionDerivedWholeGroupVoteCells:byElectionCombinedVillageReturns.reduce((n,x)=>n+(x.derivedWholeGroupVoteCells||0),0),byElectionDerivedWholeGroupStatisticsFields:byElectionCombinedVillageReturns.reduce((n,x)=>n+(x.derivedWholeGroupStatisticsFields||0),0),byElectionCombinedReferenceGroups:byElectionCombinedVillageReturns.reduce((n,x)=>n+(x.referenceGroups||0),0),byElectionCombinedReferenceMembers:byElectionCombinedVillageReturns.reduce((n,x)=>n+(x.referenceMemberCount||0),0),parentChecks:sum('checks'),mappedStations:sum('stations'),
   partialStatisticsUnits:sum('partialStatisticsUnits'),missingStatisticsCells:sum('missingStatisticsCells'),knownStatisticsCellsInPartialScopes:sum('knownStatisticsCells'),referenceMatches:sum('matched'),combinedReferences:sum('combinedReferences'),officialCodesMissing:sum('missingCodes'),combined:sum('combined'),unresolved:sum('unresolved'),
   noticeStations:notices.reduce((a,r)=>a+r[3],0),storedScopes:recorded.length,errors:report.errors.length,council2026PrecinctVoteCells:stationIntake.voteCells,council2026PrecinctStationRows:stationIntake.stationRows,indigenous2026PrecinctVoteCells:indigenousIntake.voteCells,indigenous2026PrecinctStationRows:indigenousIntake.stationRows,indigenous2026PrecinctStatisticsFields:indigenousIntake.statisticsFields,mayor2026PrecinctVoteCells:mayorIntake.voteCells,mayor2026PrecinctStationRows:mayorIntake.stationRows,miaoli2026ExecutivePrecinctVoteCells:miaoliExecutive.voteCells,miaoli2026ExecutivePrecinctStationRows:miaoliExecutive.stationRows,miaoli2026ExecutiveStatisticsFields:miaoliExecutive.statisticsFields,kinmen2026LocalPrecinctVoteCells:kinmen.voteCells,kinmen2026LocalPrecinctStationRows:kinmen.stationRows,kinmen2026LocalStatisticsFields:kinmen.statisticsFields,changhua2026ExecutivePrecinctVoteCells:changhua.voteCells,changhua2026ExecutivePrecinctStationRows:changhua.stationRows,changhua2026ExecutiveStatisticsFields:changhua.statisticsFields,yunlin2026RegionalPrecinctVoteCells:yunlinRegional.voteCells,yunlin2026RegionalPrecinctStationRows:yunlinRegional.stationRows,yunlin2026RegionalStatisticsFields:yunlinRegional.statisticsFields,council2026PrintedReportingUnits:printed.rows,council2026PrintedStatisticsFields:printed.statisticsFields,council2026PrintedNoPriorPartialGroups:printed.noPriorPartial,council2026PrintedSamePriorPartialGroups:printed.samePriorPartial,council2026PrintedHeldGroups:printed.heldRows,council2026PrintedScopeResolvedGroups:originalPrinted.scopeResolvedRows},
  regular,byElection:special,byElectionReferenceMaps,byElectionCombinedVillageReturns};
 const link='reports/village-evaluation.json';
 report.evaluation=link;report.summary=index.summary;
 report.byElectionReferenceMaps=byElectionReferenceMaps;
 report.byElectionCombinedVillageReturns=byElectionCombinedVillageReturns;
 summary.push('','补选原表跨村里合报 '+combinedUnitTotal+' 组、得票 '+combinedVoteTotal+' 项、四项统计 '+combinedStatsTotal+' 项，单列、不拆票、不计作单村里或清除其缺口。楊梅六个旧里组合计18票值24统计早已上线；本版补入合报审计口径，非新入库。其4组参考地图可定位，2组原图拓扑待核。');
 summary.push('','补选参考地图 '+byElectionReferenceMaps.length+' 场、'+byElectionReferenceUnits+' 个村里；不计当届准确边界和新增票数。');
 report.byElectionCoverage='partial_catalog';
 save(link,index,true);
 save('reports/village-backfill-queue.json',{schemaVersion:2,scope:report.scope,nature:'regular',evaluation:link,taskCount:tasks.length,discoveryCount:discovery.length,tasks,discovery},true);
 save('reports/village-by-election-queue.json',{schemaVersion:2,nature:'by-election',catalog:'partial',evaluation:link,taskCount:byTasks.length,tasks:byTasks},true);
 summary.push('','## 分项核验与范围发现','',
  '已收录 '+recorded.length+' 个县市票种批次。重新计算上级小计 '+sum('checks')+' 项，已存投开票所与统计单元对应 '+sum('stations')+' 条（按票种计）。原表合并单元 '+sum('combined')+' 个，范围待确认单元 '+sum('unresolved')+' 个。原表未列村里代码 '+sum('missingCodes')+' 个。异常 '+report.errors.length+' 项。','',
  '可按原表成员整组显示的合并单元 '+sum('combinedReferences')+' 个。单独计数，不计入单村里参考匹配、当届准确边界或数据补齐。','',
  '定期乡镇及分票种复核任务 '+tasks.length+' 项，另有 '+discovery.length+' 项届次范围发现。补选按独立场次列出 '+special.length+' 项。目录尚未穷尽，三项均不是缺失村里数。','',
  '[分项评价](village-evaluation.json) · [定期任务](village-backfill-queue.json) · [补选任务](village-by-election-queue.json) · [口径与操作](../docs/village-elections.md)');
}
module.exports={evaluate,catalog,publish,admittedEarlyRegionalScope};
