import csv,json,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
R=Path('/tmp/islnext/main');F=Path('candidate');M=json.load(open(R/'assets/village-elections/manifest.json'));G=json.load(open(R/'assets/village-geography.json'));prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
data=json.load(open('preflight.json'));maps=json.load(open('map-preflight.json'))['maps'];H=json.load(open(R/'assets/history-provincial-council-1994.json'));P=json.load(open('pins.json'));D=json.load(open('direct-pins.json'));A=json.load(open(R/'assets/history-provincial-council-1994-adjudications.json'))
cs=C.defaultdict(dict);adjs={x['id']:x for x in A['decisions']};variants={x[0]:x[1] for x in data['nameVariants']}
for x in H['candidacies']:
 a=dict(x);adj=adjs.get(a['candidacy_id']); 
 if adj:a[adj['field']]=adj['newValue']
 cs[x['contest_id']][str(x['ballot_number'])]=a
base={tuple(x[:2]):x[5].strip()for x in csv.reader(open('區域-elbase.csv',encoding='utf-8-sig')) if x[2:5]==['01','000','0000']}
b=C.defaultdict(list);mp=C.defaultdict(dict);countyFrom={}
for t in data['good']:
 co=t['countyCode'];c=t['county'];cO=base[tuple(t['code'][:2])];countyFrom[co]=''.join(t['code'][:2]);tid=t['townCode'];ids=cs[t['contestId']]
 for v in t['units']:
  n=v['nameOfficial'];uid=':'.join(v['key']);st=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],v['stats']));vs=[[ids[no]['candidacy_id'],num]for no,num in sorted(v['votes'].items(),key=lambda a:int(a[0]))];row=dict(id=uid,county=c,countyOfficial=cO,countyCode=co,town=t['town'],formalParentTown=t['formalParentTown'],townOfficial=t['townOfficial'],townCode=tid,name=norm(n),nameOfficial=n,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=t['code'],contestId=t['contestId'],unitType='village',memberSourceCodes=[],statistics=st,votes=vs,sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='derived_from_printed_cast_minus_valid' if v['derivedInvalidZero'] else 'printed',derivedVoteZeros=v['derivedVoteZeros'])
  if uid in maps:
   assert maps[uid].startswith(tid);mp[co][uid]=maps[uid];row['historicalHouseholdVillageCode']=maps[uid];row['historicalHouseholdVillageCodeEvidence']='同日省长原乡镇RIS代码及完整原村里名册一致，已核验RIS十三版稳定名册与2011参考几何；未移用省长得票或统计，非当届法定界'
  b[co].append(row)
ver='atlas-segis-201101-1994-provincial-council-corroborated';files={co:prior['countyFiles'][co]for co in b if mp[co]};hh={co:prior['renderSHA256ByCounty'][co]for co in files};h=hashlib.sha256(''.join(hh[co]for co in sorted(hh)).encode()).hexdigest()
G['versions'].append(dict(version=ver,date='2011-01-01',datePrecision='month',displayDate='2011-01（1994省议员历史参考）',available=True,status='historical_reference',electionScope={'1994-12-03':{'provincial-council':['regional']}},countyFiles=files,sha256=h,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hh,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='同日省长已验原乡镇RIS代码、完整原村里名册一致的2455参考村里，非当届法定界；不移用跨票种数据。'))
ds=dict(id='1994-provincial-council-regional',year=1994,office='provincial-council',ballot='regional',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage=dict(expectedCounties=21,includedCounties=21,status='complete',scope='1994-12-03区域省议员，台湾省21县市336乡镇；少数民族另计，历史界另审计'))
sc={};pins={'versionHash':h,'counties':{}};summary={}
for co,us in sorted(b.items()):
 m=mp[co];c=us[0]['county'];ids=set(u['contestId'] for u in us);roster=[]
 for k in sorted(ids):
  for x in cs[k].values():
   a=dict(id=x['candidacy_id'],number=x['ballot_number'],name=norm(x['candidate_name']),nameOfficial=x['candidate_name_official'],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=x['contest_id'],gender=x['gender'],incumbent=x['incumbent_at_election'])
   if a['id'] in variants:a['originalSourceNameVariant']=variants[a['id']]
   roster.append(a)
 src=[dict(id='nccu-votes' if 'nccu-votes' in x[0] else 'nccu-stats' if 'nccu-stats' in x[0] else Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='fixed_original_archive_or_nccu_public_mirror')for x in P if x[3] and ('區域-' in x[0] or 'nccu-' in x[0])]
 src += [dict(id=Path(x[0]).stem,url=x[1],sha256=x[2],access='record',delivery='official_direct_town_parent')for x in D if x[0].startswith('1994-'+countyFrom[co]+'-') and x[3]]
 cov=dict(status='complete',includedOriginalUnits=len(us),remainingTowns=[])
 sh=dict(schemaVersion=1,year=1994,nature='regular',electionDate='1994-12-03',office='provincial-council',ballot='regional',countyCode=co,county=c,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2011-01-01',unitCodes=m),candidates=roster,units=us,coverageScope='provincial1994_nccu_checked_towns',coverage=cov,provenance=src,verification={'cec':{'status':'record','directTownParentsCrosschecked':True,'directVillageTables':'not_available'},'nccu':{'status':'record'},'taiwanvotes':{'status':'not_listed'},'decision':'政大村里原表、中选会直接乡级、固定乡级原档、正式运行时全乡候选票及四统计闭合。五处姓名异文依据同选区号次、县票、推荐、性别及当选状态确认票数对应，不改姓名裁定。86处无效--与59处未列候选票按乡级零票及有效票恒等式唯一确定并逐项标明。2011历史参考非当届法定界。'})
 fn=f'assets/village-elections/1994-provincial-council-regional/{co}.json';dump(F/fn,sh);n=sum(len(x['votes'])for x in us);ds['counties'].append(dict(code=co,name=c,file=fn,units=len(us),villages=len(us),combined=0,unresolved=0,towns=len({x['townCode']for x in us})));ds['unitCount']+=len(us);ds['candidateVoteCells']+=n
 sc[co]={'coverage':cov,'units':{u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['townOfficial'],u['contestId'],m.get(u['id']),list(u['statistics'].values()),u['votes'],u['invalidVotesBasis'],u['derivedVoteZeros'],u['formalParentTown']]for u in us},'variants':{x['id']:x['originalSourceNameVariant']for x in roster if 'originalSourceNameVariant'in x}}
 pins['counties'][co]={'county':c,'rows':len(us),'n':len(m),'file':files.get(co),'hash':hh.get(co)};summary[co]={'units':len(us),'votes':n,'stats':4*len(us),'maps':len(m)}
M['datasets'].append(ds);dump(F/'assets/village-elections/manifest.json',M);(F/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=F/'reports/research-handoffs/20261222-1994-provincial-council';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(sc,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));dump(report/'registry-pins.json',pins);dump(report/'summary.json',summary);dump(report/'name-variants.json',data['nameVariants'])
for f in ('preflight.py','map-preflight.py','materialize.py','direct.py','pins.json','direct-pins.json','theme.json'):shutil.copyfile(f,report/f)
print(ds['unitCount'],ds['candidateVoteCells'],len(maps),len(ds['counties']))
