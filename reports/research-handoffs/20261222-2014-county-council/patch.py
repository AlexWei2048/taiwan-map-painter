from pathlib import Path
import os
import json
root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent;reg=json.load(open(src/'registry-pins.json'))
c=root/'history-village-core.js';s=c.read_text();marker='const metro2014CouncilReference='
part='const county2014CouncilReference=Object.freeze('+json.dumps(reg['scopes'],ensure_ascii=False,separators=(',',':'))+');\n'
part+='''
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
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='COMBINED_HASH'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function county2014CouncilMatches(s,features){
 const out=new Map();if(!checkedCounty2014CouncilReference(s))return out;features=usableVillageFeatures(s,features);
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
'''.replace('COMBINED_HASH',reg['combinedHash'])
assert marker in s;s=s.replace(marker,part+'\n'+marker,1).replace('function shardGeometrySelection(registry,s){',"function shardGeometrySelection(registry,s){\n if(s?.historicalReferenceScope?.version==='atlas-10309-county-council-corroborated')return county2014CouncilPlan(registry,s);").replace('function shardReferenceMatches(s,features){',"function shardReferenceMatches(s,features){\n if(s?.historicalReferenceScope?.version==='atlas-10309-county-council-corroborated')return county2014CouncilMatches(s,features);");c.write_text(s)

p=root/'scripts/village-reconciliation.cjs';s=p.read_text()
old="if(s.year===2014&&s.office==='council'&&['63000','65000','68000','66000','67000','64000'].includes(s.countyCode)&&['regional','plains','mountain'].includes(s.ballot)){"
new="if(s.year===2014&&s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)){"
assert old in s;s=s.replace(old,new,1).replace("read('reports/research-handoffs/20261222-2014-metro-council/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))","read(['63000','65000','68000','66000','67000','64000'].includes(s.countyCode)?'reports/research-handoffs/20261222-2014-metro-council/scope-index.json.gz':'reports/research-handoffs/20261222-2014-county-council/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))",1);p.write_text(s)
p=root/'history-villages.js';s=p.read_text().replace("'atlas-10309-metro-council-corroborated','atlas-10309-township-corroborated'","'atlas-10309-county-council-corroborated','atlas-10309-metro-council-corroborated','atlas-10309-township-corroborated'");p.write_text(s)
for p in ['history-loader.js','history-villages.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 q=root/p;q.write_text(q.read_text().replace('20261222-2014-metro-council-v1','20261222-2014-county-council-v1'))
p=root/'tests/history-dated-village-map.test.cjs';s=p.read_text().replace("'2014-council-regional':4211","'2014-council-regional':7759").replace("'2014-council-plains':4211","'2014-council-plains':6805").replace("'2014-council-mountain':4211","'2014-council-mountain':6302").replace('[121544,47]','[129777,47]');p.write_text(s)
p=root/'tests/history-east-coast-village-reference.test.cjs';p.write_text(p.read_text().replace('a.equal(v.length,34)','a.equal(v.length,35)'))
