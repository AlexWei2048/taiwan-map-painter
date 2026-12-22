import json,hashlib,gzip,shutil
from pathlib import Path
R=Path('/tmp/islnext/main');M=json.load(open('map-preflight.json'));P=json.load(open('registry-pins.json'));G=json.load(open(R/'assets/village-geography.json'))
report=R/'reports/research-handoffs/20261222-1997-2001-mayor';scope=json.loads(gzip.decompress((report/'scope-index.json.gz').read_bytes()))
old=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2008-national-corroborated');hashes={}
for y,cs in M.items():
 version='atlas-segis-201101-'+y+'-mayor-nccu-corroborated';files={c:x['file'] for c,x in P[y].items() if x['n']};hh={c:P[y][c]['hash'] for c in files};h=hashlib.sha256(''.join(hh[k] for k in sorted(hh)).encode()).hexdigest();hashes[y]=h
 G['versions'].append(dict(version=version,date='2011-01-01',datePrecision='month',displayDate='2011-01（'+y+'年县市长历史参考，投票日之后）',available=True,status='historical_reference',electionScope={{'1997':'1997-11-29','2001':'2001-12-01'}[y]:{'mayor':['regional']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=old['source'],attribution=old['attribution'],exactElectionDayBoundary=False,notes='政大当届村里票表与中选会直接上级核验；当届整乡原名册和2004-01至2008-12十三版户政原名册、代码严格相同，参考2011-01图形唯一对应；非当届法定界，不证明跨年同一性。'))
 for c,row in cs.items():
  p=R/f'assets/village-elections/{y}-mayor-regional/{c}.json';s=json.load(open(p));m=row['unitCodes'];s['historicalReferenceScope']={'version':version,'date':'2011-01-01','unitCodes':m}
  for u in s['units']:
   if u['id'] in m:u['historicalHouseholdVillageCode']=m[u['id']];u['historicalHouseholdVillageCodeEvidence']='完整当届政大原村里名册、CEC正式直接镇码及2004-2008十三版户政全镇名册一致；2011参考图'
  scope[y][c]['map']=m
  s['verification']['decision']+=' 2011参考图仅按全镇原名册与十三版户政名册完整一致和唯一代码关联；非当届法定界、未匹配不着色。'
  p.write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
(R/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
for f in ['map-preflight.py','map-preflight.json','registry-pins.json','integrate-map.py']:shutil.copyfile(f,report/f)
p=R/'history-village-core.js';s=p.read_text();idx=s.index('function shardGeometrySelection(registry,s){')
patch="""const earlyMayorPins=Object.freeze(PINS);
const earlyMayorVersions=Object.freeze(HASHES);
function checkedEarlyMayor(s){
 const y=String(s?.year),p=earlyMayorPins[y]?.[s?.countyCode],a=s?.historicalReferenceScope,m=a?.unitCodes;
 if(!p||s.electionDate!==({'1997':'1997-11-29','2001':'2001-12-01'})[y]||s.office!=='mayor'||s.ballot!=='regional'||s.nature!=='regular'||s.county!==p.county||s.coverageScope!=='early_mayor_nccu_checked_towns'||s.mapRenderable!==false||a?.version!=='atlas-segis-201101-'+y+'-mayor-nccu-corroborated'||a.date!=='2011-01-01'||!m||s.units.length!==p.rows||Object.keys(m).length!==p.n||new Set(Object.values(m)).size!==p.n)return false;
 return s.units.every(u=>u.county===s.county&&u.countyCode===s.countyCode&&u.sourceCode===null&&(!Object.hasOwn(m,u.id)||u.unitType==='village'&&u.historicalHouseholdVillageCode===m[u.id]&&u.townCode==='source:'+m[u.id].slice(0,8)));
}
function earlyMayorPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedEarlyMayor(s)||!Object.keys(s.historicalReferenceScope.unitCodes).length)return pending;
 const c=earlyMayorPins[String(s.year)][s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(q=>q.version===a.version&&q.date===a.date&&q.available===true&&q.status==='historical_reference'&&q.exactElectionDayBoundary===false);
 if(!v||v.sha256!==earlyMayorVersions[String(s.year)]||v.countyFiles?.[s.countyCode]!==c.file||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function earlyMayorMatches(s,features){
 const out=new Map();if(!checkedEarlyMayor(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(u.unitType==='village'&&x&&x.id===u.historicalHouseholdVillageCode&&x.county===s.county&&u.townCode==='source:'+x.townId&&x.townOfficial===u.townOfficial&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
""".replace('PINS',json.dumps(P,ensure_ascii=False,separators=(',',':'))).replace('HASHES',json.dumps(hashes))
s=s[:idx]+patch+s[idx:];s=s.replace("if(s?.coverageScope==='early_mayor_nccu_checked_towns')return {status:'boundary_pending',version:null,date:null,files:[]};","if(s?.coverageScope==='early_mayor_nccu_checked_towns')return earlyMayorPlan(registry,s);").replace('function shardReferenceMatches(s,features){',"function shardReferenceMatches(s,features){\n if(s?.coverageScope==='early_mayor_nccu_checked_towns')return earlyMayorMatches(s,features);");p.write_text(s)
p=R/'scripts/village-reconciliation.cjs';s=p.read_text().replace("||s.mapRenderable!==false||s.historicalReferenceScope)return {checks,issues:[...issues,{scope:c,field:'early_mayor_scope'","||s.mapRenderable!==false||JSON.stringify(s.historicalReferenceScope?.unitCodes)!==JSON.stringify(proof.map))return {checks,issues:[...issues,{scope:c,field:'early_mayor_scope'").replace("||u.sourceCode!==null||u.boundaryStatus!=='missing')issues.push({scope:u.id,field:'early_mayor_scope'","||u.sourceCode!==null||u.boundaryStatus!=='missing'||(proof.map[u.id]??null)!==(u.historicalHouseholdVillageCode??null))issues.push({scope:u.id,field:'early_mayor_scope'");p.write_text(s)
p=R/'history-villages.js';s=p.read_text().replace('暂无经核实当届村里图形，不以现代区界着色。','已核对完整名册与代码的村里可使用2011历史参考图，不是当届法定边界；未匹配保留表格，不以现代区界着色。');p.write_text(s)
p=R/'tests/early-mayor-nccu-villages.test.cjs';s=p.read_text().replace("a.equal(C.shardGeometrySelection(G,s).status,'boundary_pending');","a.equal(C.shardGeometrySelection(G,s).status,Object.keys(s.historicalReferenceScope.unitCodes).length?'historical_reference':'boundary_pending');");p.write_text(s)
print('maps',sum(x['n'] for y in P.values() for x in y.values()),hashes)
