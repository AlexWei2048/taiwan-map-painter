from pathlib import Path
import json,os
root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent
pin=json.load(open(src/'registry-pins.json'));ver='atlas-segis-201101-2009-county-mayor-corroborated'
p=root/'history-village-core.js';s=p.read_text()
f='''const county2009MayorReference=Object.freeze(SCOPE);
function checkedCounty2009MayorReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=county2009MayorReference[s?.countyCode];
 if(!c||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.office!=='mayor'||s.ballot!=='regional'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='VERSION'||a.date!=='2011-01-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>u.county===s.county&&u.countyCode===s.countyCode&&u.contestId==='2009-mayor:'+s.county+':regional:'+s.county&&u.unitType==='village'&&u.sourceCode===null&&u.votes?.every(([id])=>id.startsWith(u.contestId+':'))&&/^[0-9]{5}:[0-9]{3}:[0-9]{4}$/.test(u.originalReportingKey)&&u.originalReportingKey.startsWith(s.countyCode+':')&&/^[0-9]{5}:[0-9]{3}:[0-9]{4}$/.test(u.archiveReportingKey)&&u.id===u.originalReportingKey.slice(0,2)+':'+u.originalReportingKey.slice(2,5)+':00:'+u.originalReportingKey.slice(6)&&u.originalReportingCode===u.originalReportingKey.slice(-4)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):typeof m[u.id]==='string'&&m[u.id].startsWith(u.townCode)));
}
function county2009MayorPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedCounty2009MayorReference(s))return pending;
 const c=county2009MayorReference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!c.n||!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='HASH'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function county2009MayorMatches(s,features){
 const out=new Map();if(!checkedCounty2009MayorReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.originalReportingKey===u.originalReportingKey&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
'''.replace('SCOPE',json.dumps(pin['scopes'],ensure_ascii=False,separators=(',',':'))).replace('VERSION',ver).replace('HASH',pin['combinedHash'])
s=s.replace('const metro2010MayorReference=',f+'\nconst metro2010MayorReference=',1)
s=s.replace(" if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-mayor-corroborated')return metro2010MayorPlan",f" if(s?.historicalReferenceScope?.version==='{ver}')return county2009MayorPlan(registry,s);\n if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-mayor-corroborated')return metro2010MayorPlan").replace(" if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-mayor-corroborated')return metro2010MayorMatches",f" if(s?.historicalReferenceScope?.version==='{ver}')return county2009MayorMatches(s,features);\n if(s?.historicalReferenceScope?.version==='atlas-segis-201101-five-metro-mayor-corroborated')return metro2010MayorMatches")
p.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text().replace(' const localMayor='," const county2009=s.year===2009&&s.electionDate==='2009-12-05'&&s.office==='mayor'&&s.ballot==='regional'&&"+json.dumps(list(pin['scopes']))+".includes(s.countyCode);\n const localMayor=").replace('||metro2010||','||metro2010||county2009||',1)
s=s.replace(' }else if(localMayor){',''' }else if(localMayor){
  if(county2009){
   const proof=read('reports/research-handoffs/20261222-2009-county-mayor/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
   if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'county2009_source_scope',state:'conflict'}]};
   for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.originalReportingKey!==r[5]||(s.historicalReferenceScope?.unitCodes?.[u.id]??null)!==r[6]||u.archiveReportingKey!==r[7]||u.votes.length!==s.candidates.length||new Set(u.votes.map(([id])=>id)).size!==s.candidates.length)issues.push({scope:u.id,field:'county2009_source_scope',state:'conflict'});}
  }''',1).replace('(s.year===2014||metro2010||island2018)?','(s.year===2014||metro2010||county2009||island2018)?').replace('(s.year===2026||s.year===2014||metro2010||island2018)?','(s.year===2026||s.year===2014||metro2010||county2009||island2018)?')
p.write_text(s)
p=root/'history-villages.js';s=p.read_text().replace("'atlas-segis-201101-five-metro-mayor-corroborated',",f"'{ver}','atlas-segis-201101-five-metro-mayor-corroborated',").replace(r'(2010-(?:mayor',r'(2009-mayor-regional\/|2010-(?:mayor');p.write_text(s)
for f in ['index.html','map-v60.html','history-villages.js','history-loader.js','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f;p.write_text(p.read_text().replace('20261222-2010-five-metro-council-v1','20261222-2009-county-mayor-v1'))
p=root/'tests/history-dated-village-map.test.cjs';s=p.read_text().replace("assert.ok(plan.date<=s.electionDate||",f"assert.ok(plan.date<=s.electionDate||(plan.version==='{ver}'&&s.year===2009&&s.office==='mayor'&&plan.date==='2011-01-01')||",1).replace("if(s.year===2010){","if(s.year===2009||s.year===2010){",1).replace("{'2010-mayor-regional':3737","{'2009-mayor-regional':3440,'2010-mayor-regional':3737").replace('[144725,47]','[148165,47]');p.write_text(s)
p=root/'tests/history-east-coast-village-reference.test.cjs';p.write_text(p.read_text().replace('a.equal(v.length,37)','a.equal(v.length,38)'))
