import json,csv,collections as C,hashlib,gzip,re,zipfile,os
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
R=Path(os.environ['ISLAND_REPO_ROOT']).resolve();A=R/'assets/village-elections'
p=Path('direct-screen.json');S=json.load(open(p));M=json.load(open(A/'manifest.json'));G=json.load(open(R/'assets/village-geography.json'))
proofPath=R/'reports/research-handoffs/20261222-1997-2001-mayor/scope-index.json.gz';proof=json.loads(gzip.decompress(proofPath.read_bytes()))
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
def write(p,v,pretty=False):Path(p).parent.mkdir(parents=True,exist_ok=True);Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2 if pretty else None,separators=None if pretty else (',',':'))+'\n')
pins=json.load(open('ris-pins.json')); rosters=[]
for _,url,f,h,size,names in pins:
 q=Path('ris')/f;assert sha(q)==h and q.stat().st_size==size;z=zipfile.ZipFile(q);assert z.namelist()==names;d={}
 for l in z.read(names[0]).decode('cp950','replace').splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m,(f,l)
  k,name=m.groups();assert k not in d;d[k]=name.strip()
 rosters.append(d)
first=rosters[0];towns={k[:8] for d in rosters for k in d};bad=set()
for tc in towns:
 a=[{k:n for k,n in d.items() if k.startswith(tc)} for d in rosters]
 if any(x!=a[0] for x in a[1:]) or any('�' in n for n in a[0].values()):bad.add(tc)
