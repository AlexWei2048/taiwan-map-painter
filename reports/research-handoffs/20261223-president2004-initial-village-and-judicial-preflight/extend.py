import json
from pathlib import Path as P
p=P('.');b=p/'base';r=p/'candidate'
sm=json.load(open(r/'reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/materialized-summary.json'))
scope='president2004_initial_three_source_towns'
def put(f,s):
 x=r/f;x.parent.mkdir(parents=True,exist_ok=True);x.write_text(s)
s=(b/'history-village-core.js').read_text()
code=f"""const president2004InitialPins=Object.freeze({json.dumps(sm['mapPins'],ensure_ascii=False,separators=(',',':'))});
function checkedPresident2004Initial(s){{
 const p=president2004InitialPins[s?.countyCode],a=s?.historicalReferenceScope,m=a?.unitCodes;
 if(!p||s.year!==2004||s.electionDate!=='2004-03-20'||s.office!=='president'||s.ballot!=='regional'||s.nature!=='regular'||s.county!==p.county||s.coverageScope!=='{scope}'||s.tallyBasis!=='initial_opening_2004_03_20'||s.judicialRecountLowerLevelAvailable!==false||s.mapRenderable!==false||a?.version!=='atlas-segis-201101-2004-presidential-initial-corroborated'||a.date!=='2011-01-01'||!m||s.units.length!==p.rows||Object.keys(m).length!==p.n||new Set(Object.values(m)).size!==p.n)return false;
 return s.units.every(u=>u.county===s.county&&u.countyCode===s.countyCode&&u.sourceCode===null&&u.tallyBasis===s.tallyBasis&&(!Object.hasOwn(m,u.id)||u.unitType==='village'&&u.historicalHouseholdVillageCode===m[u.id]&&m[u.id].startsWith(u.townCode)&&u.sameYearLegislativeUnitId));
}}
function president2004InitialPlan(registry,s){{
 const pending={{status:'boundary_pending',version:null,date:null,files:[]}};if(!checkedPresident2004Initial(s)||!Object.keys(s.historicalReferenceScope.unitCodes).length)return pending;
 const c=president2004InitialPins[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(q=>q.version===a.version&&q.date===a.date&&q.available===true&&q.status==='historical_reference'&&q.exactElectionDayBoundary===false&&JSON.stringify(q.electionScope)===JSON.stringify({{'2004-03-20':{{'president':['regional']}}}}));
 if(!v||v.sha256!=='{sm['versionSha256']}'||v.countyFiles?.[s.countyCode]!==c.file||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {{status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false}};
}}
function president2004InitialMatches(s,features){{
 const out=new Map();if(!checkedPresident2004Initial(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){{const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(u.unitType==='village'&&x&&x.id===u.historicalHouseholdVillageCode&&x.county===s.county&&x.townId===u.townCode&&x.townOfficial.replaceAll('臺','台')===u.townOfficial.replaceAll('臺','台')&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}}
 return out;
}}
"""
s=s.replace('function shardGeometrySelectionBase(registry,s){',code+"\nfunction shardGeometrySelectionBase(registry,s){\n if(s?.coverageScope==='president2004_initial_three_source_towns')return president2004InitialPlan(registry,s);")
s=s.replace('function shardReferenceMatches(s,features){',"function shardReferenceMatches(s,features){\n if(s?.coverageScope==='president2004_initial_three_source_towns')return president2004InitialMatches(s,features);")
put('history-village-core.js',s)
s=(b/'history-villages.js').read_text()
x=" if(loaded.shards?.some(s=>s.coverageScope==='president2004_initial_three_source_towns')){const x=note('2004年3月20日中选会初次开票村里结果；11月4日高院司法验票全国陈水扁／吕秀莲6,461,177票、连战／宋楚瑜6,435,614票。下级司法重验票数未取得；不能将全国差额反推至县乡村。2011历史参考非当届法定边界。');x.id='villagePresident2004InitialScope';host.append(x)}"
s=s.replace(" if(loaded.shards?.some(s=>s.coverageScope==='taipei2001_indigenous_official_scope'))",x+"\n if(loaded.shards?.some(s=>s.coverageScope==='taipei2001_indigenous_official_scope'))")
s=s.replace('20261223-taipei2001-ind-v1','20261223-president2004-initial-v1').replace('2001-legislative-(?:plains|mountain)|2002-council','2001-legislative-(?:plains|mountain)|2004-president-regional|2002-council')
put('history-villages.js',s)
for f in ['history-loader.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 s=(b/f).read_text().replace('20261223-taipei2001-ind-v1','20261223-president2004-initial-v1')
 if f=='history-loader.js':
  s=s.replace(" versions['history-candidate-archive.js']='20261223-assembly169-variants-v1';"," versions['history-candidate-archive.js']='20261223-assembly169-variants-v1';\n Object.assign(versions,{'history-presidential.js':'20261223-president2004-initial-v1','history-2022.js':'20261223-president2004-initial-v1'});")
 put(f,s)
s=(b/'history-presidential.js').read_text();s=s.replace("Number(year)===2024?'20261201-final-national-turnout1':'20261115-cec-all-towns-v3'","Number(year)===2004?'20261223-president2004-initial-v1':Number(year)===2024?'20261201-final-national-turnout1':'20261115-cec-all-towns-v3'")
put('history-presidential.js',s)
s=(b/'history-2022.js').read_text();s=s.replace("'颜色表示各地区最高票候选人所属政党；无党籍及连署统一为黑色，候选人仍分别列示。';","'颜色表示各地区最高票候选人所属政党；无党籍及连署统一为黑色，候选人仍分别列示。';\n  if(presidentialMode&&presidentialOffice==='president'&&snapshotData?.year===2004&&snapshotData.judicialRecount){const note=el('historyBoundaryNote'),a=document.createElement('a');note.textContent='2004年司法验票最终全国得票：陈水扁／吕秀莲6,461,177票、连战／宋楚瑜6,435,614票（相差25,563票），当选不变。县市、乡镇及村里地图和明细保留3月20日中选会初次开票结果；下级司法重验原表尚未取得，不下分全国差额。';a.href=snapshotData.judicialRecount.source;a.target='_blank';a.rel='noopener noreferrer';a.textContent='法院原始新闻稿';note.append(' ',a);}")
s=s.replace("  const boundaries=(historyItems()", "  if(presidentialMode&&presidentialOffice==='president'&&snapshotData?.year===2004&&snapshotData.judicialRecount)metadata.push('2004年全国司法验票：6,461,177／6,435,614；本地图与地方明细为3月20日初次开票，不是下级重验。');\n  const boundaries=(historyItems()")
put('history-2022.js',s)
s=(b/'tests/history-dated-village-map.test.cjs').read_text()
s=s.replace('assert.ok(plan.date<=s.electionDate||','assert.ok(plan.date<=s.electionDate||(s.year===2004&&s.electionDate===\'2004-03-20\'&&s.office===\'president\'&&s.ballot===\'regional\'&&s.coverageScope===\'president2004_initial_three_source_towns\'&&plan.version===\'atlas-segis-201101-2004-presidential-initial-corroborated\'&&plan.date===\'2011-01-01\'&&plan.exactElectionDayBoundary===false)||')
s=s.replace("'2004-legislative-regional':4504,","'2004-legislative-regional':4504,'2004-president-regional':2755,").replace('[312904,271]','[315659,271]')
put('tests/history-dated-village-map.test.cjs',s)
