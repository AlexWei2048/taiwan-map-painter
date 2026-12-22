import json,csv,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
R=Path('/tmp/islnext/main');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
M['datasets']=[x for x in M['datasets'] if x['id'] not in ('2002-mayor-regional','2006-mayor-regional')];G['versions']=[x for x in G['versions'] if x['version'] not in ('atlas-segis-201101-2002-city-mayor-corroborated','atlas-segis-201101-2006-city-mayor-corroborated')];F=Path('candidate');F.mkdir(exist_ok=True)
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
pins=json.load(open('pins.json'));direct=json.load(open('direct-pins.json'));tvpins=json.load(open('tv-pins.json'));tvcheck=json.load(open('tv-reconciliation.json'));scope={};sums={}
for y,date in [(2002,'2002-12-07'),(2006,'2006-12-09')]:
 D=json.load(open(f'{y}-preflight.json'));maps=json.load(open(f'{y}-map-preflight.json'))['maps'];ds=json.load(open(R/f'assets/history-local-{y}.json'))
 names={ (x[0],x[3],x[4]):x[5].strip() for x in csv.reader(open(f'{y}-elbase.csv',encoding='utf-8-sig'))}
 vs=f'atlas-segis-201101-{y}-city-mayor-corroborated';files={};hh={}
 d={'id':f'{y}-mayor-regional','year':y,'office':'mayor','ballot':'regional','counties':[],'boundaryVersion':None,'verification':'source_and_parent_reconciled','independentVerification':'partial','expectedVillageCount':None,'comparability':'unverified','unitCount':0,'candidateVoteCells':0}
 scope[y]={};sums[y]={}
 for p,co in [('01','63000'),('02','64000')]:
  cO=names[(p,'000','0000')];c=norm(cO);ct=[x for x in D['good'] if x['city']==c]
  if not ct:continue
  con=next(x for x in ds['contests'] if x['election_id']==f'{y}-mayor' and x['county_name']==c)
  cs={str(x['ballot_number']):x for x in ds['candidacies'] if x['contest_id']==con['contest_id']}
  can=[dict(id=x['candidacy_id'],number=n,name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=x['contest_id'],gender=x['gender'],incumbent=x['incumbent_at_election'])for n,x in cs.items()]
  us=[];m={};bad=[x['town'] for x in D['bad'] if x['city']==c]
  for t in ct:
   for a in t['units']:
    n=a['nameOfficial'];uid=f'{y}:city-mayor:'+':'.join(a['key']);k=':'.join(a['key']);row=dict(id=uid,county=c,countyOfficial=cO,countyCode=co,town=t['town'],townOfficial=names[tuple(t['key'])],townCode=t['townCode'],name=norm(n),nameOfficial=n,sourceCode=None,originalReportingCode=None,originalReportingKey=None,archiveReportingKey=a['key'],districtCode='00',contestId=con['contest_id'],unitType='village',memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],a['stats'])),votes=[[cs[no]['candidacy_id'],v]for no,v in sorted(a['votes'].items(),key=lambda x:int(x[0]))],sourceGrain='official_original_village_record',sourceId='cec-village-direct',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
    if k in maps:
     m[uid]=maps[k];row['historicalHouseholdVillageCode']=maps[k];row['historicalHouseholdVillageCodeEvidence']='中选会完整区里原名册与13版RIS稳定完整名册对应2011历史参考；非当届法定界'
    us.append(row)
  if m:files[co]=prior['countyFiles'][co];hh[co]=prior['renderSHA256ByCounty'][co]
  prefix=f'{y}-{p}-';pns=[dict(id='cec-village-direct' if 'tickets-L' in x[0] else Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='official_direct_record')for x in direct if x[0].startswith(prefix) and x[3]]
  pns += [dict(id=Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='official_electronic_archive_or_nccu_mirror')for x in pins if Path(x[0]).name.startswith(f'{y}-') and (('el' in Path(x[0]).name) or c[:2] in Path(x[0]).name) and x[3]]
  tp=next(x for x in tvpins if x[0]==f'{y}-{cO}-tv.csv');assert tvcheck[str(y)][c]['matched']==len(us) and not tvcheck[str(y)][c]['differences'];pns.append(dict(id='taiwanvotes',url=tp[1],sha256=tp[2],access='record',delivery='TaiwanVotes_corroboration'));cov=dict(status='partial' if bad else 'complete',includedOriginalUnits=len(us),remainingTowns=bad)
  sh=dict(schemaVersion=1,year=y,nature='regular',electionDate=date,office='mayor',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=vs,date='2011-01-01',unitCodes=m),candidates=can,units=us,coverageScope='early_city_mayor_official_checked_towns',coverage=cov,provenance=pns,verification={'cec':{'status':'record','directVillageTables':True},'nccu':{'status':'record'},'taiwanvotes':{'status':'record','matches':len(us),'sameSourceFamilyAsCEC':True},'decision':'中选会直接原表、固定电子档、政大村里原表、TaiwanVotes交叉核验及正式区级四项与候选票闭合。不采用不一致区。参考几何非当届法定界。'})
  fn=f'assets/village-elections/{y}-mayor-regional/{co}.json';dump(F/fn,sh)
  vn=sum(len(u['votes'])for u in us);d['counties'].append(dict(code=co,name=c,file=fn,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len(ct)));d['unitCount']+=len(us);d['candidateVoteCells']+=vn
  scope[y][co]={'coverage':cov,'units':{u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['archiveReportingKey'],u['contestId'],m.get(u['id']),list(u['statistics'].values()),u['votes']]for u in us}}
  sums[y][co]={'units':len(us),'votes':vn,'stats':4*len(us),'maps':len(m),'remaining':bad}
 d['coverage']=dict(expectedCounties=2,includedCounties=len(d['counties']),status='partial' if y==2006 else 'complete');M['datasets'].append(d)
 h=hashlib.sha256(''.join(hh[co] for co in sorted(hh)).encode()).hexdigest()
 G['versions'].append(dict(version=vs,date='2011-01-01',datePrecision='month',displayDate=f'2011-01（{y}直辖市长历史参考）',available=True,status='historical_reference',electionScope={date:{'mayor':['regional']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='当届完整区里名册与13版RIS稳定完整名册、参考几何唯一对应；非当届法定界。'))
dump(F/'assets/village-elections/manifest.json',M);(F/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=F/'reports/research-handoffs/20261222-2002-2006-city-mayor';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'summary.json',sums)
for f in ('preflight.py','map-preflight.py','materialize.py','pins.json','direct-pins.json','tv-pins.json','tv-reconciliation.json','2002-preflight.json','2006-preflight.json','2002-map-preflight.json','2006-map-preflight.json'):shutil.copyfile(f,report/f)
print(sums)
