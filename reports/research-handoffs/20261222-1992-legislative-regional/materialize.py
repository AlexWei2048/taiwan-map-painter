import csv,json,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
R=Path('/tmp/islnext/main');F=Path('candidate');M=json.load(open('/tmp/isl1994prov/candidate/assets/village-elections/manifest.json'));G=json.load(open('/tmp/isl1994prov/candidate/assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
data=json.load(open('complete-plus-partial-preflight.json'));mp0=json.load(open('map-preflight.json'));maps=mp0['maps'];H=json.load(open(R/'assets/history-legislative-1992.json'));P=json.load(open('tv-pins.json'));D=json.load(open('village-profile-pins.json'));DP=json.load(open('profile-pins.json'));formal=json.load(open(R/'assets/history-legislative-1992-local.json'))['ballots']['regional']['districts']
cs=C.defaultdict(dict);b=C.defaultdict(list);mp=C.defaultdict(dict);countySources=C.defaultdict(set);towns=mp0['towns'];tvnames={};countyOfficial={}
for x in H['candidacies']:
 if ':regional:' in x['contest_id']:cs[x['contest_id']][str(int(x['ballot_number']))]=x
for f in Path('.').glob('區域立委_1992_*.csv'):
 for x in csv.DictReader(open(f,encoding='utf-8-sig')):
  co=norm(x['縣市']);countyOfficial[co]=x['縣市'];d=norm(x['選區']);num=int(d.split('第')[-1].split('选')[0]);district=co+['','第一选区','第二选区'][num] if co in ('台北市','高雄市') else co
  tvnames[(co,district,str(int(x['號次'])))]=x['候選人']
for t in data['good']:
 key='|'.join([t['county'],t['district'],t['town']]);a=towns[key];co=a['countyCode'];tid=a['townCode'];c=t['county'];ids=cs[t['contestId']];countySources[co].update(t['sources'])
 for v in t['units']:
  n=v['name'];uid='source:1992:'+hashlib.sha256((key+'|'+n).encode()).hexdigest()[:20];st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],v['stats']));vs=[[ids[no]['candidacy_id'],num]for no,num in sorted(v['votes'].items(),key=lambda a:int(a[0]))];row=dict(id=uid,county=c,countyOfficial=countyOfficial[c],countyCode=co,town=t['town'],townOfficial=t['townOfficial'],townCode=tid,name=norm(n),nameOfficial=n,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=key,contestId=t['contestId'],districtCode='1' if '第一选区' in t['district'] else '2' if '第二选区' in t['district']else '1',unitType='village',memberSourceCodes=[],statistics=st,votes=vs,sourceGrain='nccu_aggregate_village_record',sourceId='tv-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='derived_from_printed_cast_minus_valid' if v['derivedInvalidZero'] else 'printed',derivedVoteZeros=v['derivedVoteZeros'],officialVillageProfilePages=t['sources'])
  if any(x is None for x in v['stats']):
   row['statisticsCoverage']='partial_original';row['missingStatisticsFields']=[k for k,x in st.items()if x is None];row['originalMissingStatisticsAsPrinted']='--'
  if key+'|'+n in maps:
   m=maps[key+'|'+n];assert m.startswith(tid);mp[co][uid]=m;row['historicalHouseholdVillageCode']=m;row['historicalHouseholdVillageCodeEvidence']='当届政大村里统计完整原名册与1994已核官方代码和完整原名册一致；2011参考非1992当届法定界，不移用票数'
  b[co].append(row)
ver='atlas-segis-201101-1992-legislative-regional-corroborated';files={co:prior['countyFiles'][co]for co in b if mp[co]};hh={co:prior['renderSHA256ByCounty'][co]for co in files};h=hashlib.sha256(''.join(hh[co]for co in sorted(hh)).encode()).hexdigest()
G['versions'].append(dict(version=ver,date='2011-01-01',datePrecision='month',displayDate='2011-01（1992区域民代历史参考）',available=True,status='historical_reference',electionScope={'1992-12-19':{'legislative':['regional']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='1992政大完整原乡镇村名册与1994已核完整名册及2011参考几何逐项相同才匹配，非当届法定界。'))
ds=dict(id='1992-legislative-regional',year=1992,office='legislative',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=25,includedCounties=len(b),status='partial',scope='1992-12-19区域民代，339乡镇23县市，其中116乡原表投票统计部分缺失；真实矛盾、名册异文、未取得范围另审计，不将部分收录标为完整'))
sc={};pins={'versionHash':h,'counties':{}};summary={}
for co,us in sorted(b.items()):
 m=mp[co];c=us[0]['county'];ids=set(u['contestId'] for u in us);roster=[]
 for k in sorted(ids):
  for x in cs[k].values():
   d=next(x['district_name']for x in H['contests']if x['contest_id']==k);rono=str(int(x['ballot_number']));a=dict(id=x['candidacy_id'],number=x['ballot_number'],name=norm(x['candidate_name']),nameOfficial=tvnames[(c,d,rono)],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=k,districtCode='2' if '第二选区' in d else '1',gender=x['gender'],incumbent=x['incumbent_at_election']);roster.append(a)
 src=[dict(id='tv-votes',url=x[1],sha256=x[2],access='record',delivery='taiwanvotes_village_csv')for x in P if x[3] and countyOfficial[c] in x[0]]
 for i,j,u,n,sha in D:
  fn=f'village-profile-{i}-{j}.html'
  if fn in countySources[co] and n:src.append(dict(id=fn,url=u,sha256=sha,access='record',delivery='nccu_direct_village_profile'))
 remaining=[dict(town=x['town'],district=x['district'],reason=x['reasons'][0][0])for x in data['bad']if x['county']==c];part=C.defaultdict(list)
 for u in us:
  if u.get('statisticsCoverage')=='partial_original':part[u['town']].append(u)
 partial=[dict(town=t,units=len(xs),missingFields=sorted({k for u in xs for k in u['missingStatisticsFields']}),missingCells=sum(len(u['missingStatisticsFields'])for u in xs))for t,xs in sorted(part.items())]
 cov=dict(status='partial' if remaining or partial else 'complete',includedOriginalUnits=len(us),remainingTowns=remaining,partialStatisticsTowns=partial)
 sh=dict(schemaVersion=1,year=1992,nature='regular',electionDate='1992-12-19',office='legislative',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=m),candidates=roster,units=us,coverageScope='legislative1992_tv_nccu_checked_towns',coverage=cov,provenance=src,verification={'cec':{'status':'not_available','formalTownParentsCrosschecked':True},'nccu':{'status':'record','directVillageProfiles':True},'taiwanvotes':{'status':'record','directVillageVotes':True},'decision':'TaiwanVotes逐村票与政大当届村里四统计直表、正式乡级候选票及已知父统计闭合；113处原印无效--由实投=有效唯一确定。116乡镇2594组原印--保留null并标注字段，完整候选票与有效票对账后接入，不估投票统计；其余名册异文、冲突与缺原件保持待核。2011历史参考非当届法定界。'})
 fn=f'assets/village-elections/1992-legislative-regional/{co}.json';dump(F/fn,sh);n=sum(len(x['votes'])for x in us);ds['counties'].append(dict(code=co,name=c,file=fn,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len({x['townCode']for x in us})));ds['unitCount']+=len(us);ds['candidateVoteCells']+=n
 sc[co]={'coverage':cov,'units':{u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['townOfficial'],u['contestId'],u['districtCode'],m.get(u['id']),list(u['statistics'].values()),u['votes'],u['invalidVotesBasis'],u['officialVillageProfilePages'],u.get('statisticsCoverage'),u.get('missingStatisticsFields'),u.get('originalMissingStatisticsAsPrinted')]for u in us}}
 pins['counties'][co]={'county':c,'rows':len(us),'n':len(m),'file':files.get(co),'hash':hh.get(co)};summary[co]={'units':len(us),'votes':n,'stats':4*len(us),'maps':len(m)}
M['datasets'].append(ds);dump(F/'assets/village-elections/manifest.json',M);(F/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=F/'reports/research-handoffs/20261222-1992-legislative-regional';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(sc,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'registry-pins.json',pins);dump(report/'summary.json',summary);dump(report/'held-towns.json',data['bad']);dump(report/'map-held.json',mp0['held'])
for f in ('preflight.py','preflight-partial.py','map-preflight.py','materialize.py','fetch-village-profiles.py','profile-pins.json','village-profile-pins.json','tv-pins.json'):shutil.copyfile(f,report/f)
print(ds['unitCount'],ds['candidateVoteCells'],len(maps),len(ds['counties']))
