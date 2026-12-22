import json,collections as C,hashlib,gzip,shutil,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
root=Path('/tmp/islnext/main');src=Path(__file__).parent
read=lambda p:json.loads(Path(p).read_text())
def write(p,x):
 p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
P=read(src/'verified.json'); MP=read(src/'map-preflight.json');M=read(root/'assets/village-elections/manifest.json');G=read(root/'assets/village-geography.json');prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2008-national-corroborated')
dp=read(src/'direct-tv-pins.json');fp=read(src/'first.json');ep=read(src/'mirror-pins.json');rp=read('/tmp/isl2004/ris-pins.json');nc=read(src/'nccu-check.json')
scope={};summary={};pins={};hashesByY={}
for y,ds in sorted(P.items()):
 year=int(y);date={'1996':'1996-03-23','2000':'2000-03-18'}[y];version=f'atlas-segis-201101-{y}-president-corroborated';H=read(root/f'assets/history-president-{y}.json')
 d=dict(id=f'{y}-president-regional',year=year,office='president',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage={'status':'partial','expectedCounties':25,'includedCounties':25,'scope':'25县市当届原表；2011-01历史参考，不是投票日法定边界；合报不拆。1996连江仅原7组未证完整村里范围，不着色。'})
 assert not any(x['id']==d['id'] for x in M['datasets'])
 pin={};sm={}
 for co,z in sorted(ds.items()):
  assert not z['issues'] and z['tvAggregateMatch']
  county=z['county'];con=next(x for x in H['contests'] if x['county_name']==county);coO=z['countyOfficial'];ca={str(x['ballot_number']):x for x in H['candidacies'] if x['contest_id']==con['contest_id']}
  cands=[dict(id=a['candidacy_id'],number=n,name=a['candidate_name'],nameOfficial=a['candidate_name_official'],party=a['party_name'],candidacyRef=a['candidacy_id'],officialElected=a['elected_official'],listBallot=False,contestId=con['contest_id'],gender=a['gender'],incumbent=a['incumbent_at_election']) for n,a in ca.items()]
  dup=C.Counter((r['townOfficial'],r['name'].strip()) for r in z['rows'].values());m={};units=[]
  for k,r in z['rows'].items():
   dep,li=k.split(':');orig=co[:2]+':'+co[2:]+':00:'+dep+':'+li;oc,od,ol=r['archiveCode'];old=oc[:2]+':'+oc[2:]+':00:'+od+':'+ol
   tc=r['risTownCode'];kind='combined' if '、' in r['name'] else 'unresolved' if dup[r['townOfficial'],r['name'].strip()]>1 or (year==1996 and co=='09007') else 'village';rid=MP[y]['matched'].get(co+':'+k)
   if rid:assert kind=='village' and rid.startswith(tc);m[orig]=rid
   u=dict(id=orig,county=county,countyOfficial=coO,countyCode=co,town=r['town'],townOfficial=r['townOfficial'],townCode=tc,name=norm(r['name']),nameOfficial=r['name'],sourceCode=None,originalReportingCode=li,originalReportingKey=orig,archiveReportingKey=old,districtCode='00',contestId=con['contest_id'],unitType=kind,memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats'])),votes=[[ca[n]['candidacy_id'],v] for n,v in sorted(r['votes'].items(),key=lambda x:int(x[0]))],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
   if rid:u.update(historicalHouseholdVillageCode=rid,historicalHouseholdVillageCodeEvidence='当届CEC全镇村里原名册与2004-01至2008-12各历史户政名册同一完整名单；2011参考，非当届界。')
   if kind=='unresolved':u['scopeNote']='1996连江原7组名称不足以确定全部村里范围；保留原统计组，不拆、不着色。' if year==1996 and co=='09007' else '官方原表同名分列，TV同名合计对账，保留原行，不拆、不着色。'
   units.append(u)
  prov=[dict(url=x[1],sha256=x[2],access='record',delivery='official_direct_original_scope') for x in dp if x[0].startswith(y+'-'+co+'-') or x[0]==y+'-tv-'+coO+'.csv']
  prov += [dict(url=x[1],sha256=x[2],access='record',delivery='fixed_original_electronic_CEC') for x in ep if x[0].startswith(y+'-') and x[3]]
  prov += [dict(url=x[1],sha256=x[2],access='record',delivery='NCCU_county_party_totals_corroboration') for x in fp if x[0]==f'A{y}005.PDF']
  prov += [dict(url=x[1],sha256=x[3],access='record',delivery='official_historical_RIS_village_registry_'+x[0]) for x in rp if x[2] in MP[y]['historicalRegistrySnapshots']]
  assert len(prov)==23,(y,co,len(prov))
  fn=f'assets/village-elections/{y}-president-regional/{co}.json'
  s=dict(schemaVersion=1,year=year,nature='regular',electionDate=date,office='president',ballot='regional',countyCode=co,county=county,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=version,date='2011-01-01',unitCodes=m),candidates=cands,units=units,provenance=prov,verification={'cec':{'status':'record','directOriginalCrosschecked':True},'taiwanvotes':{'status':'record','sameSourceFamilyAsCEC':True},'nccu':{'status':'county_totals_corroborated'}},decision='CEC直接原表+固定电子原档逐格核对，TV原名空格及同名合计对账，政大25县市候选得票和有效票均一致；乡镇县市与正式运行数据全部对账。1996嘉义义竹两条API乡镇父记录以原电子表的全乡应有合计确认。2011后年参考须当届CEC原名单与2004–2008历版RIS全镇名册相同；不称投票日法定边界。')
  write(root/fn,s);ct=C.Counter(u['unitType'] for u in units);n=sum(len(u['votes']) for u in units)
  d['counties'].append(dict(code=co,name=county,file=fn,units=len(units),villages=ct['village'],combined=ct['combined'],unresolved=ct['unresolved'],towns=len({u['townCode'] for u in units})));d['unitCount']+=len(units);d['candidateVoteCells']+=n
  pin[co]={'county':county,'rows':len(units),'n':len(m),'file':prior['countyFiles'].get(co) if m else None,'hash':prior['renderSHA256ByCounty'].get(co) if m else None}
  scope[y+'-'+co]={u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['unitType'],u['contestId'],u['archiveReportingKey'],m.get(u['id'])] for u in units}
  sm[co]={'units':len(units),'votes':n,'stats':4*len(units),'maps':len(m),'combined':ct['combined'],'unresolved':ct['unresolved']}
 M['datasets'].append(d);pins[y]=pin;summary[y]=sm
 files={c:x['file'] for c,x in pin.items() if x['n']};hashes={c:pin[c]['hash'] for c in files};combined=hashlib.sha256(''.join(hashes[c] for c in sorted(hashes)).encode()).hexdigest();hashesByY[y]=combined
 assert all(hashlib.sha256((root/f).read_bytes()).hexdigest()==hashes[c] for c,f in files.items())
 G['versions'].append(dict(version=version,date='2011-01-01',datePrecision='month',displayDate=f'2011-01（{y}年选举历史参考，投票日之后）',available=True,status='historical_reference',electionScope={date:{'president':['regional']}},countyFiles=files,sha256=combined,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hashes,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='当届CEC原村里全镇名册与2004-01至2008-12官方RIS十三版完整名册一致，逐村唯一原名及旧镇代码。2011后年参考，不是当届法定界。'))
 print(y,{k:sum(x[k] for x in sm.values()) for k in ['units','votes','stats','maps','combined','unresolved']})
