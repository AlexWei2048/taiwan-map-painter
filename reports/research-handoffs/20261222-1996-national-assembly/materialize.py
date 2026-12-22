import csv,json,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
R=Path('/tmp/islnext/main');F=Path('candidate');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
data=json.load(open('preflight.json'));maps=json.load(open('1996-map-preflight.json'))['maps'];H=json.load(open('formal.json'));P=json.load(open('pins.json'));D=json.load(open('direct-pins.json'))
base={tuple(x[:5]):x[5].strip()for x in csv.reader(open('1996-elbase.csv',encoding='utf-8-sig'))};cs=C.defaultdict(dict)
for x in H['candidacies']:cs[x['contest_id']][str(x['ballot_number'])]=x
aliases={'树林镇':('樹林市','1999-10-04','https://www.shulin.ntpc.gov.tw/home.jsp?id=d127e0ce0f4f407b'),'芦洲乡':('蘆洲市','1997-10-06','https://www.luzhou.ntpc.gov.tw/home.jsp?id=d807b8f840c41169'),'汐止镇':('汐止市','1999-06-28','https://xizhi.health.ntpc.gov.tw/article/%E9%97%9C%E6%96%BC%E6%88%91%E5%80%91/%E6%AD%B7%E5%8F%B2%E6%B2%BF%E9%9D%A9'),'太平乡':('太平市','1996-08-01','https://www.dbas.taichung.gov.tw/832082/post')}
b=C.defaultdict(list);mp=C.defaultdict(dict);countyFrom={}
for t in data['good']:
 co=t['townCode'][:5];c=t['county'];cO=base[tuple(t['code'][:2])+('00','000','0000')];countyFrom[co]=''.join(t['code'][:2]);tid=t['townCode'];ids=cs[t['contestId']]
 if tid.endswith('000'):tid='source:'+':'.join(t['code'][:4])
 for v in t['units']:
  n=v['nameOfficial'];uid=':'.join(v['key']);st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],v['stats']));vs=[[ids[no]['candidacy_id'],num]for no,num in sorted(v['votes'].items(),key=lambda a:int(a[0]))];row=dict(id=uid,county=c,countyOfficial=cO,countyCode=co,town=t['town'],townOfficial=t['townOfficial'],townCode=tid,name=norm(n),nameOfficial=n,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=t['code'],districtCode=t['code'][2],contestId=t['contestId'],unitType='village',memberSourceCodes=[],statistics=st,votes=vs,sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='derived_from_printed_cast_minus_valid' if v['derivedInvalidZero'] else 'printed',derivedVoteZeros=v['derivedVoteZeros'])
  if t['town'] in aliases:
   row['sourceTownAlias']=dict(sourceName=aliases[t['town']][0],effectiveFrom=aliases[t['town']][1],evidence=aliases[t['town']][2],basis='原乡镇完整候选票和四统计在同选区内逐项对账；不推定村里几何或更改原印里名')
  if uid in maps:
   assert maps[uid].startswith(tid)
   mp[co][uid]=maps[uid];row['historicalHouseholdVillageCode']=maps[uid];row['historicalHouseholdVillageCodeEvidence']='当届政大完整原乡镇名册、中选会乡级代码及十三版RIS稳定完整名册与2011历史参考一致；非当届法定界'
  b[co].append(row)
ver='atlas-segis-201101-1996-national-assembly-corroborated';files={co:prior['countyFiles'][co]for co in b if mp[co]};hh={co:prior['renderSHA256ByCounty'][co]for co in files};h=hashlib.sha256(''.join(hh[co]for co in sorted(hh)).encode()).hexdigest()
G['versions'].append(dict(version=ver,date='2011-01-01',datePrecision='month',displayDate='2011-01（1996国大代表历史参考）',available=True,status='historical_reference',electionScope={'1996-03-23':{'national-assembly':['regional']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='仅当届完整原名册、RIS十三版稳定完整名册以及历史参考几何逐项对应；非当届法定界。四处政大后期市名及代码不明处不制图。'))
ds=dict(id='1996-national-assembly-regional',year=1996,office='national-assembly',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=25,includedCounties=25,status='complete',scope='1996-03-23区域国大代表，25县市56法定选区369乡镇；少数民族和旧制名单另计，历史界另审计'))
sc={};pins={'versionHash':h,'counties':{}};summary={}
for co,us in sorted(b.items()):
 m=mp[co];c=us[0]['county'];ids=set(u['contestId'] for u in us);roster=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=norm(x['candidate_name']),nameOfficial=x['candidate_name_official'],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=x['contest_id'],districtCode=x['contest_id'].split('|')[-1],gender=x['gender'],incumbent=x['incumbent_at_election'])for k in sorted(ids)for x in cs[k].values()]
 src=[dict(id='nccu-votes' if 'nccu-votes' in x[0] else 'nccu-stats' if 'nccu-stats' in x[0] else Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='fixed_original_archive_or_nccu_public_mirror')for x in P if x[3]]
 src += [dict(id=Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='official_direct_town_parent')for x in D if x[0].startswith('1996-'+countyFrom[co]+'-') and x[3]]
 cov=dict(status='complete',includedOriginalUnits=len(us),remainingTowns=[])
 sh=dict(schemaVersion=1,year=1996,nature='regular',electionDate='1996-03-23',office='national-assembly',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=m),candidates=roster,units=us,coverageScope='assembly1996_nccu_checked_towns',coverage=cov,provenance=src,verification={'cec':{'status':'record','directTownParentsCrosschecked':True,'directVillageTables':'not_available'},'nccu':{'status':'record'},'taiwanvotes':{'status':'not_listed'},'decision':'政大村里原表和中选会直接乡级、固定乡级原档、正式运行时全乡候选票及四统计闭合。四个后期市名按主管机关沿革仅匹配同届同选区完整乡镇统计，不推定村里界。74处原印无效--与18处未列候选人票在乡级零票及有效票恒等式唯一确定，逐项记录。2011历史参考非当届法定界。'})
 fn=f'assets/village-elections/1996-national-assembly-regional/{co}.json';dump(F/fn,sh);n=sum(len(x['votes'])for x in us);ds['counties'].append(dict(code=co,name=c,file=fn,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len({x['townCode']for x in us})));ds['unitCount']+=len(us);ds['candidateVoteCells']+=n
 sc[co]={'coverage':cov,'units':{u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['townOfficial'],u['contestId'],u['districtCode'],m.get(u['id']),list(u['statistics'].values()),u['votes'],u['invalidVotesBasis'],u['derivedVoteZeros'],u.get('sourceTownAlias')]for u in us}}
 pins['counties'][co]={'county':c,'rows':len(us),'n':len(m),'file':files.get(co),'hash':hh.get(co)};summary[co]={'units':len(us),'votes':n,'stats':4*len(us),'maps':len(m)}
M['datasets'].append(ds);dump(F/'assets/village-elections/manifest.json',M);(F/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=F/'reports/research-handoffs/20261222-1996-national-assembly';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(sc,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'registry-pins.json',pins);dump(report/'summary.json',summary);dump(report/'town-alias-official-evidence.json',aliases)
for f in ('preflight.py','map-preflight.py','materialize.py','direct.py','pins.json','direct-pins.json','pr87-current-replay.json'):shutil.copyfile(f,report/f)
print(ds['unitCount'],ds['candidateVoteCells'],len(maps),len(ds['counties']))
