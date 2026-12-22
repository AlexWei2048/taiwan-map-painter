import json, csv, collections as C, re, hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
R=Path('/tmp/islnext/main');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
roots=Path('candidate');roots.mkdir(exist_ok=True)
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,separators=(',',':'),ensure_ascii=False)+'\n')
direct=json.load(open('direct-pins.json'));archive=json.load(open('cec-pins.json'));tv=json.load(open('tv-pins.json'));nccu=json.load(open('nccu-pins.json'))
scope={};pins={};summary={}
for y,date in [(1998,'1998-12-05'),(2001,'2001-12-01')]:
 data=json.load(open(f'{y}-official-preflight.json'));maps=json.load(open(f'{y}-map-preflight.json'))['maps'];f=json.load(open(R/f'assets/history-legislative-{y}.json'));form={a['contest_id']:a for a in f['contests']};cs=C.defaultdict(dict)
 for a in f['candidacies']:cs[a['contest_id']][a['ballot_number']]=a
 rawc={tuple(x[:2]+[x[2],x[5]]):x for x0 in csv.reader(open(f'{y}-elcand.csv',encoding='utf-8-sig')) if (x:=[v.strip() for v in x0])}
 bad=C.defaultdict(list)
 for _,r in data['bad'].items():bad[r['county']].append(r)
 b=C.defaultdict(list);ca=C.defaultdict(dict);mp=C.defaultdict(dict);sourceCounty={};coverMeta={}
 for r in data['good']:
  co=r['code'];c=r['county'];town=r['town'];townO=r['townOfficial'];dc=r['key'][2];tid=r['townCode'];cid=r['contest'];coO=r['countyOfficial'];sourceCounty[co]=''.join(r['key'][:2]);dups=C.Counter(u['nameOfficial'] for u in r['units'])
  if tid.endswith('000'):tid='source:'+':'.join(r['key'][:2]+[r['key'][3]])
  for v in r['units']:
   ukey=v['key'];uid=':'.join(ukey);name=v['nameOfficial'];kind='combined' if '、' in name else 'unresolved' if dups[name]>1 else 'village'
   vals=[]
   for n,num in sorted(v['votes'].items(),key=lambda x:int(x[0])):
    a=cs[cid][n];z=rawc[tuple(ukey[:3]+[n])];canid=a['candidacy_id'];can=dict(id=canid,number=n,name=a['candidate_name'],nameOfficial=re.sub(r'\s+','',z[6]),party=a['party_name'],candidacyRef=canid,officialElected=a['elected_official'],listBallot=False,districtCode=dc,contestId=cid,gender=a['gender'],incumbent=a['incumbent_at_election'])
    if canid in ca[co]:assert ca[co][canid]==can
    ca[co][canid]=can;vals.append([canid,num])
   st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],v['stats']))
   row=dict(id=uid,county=c,countyOfficial=coO,countyCode=co,town=town,townOfficial=townO,townCode=tid,name=norm(name),nameOfficial=name,sourceCode=None,originalReportingCode=ukey[4],originalReportingKey=uid,districtCode=dc,contestId=cid,unitType=kind,memberSourceCodes=[],statistics=st,votes=vals,sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
   if uid in maps:
    m=maps[uid];assert kind=='village' and m.startswith(tid);mp[co][uid]=m;row['historicalHouseholdVillageCode']=m;row['historicalHouseholdVillageCodeEvidence']='当届官方原完整乡镇名册、源代码及2004至2008十三版RIS全乡原名册一致；2011历史参考，非当届法定界'
   b[co].append(row)
  coverMeta.setdefault(co,[]).append({'town':town,'nccuAvailable':r['nccuAvailable'],'nccuConflicts':r['nccuConflict'],'tvConflicts':r['tvConflict']})
 vp='atlas-segis-201101-'+str(y)+'-legislative-regional-corroborated';files={co:prior['countyFiles'][co] for co in b if mp[co]};hh={co:prior['renderSHA256ByCounty'][co] for co in files};vh=hashlib.sha256(''.join(hh[co] for co in sorted(hh)).encode()).hexdigest()
 G['versions'].append(dict(version=vp,date='2011-01-01',datePrecision='month',displayDate=f'2011-01（{y}区域民代历史参考）',available=True,status='historical_reference',electionScope={date:{'legislative':['regional']}},countyFiles=files,sha256=vh,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='当届官方完整乡镇原名册与十三版RIS全乡名册、参考几何唯一对应；投票日之后的历史参考，未获可靠历史边界不着色。'))
 d=dict(id=f'{y}-legislative-regional',year=y,office='legislative',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=25,includedCounties=len(b),status='partial'))
 if y==1998:d['coverage']['scope']='25县市原表已全逐乡核验；历史边界及部分代码仍待独立核实。'
 scope[y]={};pins[y]={'versionHash':vh,'counties':{}};summary[y]={}
 for co,units in sorted(b.items()):
  c=units[0]['county'];coO=units[0]['countyOfficial'];u=C.Counter(x['unitType'] for x in units);n=sum(len(x['votes']) for x in units);m=mp[co];t=len({x['townCode'] for x in units})
  p=[dict(url=x[1],sha256=x[2],access='record',delivery='official_direct_village_town') for x in direct if x[0].startswith(f'{y}-{sourceCounty[co]}-')]
  p+=[dict(url=x[1],sha256=x[2],access='record',delivery='official_electronic_source_mirror') for x in archive if x[0].startswith(str(y)+'-')]
  p+=[dict(url=x[1],sha256=x[2],access='record',delivery='TaiwanVotes_same_family_corroboration') for x in tv if x[0]==f'區域立委_{y}_{coO}.csv']
  p+=[dict(url=x[1],sha256=x[2],access='record',delivery='NCCU_public_mirror_crosscheck') for x in nccu if x[0].startswith(str(y)+'-')]
  assert len(p)==11,(co,len(p))
  held=bad[c];coverage={'status':'partial' if held else 'complete','includedOriginalUnits':len(units),'excludedOriginalUnits':sum(x['n'] for x in held),'remainingTowns':[x['town'] for x in held]}
  s=dict(schemaVersion=1,year=y,nature='regular',electionDate=date,office='legislative',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=vp,date='2011-01-01',unitCodes=m),candidates=list(ca[co].values()),units=units,coverageScope='early_legislative_official_checked_towns',coverage=coverage,provenance=p,verification={'cec':{'status':'record','directOriginalCrosschecked':True},'taiwanvotes':{'status':'record','sameSourceFamilyAsCEC':True},'nccu':{'status':'partial_crosscheck','towns':coverMeta[co]},'decision':'中选会官方直接逐村及乡级和固定原档一致、与现行乡级票数和四统计闭合；TaiwanVotes同源交叉核对一致。政大村里资料差异保留原证，不将其层级/姓名异文覆盖原件。原表不闭合乡镇全组隔离。历史参考地图不声称投票日法定界。'})
  fn=f'assets/village-elections/{y}-legislative-regional/{co}.json';dump(roots/fn,s);d['counties'].append(dict(code=co,name=c,file=fn,units=len(units),villages=u['village'],combined=u['combined'],unresolved=u['unresolved'],towns=t));d['unitCount']+=len(units);d['candidateVoteCells']+=n
  proof={x['id']:[x['nameOfficial'],x['townCode'],x['town'],x['unitType'],x['districtCode'],x['contestId'],m.get(x['id']),list(x['statistics'].values()),x['votes']] for x in units};scope[y][co]={'units':proof,'coverage':coverage}
  pins[y]['counties'][co]={'county':c,'rows':len(units),'n':len(m),'file':files.get(co),'hash':hh.get(co)};summary[y][co]={'units':len(units),'votes':n,'stats':len(units)*4,'maps':len(m),'held':held}
 M['datasets'].append(d);print(y,len(b),d['unitCount'],d['candidateVoteCells'],len(maps),'held',len(data['bad']),flush=True)
dump(roots/'assets/village-elections/manifest.json',M);(roots/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=roots/'reports/research-handoffs/20261222-1998-2001-legislative-regional';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'registry-pins.json',pins);dump(report/'summary.json',summary)
for p in ['official-preflight.py','map-preflight.py','materialize.py','preflight.py','tv-crosscheck.py','fetch-direct.py','fetch-tv.py','nccu-pins.json','cec-pins.json','direct-pins.json','tv-pins.json']:shutil.copyfile(p,report/p)
for y in (1998,2001):
 d=json.load(open(f'{y}-official-preflight.json'));d.pop('good');dump(report/f'{y}-held-conflicts.json',d)