urls=dict(x.rstrip().split(' ',1) for x in open('targets'));mirrors=dict(x.rstrip().split(' ',1) for x in open('urls'));files=[];results={};mapPins={};versionHashes={};sourceScope={}
for key,s in sorted(S.items()):
 y,co=key.split('-');date={'1997':'1997-11-29','2001':'2001-12-01'}[y];lev=13 if y=='1997' else 14;c=s['county'];city=norm(c)
 if key=='1997-10006':continue
 H=json.load(open(f'{y}-formal.json'));con=next(a for a in H['contests'] if a['election_id']==f'{y}-mayor' and a['county_name']==city);roster=[a for a in H['candidacies'] if a['contest_id']==con['contest_id']]
 can={str(int(a['ballot_number'])):dict(id=a['candidacy_id'],number=str(int(a['ballot_number'])),name=a['candidate_name'],nameOfficial=a.get('candidate_name_official'),party=a['party_name'],candidacyRef=a['candidacy_id'],officialElected=a['elected_official'],listBallot=False,contestId=con['contest_id'],gender=a['gender'],incumbent=a['incumbent_at_election']) for a in roster}
 B={tuple(r[:5]):r[5] for r in csv.reader(open(y+'-elbase.csv',encoding='utf-8-sig'))}
 ck=next(k for k,v in B.items() if v==c and k[-2:]<=('000','0000') and k[-2]=='000');b={norm(v):k for k,v in B.items() if k[:2]==ck[:2] and k[3]!='000' and k[4]=='0000'}
 ps={(k[0],k[1],k[3].zfill(3)):[int(k[i]) for i in (9,8,6,7)] for k in csv.reader(open(y+'-elprof.csv',encoding='utf-8-sig')) if k[4]=='0000' and k[5]=='0'}
 vv=C.defaultdict(dict)
 for a in csv.reader(open(y+'-elctks.csv',encoding='utf-8-sig')):
  if a[4]=='0000' and a[5]=='0':vv[a[0],a[1],a[3].zfill(3)][str(int(a[6]))]=int(a[7])
 by=C.defaultdict(list)
 for u in s['accepted']:by[norm(u['townOfficial'])].append(u)
 allFormal={a['town'] for a in H['townProfiles'] if a['county']==city and a['office']=='mayor'}
 rem=(set(norm(t) for t in s['held'])|set(norm(t) for t in s['directHeld'])|allFormal)-set(by)
 if co=='09020' and '乌丘乡' in rem:rem.discard('乌坵乡')
 # Source town labels and formal town labels are both retained. Only original old archive name + same parent vectors where all agree.
 units=[];checks={}
 for t,us in sorted(by.items()):
  old=b.get(t)
  if not old:raise ValueError((y,co,t,'missing old code'))
  oldk=old[0],old[1],old[3].zfill(3);st=[sum(u['stats'][i] for u in us) for i in range(4)];vt={n:sum(u['votes'][n] for u in us) for n in can}
  assert ps[oldk]==st and vv[oldk]==vt,(key,t,ps.get(oldk),st,vv.get(oldk),vt)
  checks[t]={'oldArchiveKey':list(old),'directKey':us[0]['originalTownKey'],'stableTownCode':us[0]['townCode'],'statistics':st,'votes':vt}
  for u in us:
   tc=u['townCode'];name=u['nameOfficial'];uid=f'nccu:{y}:{co}:{tc}:'+hashlib.sha256(name.encode()).hexdigest()[:16]
   typ='combined' if '、' in name else 'unresolved' if any(ch in name for ch in ['.','．','?','�','(合','（合']) else 'village'
   units.append(dict(id=uid,county=city,countyOfficial=c,countyCode=co,town=t,townOfficial=u['townOfficial'],townCode=tc,name=norm(name),nameOfficial=name,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=list(old),districtCode='00',contestId=con['contest_id'],unitType=typ,memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats'])),votes=[[can[n]['id'],v] for n,v in sorted(u['votes'].items(),key=lambda a:int(a[0]))],sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis=u['invalidVotesBasis']))
 assert len(set(u['id'] for u in units))==len(units)
 geoPath=f'assets/village-history/2011-01-01/{co}-2008-reference.json';gp=R/geoPath;geo={g['id']:g for g in json.load(open(gp))} if gp.exists() else {};m={};geoProof={};townGroups=C.defaultdict(list)
 for u in units:townGroups[u['townCode'].removeprefix('source:')].append(u)
 for tc,rs in townGroups.items():
  reg={k:n for k,n in first.items() if k.startswith(tc)}
  if not tc.isdigit() or tc in bad or not reg or any(u['unitType']!='village' for u in rs) or C.Counter(u['nameOfficial'] for u in rs)!=C.Counter(reg.values()) or len({u['nameOfficial'] for u in rs})!=len(rs):continue
  for u in rs:
   ids=[i for i,name in reg.items() if name==u['nameOfficial']]
   if len(ids)!=1:continue
   rid=ids[0];g=geo.get(rid)
   if not g or g['nameOfficial']!=u['nameOfficial'] or g['townId']!=tc or g['townOfficial']!=u['townOfficial'] or g['county']!=city or not g['d']:continue
   assert rid not in m.values();m[u['id']]=rid;u['historicalHouseholdVillageCode']=rid;u['historicalHouseholdVillageCodeEvidence']='政大当届完整乡镇原印村名、CEC直接镇码与2004-2008十三版户政完整名册一致，2011参考图'
  geoProof[tc]={'roster':len(reg),'matched':sum(u['id'] in m for u in rs)}
 ver='atlas-segis-201101-'+y+'-mayor-nccu-corroborated';v=next(x for x in G['versions'] if x['version']==ver)
 if m:
  v['countyFiles'][co]=geoPath;v['renderSHA256ByCounty'][co]=sha(gp)
 mapPins.setdefault(y,{})[co]={'county':city,'rows':len(units),'n':len(m),'file':geoPath if m else None,'hash':sha(gp) if m else None}
 prov=[]
 for name,id,delivery,url in [(f'{lev}-votes.csv','nccu-votes','nccu_published_table_mirror',mirrors[f'{lev}-votes.csv']),(f'{lev}-stats.csv','nccu-stats','nccu_published_table_mirror',mirrors[f'{lev}-stats.csv'])]+[(key+'-'+k,id,deliv,urls[key+'-'+k]) for k,id,deliv in [('tv.csv','taiwanvotes','taiwanvotes_nccu_derived'),('profiles.json','cec-parent-stats','official_town_profile'),('tickets.json','cec-parent-votes','official_town_votes')]]:
  prov.append(dict(id=id,url=url,sha256=sha(name),delivery=delivery,access='record'))
 for k in ('elbase','elctks','elprof'):
  import urllib.parse
  prov.append(dict(id='cec-old-'+k,url='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/'+urllib.parse.quote(f'voteData/{y}縣市長/{k}.csv'),sha256=sha(f'{y}-{k}.csv'),delivery='fixed_original_archive',access='record'))
 cv=dict(status='partial',sourceUnits=s['totalUnits'],includedUnits=len(units),remainingTowns=sorted(rem))
 assert rem
 sh=dict(schemaVersion=1,year=int(y),nature='regular',electionDate=date,office='mayor',ballot='regional',countyCode=co,county=city,mapRenderable=False,boundaryVersion=None,candidates=list(can.values()),units=units,coverageScope='early_mayor_nccu_checked_towns',coverage=cv,provenance=prov,verification=dict(cec=dict(status='town_original_parent_reconciled',villageDirect='not_available'),taiwanvotes=dict(status='record',sameSourceFamilyAsNCCU=True),nccu=dict(status='record',delivery='pinned_public_mirror_and_direct_sample_verified'),decision='政大固定村里票表与TaiwanVotes逐原名逐候选人票数、旧中选会档案同名镇及直接CEC现行乡镇原表四统计全部对账；本次只取无冲突的乡镇，其他原名和上级标签冲突隔离，不改写/倒推。--仅算式实投减有效明示0；2011参考图非当届法定界。'),historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=m))
 f=A/f'{y}-mayor-regional/{co}.json';assert not f.exists();write(f,sh);files.append(str(f.relative_to(R)))
 pidx={u['id']:[u['nameOfficial'],u['town'],u['townCode'],u['unitType'],u['contestId'],u['invalidVotesBasis'],[u['statistics'][i] for i in ['registered_voters','ballots_cast','valid_votes','invalid_votes']],dict((next(c['number'] for c in can.values() if c['id']==id),v)for id,v in u['votes'])] for u in units}
 proof[y][co]={'units':pidx,'coverage':cv,'map':m}
 d=next(x for x in M['datasets'] if x['id']==f'{y}-mayor-regional');ct=C.Counter(u['unitType']for u in units);nv=sum(len(u['votes']) for u in units)
 d['counties'].append(dict(code=co,name=city,file=str(f.relative_to(R)),units=len(units),villages=ct['village'],combined=ct['combined'],unresolved=ct['unresolved'],towns=len(by)));d['counties'].sort(key=lambda x:x['code']);d['unitCount']+=len(units);d['candidateVoteCells']+=nv;d['coverage']['includedCounties']=len(d['counties'])
 results[key]={'units':len(units),'votes':nv,'statistics':4*len(units),'maps':len(m),'towns':len(by),'remainingTowns':sorted(rem),'directParentChecks':checks,'mapProof':geoProof,'sourceFiles':prov}
 print(key,len(units),nv,len(m),len(by),len(rem),flush=True)
for y in ('1997','2001'):
 v=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-'+y+'-mayor-nccu-corroborated');v['sha256']=hashlib.sha256(''.join(v['renderSHA256ByCounty'][k] for k in sorted(v['renderSHA256ByCounty'])).encode()).hexdigest();versionHashes[y]=v['sha256']
write(A/'manifest.json',M);files.append('assets/village-elections/manifest.json');write(R/'assets/village-geography.json',G,True);files.append('assets/village-geography.json')
proofPath.write_bytes(gzip.compress(json.dumps(proof,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));files.append(str(proofPath.relative_to(R)))
out=R/'reports/research-handoffs/20261223-1997-2001-mayor-partial-town'
out.mkdir(parents=True,exist_ok=True);write(out/'replay.json',{'results':results,'mapPins':mapPins,'versionHashes':versionHashes,'risPins':pins,'held':{k:{'formal':v['held'],'direct':v.get('directHeld',{})} for k,v in S.items()}});files.append(str((out/'replay.json').relative_to(R)))
Path('changed').write_text('\n'.join(files)+'\n');print('TOTAL', {k:sum(a[k] for a in results.values()) for k in ['units','votes','statistics','maps','towns']})