write(root/'assets/village-elections/manifest.json',M);(root/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=root/'reports/research-handoffs/20261222-1996-2000-president';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
write(report/'summary.json',summary);write(report/'registry-pins.json',pins)
for f in ['map-preflight.json','first.json','direct-tv-pins.json','mirror-pins.json','preflight.json','nccu-check.json','fetch.py','verify.py','map-preflight.py','nccu-check.py','integrate.py']:shutil.copy2(src/f,report/f)
(report/'verified.json.gz').write_bytes(gzip.compress((src/'verified.json').read_bytes(),mtime=0))
# Dedicated scope refusal + fixed registry hashes, preserving existing release code.
p=root/'history-village-core.js';s=p.read_text();start=s.index('const mayor2005Reference=');end=s.index('function shardGeometrySelection(registry,s){',start);template=s[start:end]
for y in ('1996','2000'):
 pattern=template.replace('mayor2005',f'president{y}').replace('checkedMayor2005',f'checkedPresident{y}').replace("'atlas-segis-201101-2005-county-mayor-corroborated'",repr(f'atlas-segis-201101-{y}-president-corroborated')).replace('s.year!==2005',f's.year!=={y}').replace("s.electionDate!=='2005-12-03'",f"s.electionDate!=={repr({'1996':'1996-03-23','2000':'2000-03-18'}[y])}").replace("s.office!=='mayor'","s.office!=='president'")
 a=pattern.index('Object.freeze(')+len('Object.freeze(');b=pattern.index(');\n',a);pattern=pattern[:a]+json.dumps(pins[y],ensure_ascii=False,separators=(',',':'))+pattern[b:];old=next(x['sha256'] for x in G['versions'] if x['version']=='atlas-segis-201101-2005-county-mayor-corroborated');pattern=pattern.replace(old,hashesByY[y])
 s=s.replace('function shardGeometrySelection(registry,s){',pattern+'function shardGeometrySelection(registry,s){\n if(s?.historicalReferenceScope?.version===president'+y+'Version)return president'+y+'Plan(registry,s);',1)
 s=s.replace('function shardReferenceMatches(s,features){','function shardReferenceMatches(s,features){\n if(s?.historicalReferenceScope?.version===president'+y+'Version)return president'+y+'Matches(s,features);',1)
p.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text();i=s.index(' if(s.year===2005&&s.office')
block=""" if([1996,2000].includes(s.year)&&s.office==='president'&&s.ballot==='regional'&&s.electionDate===({1996:'1996-03-23',2000:'2000-03-18'})[s.year]){
  const proof=read('reports/research-handoffs/20261222-1996-2000-president/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.year+'-'+s.countyCode];
  if(!proof||s.units.length!==Object.keys(proof).length)return {checks,issues:[...issues,{scope:s.county,field:'early_president_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-president-'+s.year+'.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){const p=proof[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.unitType||p[4]!==u.contestId||p[5]!==u.archiveReportingKey||p[6]!==(m[u.id]??null)||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'early_president_scope',state:'conflict'});}
  const con=ds.contests.find(a=>a.county_name===c),cv=Object.fromEntries(ds.candidacies.filter(a=>a.contest_id===con.contest_id).map(a=>[String(a.ballot_number),a.votes]));
  record(c,s.units,con,cv);
  for(const town of [...new Set(s.units.map(u=>u.town))]){
   const p=ds.townProfiles.find(a=>a.county===c&&a.town===town);
   const v=Object.fromEntries(ds.rows.filter(a=>a.level==='town'&&a.county===c&&a.town===town).map(a=>[String(a.number),a.votes]));
   record(town,s.units.filter(u=>u.town===town),p,v);
  }
  return {checks,issues};
 }
"""
p.write_text(s[:i]+block+s[i:]);p=root/'scripts/village-evaluation.cjs';s=p.read_text().replace('[2004,2008].includes(r.year)','[1996,2000,2004,2008].includes(r.year)');p.write_text(s)
old='20261222-2005-mayor-v1';new='20261222-early-president-v1'
for f in ['history-villages.js','history-loader.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f;s=p.read_text();assert old in s;s=s.replace(old,new)
 if f=='history-villages.js':s=s.replace('|2005-mayor-regional','|(?:1996|2000)-president-regional\\/|2005-mayor-regional')
 p.write_text(s)
