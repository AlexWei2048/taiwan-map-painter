from pathlib import Path
import json,os
root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent
pin=json.load(open(src/'registry-pins.json'));ver='atlas-segis-201101-five-metro-council-corroborated'
p=root/'history-village-core.js';s=p.read_text()
f='''const metro2010CouncilReference=Object.freeze(SCOPE);
function checkedMetro2010CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=metro2010CouncilReference[s?.countyCode+'-'+s?.ballot];
 if(!c||s.year!==2010||s.electionDate!=='2010-11-27'||s.nature!=='regular'||s.office!=='council'||!['regional','plains','mountain'].includes(s.ballot)||s.county!==c.county||s.mapRenderable!==false||a?.version!=='VERSION'||a.date!=='2011-01-01'||!m||Array.isArray(m))return false;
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
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='HASH'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function metro2010CouncilMatches(s,features){
 const out=new Map();if(!checkedMetro2010CouncilReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.originalReportingKey===u.referenceMayorReportingKey&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
'''.replace('SCOPE',json.dumps(pin['scopes'],ensure_ascii=False,separators=(',',':'))).replace('VERSION',ver).replace('HASH',pin['combinedHash'])
s=s.replace('const metro2010MayorReference=',f+'\nconst metro2010MayorReference=',1)
s=s.replace(" if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-mayor-corroborated')return metro2010MayorPlan",f" if(s?.historicalReferenceScope?.version==='{ver}')return metro2010CouncilPlan(registry,s);\n if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-mayor-corroborated')return metro2010MayorPlan").replace(" if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-mayor-corroborated')return metro2010MayorMatches",f" if(s?.historicalReferenceScope?.version==='{ver}')return metro2010CouncilMatches(s,features);\n if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-mayor-corroborated')return metro2010MayorMatches")
p.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text();start=s.index(" if(s.year===2014&&s.office==='council'");end=s.index(" if(s.year===2014&&s.office==='township'",start);part=s[start:end].replace('2014','2010')
old="const proof=read(['63000','65000','68000','66000','67000','64000'].includes(s.countyCode)?'reports/research-handoffs/20261222-2010-metro-council/scope-index.json.gz':'reports/research-handoffs/20261222-2010-county-council/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))"
new="const proof=read('reports/research-handoffs/20261222-2010-metro-council/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))"
assert old in part;part=part.replace(old,new).replace('u.districtCode!==r[6]||','u.districtCode!==r[6]||u.originalReportingKey!==r[7]||(s.historicalReferenceScope?.unitCodes?.[u.id]??null)!==r[8]||(u.referenceMayorReportingKey??null)!==r[9]||')
s=s[:start]+part+s[start:];p.write_text(s)
p=root/'history-villages.js';s=p.read_text().replace("'atlas-segis-201101-five-metro-mayor-corroborated',",f"'{ver}','atlas-segis-201101-five-metro-mayor-corroborated',");s=s.replace(r'(2010-mayor-regional\/|2018-',r'(2010-(?:mayor|council)-(?:regional|plains|mountain)\/|2018-');p.write_text(s)
for f in ['index.html','map-v60.html','history-villages.js','history-loader.js','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f;p.write_text(p.read_text().replace('20261222-2010-five-metro-mayor-v1','20261222-2010-five-metro-council-v1'))
p=root/'tests/history-dated-village-map.test.cjs';s=p.read_text().replace("assert.ok(plan.date<=s.electionDate||",f"assert.ok(plan.date<=s.electionDate||(plan.version==='{ver}'&&s.year===2010&&s.office==='council'&&plan.date==='2011-01-01')||",1).replace("assert.equal(x.originalReportingKey,s.units.find(u=>u.id===id).originalReportingKey)","assert.equal(x.originalReportingKey,s.office==='council'?s.units.find(u=>u.id===id).referenceMayorReportingKey:s.units.find(u=>u.id===id).originalReportingKey)").replace("{'2010-mayor-regional':3737","{'2010-mayor-regional':3737,'2010-council-regional':3737,'2010-council-plains':3737,'2010-council-mountain':3737").replace('[133514,47]','[144725,47]');p.write_text(s)
p=root/'tests/history-east-coast-village-reference.test.cjs';p.write_text(p.read_text().replace('a.equal(v.length,36)','a.equal(v.length,37)'))
