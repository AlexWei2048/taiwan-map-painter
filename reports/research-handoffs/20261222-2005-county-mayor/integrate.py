from pathlib import Path
import json,hashlib,shutil,gzip
src=Path(__file__).parent;out=src/'candidate';root=Path('/tmp/islnext/main');load=lambda p:json.loads(Path(p).read_text())
def write(p,x):p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
M=load(root/'assets/village-elections/manifest.json');G=load(root/'assets/village-geography.json');d=load(out/'manifest-addition.json');pin=load(out/'registry-pins.json');v='atlas-segis-201101-2005-county-mayor-corroborated'
assert not any(x['year']==2005 and x['office']=='mayor' for x in M['datasets'])
for e in d['counties']:
 dest=root/e['file'];dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(out/e['file'],dest)
M['datasets'].append(d);write(root/'assets/village-elections/manifest.json',M)
prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2008-national-corroborated')
files={c:x['file'] for c,x in pin.items() if x['n']};hashes={c:pin[c]['hash'] for c in files}
combined=hashlib.sha256(''.join(hashes[c] for c in sorted(hashes)).encode()).hexdigest()
assert all(hashlib.sha256((root/f).read_bytes()).hexdigest()==hashes[c] for c,f in files.items())
G['versions'].append(dict(version=v,date='2011-01-01',datePrecision='month',displayDate='2011-01（2005年县市长历史参考，投票日之后）',available=True,status='historical_reference',electionScope={'2005-12-03':{'mayor':['regional']}},countyFiles=files,sha256=combined,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hashes,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='2005-09至2008-12九个户政村里代码历史版完整镇名册逐版相同，唯一原名/旧镇代码，复用已核验2011-01历史参考。不得当作当届法定界。'))
(root/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=root/'reports/research-handoffs/20261222-2005-county-mayor';report.mkdir(parents=True,exist_ok=True)
for f in ['scope-index.json.gz','registry-pins.json','summary.json']:shutil.copy2(out/f,report/f)
for f in ['map-preflight.json','first-pins.json','direct-tv-pins.json','tv-pins.json','tv-verified.json','nccu-pins.json','nccu-check.json']:
 shutil.copy2(src/f,report/f)
(report/'preflight.json.gz').write_bytes(gzip.compress((src/'preflight.json').read_bytes(),mtime=0))
for f in ['fetch-2005.py','fetch-tv-2005.py','verify.py','verify-tv.py','map-preflight.py','nccu-check.py','materialize.py','integrate.py']:shutil.copy2(src/f,report/f)
p=root/'history-village-core.js';s=p.read_text()
# Reuse the strictly scoped 2004 validation pattern, not an unbounded auto-match.
start=s.index('const regional2004Reference=');end=s.index('function shardGeometrySelection(registry,s){',start)
patch=s[start:end].replace('regional2004','mayor2005').replace('checkedRegional2004','checkedMayor2005').replace("'atlas-segis-201101-2004-legislative-regional-corroborated'",repr(v)).replace('s.year!==2004','s.year!==2005').replace("s.electionDate!=='2004-12-11'","s.electionDate!=='2005-12-03'").replace("s.office!=='legislative'","s.office!=='mayor'").replace(" if(s.countyCode==='10002'&&(s.coverageScope!=='yl2004_regional_five_towns_verified_partial'||s.coverage?.excludedOriginalUnits!==144))return false;\n",'')
a=patch.index('Object.freeze(')+len('Object.freeze(');b=patch.index(');\n',a);patch=patch[:a]+json.dumps(pin,ensure_ascii=False,separators=(',',':'))+patch[b:];oldhash=next(x['sha256'] for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated');patch=patch.replace(oldhash,combined)
patch=patch.replace("x.town===u.town&&x.nameOfficial===u.nameOfficial","(x.town===u.town||(s.countyCode==='09020'&&u.townCode==='09020060'&&u.town==='乌丘乡'&&x.town==='乌坵乡'&&u.townOfficial==='烏坵鄉'&&x.townOfficial==='烏坵鄉'&&['09020060001','09020060002'].includes(x.id)))&&x.nameOfficial===u.nameOfficial")
s=s[:end]+patch+s[end:];s=s.replace('function shardGeometrySelection(registry,s){','function shardGeometrySelection(registry,s){\n if(s?.historicalReferenceScope?.version===mayor2005Version)return mayor2005Plan(registry,s);');s=s.replace('function shardReferenceMatches(s,features){','function shardReferenceMatches(s,features){\n if(s?.historicalReferenceScope?.version===mayor2005Version)return mayor2005Matches(s,features);');p.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text();i=s.index(" if(s.year===2004&&s.office")
block=""" if(s.year===2005&&s.office==='mayor'&&s.ballot==='regional'&&s.electionDate==='2005-12-03'){
  const proof=read('reports/research-handoffs/20261222-2005-county-mayor/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.units.length!==Object.keys(proof).length)return {checks,issues:[...issues,{scope:s.county,field:'2005_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-local-2005.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){const p=proof[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.unitType||p[4]!==u.contestId||p[5]!==u.archiveReportingKey||p[6]!==(m[u.id]??null)||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'2005_scope',state:'conflict'});}
  const con=ds.contests.find(a=>a.election_id==='2005-mayor'&&a.county_name===c);
  const cv=Object.fromEntries(ds.candidacies.filter(a=>a.contest_id===con.contest_id).map(a=>[String(a.ballot_number),a.votes]));
  record(c,s.units,con,cv);
  for(const town of [...new Set(s.units.map(u=>u.town))]){
   const p=ds.townProfiles.find(a=>a.office==='mayor'&&a.county===c&&a.town===town);
   const v=Object.fromEntries(ds.rows.filter(a=>a.type==='mayor'&&a.level==='town'&&a.county===c&&a.town===town).map(a=>[String(a.number),a.votes]));
   record(town,s.units.filter(u=>u.town===town),p,v);
  }
  return {checks,issues};
 }
"""
p.write_text(s[:i]+block+s[i:])
p=root/'scripts/village-evaluation.cjs';s=p.read_text().replace("[2004,2008].includes(r.year)&&['president','legislative'].includes(r.office)&&preMerge2008[r.countyCode]","(([2004,2008].includes(r.year)&&['president','legislative'].includes(r.office))||(r.year===2005&&r.office==='mayor'))&&preMerge2008[r.countyCode]")
s=s.replace("r.year===year||['mayor','council'].includes(office)&&year===2010","r.year===year||office==='mayor'&&year===2006&&r.year===2005&&r.date==='2005-12-03'||['mayor','council'].includes(office)&&year===2010")
p.write_text(s)
old='20261222-2004-legislative-v1';new='20261222-2005-mayor-v1'
for f in ['history-villages.js','history-loader.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f;s=p.read_text();assert old in s;s=s.replace(old,new)
 if f=='history-villages.js':
  s=s.replace('|2004-legislative-regional','|2005-mayor-regional\\/|2004-legislative-regional')
  a=" if(!['mayor','council'].includes(office)||year!==2010)return base;"
  b=""" if(office==='mayor'&&year===2006){
  const previous=rows.find(d=>d.year===2005&&d.office===office&&d.ballot===ballot);if(!previous)return base;
  const counties=[...new Map([...previous.counties,...(base?.counties||[])].map(c=>[c.code,c])).values()];
  return {...(base||previous),counties,coverage:{...(base||previous).coverage,expectedCounties:25,includedCounties:counties.length,status:counties.length===25?'complete':'partial'}};
 }
"""
  assert s.count(a)==1;s=s.replace(a,b+a)
 p.write_text(s)
print('Integrated',len(files),combined)
