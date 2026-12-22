from pathlib import Path
import json,hashlib,shutil
src=Path(__file__).parent;root=Path('/tmp/isl1271/main');out=src/'materialized';summ=json.load(open(out/'summary.json'))
read=lambda f:json.loads((root/f).read_text());write=lambda f,d:(root/f).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
ver='atlas-segis-201101-five-metro-mayor-corroborated';m=read('assets/village-elections/manifest.json');g=read('assets/village-geography.json')
assert not any(d['id']=='2010-mayor-regional' for d in m['datasets'])
entry=dict(id='2010-mayor-regional',year=2010,office='mayor',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,parentChecks=0,sourceFiles=[],coverage=dict(status='partial',expectedCounties=5,includedCounties=5,scope='2010五都市长原村里表3758单元，3737历史参考图；21保留票表。当届官方边界和村里代码仍待逐项核验。'))
paths={};hashes={};sourcehashes={};scopes={};scopeProof={}
(root/'assets/village-elections/2010-mayor-regional').mkdir(exist_ok=True);(root/'assets/village-history/2011-01-01').mkdir(exist_ok=True)
rd=root/'reports/research-handoffs/20261222-2010-five-metro-mayor';rd.mkdir(exist_ok=True)
for c,a in summ.items():
 df=f'assets/village-elections/2010-mayor-regional/{c}.json';gf=f'assets/village-history/2011-01-01/{c}-mayor-reference.json'
 d=json.load(open(out/(c+'-votes.json')))
 for x in d['provenance']:
  x['delivery']={'official_public_direct_village_tickets':'official_public_direct_village_candidate_votes','official_public_direct_village_profiles':'official_public_direct_village_voting_statistics'}.get(x['delivery'],x['delivery'])
 write(df,d);shutil.copyfile(out/(c+'-map.json'),root/gf)
 maps=d['historicalReferenceScope']['unitCodes'];held=[u['id'] for u in d['units'] if u['id'] not in maps]
 h=hashlib.sha256((root/gf).read_bytes()).hexdigest();hashes[c]=h;paths[c]=gf;sourcehashes[c]=hashlib.sha256((src/(c+'-geo-10012.json')).read_bytes()).hexdigest()
 scopes[c]={'county':a['city'],'rows':a['units'],'n':a['maps'],'held':held,'file':gf,'hash':h}
 scopeProof[c]=json.load(open(out/(c+'-scope.json')))
 entry['counties'].append(dict(code=c,name=a['city'],file=df,units=a['units'],villages=a['units'],combined=0,unresolved=0,towns=a['towns']))
 entry['unitCount']+=a['units'];entry['candidateVoteCells']+=a['votes'];entry['parentChecks']+=a['parentChecks'];entry['sourceFiles']+=d['provenance']
m['datasets'].append(entry);write('assets/village-elections/manifest.json',m)
sha=hashlib.sha256(''.join(hashes[c] for c in sorted(hashes)).encode()).hexdigest()
v=dict(version=ver,date='2011-01-01',datePrecision='month',displayDate='2011-01（改制后历史参考）',available=True,status='historical_reference',electionScope={'2010-11-27':{'mayor':['regional']}},countyFiles=paths,sha256=sha,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hashes,source='https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012',sourceHashes=sourcehashes,excluded=[],offmapParts=[],attribution='内政部 SEGIS 2011-01（来源包日期10012，实际原始资料日期据方法说明）；Kaz9487/tw-election-atlas 简化转制；内政部户政司2010改制前后区里名称代码对照表；仅供历史参考',license='https://data.gov.tw/license',exactElectionDayBoundary=False)
g['versions'].append(v);(root/'assets/village-geography.json').write_text(json.dumps(g,ensure_ascii=False,indent=2)+'\n')
(rd/'scope-index.json').write_text(json.dumps(scopeProof,ensure_ascii=False,separators=(',',':'))+'\n')
for fn in ['sources.json','archive-index.json','geo-source-index.json','merger-crosswalk-index.json','nccu-check.json','geometry-proof.json','crosswalk-match.json','match-crosswalk.py','render-geo.py','materialize-preflight.py','verify.py','fetch.py','fetch-geometry.py','crosswalk-fetch.py','patch-staged.py']:
 shutil.copyfile(src/fn,rd/fn)
