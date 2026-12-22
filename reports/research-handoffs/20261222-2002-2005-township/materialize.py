import json,csv,collections as C,re,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
R=Path('/tmp/islnext/main');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
roots=Path('candidate');roots.mkdir(exist_ok=True)
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,separators=(',',':'),ensure_ascii=False)+'\n')
direct=json.load(open('direct-pins.json'));archive=json.load(open('cec-pins.json'));tv=json.load(open('tv-pins.json'));nccu=json.load(open('nccu-pins.json'))
scope={};pins={};summary={}
for y,date in [(2002,'2002-01-26'),(2005,'2005-12-03')]:
 data=json.load(open(f'{y}-official-preflight.json'));maps=json.load(open(f'{y}-map-preflight.json'))['maps'];f=json.load(open(R/f'assets/history-local-{y}.json'));form={a['contest_id']:a for a in f['contests']};cs=C.defaultdict(dict)
 for a in f['candidacies']:cs[a['contest_id']][str(a['ballot_number'])]=a
 bad=C.defaultdict(list)
 for _,r in data['bad'].items():bad[r['county']].append(r)
 b=C.defaultdict(list);ca=C.defaultdict(dict);mp=C.defaultdict(dict);sourceCounty={};coverMeta={}
 for r in data['good']:
  co=r['code'];c=r['county'];town=r['town'];townO=r['townOfficial'];tid=r['townCode'];cid=r['contest'];coO=r['countyOfficial'];sourceCounty[co]=''.join(r['key'][:2]);dups=C.Counter(u['nameOfficial'] for u in r['units'])
  if tid.endswith('000'):tid='source:'+':'.join(r['key'])
  for v in r['units']:
   ukey=v['key'];orig=':'.join(ukey);uid=':'.join(ukey[:2]+['00']+ukey[2:]);name=v['nameOfficial'];kind='combined' if '、' in name else 'unresolved' if dups[name]>1 else 'village'
   vals=[]
   for n,num in sorted(v['votes'].items(),key=lambda x:int(x[0])):
    a=cs[cid][n];canid=a['candidacy_id'];can=dict(id=canid,number=n,name=a['candidate_name'],nameOfficial=a.get('candidate_name_official',a['candidate_name']),party=a['party_name'],candidacyRef=canid,officialElected=a['elected_official'],contestId=cid,gender=a.get('gender'),incumbent=a.get('incumbent_at_election'))
    if canid in ca[co]:assert ca[co][canid]==can
    ca[co][canid]=can;vals.append([canid,num])
   st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],v['stats']))
   row=dict(id=uid,county=c,countyOfficial=coO,countyCode=co,town=town,townOfficial=townO,townCode=tid,name=norm(name),nameOfficial=name,sourceCode=None,originalReportingCode=ukey[3],originalReportingKey=orig,districtCode='00',contestId=cid,unitType=kind,memberSourceCodes=[],statistics=st,votes=vals,sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
   if y==2002:row['statisticsSource']='NCCU publicly mirrored original village statistics';row['invalidVotesBasis']='derived_from_printed_cast_minus_valid' if v['derivedInvalidZero'] else 'printed'
   if orig in maps:
    m=maps[orig];assert kind=='village' and m.startswith(tid);mp[co][uid]=m;row['historicalHouseholdVillageCode']=m;row['historicalHouseholdVillageCodeEvidence']='当届官方完整乡镇名册与2004至2008十三版RIS完整全乡名册一致；2011历史参考，非当届法定界'
   b[co].append(row)
  coverMeta.setdefault(co,[]).append({'town':town,'nccuConflicts':r['nccuConflicts'],'tvConflicts':r['tvConflicts']})
 vp='atlas-segis-201101-'+str(y)+'-township-regional-corroborated';files={co:prior['countyFiles'][co] for co in b if mp[co]};hh={co:prior['renderSHA256ByCounty'][co] for co in files};vh=hashlib.sha256(''.join(hh[co] for co in sorted(hh)).encode()).hexdigest()
 G['versions'].append(dict(version=vp,date='2011-01-01',datePrecision='month',displayDate=f'2011-01（{y}乡镇市长历史参考）',available=True,status='historical_reference',electionScope={date:{'township':['regional']}},countyFiles=files,sha256=vh,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='当届原完整乡镇名册与十三版RIS全乡名册、参考几何唯一对应；投票日后历史参考，未获可靠历史边界不着色。'))
 d=dict(id=f'{y}-township-regional',year=y,office='township',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=18,includedCounties=len(b),status='partial'))
 scope[y]={};pins[y]={'versionHash':vh,'counties':{}};summary[y]={}
 for co,units in sorted(b.items()):
  c=units[0]['county'];coO=units[0]['countyOfficial'];u=C.Counter(x['unitType'] for x in units);n=sum(len(x['votes']) for x in units);m=mp[co];t=len({x['townCode'] for x in units})
  p=[dict(url=x[1],sha256=x[2],access='record',delivery='official_direct_village_town') for x in direct if x[0].startswith(f'{y}-{sourceCounty[co]}-') and x[3]]
  p+=[dict(url=x[1],sha256=x[2],access='record',delivery='official_electronic_source_mirror') for x in archive if x[0].startswith(str(y)+'-')]
  p+=[dict(url=x[1],sha256=x[2],access='record',delivery='TaiwanVotes_same_family_corroboration') for x in tv if y==2005 and x[0]==f'鄉鎮市長_2005-06_{coO}.csv']
  p+=[dict(url=x[1],sha256=x[2],access='record',delivery='NCCU_public_mirror_crosscheck') for x in nccu if x[0].startswith(str(y)+'-')]
  assert len(p)==(9 if y==2002 else 11),(co,len(p))
  held=bad[c];coverage={'status':'partial' if held else 'complete','includedOriginalUnits':len(units),'excludedOriginalUnits':sum(x['n'] for x in held),'remainingTowns':[x['town'] for x in held]}
  decision='2002中选会直接村里得票与固定原档一致，乡级四统计与正式库一致；官方逐村四统计接口未提供，政大村里四统计及得票逐原名匹配且逐乡对账，原印--无效仅在实投等于有效时推导为0；TV目录未提供2002乡镇市长村里文件。' if y==2002 else '2005中选会直接逐村得票/四统计与固定原档、乡级原表和现行正式结果一致；台湾Votes及政大异文单列保留，不用替代原件。'
  s=dict(schemaVersion=1,year=y,nature='regular',electionDate=date,office='township',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=vp,date='2011-01-01',unitCodes=m),candidates=list(ca[co].values()),units=units,coverageScope='early_township_official_checked_towns',coverage=coverage,provenance=p,verification={'cec':{'status':'record','directVotesCrosschecked':True,'directVillageStatistics':y==2005},'taiwanvotes':{'status':'unavailable' if y==2002 else 'record','sameSourceFamilyAsCEC':True},'nccu':{'status':'record' if y==2002 else 'partial_crosscheck','towns':coverMeta[co]},'decision':decision+' 未核乡镇留缺口。历史参考地图不声称投票日法定界。'})
  fn=f'assets/village-elections/{y}-township-regional/{co}.json';dump(roots/fn,s);d['counties'].append(dict(code=co,name=c,file=fn,units=len(units),villages=u['village'],combined=u['combined'],unresolved=u['unresolved'],towns=t));d['unitCount']+=len(units);d['candidateVoteCells']+=n
  proof={x['id']:[x['nameOfficial'],x['townCode'],x['town'],x['unitType'],x['contestId'],m.get(x['id']),list(x['statistics'].values()),x['votes'],x.get('invalidVotesBasis')] for x in units};scope[y][co]={'units':proof,'coverage':coverage}
  pins[y]['counties'][co]={'county':c,'rows':len(units),'n':len(m),'file':files.get(co),'hash':hh.get(co)};summary[y][co]={'units':len(units),'votes':n,'stats':len(units)*4,'maps':len(m),'held':held}
 M['datasets'].append(d);print(y,len(b),d['unitCount'],d['candidateVoteCells'],len(maps),'held',len(data['bad']),flush=True)
dump(roots/'assets/village-elections/manifest.json',M);(roots/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=roots/'reports/research-handoffs/20261222-2002-2005-township';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'registry-pins.json',pins);dump(report/'summary.json',summary)
for p in ['preflight-town-v2.py','map-preflight.py','materialize.py','fetch-direct.py','fetch-tv.py','fetch-archive.py','nccu-pins.json','cec-pins.json','direct-pins.json','tv-pins.json']:shutil.copyfile(p,report/p)
for y in (2002,2005):
 d=json.load(open(f'{y}-official-preflight.json'));d.pop('good');dump(report/f'{y}-held-conflicts.json',d)
