from pathlib import Path
p=Path(__file__).parent;q=p/'taipei2001-candidate'
s=(p/'history-village-core.js').read_text()
gate="""  const taipei01=s.year===2001&&s.electionDate==='2001-12-01'&&s.office==='legislative'&&['plains','mountain'].includes(s.ballot)&&s.nature==='regular'&&s.countyCode==='63000'&&s.coverageScope==='taipei2001_indigenous_official_scope'&&u.statisticsCoverage==='partial_original'&&u.sourceId==='taipei-cec-2001-legislative-report'&&u.sourceReportSHA256==='56623f8166e93a8495a6262d492b0b55784e658499a0d6b6a9e740dc081c7b92'&&u.missingStatisticsBasis==='not printed at village or polling station grain'&&u.validVotesBasis==='sum of complete candidate roster'&&JSON.stringify(missing)===JSON.stringify(['registered_voters','ballots_cast','invalid_votes']);
"""
s=s.replace('  if(partial92||partial98||partial05||partial02||partial91){',gate+'  if(partial92||partial98||partial05||partial02||partial91||taipei01){').replace("(!partial91&&u.originalMissingStatisticsAsPrinted!=='--')","(!partial91&&!taipei01&&u.originalMissingStatisticsAsPrinted!=='--')")
code="""function checkedTaipei2001Ind(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=a?.combinedCodes,n=s?.ballot==='mountain'?412:372;
 if(s?.year!==2001||s.electionDate!=='2001-12-01'||s.office!=='legislative'||!['plains','mountain'].includes(s.ballot)||s.nature!=='regular'||s.countyCode!=='63000'||s.county!=='台北市'||s.coverageScope!=='taipei2001_indigenous_official_scope'||s.mapRenderable!==false||a?.version!=='atlas-segis-201101-2001-taipei-indigenous-corroborated'||a.date!=='2011-01-01'||!m||!c||s.units.length!==n||Object.keys(m).length!==56||Object.keys(c).length!==4)return false;
 const rows=new Map(s.units.map(u=>[u.id,u])),used=new Set;
 for(const [id,refs] of [...Object.entries(m).map(([k,v])=>[k,[v]]),...Object.entries(c)]){
  const u=rows.get(id);if(!u||u.sourceCode!==null||u.county!==s.county||u.countyCode!==s.countyCode||u.unitType!==(refs.length===1?'village':'combined')||!Array.isArray(u.referenceMemberNames)||u.referenceMemberNames.length!==refs.length||JSON.stringify(u.referenceMemberNames)!==JSON.stringify(u.originalVillageMembers)||refs.some(r=>!r.startsWith(u.townCode)||used.has(r)))return false;
  refs.forEach(r=>used.add(r));
 }
 return used.size===64;
}
function taipei2001IndPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedTaipei2001Ind(s))return pending;
 const file='assets/village-history/2011-01-01/63000-2008-reference.json',hash='9259b40a6a411d3fc78a8014b5392a14129dc54d7b85ed41830e3ce2e11b7395',v=registry.versions?.find(q=>q.version===s.historicalReferenceScope.version&&q.date==='2011-01-01'&&q.available===true&&q.status==='historical_reference'&&q.exactElectionDayBoundary===false&&JSON.stringify(q.electionScope)===JSON.stringify({'2001-12-01':{'legislative':['plains','mountain']}}));
 if(!v||v.sha256!==hash||v.countyFiles?.['63000']!==file||v.renderSHA256ByCounty?.['63000']!==hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[file],source:v.source,sha256:hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function taipei2001IndMatches(s,features,combined=false){
 const out=new Map();if(!checkedTaipei2001Ind(s))return out;const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const ids=combined?s.historicalReferenceScope.combinedCodes[u.id]:[s.historicalReferenceScope.unitCodes[u.id]];if(!ids||!ids[0])continue;
  const members=ids.map(id=>byId.get(id));if(members.length!==u.referenceMemberNames.length||members.some((f,i)=>!f||!f.d||f.county!==s.county||f.townId!==u.townCode||f.townOfficial!==u.townOfficial||f.nameOfficial!==u.referenceMemberNames[i]))continue;
  if(!combined){out.set(u.id,members[0]);continue}
  const box=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...members.map(f=>f.box[i])));
  out.set(u.id,{id:u.id,county:u.county,town:u.town,name:u.name,box,center:members[0].center,labelAnchor:members[0].labelAnchor,memberIds:ids,d:members.map(f=>f.d).join(' ')});
 }
 return out;
}
"""
s=s.replace('function shardGeometrySelectionBase(registry,s){',code+"\nfunction shardGeometrySelectionBase(registry,s){\n if(s?.coverageScope==='taipei2001_indigenous_official_scope')return taipei2001IndPlan(registry,s);")
s=s.replace('function shardReferenceMatches(s,features){',"function shardReferenceMatches(s,features){\n if(s?.coverageScope==='taipei2001_indigenous_official_scope')return taipei2001IndMatches(s,features);")
s=s.replace('function shardCombinedReferencesBase(s,features){',"function shardCombinedReferencesBase(s,features){\n if(s?.coverageScope==='taipei2001_indigenous_official_scope')return taipei2001IndMatches(s,features,true);")
(q/'history-village-core.js').write_text(s)
s=(p/'history-villages.js').read_text()
x=" if(loaded.shards?.some(s=>s.coverageScope==='taipei2001_indigenous_official_scope')){const x=note('2001台北市原住民立委：当届选举实录逐所候选票及明确管辖范围，合报不拆票；有效票为完整候选票之和，选举人数、实投、无效未印；中山区平地票差3暂未入库。2011历史参考非当届法定边界。');"
# copy existing note handling suffix
for l in s.splitlines():
 if "coverageScope==='matsu1991_contemporary_village_group_returns'" in l:
  src=l;break
tail=src[src.index("');")+3:].replace("villageMatsu1991Scope","villageTaipei2001IndigenousScope")
s=s.replace(src,x+tail+'\n'+src)
(q/'history-villages.js').write_text(s)