shutil.copyfile(out/'summary.json',rd/'summary.json')
# explicit dated contract: do not derive geographic ID from CEC's old reporting number.
p=root/'history-village-core.js';s=p.read_text()
f='''const metro2010MayorReference=Object.freeze(SCOPE);
function checkedMetro2010MayorReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=metro2010MayorReference[s?.countyCode];
 if(!c||s.year!==2010||s.electionDate!=='2010-11-27'||s.nature!=='regular'||s.office!=='mayor'||s.ballot!=='regional'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='VERSION'||a.date!=='2011-01-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>u.county===s.county&&u.countyCode===s.countyCode&&u.contestId==='2010-mayor:'+s.county+':regional:'+s.county&&u.unitType==='village'&&u.sourceCode===null&&u.votes?.every(([id])=>id.startsWith(u.contestId+':'))&&/^[0-9]{5}:[0-9]{3}:[0-9]{4}$/.test(u.originalReportingKey)&&u.id===u.originalReportingKey.slice(0,2)+':'+u.originalReportingKey.slice(2,5)+':00:'+u.originalReportingKey.slice(6)&&u.originalReportingCode===u.originalReportingKey.slice(-4)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):typeof m[u.id]==='string'&&m[u.id].startsWith(u.townCode)));
}
function metro2010MayorPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedMetro2010MayorReference(s))return pending;
 const c=metro2010MayorReference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='HASH'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function metro2010MayorMatches(s,features){
 const out=new Map();if(!checkedMetro2010MayorReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.originalReportingKey===u.originalReportingKey&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
'''.replace('SCOPE',json.dumps(scopes,ensure_ascii=False,separators=(',',':'))).replace('VERSION',ver).replace('HASH',sha)
s=s.replace('const metro2014MayorReference=',f+'\nconst metro2014MayorReference=',1)
s=s.replace(" if(s?.historicalReferenceScope?.version==='atlas-10309-six-metro-mayor-corroborated')return metro2014MayorPlan",f" if(s?.historicalReferenceScope?.version==='{ver}')return metro2010MayorPlan(registry,s);\n if(s?.historicalReferenceScope?.version==='atlas-10309-six-metro-mayor-corroborated')return metro2014MayorPlan").replace(" if(s?.historicalReferenceScope?.version==='atlas-10309-six-metro-mayor-corroborated')return metro2014MayorMatches",f" if(s?.historicalReferenceScope?.version==='{ver}')return metro2010MayorMatches(s,features);\n if(s?.historicalReferenceScope?.version==='atlas-10309-six-metro-mayor-corroborated')return metro2014MayorMatches")
p.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text().replace(' const localMayor='," const metro2010=s.year===2010&&s.electionDate==='2010-11-27'&&s.office==='mayor'&&s.ballot==='regional'&&"+json.dumps(list(summ))+".includes(s.countyCode);\n const localMayor=").replace('||metro2014||','||metro2014||metro2010||',1)
s=s.replace(' }else if(localMayor){',''' }else if(localMayor){
  if(metro2010){
   const proof=read('reports/research-handoffs/20261222-2010-five-metro-mayor/scope-index.json',p=>JSON.parse(fs.readFileSync(p)))[s.countyCode];
   if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'metro2010_source_scope',state:'conflict'}]};
   for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.originalReportingKey!==r[5]||(s.historicalReferenceScope?.unitCodes?.[u.id]??null)!==r[6]||u.votes.length!==s.candidates.length||new Set(u.votes.map(([id])=>id)).size!==s.candidates.length)issues.push({scope:u.id,field:'metro2010_source_scope',state:'conflict'});}
  }''',1).replace('(s.year===2014||island2018)?','(s.year===2014||metro2010||island2018)?').replace('(s.year===2026||s.year===2014||island2018)?','(s.year===2026||s.year===2014||metro2010||island2018)?')
p.write_text(s)
p=root/'history-villages.js';s=p.read_text().replace("'atlas-10309-six-metro-mayor-corroborated',",f"'{ver}','atlas-10309-six-metro-mayor-corroborated',").replace("(/^(assets", "(/^(assets") # explicit shard version below
s=s.replace('(2018-|2014-', '(2010-mayor-regional/|2018-|2014-') if False else s
# JS regex escaped slash needed: match additional path.
s=s.replace('(2018-|2014-',r'(2010-mayor-regional\/|2018-|2014-')
p.write_text(s)
for p in [root/x for x in ['index.html','map-v60.html','history-villages.js','history-loader.js','tests/yunlin-village-assets-version.test.cjs']]:
 p.write_text(p.read_text().replace('20261222-2014-county-council-v1','20261222-2010-five-metro-mayor-v1'))
p=root/'tests/history-dated-village-map.test.cjs';s=p.read_text().replace("assert.ok(plan.date<=s.electionDate||",f"assert.ok(plan.date<=s.electionDate||(plan.version==='{ver}'&&s.year===2010&&s.office==='mayor'&&plan.date==='2011-01-01')||",1).replace("if(p.length===5)assert.equal(x.id,p[0]+p[1]+p[3]+p[4].slice(-3),id);","if(s.year===2010){assert.equal(x.originalReportingKey,s.units.find(u=>u.id===id).originalReportingKey);assert.equal(x.id,s.historicalReferenceScope.unitCodes[id]);}else if(p.length===5)assert.equal(x.id,p[0]+p[1]+p[3]+p[4].slice(-3),id);",1).replace("{'2014-mayor-regional':7759","{'2010-mayor-regional':3737,'2014-mayor-regional':7759",1).replace('[129777,47]','[133514,47]')
p.write_text(s)
p=root/'tests/history-east-coast-village-reference.test.cjs';p.write_text(p.read_text().replace('a.equal(v.length,35)','a.equal(v.length,36)'))
print('Staged',entry['unitCount'],entry['candidateVoteCells'],entry['parentChecks'],sha)
